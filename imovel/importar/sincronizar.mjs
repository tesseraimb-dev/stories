// Sincroniza TODOS os imóveis publicados no site da Téssera, para que qualquer código
// funcione na página sem passo manual. Roda todo dia pelo GitHub Actions.
//
// - Lê as listagens de venda e locação e cada anúncio (sem baixar fotos: elas são
//   exibidas direto do site, que já tem o emblema da Téssera).
// - Imóveis importados um a um (importação completa) não são sobrescritos; só os
//   valores e a disponibilidade deles são atualizados.
// - Região por bairro, com cache em importar/cache-regiao.json (limite de bairros novos por execução).
// - Imóveis que saíram do site: o arquivo é removido (ou marcado como indisponível,
//   se foi uma importação completa).
//
// Uso: node imovel/importar/sincronizar.mjs [--limite-regioes 60] [--minutos-regioes 20]
import fs from 'node:fs';
import path from 'node:path';
import { lerAnuncio, montarDados, fotosRemotas } from './importar.mjs';
import { buscarRegiao } from './regiao.mjs';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://www.tessera.imb.br';
const PASTA = path.join(RAIZ, 'dados');
const CACHE = path.join(RAIZ, 'importar', 'cache-regiao.json');
const arg = (n, padrao) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : padrao; };
const LIMITE_REGIOES = arg('--limite-regioes', 60);
const MINUTOS_REGIOES = arg('--minutos-regioes', 20); // tempo máximo gasto com regiões por execução
const INICIO = Date.now();
const lerJSON = (p, padrao) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return padrao; } };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function texto(url) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; tessera-landing/1.0)' } });
      if (r.ok) return r.text();
      if (r.status === 404) return ''; // página além da última da listagem
    }
    catch { /* tenta de novo */ }
    await espera(1500 * t);
  }
  throw new Error(`falha ao ler ${url}`);
}

const CODIGO = /\/([A-Z]{2,4}\d{2,6})-[A-Z]+(?=["'\s<>?#]|$)/g;

// Lista completa = sitemap do site (inclui lançamentos e imóveis que as listagens não mostram)
// + páginas de listagem de venda e locação (redundância caso o sitemap atrase).
async function listarCodigos() {
  const codigos = new Set();
  const indice = await texto(`${SITE}/sitemap.xml`);
  const mapas = [...indice.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).filter(u => u.includes('/sitemap/imoveis/'));
  await emParalelo(mapas, 4, async u => {
    for (const m of (await texto(u)).matchAll(CODIGO)) codigos.add(m[1]);
  });
  const doSitemap = codigos.size;
  for (const lista of ['a-venda', 'para-alugar', 'novos']) {
    for (let pag = 1; pag <= 300; pag++) {
      const html = await texto(`${SITE}/imoveis/${lista}?pagina=${pag}`);
      const achados = [...html.matchAll(CODIGO)].map(m => m[1]);
      if (!achados.length) break;
      achados.forEach(c => codigos.add(c));
    }
  }
  console.log(`sitemap: ${doSitemap} códigos (${mapas.length} mapas) · com listagens: ${codigos.size}`);
  return codigos;
}

async function emParalelo(itens, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < itens.length) { const x = itens[i++]; await fn(x); } }));
}

const noSite = await listarCodigos();
if (noSite.size < 50) throw new Error(`só ${noSite.size} códigos no site; o site pode estar fora do ar. Nada foi alterado.`);
// também confere um a um os que já temos e não apareceram nas listas: só sai o que o site confirmar que saiu
const locais = fs.readdirSync(PASTA).filter(f => /^[A-Z]{2,4}\d{2,6}\.json$/.test(f)).map(f => f.slice(0, -5));
const codigos = [...new Set([...noSite, ...locais])].sort();
const saiu = new Set();
console.log(`${noSite.size} imóveis no site · ${codigos.length} conferidos um a um`);

const cache = lerJSON(CACHE, {});
let novosBairros = 0, criados = 0, atualizados = 0, iguais = 0, erros = 0;
const pendentesRegiao = [];

