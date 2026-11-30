import { pagina } from './layout.js';

const TZ = 'America/Sao_Paulo';
const brl = (v, d = 2) => (v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const pct = (v) => (v == null || isNaN(v) ? '' : `${v > 0 ? '+' : ''}${brl(v)}%`);
const seta = (v) => (v == null || isNaN(v) ? '' : v > 0 ? '▲' : v < 0 ? '▼' : '■');
const classe = (v) => (v > 0 ? 'sobe' : v < 0 ? 'desce' : '');
const dataCurta = (iso) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00-03:00` : iso).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' }) : '');

// Unidade sem o "· média PR" fixo do config: quando é média, a linha diz isso sozinha
const unidadeBase = (u) => u.replace(/\s*·\s*média\s+\w+$/i, '');

// Texto com os valores que formaram a média: até 4 valores distintos, senão a faixa mín–máx
const baseMedia = (f, casas) => {
  const v = f.valores?.length ? f.valores : [f.min, f.max];
  const fmt = (x) => x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  if (v.length <= 4) return `base: R$ ${v.map(fmt).join(' · ')}`;
  return `base: R$ ${fmt(v[0])} a ${fmt(v.at(-1))}`;
};

const linha = (i) => {
  const casas = i.valor >= 1000 ? 0 : 2;
  const f = i.faixa;
  const un = f ? `${unidadeBase(i.unidade)} · média ${f.uf}` : i.unidade;
  return `<div class="lr${f ? ' base' : ''}">
    <div><div class="lr-nome">${i.nome}</div><div class="lr-un">${un}${i.data ? ` · ${dataCurta(i.data)}` : ''}</div></div>
    <div class="lr-dir">
      <span class="lr-var ${classe(i.variacaoPct)}">${i.variacaoPct != null ? `${seta(i.variacaoPct)} ${pct(i.variacaoPct)}` : ''}</span>
      <span class="lr-num">R$ ${brl(i.valor, casas)}${f ? `<span class="lr-faixa">${baseMedia(f, casas)}</span>` : ''}</span>
    </div></div>`;
};

const grupo = (g) => `<div class="painel grupo">
  <div class="g-tit"><span>${g.titulo}</span><span>Variação · Preço</span></div>
  ${g.itens.map(linha).join('')}</div>`;

const CSS = `<style>
.conteudo{top:290px;bottom:auto}
.grupo{padding:4px 44px 6px;margin-top:20px}
.g-tit{display:flex;justify-content:space-between;padding:22px 0 6px;font-size:22px;letter-spacing:.12em;text-transform:uppercase;color:var(--t3);font-weight:700}
.lr{display:flex;justify-content:space-between;align-items:center;padding:15px 0;border-bottom:1.5px solid var(--linha)}
.lr:last-child{border-bottom:0}
.lr-nome{font-size:31px;font-weight:700}
.lr-un{font-size:21px;color:var(--t3);margin-top:3px;font-weight:500}
.lr-dir{display:flex;align-items:baseline;gap:20px}
.lr-var{font-size:23px;font-weight:600;min-width:140px;text-align:right}
.lr-faixa{position:absolute;right:0;top:100%;white-space:nowrap;font-size:20px;font-weight:600;color:var(--t3);letter-spacing:0;margin-top:2px}
.lr.base{padding-bottom:40px}
.lr-num{position:relative;font-size:40px;font-weight:800;color:var(--creme);letter-spacing:-.02em;min-width:250px;text-align:right}
.usd{display:flex;justify-content:space-between;align-items:center;padding:26px 44px;margin-top:30px;background:rgba(234,220,194,.10);border-color:rgba(234,220,194,.35)}
.usd-rot{font-size:23px;letter-spacing:.12em;text-transform:uppercase;color:var(--t3);font-weight:700}
.usd-var{font-size:26px;font-weight:700;margin-top:8px}
.usd-num{font-size:84px;font-weight:800;color:var(--creme);letter-spacing:-.03em}
.usd-num small{font-size:.42em}
</style>`;

export function montarResumo(d, cfg, { hoje = new Date(), demo = false } = {}) {
  const m = cfg.marca;
  const { dolar: usd, cotacoes } = d;
  const dataRef = hoje.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ').replace(',', ' ·');

  const preencher = (g) => ({
    titulo: g.titulo,
    itens: g.itens
      .filter((i) => cotacoes.valores[i.chave] != null)
      .map((i) => ({ ...i, valor: cotacoes.valores[i.chave], variacaoPct: cotacoes.variacoes?.[i.chave], data: cotacoes.datas?.[i.chave], faixa: cotacoes.faixas?.[i.chave] })),
  });
  const grupos = [cfg.cotacoes.graos, cfg.cotacoes.pecuaria].map(preencher).filter((g) => g.itens.length);  // Se todas as linhas do grupo são média do estado, o título diz "Paraná" em vez de "Londrina"
  for (const g of grupos) if (g.itens.length && g.itens.every((i) => i.faixa)) g.titulo = g.titulo.replace('Londrina', 'Paraná');


  // Deixa claro de quando é a cotação (fim de semana e madrugada mostram o último fechamento)
  // data do boletim = a data que a maioria dos itens tem (um item isolado de outra fonte não muda o rótulo)
  const contagem = Object.values(cotacoes.datas || {}).reduce((a, d) => ((a[d] = (a[d] || 0) + 1), a), {});
  const ultima = Object.keys(contagem).sort((a, b) => contagem[b] - contagem[a] || b.localeCompare(a))[0];
  const hojeISO = hoje.toLocaleDateString('sv-SE', { timeZone: TZ });
  const nomeDia = ultima ? new Date(`${ultima}T12:00:00-03:00`).toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long' }).replace('-feira', '') : '';
  const legendaBoletim = !ultima ? '' : ultima === hojeISO ? `Agro: boletim de hoje, ${dataCurta(ultima)}`
    : `Agro: último boletim de ${nomeDia}, ${dataCurta(ultima)}`;

  const corpo = `${CSS}
    <span class="tag">Resumo do dia</span>
    <h1 class="m">Dólar e agro hoje</h1>
    <div class="sub" style="font-size:30px;margin-top:14px">${legendaBoletim}</div>
    ${usd ? `<div class="painel usd">
      <div><div class="usd-rot">Dólar comercial${usd.fonte.includes('Google') ? ` · ${new Date(usd.atualizadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·')}` : usd.fonte.includes('PTAX') ? ` · PTAX ${usd.boletim ? usd.boletim + ' ' : ''}${dataCurta(usd.atualizadoEm)}` : ''}</div>
        <div class="usd-var ${classe(usd.variacaoPct)}">${seta(usd.variacaoPct)} ${pct(usd.variacaoPct)} no dia</div></div>
      <div class="usd-num"><small>R$ </small>${brl(usd.venda, 3)}</div></div>` : ''}
    ${grupos.map(grupo).join('')}`;

  const fontes = [usd && usd.fonte.split(' ·')[0].replace('Banco Central', 'BCB').replace('Google Finance', 'Google'), cotacoes.fonte].filter(Boolean).join(' · ');
  return pagina({ marca: m, demo, slug: 'resumo', ref: dataRef, marcaDagua: false, corpo,
    rodape: `<span>Fontes: ${fontes}</span><span>${m.instagram}</span>` });
}
