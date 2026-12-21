// Importa um imóvel do site da Téssera (plataforma Kenlo) pelo código e gera
// imovel/dados/<CODIGO>.json + imovel/fotos/<CODIGO>/NN.jpg com marca d'água.
//
// Uso:  node imovel/importar/importar.mjs CA0183 [AP0456 ...]
//
// Informações que o site não tem (nome e dados do condomínio, corretor, lat/lng,
// destaques...) podem ser completadas em imovel/dados/extra/<CODIGO>.json, que é
// mesclado por cima do que vem do site.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { classificarFotos, AMBIENTES } from './ambientes.mjs';
import { gerarPlanta } from './planta.mjs';
import { buscarRegiao } from './regiao.mjs';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://www.tessera.imb.br';
const UA = 'Mozilla/5.0 (compatible; tessera-landing/1.0)';

export const TIPOS = {
  HOUSE: 'Casa', APARTMENT: 'Apartamento', CONDOMINIUM_HOUSE: 'Casa em condomínio', PENTHOUSE: 'Cobertura',
  FLAT: 'Flat', STUDIO: 'Studio', KITNET: 'Kitnet', LAND: 'Terreno', LOT: 'Terreno', COMMERCIAL_ROOM: 'Sala comercial',
  OFFICE: 'Sala comercial', STORE: 'Loja', SHED: 'Barracão', WAREHOUSE: 'Barracão', FARM: 'Fazenda', SMALL_FARM: 'Chácara',
  RANCH: 'Sítio', BUILDING: 'Prédio', SOBRADO: 'Sobrado', TOWNHOUSE: 'Sobrado',
  ROOM: 'Sala comercial', SMALLHOLDING: 'Sítio', BUSINESS: 'Loja', HALL: 'Salão comercial', POINT: 'Ponto comercial',
  CORPORATE_FLOOR: 'Andar corporativo', STUDIO_APARTMENT: 'Kitnet', OUTHOUSE: 'Galpão', TWO_STORY_HOUSE: 'Sobrado',
};
// grupos de tipo: definem rótulos de área, título e se cabe planta de cômodos
const RESIDENCIAL = /^(HOUSE|TWO_STORY_HOUSE|CONDOMINIUM_HOUSE|SOBRADO|TOWNHOUSE|APARTMENT|PENTHOUSE|FLAT|STUDIO|STUDIO_APARTMENT|KITNET)$/;
const CASA = /^(HOUSE|TWO_STORY_HOUSE|CONDOMINIUM_HOUSE|SOBRADO|TOWNHOUSE)$/;
const TERRENO = /^(LAND|LOT)$/;
const RURAL = /^(FARM|SMALL_FARM|SMALLHOLDING|RANCH)$/;
const UNIDADES = { ALQUEIRE_PAULISTA: 'alqueire', ALQUEIRE_MINEIRO: 'alqueire mineiro', HECTARE: 'ha', SQFT: 'm²', SQM: 'm²' };
const COMODIDADES = {
  BARBECUE_GRILL: 'Churrasqueira', SWIMMING_POOL: 'Piscina', SPORTS_COURT: 'Quadra poliesportiva', OFFICE: 'Escritório',
  FLOOR_PORCELAIN_TILES: 'Porcelanato', FLOOR_LAMINATE: 'Piso laminado', PET_FRIENDLY: 'Aceita pet', GYM: 'Academia',
  PLAYGROUND: 'Playground', PARTY_ROOM: 'Salão de festas', GOURMET_SPACE: 'Espaço gourmet', GOURMET_BALCONY: 'Varanda gourmet',
  BALCONY: 'Sacada', ELEVATOR: 'Elevador', CONCIERGE_24H: 'Portaria 24 horas', GATED_COMMUNITY: 'Condomínio fechado',
  AIR_CONDITIONING: 'Ar-condicionado', FURNISHED: 'Mobiliado', SEMI_FURNISHED: 'Semimobiliado', CLOSET: 'Closet',
  SERVICE_AREA: 'Área de serviço', LAUNDRY: 'Lavanderia', PANTRY: 'Despensa', GARDEN: 'Jardim', SAUNA: 'Sauna',
  TENNIS_COURT: 'Quadra de tênis', SECURITY_24H: 'Segurança 24 horas', ELECTRONIC_GATE: 'Portão eletrônico',
  ALARM_SYSTEM: 'Alarme', INTERCOM: 'Interfone', HEATING: 'Aquecimento', SOLAR_HEATING: 'Aquecimento solar',
  GAS_HEATING: 'Aquecimento a gás', FIREPLACE: 'Lareira', HOT_TUB: 'Hidromassagem', CABLE_TV: 'TV a cabo',
  BICYCLES_PLACE: 'Bicicletário', TOYS_PLACE: 'Brinquedoteca', GAME_ROOM: 'Salão de jogos', CINEMA: 'Cinema',
  COWORKING: 'Coworking', ELECTRIC_CAR_CHARGER: 'Carregador para carro elétrico', GENERATOR: 'Gerador',
  KITCHEN: 'Cozinha', AMERICAN_KITCHEN: 'Cozinha americana', PLANNED_KITCHEN: 'Cozinha planejada', BUILTIN_WARDROBE: 'Armários planejados',
};
// Itens que o site da Téssera manda sem tradução (Kenlo); os de controle interno ficam de fora
Object.assign(COMODIDADES, {
  INTERPHONE: 'Interfone', SEWER: 'Rede de esgoto', WATER: 'Água encanada', ELECTRIC_ENERGY: 'Energia elétrica',
  ELECTRIC_GENERATOR: 'Gerador de energia', FLOOR_CERAMIC_TILES: 'Piso cerâmico', ELECTRIC_GATE: 'Portão eletrônico',
  PAVING: 'Rua asfaltada', MEZZANINE: 'Mezanino', BREAKFAST_NOOK: 'Copa', LAUNDRY_ROOM_BR: 'Lavanderia',
  LAUNDRY_ROOM: 'Lavanderia', MAID_BATHROOM: 'Banheiro de serviço', VERANDA: 'Varanda', BACKYARD: 'Quintal',
  INCOME: 'Imóvel com renda', CABINET_BEDROOM: 'Armários nos quartos', CABINET_BATHROOM: 'Armários nos banheiros',
  CABINET_KITCHEN: 'Armários na cozinha', CABINET_LIVING_ROOM: 'Armários na sala', CABINET_LAUNDRY_ROOM: 'Armários na lavanderia',
  CABINET_CLOSET: 'Armários no closet', CABINET_HALLWAY: 'Armários no corredor', CABINET_HOME_THEATER: 'Armários no home theater',
  CABINET_OFFICE: 'Armários no escritório', CABINET_MAID_ROOM: 'Armários no quarto de serviço', SOCCER_FIELD: 'Campo de futebol',
  MAID_ROOM: 'Quarto de serviço', HALFBATH: 'Lavabo', WINECELLAR: 'Adega', CLOAKROOM: 'Rouparia', SOLARIUM: 'Solário',
  HYDROMASSAGE_BATHTUB: 'Banheira de hidromassagem', FLOOR_MARBLE: 'Piso de mármore', FLOOR_VINYL: 'Piso vinílico',
  FLOOR_WOODEN_CARPET: 'Carpete de madeira', FLOOR_WOOD: 'Piso de madeira', FLOOR_BOARD: 'Assoalho', FLOOR_GRANITE: 'Piso de granito',
  NO_CONDO: 'Sem condomínio', DOCK: 'Píer', ANNEX: 'Anexo', CARETAKER: 'Casa de caseiro', FRUIT_GROWING: 'Fruticultura',
  MAIN_HOUSE: 'Casa sede', INTERNAL_ROAD: 'Estradas internas', SHED: 'Galpão', ORCHARD: 'Pomar', LOCAL_RESERVATION: 'Reserva legal',
  ARTESIAN_WELL: 'Poço artesiano', GRANGE: 'Granja', HORSE_STALL: 'Baias', GRAINS: 'Lavoura de grãos', SETTLER_HOUSE: 'Casa de colono',
  PASTURE: 'Pastagem', LIVESTOCK: 'Pecuária', FENCE: 'Cercado', HOSE: 'Mangueira (curral)', MACHINERY_GARAGE: 'Garagem para máquinas',
  STABLE: 'Estábulo', MACHINERY: 'Maquinário', RIVER: 'Rio', LAKE: 'Lago', STOCKYARD: 'Curral', REFORESTATION: 'Reflorestamento',
  LANDING_STRIP: 'Pista de pouso', RETREAT: 'Retiro', SUGAR_CANE: 'Cana-de-açúcar', FISH_FARMING: 'Piscicultura',
  HORSE_BREEDING: 'Criação de cavalos', FISH_TANK: 'Tanque de peixes', WEIR: 'Represa', BARN: 'Paiol', COASTAL: 'Litoral',
  SEAFRONT: 'Frente para o mar', BEACH: 'Praia', SEA_VIEW: 'Vista para o mar',
});
// marcações internas do Kenlo e financiamento (fora do escopo da página)
const IGNORAR_COMODIDADES = new Set(['FEATURED', 'SUPER_FEATURED', 'EXCLUSIVE', 'EXCHANGE', 'ACCEPT_FINANCING']);

