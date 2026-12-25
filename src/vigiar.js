#!/usr/bin/env node
// Vigia: confere Fito App, Agrolink e Banco Central a cada N minutos e, quando alguma cotação muda,
// dispara o workflow que regera e publica a página.
// Uso: node src/vigiar.js [--intervalo 2] [--de 07:00] [--ate 12:50] [--comando "gh workflow run resumo-diario.yml"]
//                         [--postar-de 09:00 --postar-ate 10:00]
// Postagem: a partir de --postar-de, dispara "Postar story no Instagram" assim que a maioria das cotações do agro
// for do dia; se até --postar-ate o boletim do dia não sair, posta assim mesmo com o mais recente.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { dolar, agrolink, fito } from './fontes.js';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (n, padrao) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : padrao; };
const intervalo = Number(arg('--intervalo', 2)) * 60 * 1000;
const de = arg('--de', '00:00');
const ate = arg('--ate', '12:50');
const comando = arg('--comando', 'gh workflow run resumo-diario.yml --ref main');
const postarDe = arg('--postar-de', null);
const postarAte = arg('--postar-ate', postarDe);
const comandoPostar = arg('--comando-postar', 'gh workflow run postar-story.yml --ref main');
let postado = false;
const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'config.json'), 'utf8'));
const itens = [...cfg.cotacoes.graos.itens, ...cfg.cotacoes.pecuaria.itens];

const horaSP = () => new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

// "Assinatura" das cotações: muda quando qualquer valor ou data muda
async function assinatura() {
  const [f, a, d] = await Promise.all([fito(cfg.cotacoes.fitoPraca), agrolink(itens), dolar()]);
  if (!f && !a && !d) return null; // tudo fora do ar: não decide nada nesta rodada
  const sig = {
    fito: Object.fromEntries(itens.filter((i) => i.fito).map((i) => [i.chave, f?.[i.fito] ? `${f[i.fito].valor}@${f[i.fito].data}` : null])),
    agrolink: Object.fromEntries(itens.filter((i) => i.slug).flatMap((i) => [i.chave, `${i.chave}__estado`])
      .map((k) => [k, a?.[k] ? `${a[k].valor}@${a[k].data}` : null])),
    dolar: d ? d.venda : null,
  };
  return sig;
}

// Ignora fontes que falharam numa rodada (null) para não disparar à toa
function mudou(antes, agora) {
  const diffs = [];
  for (const grupo of ['fito', 'agrolink']) {
    for (const [k, v] of Object.entries(agora[grupo])) {
      const a = antes[grupo]?.[k];
      // só conta como novidade se a data for igual ou mais nova (ignora versões antigas servidas pelo site)
      if (v && a && v !== a && v.split('@')[1] >= a.split('@')[1]) diffs.push(`${grupo}.${k}: ${a} → ${v}`);
    }
  }
  // dólar ao vivo oscila o tempo todo: só atualiza a página quando mexe pelo menos R$ 0,01
  if (agora.dolar && antes.dolar && Math.abs(agora.dolar - antes.dolar) >= 0.01) diffs.push(`dólar: ${antes.dolar} → ${agora.dolar}`);
  return diffs;
}

// Quantos itens do agro já têm cotação com a data de hoje (em qualquer fonte)
function agroDeHoje(sig) {
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const comFonte = itens.filter((i) => i.fito || i.slug);
  const datas = comFonte.map((i) => [sig.fito[i.chave], sig.agrolink[i.chave], sig.agrolink[`${i.chave}__estado`]]
    .filter(Boolean).map((v) => v.split('@')[1]).sort().at(-1));
  return { deHoje: datas.filter((d) => d === hoje).length, total: comFonte.length };
}

function talvezPostar(sig) {
  if (!postarDe || postado || horaSP() < postarDe) return;
  const { deHoje, total } = agroDeHoje(sig);
  const pronto = deHoje * 2 > total;
  if (!pronto && horaSP() < postarAte) {
    console.log(`  ⏳ ${horaSP()} aguardando boletim do dia para postar (${deHoje}/${total} itens de hoje; limite ${postarAte})`);
    return;
  }
  postado = true;
  console.log(`📸 ${horaSP()} disparando a postagem no Instagram (${deHoje}/${total} itens do agro com data de hoje)`);
  try { execSync(comandoPostar, { stdio: 'inherit' }); } catch (e) { console.error(`  falha ao disparar postagem: ${e.message}`); postado = false; }
}

function disparar(motivo) {
  console.log(`🚀 ${horaSP()} atualizando a página (${motivo})`);
  try { execSync(comando, { stdio: 'inherit' }); } catch (e) { console.error(`  falha ao disparar: ${e.message}`); }
}

let base = null;
if (horaSP() < de) console.log(`⏳ ${horaSP()} aguardando ${de} para começar`);
while (horaSP() < de) await esperar(30 * 1000);
while (horaSP() < ate) {
  const sig = await assinatura().catch((e) => (console.error(e.message), null));
  if (sig) {
    if (!base) {
      base = sig;
      disparar('primeira conferência do dia');
    } else {
      const diffs = mudou(base, sig);
      if (diffs.length) {
        diffs.forEach((d) => console.log(`  • ${d}`));
        disparar(`${diffs.length} cotação(ões) nova(s)`);
      } else console.log(`  ${horaSP()} sem mudança`);
      // mescla: guarda o que veio nesta rodada sem perder o que falhou
      for (const g of ['fito', 'agrolink']) for (const [k, v] of Object.entries(sig[g])) if (v && (!base[g][k] || v.split('@')[1] >= base[g][k].split('@')[1])) base[g][k] = v;
      if (sig.dolar && diffs.some((d) => d.startsWith('dólar'))) base.dolar = sig.dolar; // referência = último valor publicado
    }
  }
  if (sig) talvezPostar(sig);
  await esperar(intervalo);
}
console.log(`⏹  ${horaSP()} fim da vigília`);
