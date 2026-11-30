#!/usr/bin/env node
// Gera o story "Resumo do dia" (dólar + agro).
// Uso: node src/gerar.js [--demo] [--data AAAA-MM-DD]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { dolar, agrolink, fito } from './fontes.js';
import { montarResumo } from './resumo.js';
import { montarPagina } from './pagina.js';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] ?? true : null; };
const demo = !!arg('--demo');
const hoje = arg('--data') ? new Date(`${arg('--data')}T07:00:00-03:00`) : new Date();
const P = (...p) => path.join(RAIZ, ...p);
const ler = (p, padrao = {}) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : padrao);
const salvar = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2));
const cfg = ler(P('config.json'));

const DOLAR_EXEMPLO = { compra: 5.437, venda: 5.438, variacaoPct: 0.42, historico: [5.61,5.58,5.64,5.66,5.62,5.59,5.55,5.57,5.6,5.63,5.65,5.61,5.58,5.54,5.5,5.47,5.49,5.45,5.42,5.438], fonte: 'AwesomeAPI · cotação comercial', atualizadoEm: new Date().toISOString() };

async function obterDolar() {
  if (demo) return DOLAR_EXEMPLO;
  const cache = ler(P('dados/cache-dolar.json'), null);
  const novo = await dolar();
  if (novo) { salvar(P('dados/cache-dolar.json'), novo); return novo; }
  if (cache) console.warn('  ↺ usando último dólar salvo');
  return cache;
}

// Cotações, por item: a mais recente entre Fito App e Agrolink (empate: Fito) → valor manual (dados/cotacoes.json).
// Se uma fonte cair, vale o último valor salvo dela (dados/cache-*.json).
// Junta o cache com a consulta nova sem nunca trocar uma cotação por outra mais antiga
// (o Agrolink às vezes serve uma versão antiga da página).
function maisNovo(cache = {}, novo = {}) {
  const out = { ...cache };
  for (const [k, v] of Object.entries(novo || {})) if (!out[k] || !out[k].data || (v.data && v.data >= out[k].data)) out[k] = v;
  return out;
}

async function obterCotacoes() {
  const itens = [...cfg.cotacoes.graos.itens, ...cfg.cotacoes.pecuaria.itens];
  const manual = ler(P('dados/cotacoes.json'), { valores: {} });
  let fitoDados = {}, agroDados = {};
  if (demo) {
    const ex = { soja: 140, milho: 55, trigo: 80, 'boi-gordo': 400, 'vaca-corte': 360 };
    fitoDados = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, { valor: v, variacaoPct: 0.5, data: '2026-11-27', fonte: 'Fito App' }]));
    fitoDados.cafe = { nome: 'Café Beneficiado Tipo 6', unidade: 'R$/sc 60kg', valor: 1380, variacaoPct: -0.06, data: '2026-11-27' };
    agroDados = { novilha: { valor: 386, variacaoPct: 0.5, data: '2026-11-27', media: true, min: 375, max: 395, n: 21, uf: 'PR', valores: [375, 385, 390, 395] } };
  } else {
    fitoDados = maisNovo(ler(P('dados/cache-fito.json')), await fito(cfg.cotacoes.fitoPraca));
    salvar(P('dados/cache-fito.json'), fitoDados);
    // Consulta o Agrolink para todos os itens: vale a cotação com a data mais recente entre as duas fontes
    agroDados = maisNovo(ler(P('dados/cache-agro.json')), await agrolink(itens));
    salvar(P('dados/cache-agro.json'), agroDados);
  }
  const valores = {}, variacoes = {}, datas = {}, faixas = {}, fontes = new Set();
  for (const i of itens) {
    const fx = i.fito && fitoDados[i.fito];
    let ax = i.slug && agroDados[i.chave];
    // Sem cotação nova de Londrina: se as praças do estado já publicaram uma data mais recente,
    // usa a MÉDIA delas e mostra a faixa (mín–máx)
    const est = i.slug && agroDados[`${i.chave}__estado`];
    const melhorLondrina = [fx, ax].filter(Boolean).map((x) => x.data).sort().at(-1);
    if (est && (!melhorLondrina || est.data > melhorLondrina)) ax = est;
    if (ax?.media) faixas[i.chave] = { min: ax.min, max: ax.max, n: ax.n, uf: ax.uf, valores: ax.valores || [ax.min, ax.max] };
    // a mais recente vence; empate fica com o Fito
    const f = fx && (!ax || fx.data >= ax.data) ? fx : null;
    const a = !f && ax ? ax : null;
    if (f) delete faixas[i.chave];
    const v = f ? f.valor : a ? a.valor : manual.valores?.[i.chave];
    if (v == null) continue;
    valores[i.chave] = v;
    variacoes[i.chave] = f ? f.variacaoPct : a ? a.variacaoPct : manual.variacoes?.[i.chave];
    datas[i.chave] = f ? f.data : a ? a.data : manual.data;
    fontes.add(f ? 'Fito App (DERAL-PR)' : a ? 'Agrolink' : manual.fonte);
  }
  // Demais produtos que o Fito publica para a praça (café, diesel…) — usados na landing page
  const usados = new Set(itens.map((i) => i.fito).filter(Boolean));
  const extras = Object.entries(fitoDados).filter(([k]) => !usados.has(k)).map(([k, v]) => ({ chave: k, ...v }));
  return { valores, variacoes, datas, faixas, fonte: [...fontes].join(' · '), extras };
}

