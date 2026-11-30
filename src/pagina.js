// Landing page "Cotações Téssera": gerada todo dia junto com o story (saida/site/index.html).
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TZ = 'America/Sao_Paulo';
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const brl = (v, d = 2) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const pct = (v) => (v == null || isNaN(v) ? '—' : `${v > 0 ? '+' : ''}${brl(v)}%`);
const seta = (v) => (v == null || isNaN(v) ? '' : v > 0 ? '▲' : v < 0 ? '▼' : '■');
const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const dia = (iso, o = { day: '2-digit', month: '2-digit' }) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00-03:00` : iso).toLocaleDateString('pt-BR', { timeZone: TZ, ...o }) : '';

// Texto com os valores que formaram a média: até 4 valores distintos, senão a faixa mín–máx
const baseMedia = (f, casas) => {
  const v = f.valores?.length ? f.valores : [f.min, f.max];
  const fmt = (x) => x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  if (v.length <= 4) return `base: R$ ${v.map(fmt).join(' · ')}`;
  return `base: R$ ${fmt(v[0])} a ${fmt(v.at(-1))}`;
};

function linha(i) {
  const casas = i.valor >= 1000 ? 0 : 2;
  const f = i.faixa;
  const un = f ? `${i.unidade.replace(/\s*·\s*média\s+\w+$/i, '')} · média ${f.uf}` : i.unidade;
  return `<tr>
    <td><b>${esc(i.nome)}</b><span class="un">${esc(un)}</span></td>
    <td class="num ${cls(i.variacaoPct)}">${i.variacaoPct != null ? `${seta(i.variacaoPct)} ${pct(i.variacaoPct)}` : '—'}</td>
    <td class="num preco">R$ ${brl(i.valor, casas)}${f ? `<span class="faixa">${esc(baseMedia(f, casas))}</span>` : ''}</td>
    <td class="num data">${dia(i.data)}</td></tr>`;
}

const tabela = (g) => `<div class="quadro">
  <h3>${esc(g.titulo)}</h3>
  <div class="scroll"><table>
    <thead><tr><th>Produto</th><th class="num">Variação</th><th class="num">Preço</th><th class="num data">Data</th></tr></thead>
    <tbody>${g.itens.map(linha).join('')}</tbody>
  </table></div></div>`;

export function montarPagina({ dados, cfg, hoje, historico, arquivos }) {
  const m = cfg.marca;
  const { dolar: usd, cotacoes: c } = dados;
  const logo = fs.readFileSync(path.join(RAIZ, 'assets/logo.png')).toString('base64');
  const grupos = [cfg.cotacoes.graos, cfg.cotacoes.pecuaria].map((g) => ({
    titulo: g.titulo,
    itens: g.itens.filter((i) => c.valores[i.chave] != null)
      .map((i) => ({ ...i, valor: c.valores[i.chave], variacaoPct: c.variacoes?.[i.chave], data: c.datas?.[i.chave], faixa: c.faixas?.[i.chave] })),
  }));
  // Se todas as linhas do grupo são média do estado, o título diz "Paraná" em vez de "Londrina"
  for (const g of grupos) if (g.itens.length && g.itens.every((i) => i.faixa)) g.titulo = g.titulo.replace('Londrina', 'Paraná');
  const extras = (c.extras || []).filter((e) => e.valor != null);
  const hojeTxt = hoje.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hojeISO = hoje.toLocaleDateString('sv-SE', { timeZone: TZ });
  const contagem = Object.values(c.datas || {}).reduce((a, d) => ((a[d] = (a[d] || 0) + 1), a), {});
  const dataBoletim = Object.keys(contagem).sort((a, b) => contagem[b] - contagem[a] || b.localeCompare(a))[0];
  const legendaAgro = !dataBoletim ? '' : dataBoletim === hojeISO ? `agro: boletim de hoje, ${dia(dataBoletim)}`
    : `agro: último boletim de ${esc(new Date(`${dataBoletim}T12:00:00-03:00`).toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long' }).replace('-feira', ''))}, ${dia(dataBoletim)}`;

  // Histórico: últimos 15 dias salvos
  const colunas = [['dolar', 'Dólar'], ...grupos.flatMap((g) => g.itens.map((i) => [i.chave, i.nome]))];
  const dias = Object.keys(historico).sort().reverse().slice(0, 15);
  const hist = dias.length
    ? `<div class="scroll"><table class="hist">
        <thead><tr><th>Data</th>${colunas.map(([, n]) => `<th class="num">${esc(n)}</th>`).join('')}</tr></thead>
        <tbody>${dias.map((d) => `<tr><td>${dia(d)}</td>${colunas.map(([k]) => `<td class="num">${historico[d][k] != null ? brl(historico[d][k], k === 'dolar' ? 3 : 2) : '—'}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`
    : '';

  const serieDolar = JSON.stringify((usd?.historico || []).map(Number));

  return `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>Cotações Téssera Londrina</title>
<meta name="description" content="Dólar e cotações do agro em Londrina (PR), atualizados todo dia às 06:00 pela Téssera Negócios Imobiliários.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
/* VOICE work: boletim de mercado para clientes e equipe
   IDEA a "pedra" de cotações da cooperativa de Londrina, com a marca Téssera
   PICTURE o quadro de preços do dia ao lado do gráfico de 20 dias do dólar
   COLOUR verde Téssera #0f3528 em faixas, creme #eadcc2 nos valores, fundo branco; à noite, verde profundo
   TYPE Plus Jakarta Sans 800 títulos e números + 400 texto
   LAYOUT faixa verde com título e dólar; abaixo quadro 7/12 + gráfico 5/12; no celular tudo empilhado */
:root{color-scheme:light dark;
  --verde:#0f3528;--verde2:#164536;--creme:#eadcc2;
  --bg:light-dark(#ffffff,#0a2219);--ink:light-dark(#10231b,#eef3ef);--sub:light-dark(#5b6b63,#a9b9b0);
  --linha:light-dark(#e3e8e5,#21402f);--card:light-dark(#f6f4ef,#0f2c21);--preco:light-dark(#0f3528,#eadcc2);
  --up:light-dark(#1d7a3e,#9fdcae);--down:light-dark(#b4432b,#f2a58f)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 'Plus Jakarta Sans','Inter',system-ui,sans-serif;overflow-x:clip}
a{color:inherit}
.band{padding-block:clamp(28px,4vw,56px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1240px;margin:0 auto}
.topo{background:var(--verde);color:#fff;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 22px)}
nav{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
nav img{height:58px;display:block}
nav ul{display:flex;gap:22px;list-style:none;margin:0;padding:0;flex-wrap:wrap;font-weight:600;font-size:15px}
nav a{text-decoration:none;opacity:.85}nav a:hover{opacity:1;text-decoration:underline}
.hero{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:32px;align-items:end;margin-top:44px}
h1{font-size:clamp(34px,5vw,52px);line-height:1.05;letter-spacing:-.02em;margin:0;font-weight:800}
.hero p{color:#c9d6cf;margin:14px 0 0;font-size:17px}
.usd{background:var(--verde2);border:1px solid #2c5a47;border-radius:20px;padding:22px 26px}
.usd small{display:block;color:#b9cbc1;font-weight:600;font-size:14px}
.usd .v{font-size:clamp(44px,6vw,64px);font-weight:800;color:var(--creme);letter-spacing:-.03em;line-height:1.1;white-space:nowrap}
.usd .v span{font-size:.45em;margin-right:6px}
.usd .d{font-weight:700;font-size:15px}.usd .d.up{color:#9fdcae}.usd .d.down{color:#f2a58f}
.grade{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:28px;align-items:start}
h2{font-size:28px;letter-spacing:-.02em;margin:0 0 6px;line-height:1.15}
.lead{color:var(--sub);margin:0 0 22px}
.quadro{border:1px solid var(--linha);border-radius:18px;padding:6px 20px 10px;margin-bottom:18px}
.quadro h3{font-size:15px;margin:14px 0 4px;color:var(--sub);font-weight:700}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse}
th{font-size:13px;color:var(--sub);font-weight:600;text-align:left;padding:8px 8px 8px 0;border-bottom:1px solid var(--linha)}
td{padding:13px 8px 13px 0;border-bottom:1px solid var(--linha);vertical-align:middle}
tbody tr:last-child td{border-bottom:0}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.un{display:block;color:var(--sub);font-size:13px}
.preco{font-weight:800;font-size:20px;color:var(--preco)}
.data{color:var(--sub);font-size:14px}
.faixa{display:block;font-size:13px;font-weight:600;color:var(--sub)}
.up{color:var(--up)}.down{color:var(--down)}.flat{color:var(--sub)}
.grafico{background:var(--card);border-radius:18px;padding:20px 20px 14px;position:sticky;top:16px}
.grafico h3{margin:0;font-size:18px}.grafico p{margin:2px 0 8px;color:var(--sub);font-size:14px}
.fig{position:relative;height:280px}.fig svg{position:absolute;inset:0;width:100%;height:100%}
svg text{font:13px 'Plus Jakarta Sans',sans-serif;fill:var(--sub);paint-order:stroke;stroke:var(--card);stroke-width:4px}
.extras{display:grid;grid-template-columns:repeat(auto-fit,minmax(13em,1fr));gap:14px}
.extra{background:var(--card);border-radius:16px;padding:16px 18px}
.extra b{display:block}.extra .un{margin-bottom:6px}
.extra .p{font-size:22px;font-weight:800;color:var(--preco);white-space:nowrap}
.story{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:36px;align-items:center}
.story a:has(img){display:block}.story img{width:100%;border-radius:18px;display:block;box-shadow:0 10px 30px rgb(0 0 0/.18)}
.btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:18px}
.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:999px;font-weight:700;text-decoration:none;border:1.5px solid var(--verde)}
.btn.cheio{background:var(--verde);color:#fff}
.btn:not(.cheio){color:var(--preco);border-color:currentColor}
.hist td,.hist th{font-size:14px;padding-right:14px}
.vazio{color:var(--sub);background:var(--card);border-radius:14px;padding:16px 18px;margin:0}
footer{background:var(--verde);color:#dfe8e3}
.rod{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:end}
footer .tel{white-space:nowrap;font-size:26px;font-weight:800;color:var(--creme);text-decoration:none}
footer small{display:block;color:#9fb5a9;margin-top:14px;font-size:13px}
@media(max-width:860px){.hero,.grade,.rod{grid-template-columns:minmax(0,1fr)}.grafico{position:static}}
@media(max-width:600px){.story{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center}.story .btns{justify-content:center}.story img{width:min(320px,86vw)}nav ul{gap:14px;font-size:14px}nav img{height:46px}
  th,td{padding-right:6px}.preco{font-size:17px}.data{display:none}}
</style></head>
<body>
<header class="band topo"><div class="wrap">
  <nav><img src="data:image/png;base64,${logo}" alt="Téssera Negócios Imobiliários">
    <ul><li><a href="#story">Story do dia</a></li><li><a href="#cotacoes">Cotações</a></li><li><a href="#historico">Histórico</a></li><li><a href="#contato">Contato</a></li></ul></nav>
  <div class="hero">
    <div><h1>Cotações de hoje em Londrina</h1>
      <p>${esc(hojeTxt[0].toUpperCase() + hojeTxt.slice(1))} · ${legendaAgro} · atualizado das 07:00 às 12:50, a cada 2 min</p></div>
    ${usd ? `<div class="usd"><small>Dólar comercial${usd.fonte.includes('Google') ? ` · ${new Date(usd.atualizadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·')}` : usd.fonte.includes('PTAX') ? ` · PTAX ${usd.boletim ? usd.boletim + ' ' : ''}${dia(usd.atualizadoEm)}` : ''}</small>
      <div class="v"><span>R$</span>${brl(usd.venda, 3)}</div>
      <div class="d ${cls(usd.variacaoPct)}">${seta(usd.variacaoPct)} ${pct(usd.variacaoPct)} no dia</div></div>` : ''}
  </div>
</div></header>

<main>
<section class="band" id="story" style="background:var(--card)"><div class="wrap story">
  <a href="${esc(arquivos.storyJpg)}"><img src="${esc(arquivos.storyJpg)}" alt="Story do resumo do dia: dólar e cotações do agro em Londrina"></a>
  <div><h2>Story do dia</h2>
    <p class="lead" style="max-width:52ch">Pronto para postar nos Stories do @tesseraimob ou enviar no WhatsApp. No celular, <b>toque e segure a imagem</b> e escolha <b>Salvar</b>, ou use o botão abaixo.</p>
    <div class="btns"><a class="btn cheio" href="${esc(arquivos.storyJpg)}" download>Salvar story</a>
      <a class="btn" href="${esc(arquivos.storyPng)}" download>PNG</a>
      <a class="btn" href="${esc(arquivos.csv)}" download>Histórico em planilha (CSV)</a>
      <a class="btn" href="${esc(arquivos.json)}" download>Dados do dia (JSON)</a></div></div>
</div></section>

<section class="band" id="cotacoes"><div class="wrap grade">
  <div><h2>Quadro de preços</h2><p class="lead">Mercado físico na praça de Londrina (PR). Grãos em saca de 60 kg; pecuária em arroba.</p>
    ${grupos.filter((g) => g.itens.length).map(tabela).join('')}</div>
  <aside class="grafico"><h3>Dólar nos últimos ${(usd?.historico || []).length} pregões</h3>
    <p>${esc(usd?.fonte?.includes('Google') ? 'Fechamento diário, Google Finance' : 'PTAX de venda, Banco Central')}</p><div class="fig" id="fig"></div></aside>
</div></section>

${extras.length ? `<section class="band" style="padding-top:0"><div class="wrap">
  <h2>Outras cotações da praça</h2><p class="lead">Também publicadas para Londrina pelo boletim DERAL-PR.</p>
  <div class="extras">${extras.map((e) => `<div class="extra"><b>${esc(e.nome)}</b><span class="un">${esc(e.unidade)} · ${dia(e.data)}</span>
    <div class="p">R$ ${brl(e.valor)}</div><span class="${cls(e.variacaoPct)}">${seta(e.variacaoPct)} ${pct(e.variacaoPct)}</span></div>`).join('')}</div>
</div></section>` : ''}



<section class="band" id="historico"><div class="wrap">
  <h2>Histórico</h2><p class="lead">Valores registrados a cada boletim. A tabela cresce um dia por vez.</p>
  ${dias.length > 1 ? hist : `${hist}<p class="vazio" style="margin-top:14px">O registro começou agora: a partir de amanhã os dias aparecem aqui lado a lado.</p>`}
</div></section>
</main>

<footer class="band" id="contato"><div class="wrap rod">
  <div><h2 style="color:#fff">Procurando imóvel em Londrina?</h2>
    <p style="margin:0 0 10px">Agende sua visita com a Téssera.</p>
    <a class="tel" href="https://wa.me/55${esc(m.telefone.replace(/\D/g, ''))}">${esc(m.telefone)}</a>
    <div style="margin-top:6px;font-weight:600">${esc(m.instagram)}</div></div>
  <div><small>Fontes: Fito App (boletim DERAL-PR/Integrada), Agrolink, Google Finance e Banco Central. Preços de referência do mercado físico; confirme com o comprador antes de negociar.</small>
    <small>Téssera Negócios Imobiliários · ${esc(m.creci)} · ${esc(m.cidade)}</small></div>
</div></footer>

<script>{
const serie = ${serieDolar};
const s = document.getElementById('fig');
const fmt = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const draw = () => {
  if (serie.length < 2) { s.innerHTML = '<p style="color:var(--sub)">Sem histórico do dólar disponível.</p>'; return; }
  const W = s.clientWidth, H = s.clientHeight, ml = 8, mr = 70, mt = 18, mb = 26;
  const min = Math.min(...serie), max = Math.max(...serie), pad = (max - min) * 0.12 || 0.01;
  const lo = min - pad, hi = max + pad;
  const x = (i) => ml + (i / (serie.length - 1)) * (W - ml - mr);
  const y = (v) => mt + (1 - (v - lo) / (hi - lo)) * (H - mt - mb);
  const d = serie.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const iMax = serie.indexOf(max), iMin = serie.indexOf(min), u = serie.length - 1;
  const grid = [lo + (hi - lo) * 0.25, lo + (hi - lo) * 0.75].filter((g) => Math.abs(y(g) - y(serie[u])) > 18).map((g) =>
    '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="var(--linha)"/><text x="' + (W - mr + 8) + '" y="' + (y(g) + 4) + '">' + fmt(g) + '</text>').join('');
  s.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + grid +
    '<path d="' + d + ' L' + x(u) + ' ' + (H - mb) + ' L' + ml + ' ' + (H - mb) + 'Z" fill="var(--preco)" opacity=".10"/>' +
    '<path d="' + d + '" fill="none" stroke="var(--preco)" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="' + x(u) + '" cy="' + y(serie[u]) + '" r="6" fill="var(--preco)"/>' +
    '<text x="' + (x(u) + 10) + '" y="' + (y(serie[u]) + 5) + '" style="font-weight:800;fill:var(--ink)">' + fmt(serie[u]) + '</text>' +
    (iMax !== u ? '<text x="' + x(iMax) + '" y="' + (y(max) - 10) + '" text-anchor="middle">máx ' + fmt(max) + '</text>' : '') +
    (iMin !== u ? '<text x="' + x(iMin) + '" y="' + (y(min) + 20) + '" text-anchor="middle">mín ' + fmt(min) + '</text>' : '') +
    '<text x="' + ml + '" y="' + (H - 6) + '">há ' + u + ' pregões</text><text x="' + (W - mr) + '" y="' + (H - 6) + '" text-anchor="end">último</text></svg>';
};
const ro = new ResizeObserver(draw); ro.observe(s);
}</script>
</body></html>`;
}
