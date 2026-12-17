// Pontos de interesse ao redor do imóvel, pelo OpenStreetMap (Nominatim + Overpass).
// O site não informa o endereço exato, então o centro é o condomínio (se houver nome)
// ou o bairro. Distâncias em linha reta.
const UA = { 'user-agent': 'imovel-landing/1.0', 'accept-language': 'pt-BR' };
const OVERPASS = (process.env.OVERPASS_URLS ?? 'https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter').split(',').filter(Boolean);

const espera = ms => new Promise(r => setTimeout(r, ms));
async function nominatim(params) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&${params}`, { headers: UA });
  await espera(1100); // limite de 1 requisição por segundo do Nominatim
  return r.ok ? r.json() : [];
}

async function geocodificar(endereco, condominio) {
  const semBairro = !endereco.bairro || /zona rural/i.test(endereco.bairro);
  let [bairro] = semBairro ? [] : await nominatim(`limit=1&q=${encodeURIComponent(`${endereco.bairro}, ${endereco.cidade}, ${endereco.uf}, Brasil`)}`);
  let base = 'bairro';
  if (!bairro) { [bairro] = await nominatim(`limit=1&q=${encodeURIComponent(`${endereco.cidade}, ${endereco.uf}, Brasil`)}`); base = 'cidade'; }
  if (condominio) {
    // só usa o condomínio se o resultado estiver no mesmo bairro do anúncio (evita homônimos)
    const [c] = await nominatim(`limit=1&q=${encodeURIComponent(`${condominio}, ${endereco.cidade}, ${endereco.uf}, Brasil`)}`);
    const normal = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (c && !semBairro && normal(c.display_name).includes(normal(endereco.bairro))) return { lat: Number(c.lat), lng: Number(c.lon), base: 'condominio' };
  }
  return bairro ? { lat: Number(bairro.lat), lng: Number(bairro.lon), base } : null;
}

const CATEGORIAS = [
  { tipo: 'educacao', filtros: ['amenity~"^(school|kindergarten|university|college)$"'], nomes: { kindergarten: 'Escola de educação infantil', school: 'Escola', university: 'Universidade', college: 'Faculdade' } },
  { tipo: 'saude', filtros: ['amenity~"^(pharmacy|hospital|clinic)$"'], nomes: { pharmacy: 'Farmácia', hospital: 'Hospital', clinic: 'Clínica' } },
  { tipo: 'compras', filtros: ['shop~"^(supermarket|bakery|mall)$"'], nomes: { supermarket: 'Supermercado', bakery: 'Padaria', mall: 'Shopping' } },
  { tipo: 'lazer', filtros: ['leisure~"^(park|fitness_centre|sports_centre)$"', 'amenity~"^(restaurant|cafe)$"'], nomes: { park: 'Parque', fitness_centre: 'Academia', sports_centre: 'Centro esportivo', restaurant: 'Restaurante', cafe: 'Café' } },
  { tipo: 'servicos', filtros: ['amenity~"^(bank|fuel|post_office)$"'], nomes: { bank: 'Banco', fuel: 'Posto de combustível', post_office: 'Correios' } },
  { tipo: 'transporte', filtros: ['highway=bus_stop'], nomes: { bus_stop: 'Ponto de ônibus' } },
];

// nomes do mesmo lugar escritos de formas diferentes ("Faculdade Teológica Sul Americana" / "Faculdade de teologia Sul Americana")
const palavras = t => new Set(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/)
  .filter(w => w.length > 2 && !['de', 'da', 'do', 'dos', 'das'].includes(w)).map(w => w.slice(0, 5)));
function parecidos(a, b) {
  if (a.startsWith(b) || b.startsWith(a)) return true;
  const A = palavras(a), B = palavras(b);
  const comum = [...A].filter(w => B.has(w)).length;
  return comum / Math.min(A.size, B.size) >= 0.75;
}

const distKm = (a, b) => {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
// ângulo para o desenho (x = leste, y = para baixo = sul)
const angulo = (a, b) => Math.atan2(-(b.lat - a.lat), (b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180));

async function viaOverpass(c, raio) {
  const partes = CATEGORIAS.flatMap(cat => cat.filtros.map(f => `nwr[${f}](around:${raio},${c.lat},${c.lng});`)).join('');
  const q = `[out:json][timeout:40];(${partes});out center tags;`;
  let ultimo;
  for (const url of OVERPASS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(45000) });
      if (!r.ok) { ultimo = new Error(`Overpass ${r.status}`); continue; }
      return ((await r.json()).elements || []).map(e => {
        const t = e.tags || {};
        return { chave: t.amenity || t.shop || t.leisure || t.highway, nome: t.name, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon };
      });
    } catch (e) { ultimo = e; }
  }
  throw ultimo || new Error('nenhum servidor Overpass configurado');
}

// alternativa mais lenta: uma busca no Nominatim por tipo de local, dentro de um quadrado ao redor
async function viaNominatim(c, raio) {
  const d = raio / 111000, dl = d / Math.cos(c.lat * Math.PI / 180);
  const caixa = [c.lng - dl, c.lat + d, c.lng + dl, c.lat - d].map(v => v.toFixed(5)).join(',');
  const lista = [];
  for (const cat of CATEGORIAS) for (const chave of Object.keys(cat.nomes)) {
    const r = await nominatim(`limit=15&amenity=${chave}&viewbox=${caixa}&bounded=1`);
    for (const x of r) if (x.type === chave) lista.push({ chave, nome: x.name, lat: Number(x.lat), lng: Number(x.lon) });
  }
  return lista;
}

export async function buscarRegiao(endereco, condominio) {
  const centro = await geocodificar(endereco, condominio);
  if (!centro) throw new Error('não foi possível localizar o bairro');
  let els;
  try { els = await viaOverpass(centro, 2500); } catch (e) { console.warn(`  Overpass indisponível (${e.message}); usando Nominatim`); els = await viaNominatim(centro, 2500); }
  els = els.filter(e => e.lat != null && distKm(centro, e) <= 2.5);
  const pontos = [];
  for (const cat of CATEGORIAS) {
    const achados = [];
    for (const e of els) {
      if (!cat.nomes[e.chave]) continue;
      const generico = cat.nomes[e.chave];
      const nome = e.nome && e.chave !== 'bus_stop' ? e.nome : generico;
      achados.push({ nome, generico, tipo: cat.tipo, km: Math.round(distKm(centro, e) * 10) / 10, ang: Math.round(angulo(centro, e) * 100) / 100, nomeado: !!e.nome });
    }
    achados.sort((a, b) => a.km - b.km);
    // até 3 por categoria, sem repetir nomes; prefere locais com nome
    const usados = new Set();
    const escolhidos = [];
    for (const p of [...achados.filter(a => a.nomeado || a.tipo === 'transporte'), ...achados]) {
      if (escolhidos.length >= 3 || usados.has(p.nome)) continue;
      if (escolhidos.some(q => parecidos(q.nome, p.nome) && Math.abs(q.km - p.km) <= 0.3)) continue;
      usados.add(p.nome); escolhidos.push(p);
    }
    pontos.push(...escolhidos.sort((a, b) => a.km - b.km).map(({ nome, generico, tipo, km, ang }) => ({ nome, ...(nome !== generico ? { categoria: generico } : {}), tipo, km: Math.max(km, 0.1), ang })));
  }
  if (!pontos.length) return null;

  const conta = (tipo, km) => els.filter(e => CATEGORIAS.find(c => c.tipo === tipo).nomes[e.chave] && distKm(centro, e) <= km).length;
  const resumo = [
    [conta('educacao', 1.5), 'escola', 'escolas'], [conta('saude', 1.5), 'farmácia ou clínica', 'farmácias e clínicas'],
    [conta('compras', 1.5), 'mercado ou padaria', 'mercados e padarias'], [conta('lazer', 1.5), 'opção de lazer e alimentação', 'opções de lazer e alimentação'],
  ].filter(([n]) => n > 0).map(([n, um, varios]) => `${n} ${n === 1 ? um : varios}`);
  const sobre = `${endereco.bairro}, em ${endereco.cidade}/${endereco.uf}.` +
    (resumo.length ? ` Num raio de 1,5 km há ${resumo.slice(0, -1).join(', ')}${resumo.length > 1 ? ' e ' : ''}${resumo.at(-1)}.` : '') +
    (centro.base === 'bairro' ? ' Distâncias medidas a partir do centro do bairro.' : centro.base === 'cidade' ? ` Distâncias medidas a partir do centro de ${endereco.cidade}.` : '');
  return { sobre, centro: { lat: Math.round(centro.lat * 1e5) / 1e5, lng: Math.round(centro.lng * 1e5) / 1e5, base: centro.base }, proximidades: pontos };
}