// comodidades que normalmente são do condomínio
const DO_CONDOMINIO = new Set(['SPORTS_COURT', 'GYM', 'PLAYGROUND', 'PARTY_ROOM', 'GOURMET_SPACE', 'ELEVATOR', 'CONCIERGE_24H',
  'SECURITY_24H', 'SAUNA', 'TENNIS_COURT', 'BICYCLES_PLACE', 'TOYS_PLACE', 'GAME_ROOM', 'CINEMA', 'COWORKING', 'GENERATOR']);

// Contato fixo em todas as páginas
export const CORRETOR = {
  nome: 'Gabriel Zulian', cargo: 'Corretor e angariador', imobiliaria: 'Téssera Negócios Imobiliários',
  creci: 'CRECI 8380J', telefone: '(43) 99987-7766', whatsapp: '5543999877766',
};

const lerJSON = (p, padrao) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return padrao; } };
const primeiro = v => (Array.isArray(v) ? v[0] : v);
const num = v => { const n = Number(primeiro(v)); return Number.isFinite(n) && n > 0 ? n : null; };
const titulo = s => s.toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

// Encontra o objeto JSON do imóvel embutido na página (estado do Marko/Kenlo).
export function extrairObjeto(html, codigo) {
  const i = html.indexOf(`"property_reference":"${codigo}"`);
  if (i < 0) return null;
  const fecha = j => {
    let d = 0, str = false, esc = false;
    for (let k = j; k < html.length; k++) {
      const c = html[k];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true; else if (c === '{') d++; else if (c === '}' && --d === 0) return k;
    }
    return -1;
  };
  for (let j = html.lastIndexOf('{', i); j >= 0; j = html.lastIndexOf('{', j - 1)) {
    const e = fecha(j);
    if (e > i) { try { const o = JSON.parse(html.slice(j, e + 1)); if (o.property_reference) return o; } catch { /* continua subindo */ } }
  }
  return null;
}

