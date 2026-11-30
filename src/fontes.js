// Coleta de dados públicos. Cada função devolve null em caso de falha;
// o gerador cai para o último valor válido salvo em dados/cache.json.

const UA = 'Mozilla/5.0 (tessera-stories; +https://www.instagram.com/tesseraimob)';

async function get(url, { tipo = 'json', timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return tipo === 'json' ? await r.json() : await r.text();
  } finally {
    clearTimeout(t);
  }
}

async function tentar(nome, fn) {
  try {
    const v = await fn();
    console.log(`  ✓ ${nome}`);
    return v;
  } catch (e) {
    console.warn(`  ✗ ${nome}: ${e.message}`);
    return null;
  }
}

const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));

// ---------- Banco Central (SGS) ----------
const dataBCB = (d) => {
  const [dd, mm, aa] = d.split('/');
  return `${aa}-${mm}-${dd}T12:00:00-03:00`;
};

// ---------- Dólar comercial (AwesomeAPI, com PTAX/BCB como reserva) ----------
// Dólar: PTAX do Banco Central.
// - Durante o dia útil usa o boletim mais recente DE HOJE (Abertura ~10h, Intermediários, Fechamento ~13h)
//   e compara com o fechamento do dia útil anterior.
// - Antes da abertura (ou em fim de semana) mostra o último fechamento.
// Google Finance (comercial, em tempo real). Lê o bloco de dados da página: pontos [[ano,mês,dia,h,min,…],[preço,…]]
// em UTC; o último é o preço atual e o último de um dia anterior é o fechamento de referência.
async function dolarGoogle() {
  const html = await get('https://www.google.com/finance/quote/USD-BRL?hl=pt', { tipo: 'text' });
  const fim = html.indexOf('"USD / BRL",86400');
  if (fim < 0) throw new Error('bloco de dados não encontrado (layout do Google mudou?)');
  const trecho = html.slice(Math.max(0, fim - 30000), fim);
  const pts = [...trecho.matchAll(/\[\[(\d{4}),(\d{1,2}),(\d{1,2}),(\d{1,2}),(\d{1,2}),null,null,\[\]\],\[([\d.]+),/g)]
    .map((m) => ({ quando: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])), valor: +m[6] }));
  // fica só com a última sequência crescente (a série do USD/BRL)
  let i = pts.length - 1;
  while (i > 0 && pts[i - 1].quando < pts[i].quando) i--;
  const serie = pts.slice(i);
  if (serie.length < 2) throw new Error('série do dólar vazia');
  const diaSP = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const atual = serie.at(-1);
  const anterior = [...serie].reverse().find((p) => diaSP(p.quando) < diaSP(atual.quando));
  if (!(atual.valor > 3 && atual.valor < 10)) throw new Error(`valor fora do esperado: ${atual.valor}`);
  return {
    compra: atual.valor, venda: atual.valor, maxima: null, minima: null,
    variacaoPct: anterior ? ((atual.valor - anterior.valor) / anterior.valor) * 100 : null,
    historico: serie.map((p) => p.valor).slice(-20),
    atualizadoEm: atual.quando.toISOString(),
    boletim: null,
    fonte: 'Google Finance · comercial',
  };
}

