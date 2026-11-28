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
export const dolar = () =>
  tentar('Dólar comercial', async () => {
    try {
      const serie = await get('https://economia.awesomeapi.com.br/json/daily/USD-BRL/30');
      const hoje = serie[0];
      return {
        compra: +hoje.bid,
        venda: +hoje.ask,
        maxima: +hoje.high,
        minima: +hoje.low,
        variacaoPct: +hoje.pctChange,
        historico: serie.map((d) => +d.bid).reverse(),
        atualizadoEm: new Date(+hoje.timestamp * 1000).toISOString(),
        fonte: 'AwesomeAPI · cotação comercial',
      };
    } catch {
      const s = await get('https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/20?formato=json');
      const hist = s.map((d) => Number(d.valor)); // BCB usa ponto decimal
      const [a, b] = hist.slice(-2);
      return {
        compra: b, venda: b, maxima: null, minima: null,
        variacaoPct: ((b - a) / a) * 100,
        historico: hist,
        atualizadoEm: dataBCB(s.at(-1).data),
        fonte: 'Banco Central · PTAX venda',
      };
    }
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
        variacaoPct: v ? (v[1] === '▼' ? -1 : 1) * num(v[2]) : null,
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
      if (it.praca === 'media') {
        const ult = [...porPraca.values()].map((l) => l.data).sort().at(-1);
        const dia = [...porPraca.values()].filter((l) => l.data === ult);
        const media = (k) => dia.reduce((s, l) => s + (l[k] ?? 0), 0) / dia.length;
        return { valor: media('valor'), variacaoPct: media('variacaoPct'), data: ult, praca: `média ${(it.uf || 'pr').toUpperCase()} (${dia.length} praças)` };
      }
      const alvo = porPraca.get(it.praca || 'Londrina (PR)');
      if (!alvo) throw new Error(`praça ${it.praca || 'Londrina (PR)'} não encontrada`);
      return alvo;
    });
    if (r) out[it.chave] = r;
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