function separarDescricao(txt) {
  const linhas = txt.replace(/\r/g, '').split('\n').map(l => l.trim());
  const descricao = [], aviso = [];
  for (const l of linhas) {
    if (!l) { if (descricao.at(-1) !== '') descricao.push(''); continue; }
    if (/^\*+/.test(l) || /entre em contato|agende (já )?sua visita|^valor de venda:/i.test(l)) {
      if (!/^valor de venda:/i.test(l)) aviso.push(l.replace(/^\*+|\*+$/g, '').trim());
      continue;
    }
    descricao.push(l);
  }
  // junta linhas em blocos: parágrafos e listas ("- item")
  const blocos = [];
  for (const l of descricao) {
    if (!l) continue;
    if (/^[-•·]\s*/.test(l)) {
      const item = l.replace(/^[-•·]\s*/, '').replace(/\s+/g, ' ');
      if (Array.isArray(blocos.at(-1))) blocos.at(-1).push(item); else blocos.push([item]);
    } else blocos.push(l.replace(/\s+/g, ' '));
  }
  return { blocos, aviso };
}

// "Excelente casa em condomínio fechado!! - Golden Park 2 - LONDRINA/PR" → "Golden Park 2"
// Nome de condomínio/empreendimento: só aceita o que parece mesmo um nome (e não cidade, UF,
// bairro, rua ou frase de anúncio). Devolve o nome limpo ou null.
const PALAVRA_EMPREEND = /^(condom[ií]nio|cond\.|residencial|edif[ií]cio|ed\.|galeria|torre|conjunto|loteamento|villag[ei]o|vila\s+\S+\s+(residence|park))\b/i;
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no']);
function capitalizar(t) {
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().split(' ').map((w, i) => i && MINUSCULAS.has(w) ? w : w.split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('-')).join(' ');
}
export function limparNomeCondominio(n, { bairro, cidade } = {}) {
  if (!n) return null;
  let t = String(n).split(/[\r\n|]/)[0].split(/\s+(?:em|EM|-|–)\s+/)[0].replace(/[.,;:!]+$/, '').replace(/\s+/g, ' ').trim();
  const norm = x => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const T = norm(t);
  if (t.length < 4 || t.length > 45) return null;
  if (/R\$|\d+\s*m²|\b(venda|vende|aluguel|alugar|loca[cç][aã]o|oportunidade|excelente|investidor|imperd[ií]vel|alto padr[aã]o|im[oó]vel|dormit[oó]rios?|quartos?|su[ií]tes?)\b/i.test(t)) return null;
  if (/^(rua|r\.\s|av\.?\s|avenida|rodovia|estrada|travessa|alameda)\b/i.test(t + ' ')) return null;
  if (/^(condom[ií]nio|residencial|edif[ií]cio|cond\.|ed\.|galeria|conjunto)$/i.test(t)) return null;
  if (/\b(alqueires?|hectares?|munic[ií]pio|estado|mato grosso|s[aã]o paulo|santa catarina|incluso|inclu[ií]do|terras)\b|^\d/i.test(t)) return null;
  if (/[a-zà-ú]\d|\d[a-zà-ú]/i.test(t.replace(/\s\d+$/, ''))) return null; // erros de digitação ("Barreirã0")
  if (/^(bairro|gleba|jardim|jd\.?|vila|parque|zona|regi[aã]o)\b/i.test(t) && !PALAVRA_EMPREEND.test(t)) return null;
  if (/\b(PR|SP|SC|MS|paran[aá])\b$|^(pr|paran[aá])$|-pr$|,\s*pr$/i.test(t)) return null;
  if (/^condom[ií]nio\s+(fechado|horizontal|vertical|clube|\S{1,2})$/i.test(t)) return null;
  if ([bairro, cidade, 'centro', 'zona rural'].some(x => x && (T === norm(x) || T === norm(`jardim ${x}`)))) return null;
  if (cidade && T.includes(norm(cidade)) && !PALAVRA_EMPREEND.test(t)) return null;
  return capitalizar(t);
}