async function main() {
  console.log('Coletando dados…');
  const dados = { dolar: await obterDolar(), cotacoes: await obterCotacoes() };
  const html = montarResumo(dados, cfg, { hoje, demo });

  const dia = hoje.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  fs.mkdirSync(P('saida'), { recursive: true });
  const arquivo = P('saida', `${dia}-resumo.png`);

  const jpg = arquivo.replace(/\.png$/, '.jpg'); // o Instagram só aceita JPEG
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(html, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: arquivo });
  await page.screenshot({ path: jpg, type: 'jpeg', quality: 92 });
  await browser.close();
  console.log(`✅ ${path.relative(RAIZ, arquivo)} (+ .jpg)`);

  // Histórico diário (dólar + cotações) e landing page
  const histP = P('dados/historico.json');
  const historico = ler(histP);
  const chave = dados.cotacoes.datas ? Object.values(dados.cotacoes.datas).sort().at(-1) : dia;
  if (!demo) {
    historico[chave] = { ...(historico[chave] || {}), ...dados.cotacoes.valores, ...(dados.dolar ? { dolar: dados.dolar.venda } : {}) };
    salvar(histP, historico);
  }
  const histPagina = demo ? { [chave]: { ...dados.cotacoes.valores, dolar: dados.dolar?.venda } } : historico;
  const site = P('saida', 'site');
  fs.mkdirSync(site, { recursive: true });
  fs.copyFileSync(arquivo, path.join(site, 'resumo.png'));
  fs.copyFileSync(jpg, path.join(site, 'resumo.jpg'));
  salvar(path.join(site, 'cotacoes.json'), { geradoEm: new Date().toISOString(), ...dados });
  const cols = ['dolar', ...Object.keys(dados.cotacoes.valores)];
  const csv = ['data;' + cols.join(';'), ...Object.keys(histPagina).sort().map((d) =>
    [d, ...cols.map((k) => (histPagina[d][k] ?? '').toString().replace('.', ','))].join(';'))].join('\n');
  fs.writeFileSync(path.join(site, 'historico.csv'), '\ufeff' + csv);
  fs.writeFileSync(path.join(site, 'index.html'), montarPagina({ dados, cfg, hoje, historico: histPagina,
    arquivos: { storyJpg: 'resumo.jpg', storyPng: 'resumo.png', csv: 'historico.csv', json: 'cotacoes.json' } }));
  console.log('🌐 saida/site/index.html');

}

main().catch((e) => { console.error(e); process.exit(1); });