await emParalelo(codigos, 4, async codigo => {
  const arq = path.join(PASTA, `${codigo}.json`);
  const atual = lerJSON(arq, null);
  try {
    const { o, urlFinal } = await lerAnuncio(codigo);
    if (atual?.importacaoCompleta) {
      // importação completa: preserva tudo, atualiza só valores e disponibilidade
      const { dados } = montarDados(o, codigo, urlFinal, atual.fotos);
      const novo = { ...atual, valores: { ...atual.valores, venda: dados.valores.venda, locacao: dados.valores.locacao }, finalidade: dados.finalidade };
      delete novo.indisponivel;
      if (JSON.stringify(novo) !== JSON.stringify(atual)) { fs.writeFileSync(arq, JSON.stringify(novo, null, 2) + '\n'); atualizados++; } else iguais++;
      return;
    }
    const { dados, rural } = montarDados(o, codigo, urlFinal, fotosRemotas(o));
    dados.fotosRemotas = true;
    if (!rural) {
      const chave = `${dados.endereco.bairro}|${dados.endereco.cidade}|${dados.endereco.uf}`;
      if (cache[chave] !== undefined) { if (cache[chave]) { dados.regiao = cache[chave]; dados.fontes.regiao = 'OpenStreetMap'; } }
      else if (atual?.regiao) { dados.regiao = atual.regiao; dados.fontes.regiao = 'OpenStreetMap'; }
      else pendentesRegiao.push({ codigo, chave, endereco: dados.endereco });
    }
    // não reescreve se nada mudou (evita commits a cada execução)
    const semData = d => JSON.stringify({ ...d, atualizadoEm: undefined });
    if (atual && semData(atual) === semData(dados)) { iguais++; return; }
    fs.writeFileSync(arq, JSON.stringify(dados, null, 2) + '\n');
    atual ? atualizados++ : criados++;
  } catch (e) {
    if (e.saiu) { saiu.add(codigo); return; }
    erros++; console.warn(`  ⚠ ${codigo}: ${e.message}`);
  }
});

// regiões dos bairros ainda sem cache (limitadas por execução; o resto fica para os próximos dias)
const porBairro = new Map();
for (const p of pendentesRegiao) { if (!porBairro.has(p.chave)) porBairro.set(p.chave, []); porBairro.get(p.chave).push(p); }
for (const [chave, lista] of porBairro) {
  if (novosBairros >= LIMITE_REGIOES || Date.now() - INICIO > MINUTOS_REGIOES * 60000) break;
  novosBairros++;
  let reg = null;
  try { reg = await buscarRegiao(lista[0].endereco, null); } catch (e) { console.warn(`  ⚠ região ${chave}: ${e.message}`); continue; }
  cache[chave] = reg;
  for (const { codigo } of lista) {
    const arq = path.join(PASTA, `${codigo}.json`);
    const d = lerJSON(arq, null);
    if (!d || !reg) continue;
    d.regiao = reg; d.fontes.regiao = 'OpenStreetMap';
    fs.writeFileSync(arq, JSON.stringify(d, null, 2) + '\n');
  }
}
fs.writeFileSync(CACHE, JSON.stringify(Object.fromEntries(Object.entries(cache).sort()), null, 1) + '\n');

// imóveis que saíram do site (página do anúncio respondeu 404/410 ou sem o anúncio)
let removidos = 0;
for (const codigo of saiu) {
  const arq = path.join(PASTA, `${codigo}.json`);
  const d = lerJSON(arq, null);
  if (!d || d.exemplo) continue;
  if (d.importacaoCompleta) { if (!d.indisponivel) { d.indisponivel = true; fs.writeFileSync(arq, JSON.stringify(d, null, 2) + '\n'); removidos++; } }
  else { fs.rmSync(arq); removidos++; }
}

const restam = [...porBairro.keys()].length - novosBairros;
console.log(`novos: ${criados} · atualizados: ${atualizados} · sem mudança: ${iguais} · saíram do site: ${removidos} · erros: ${erros}`);
console.log(`regiões calculadas agora: ${novosBairros}${restam > 0 ? ` · faltam ${restam} bairros (próximas execuções)` : ''}`);
if (erros > codigos.length / 10) process.exit(1);