function nomeCondominio(txt, onde) {
  const linha = txt.split(/\r?\n/)[0] || '';
  for (const p of linha.split(/\s+-\s+/).slice(1)) { const n = limparNomeCondominio(p, onde); if (n && PALAVRA_EMPREEND.test(n)) return n; }
  const m = txt.match(/(?:Condom[ií]nio|Residencial|Edif[ií]cio|Cond\.|Ed\.)[ \t]+(?:[A-ZÀ-Ú0-9][\wÀ-ú'.]*[ \t]?){1,5}/);
  return m ? limparNomeCondominio(m[0], onde) : null;
}

function valorNoTexto(txt, rotulo) {
  const m = txt.match(new RegExp(`${rotulo}[^\\dR\\n]{0,20}R\\$\\s*([\\d.]+(?:,\\d{2})?)`, 'i'));
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null;
}

// "Casa com 3 suítes no Golden Park 2" em vez do título de SEO do site
function tituloLimpo({ tipo, quartos, suites, condominio, bairro, cidade, area, unidade }) {
  const q = suites && suites === quartos ? `${suites} ${suites === 1 ? 'suíte' : 'suítes'}`
    : quartos ? `${quartos} ${quartos === 1 ? 'quarto' : 'quartos'}${suites ? `, ${suites} ${suites === 1 ? 'suíte' : 'suítes'}` : ''}` : '';
  const fmt = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const un = unidade === 'alqueire' && area !== 1 ? 'alqueires' : unidade;
  const medida = !q && area ? ` de ${fmt(area)} ${un}` : '';
  const no = n => /^(vila|gleba|ch[aá]caras?|fazenda|col[oô]nia|regi[aã]o|quinta|granja|est[aâ]ncia|cidade|zona)\b/i.test(n) ? `na ${n}` : `no ${n}`;
  const onde = condominio ? `no ${condominio}` : !bairro || (/zona rural|^centro$/i.test(bairro) || bairro === cidade) && cidade ? (/^centro$/i.test(bairro || '') ? `no Centro de ${cidade}` : `em ${cidade}`) : no(bairro);
  return `${tipo}${q ? ` com ${q}` : medida} ${onde}`;
}

// valor no título do anúncio ("... por R$ 1.350.000,00 ..."), para quando o campo de preço vem zerado
// nome do empreendimento em títulos personalizados ("Apartamento à Venda – R.F. Home - Complexo ...");
// títulos automáticos do site ("... por R$ ... - Bairro - Cidade/UF") são ignorados
function empreendimentoNoTitulo(t, onde) {
  if (!t || /R\$/.test(t)) return null;
  const partes = t.split(/\s+[–—-]\s+/).map(x => x.trim()).filter(Boolean);
  if (partes.length < 2 || !/venda|aluguel|loca[çc][ãa]o|alugar/i.test(partes[0])) return null;
  for (const p of partes.slice(1)) { const n = limparNomeCondominio(p, onde); if (n) return n; }
  return null;
}

function precoNoTitulo(t) {
  const m = (t || '').match(/R\$\s*([\d.]+(?:,\d{2})?)/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) || null : null;
}

async function baixar(url) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA } });
      if (r.ok) return r;
      if (r.status === 404 || r.status === 410) throw Object.assign(new Error(`${r.status} em ${url}`), { saiu: true });
      if (t === 3) throw new Error(`HTTP ${r.status} em ${url}`);
    } catch (e) { if (t === 3 || e.saiu) throw e; }
    await new Promise(r => setTimeout(r, 1500 * t));
  }
}