export const dolar = () =>
  tentar('Dólar comercial', async () => {
    try {
      return await dolarGoogle();
    } catch (e) {
      console.warn(`    (Google Finance indisponível: ${e.message}; usando PTAX do Banco Central)`);
    }
    const s = await get('https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/20?formato=json');
    const fechamentos = s.map((d) => ({ data: dataBCB(d.data).slice(0, 10), valor: Number(d.valor) })); // BCB usa ponto decimal
    const hojeSP = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const mdY = (iso) => { const [y, m, d] = iso.split('-'); return `${m}-${d}-${y}`; };
    let boletins = [];
    try {
      const ini = new Date(Date.now() - 7 * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      const u = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@moeda='USD'&@dataInicial='${mdY(ini)}'&@dataFinalCotacao='${mdY(hojeSP)}'&$format=json`;
      boletins = (await get(u)).value.filter((b) => b.dataHoraCotacao.startsWith(hojeSP));
    } catch (e) {
      console.warn(`    (boletins intradiários indisponíveis: ${e.message})`);
    }
    const anteriores = fechamentos.filter((f) => f.data < hojeSP);
    const base = anteriores.at(-1)?.valor;
    if (boletins.length) {
      const b = boletins.at(-1);
      const tipo = b.tipoBoletim === 'Fechamento' ? 'fechamento' : b.tipoBoletim === 'Abertura' ? 'abertura' : 'intermediário';
      return {
        compra: b.cotacaoCompra, venda: b.cotacaoVenda, maxima: null, minima: null,
        variacaoPct: base ? ((b.cotacaoVenda - base) / base) * 100 : null,
        historico: [...anteriores.map((f) => f.valor), b.cotacaoVenda].slice(-20),
        atualizadoEm: `${b.dataHoraCotacao.slice(0, 19).replace(' ', 'T')}-03:00`,
        boletim: tipo,
        fonte: `Banco Central · PTAX ${tipo}`,
      };
    }
    const ult = fechamentos.at(-1), ant = fechamentos.at(-2);
    return {
      compra: ult.valor, venda: ult.valor, maxima: null, minima: null,
      variacaoPct: ((ult.valor - ant.valor) / ant.valor) * 100,
      historico: fechamentos.map((f) => f.valor),
      atualizadoEm: `${ult.data}T13:00:00-03:00`,
      boletim: 'fechamento',
      fonte: 'Banco Central · PTAX fechamento',
    };
  });

// ---------- Agrolink (praças do Paraná) ----------
// Lê a tabela de https://www.agrolink.com.br/cotacoes/<slug>/<uf> e pega a linha da praça desejada.
// praca: "Londrina (PR)" (padrão) ou "media" (média das praças do estado no dia mais recente).
const limpa = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function linhasAgrolink(html) {
  const t = html.slice(html.indexOf('<table'), html.indexOf('</table>') + 8);
  return [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => limpa(c[1])))
    .filter((c) => c.length >= 5 && /\(\w{2}\)$/.test(c[1]) && /\d/.test(c[2]))
    .map((c) => {
      const v = c[3].match(/([▲▼])?\s*([\d.,]+)/);
      const [dd, mm, aa] = c[4].split('/');
      return {
        praca: c[1],
        valor: num(c[2]),
        variacaoPct: v ? (v[1] === '▼' ? -1 : 1) * num(v[2]) : /est[áa]vel/i.test(c[3]) ? 0 : null,
        data: `20${aa}-${mm}-${dd}`,
      };
    });
}

export async function agrolink(itens) {
  const out = {};
  for (const it of itens.filter((i) => i.slug)) {
    const r = await tentar(`Agrolink · ${it.nome}`, async () => {
      const html = await get(`https://www.agrolink.com.br/cotacoes/${it.slug}/${it.uf || 'pr'}`, { tipo: 'text' });
      const linhas = linhasAgrolink(html);
      if (!linhas.length) throw new Error('tabela não encontrada (layout do site mudou?)');
      // a tabela vem agrupada por data, da mais recente para a mais antiga: a 1ª ocorrência é a atual
      const porPraca = new Map();
      for (const l of linhas) if (!porPraca.has(l.praca)) porPraca.set(l.praca, l);
      // Média e faixa (mín–máx) das praças do estado que publicaram no dia mais recente
      const ult = [...porPraca.values()].map((l) => l.data).sort().at(-1);
      const dia = [...porPraca.values()].filter((l) => l.data === ult);
      const media = (k) => { const v = dia.filter((l) => l[k] != null); return v.length ? v.reduce((s, l) => s + l[k], 0) / v.length : null; };
      const uf = (it.uf || 'pr').toUpperCase();
      const estado = {
        valor: media('valor'), variacaoPct: media('variacaoPct'), data: ult, media: true, uf, n: dia.length,
        min: Math.min(...dia.map((l) => l.valor)), max: Math.max(...dia.map((l) => l.valor)),
        valores: [...new Set(dia.map((l) => l.valor))].sort((a, b) => a - b), // valores usados na média
        praca: `média ${uf} (${dia.length} praças)`,
      };
      if (it.praca === 'media') return { principal: estado, estado };
      const alvo = porPraca.get(it.praca || 'Londrina (PR)');
      if (!alvo) return { principal: null, estado }; // sem a praça: fica só a média do estado
      return { principal: alvo, estado };
    });
    if (r?.principal) out[it.chave] = r.principal;
    if (r?.estado) out[`${it.chave}__estado`] = r.estado;
    await new Promise((ok) => setTimeout(ok, 800)); // educado com o site
  }
  return out;
}

// ---------- Fito App (boletim DERAL-PR / cooperativas por praça) ----------
// Lê https://fitoapp.com.br/cotacoes/<praca>/ e devolve os cards de produto da praça,
// indexados pelo prefixo do link (ex.: "soja", "milho", "trigo", "boi-gordo", "vaca-corte").
export const fito = (praca = 'londrina-pr') =>
  tentar(`Fito App · ${praca}`, async () => {
    const html = await get(`https://fitoapp.com.br/cotacoes/${praca}/`, { tipo: 'text' });
    const d = html.match(/Tabela Completa de Produtos\s*—\s*(\d{2})\/(\d{2})\/(\d{4})/);
    if (!d) throw new Error('data do boletim não encontrada (layout do site mudou?)');
    const data = `${d[3]}-${d[2]}-${d[1]}`;
    const re = new RegExp(`<a href="/cotacoes/([a-z0-9-]+)-${praca}/"[^>]*>([\\s\\S]*?)</a>`, 'g');
    const out = {};
    for (const [, produto, card] of html.matchAll(re)) {
      const spans = [...card.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((m) => limpa(m[1]));
      const iPreco = spans.findIndex((s) => /^R\$\s*[\d.,]+$/.test(s));
      const preco = spans[iPreco];
      if (!preco || out[produto]) continue;
      const v = spans.find((s) => /^[▲▼]\s*[+-]?[\d.,]+%$/.test(s));
      out[produto] = {
        nome: spans[0],
        unidade: spans[iPreco + 1] || '',
        valor: num(preco.replace(/[^\d.,]/g, '')),
        variacaoPct: v ? num(v.replace(/[^\d.,-]/g, '')) : null,
        data,
        fonte: 'Fito App',
      };
    }
    if (!Object.keys(out).length) throw new Error('nenhuma cotação encontrada');
    return out;
  });