async function marcaDagua(buf, codigo) {
  const img = sharp(buf).rotate();
  const { width: W, height: H } = await img.metadata();
  const lw = Math.round(W * 0.16);
  const logo = await sharp(path.join(RAIZ, 'assets/marca-branca.png')).resize({ width: lw })
    .ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, 215]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }])
    .png().toBuffer();
  const lh = (await sharp(logo).metadata()).height;
  const fs1 = Math.round(W * 0.016), m = Math.round(W * 0.022);
  const txt = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>
    <rect x="0" y="${H * 0.72}" width="${W}" height="${H * 0.28}" fill="url(#g)"/>
    <text x="${W - m}" y="${H - m}" text-anchor="end" font-family="Plus Jakarta Sans, DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${fs1}" fill="#fff" fill-opacity=".92">Cód. ${codigo}</text></svg>`);
  return img.composite([{ input: txt }, { input: logo, left: W - lw - m, top: H - m - fs1 - Math.round(fs1 * 0.6) - lh }])
    .jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}

// Lê o anúncio no site da Téssera e devolve o objeto do Kenlo
export async function lerAnuncio(codigo) {
  const r = await baixar(`${SITE}/imovel/${encodeURIComponent(codigo)}`);
  const o = extrairObjeto(await r.text(), codigo);
  if (!o) throw Object.assign(new Error(`Imóvel ${codigo} não encontrado no site (${r.url})`), { saiu: true });
  return { o, urlFinal: r.url };
}

const mesclar = (a, b) => {
  for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? mesclar(a[k], v) : v;
  return a;
};

// Monta os dados da página a partir do anúncio. `fotos` já vem pronta (baixadas ou remotas).
export function montarDados(o, codigo, urlFinal, fotos, extra = {}) {
  const desc = o.listing_description || '';
  const { blocos, aviso } = separarDescricao(desc);
  const fins = o.property_purposes || [];
  let venda = fins.includes('FOR_SALE') ? num(o.sale_price) : null;
  let locacao = fins.includes('FOR_RENT') ? num(o.rent_price) : null;
  if (!venda && !locacao && fins.length === 1) {
    const p = precoNoTitulo(o.title || o.website_title);
    if (fins[0] === 'FOR_SALE') venda = p; else locacao = p;
  }
  const pt = o.property_type || '';
  const tipo = TIPOS[pt] || titulo(pt || 'Imóvel');
  const casa = CASA.test(pt), terreno = TERRENO.test(pt), rural = RURAL.test(pt), residencial = RESIDENCIAL.test(pt);
  const unidade = UNIDADES[o.property_metreage] || 'm²';
  const vagasTexto = desc.match(/(\d+)\s*(?:vagas?|carros)/i);
  const amen = (o.amenities || []).filter(a => !/^(PICTURES|TAG_)/.test(a) && !IGNORAR_COMODIDADES.has(a));
  const onde = { bairro: o.neighborhood_display || o.neighborhood, cidade: o.city };
  const condNome = (/condom[ií]nio|residencial|edif[ií]cio/i.test(desc) ? nomeCondominio(desc, onde) : null)
    || empreendimentoNoTitulo(o.title, onde);
  const entrega = desc.match(/entrega\s+(?:prevista)?\s*(?:para|em|:)?\s*:?\s*((?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)?\s*(?:de\s*)?\d{4})/i);

  const medidas = {
    areaPrivativa: num(o.private_floor_area) || num(o.usable_floor_area) || num(o.area),
    areaTotal: num(o.gross_floor_area),
    unidade,
    rotuloArea: casa ? 'Área construída' : terreno ? 'Área do terreno' : rural ? 'Área total' : residencial ? 'Área privativa' : 'Área útil',
    rotuloAreaTotal: casa ? 'Área do terreno' : 'Área total',
    quartos: num(o.bedrooms) || 0,
    suites: num(o.suites) || 0,
    banheiros: num(o.bathrooms) || 0,
    vagas: num(o.garages) || (vagasTexto ? Number(vagasTexto[1]) : 0),
  };
  if (medidas.areaTotal && medidas.areaTotal === medidas.areaPrivativa) delete medidas.areaTotal;
  if (!medidas.areaPrivativa && medidas.areaTotal && !casa) { medidas.areaPrivativa = medidas.areaTotal; delete medidas.areaTotal; }
  const andar = desc.match(/(\d{1,2})\s*º?\s*andar/i);
  if (andar) medidas.andar = Number(andar[1]);
  const frente = desc.match(/(\d+(?:[.,]\d+)?)\s*m(?:etros|ts)?\.?\s*de\s*frente/i);
  if (frente) medidas.frente = Number(frente[1].replace(',', '.'));
  const fundo = desc.match(/(\d+(?:[.,]\d+)?)\s*m(?:etros|ts)?\.?\s*de\s*fundos?/i);
  if (fundo) medidas.fundo = Number(fundo[1].replace(',', '.'));

  const dados = {
    codigo,
    origem: urlFinal,
    finalidade: [venda && 'Venda', locacao && 'Locação'].filter(Boolean),
    tipo,
    titulo: tituloLimpo({ tipo, quartos: residencial ? num(o.bedrooms) : 0, suites: residencial ? num(o.suites) : 0, condominio: condNome,
      bairro: o.neighborhood_display || o.neighborhood, cidade: o.city, area: num(o.area) || num(o.gross_floor_area), unidade }),
    tituloSite: o.title || o.website_title,
    endereco: { bairro: o.neighborhood_display || o.neighborhood, cidade: o.city, uf: o.state },
    atualizadoEm: (o.updated_at || new Date().toISOString()).slice(0, 10),
    fontes: { imovel: 'Site Téssera' },
    valores: {
      venda, locacao,
      condominio: valorNoTexto(desc, 'condom[ií]nio'),
      iptuAnual: (v => v && (o.property_tax_payment === 'MONTHLY' && v < 2000 ? v * 12 : v))(valorNoTexto(desc, 'IPTU')),
      aceitaPermuta: /permuta/i.test(desc) && !/n[ãa]o aceita permuta/i.test(desc) || undefined,
    },
    medidas,
    descricao: blocos,
    avisoDescricao: aviso.join(' ').trim() || null,
    caracteristicas: {
      'Imóvel': [...new Set(amen.filter(a => !DO_CONDOMINIO.has(a)).map(a => COMODIDADES[a] || titulo(a)))],
      'Condomínio': [...new Set(amen.filter(a => DO_CONDOMINIO.has(a)).map(a => COMODIDADES[a] || titulo(a)))],
    },
    fotos,
    condominio: condNome ? { nome: condNome } : null,
    situacao: entrega ? `Entrega prevista: ${entrega[1].replace(/\s+/g, ' ').trim()}` : /pronto para morar/i.test(desc) ? 'Pronto para morar' : undefined,
    corretor: CORRETOR,
  };

  // complementos manuais (condomínio, valores, destaques, coordenadas...)
  delete extra.corretor; // o contato é sempre o mesmo
  delete extra.ambientes;
  mesclar(dados, extra);

  // planta ilustrativa a partir de área, cômodos e ambientes citados no anúncio
  // (só para imóveis residenciais com quartos; terrenos, rurais e comerciais não têm cômodos no anúncio)
  if (!dados.planta && residencial && dados.medidas.quartos > 0 && dados.medidas.unidade === 'm²')
    dados.planta = gerarPlanta({ ...dados.medidas, casa, amenities: amen, descricao: desc });
  return { dados, rural };
}

// Fotos direto do site (sem baixar): usadas pela sincronização diária de todos os imóveis
export function fotosRemotas(o) {
  return (o.photos || []).filter(p => (p.media_type || 'PHOTO') === 'PHOTO' && p.picture_full)
    .map((p, i) => ({ src: p.picture_full, legenda: p.picture_title || p.picture_description || `Foto ${i + 1}`, ambiente: 'Fotos' }));
}

// Importação completa: fotos baixadas com marca d'água gravada, separadas por ambiente
export async function importar(codigo) {
  codigo = codigo.toUpperCase().trim();
  console.log(`\n▶ ${codigo}`);
  const { o, urlFinal } = await lerAnuncio(codigo);

  // fotos
  const pastaFotos = path.join(RAIZ, 'fotos', codigo);
  fs.rmSync(pastaFotos, { recursive: true, force: true });
  fs.mkdirSync(pastaFotos, { recursive: true });
  const fotosSite = (o.photos || []).filter(p => (p.media_type || 'PHOTO') === 'PHOTO' && p.picture_full);
  const fotos = [];
  for (const [i, p] of fotosSite.entries()) {
    const nome = String(i + 1).padStart(2, '0') + '.jpg';
    try {
      const buf = Buffer.from(await (await baixar(p.picture_full)).arrayBuffer());
      fs.writeFileSync(path.join(pastaFotos, nome), await marcaDagua(buf, codigo));
      fotos.push({ src: `fotos/${codigo}/${nome}`, legenda: p.picture_title || p.picture_description || `Foto ${i + 1}` });
      process.stdout.write(`  foto ${i + 1}/${fotosSite.length}\r`);
    } catch (e) { console.warn(`  ⚠ foto ${i + 1}: ${e.message}`); }
  }
  console.log(`  ${fotos.length} fotos com marca d'água`);

  // ambiente de cada foto: dados/extra/<COD>.json → "ambientes" tem prioridade; senão, API do Claude
  const extra = lerJSON(path.join(RAIZ, 'dados', 'extra', `${codigo}.json`), {});
  let rotulos = {};
  if (extra.ambientes) {
    for (const [n, v] of Object.entries(extra.ambientes)) rotulos[Number(n)] = typeof v === 'string' ? { ambiente: v } : v;
  } else {
    const contexto = `${TIPOS[o.property_type] || 'imóvel'}, ${num(o.bedrooms) || 0} quartos sendo ${num(o.suites) || 0} suítes`;
    rotulos = await classificarFotos(fotos.map(f => path.join(RAIZ, f.src)), contexto) || {};
    if (Object.keys(rotulos).length) console.log(`  fotos classificadas por ambiente: ${Object.keys(rotulos).length}`);
  }
  fotos.forEach((f, i) => {
    const r = rotulos[i + 1];
    f.ambiente = r?.ambiente && AMBIENTES.includes(r.ambiente) ? r.ambiente : (r?.ambiente || 'Fotos');
    if (r?.legenda) f.legenda = r.legenda;
  });

  const { dados, rural } = montarDados(o, codigo, urlFinal, fotos, extra);
  dados.fotosComMarca = true;
  dados.importacaoCompleta = true;

  // região: pontos de interesse ao redor (OpenStreetMap)
  // imóveis rurais ficam longe do centro: a região medida a partir da cidade enganaria
  if (!dados.regiao && !rural) {
    try {
      dados.regiao = await buscarRegiao(dados.endereco, dados.condominio?.nome);
      if (dados.regiao) dados.fontes.regiao = 'OpenStreetMap';
    } catch (e) { console.warn(`  ⚠ região: ${e.message}`); }
  }

  fs.mkdirSync(path.join(RAIZ, 'dados'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'dados', `${codigo}.json`), JSON.stringify(dados, null, 2) + '\n');
  const v = dados.valores;
  console.log(`  ✔ dados/${codigo}.json (${dados.tipo}, ${dados.endereco.bairro}, ${v.venda ? 'venda R$ ' + v.venda : ''}${v.locacao ? ' locação R$ ' + v.locacao : ''})`);
  return dados;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const codigos = process.argv.slice(2).flatMap(a => a.split(/[\s,;]+/)).filter(Boolean);
  if (!codigos.length) { console.error('Uso: node imovel/importar/importar.mjs CA0183 [outros códigos]'); process.exit(1); }
  let erro = false;
  for (const c of codigos) { try { await importar(c); } catch (e) { erro = true; console.error(`✖ ${c}: ${e.message}`); } }
  process.exit(erro ? 1 : 0);
}
