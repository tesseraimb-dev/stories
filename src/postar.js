#!/usr/bin/env node
// Publica o story do dia no Instagram da Téssera pela API oficial da Meta (Instagram Graph API).
// Uso: node src/postar.js --url https://…/resumo.jpg?v=123 [--forcar]
// Variáveis (Secrets do GitHub): META_TOKEN (token de longa duração), IG_USER_ID (conta profissional do Instagram)
// Trava: grava dados/postado.json e não publica duas vezes no mesmo dia (a menos que use --forcar).
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MARCA = path.join(RAIZ, 'dados/postado.json');
const V = process.env.META_API_VERSAO || 'v23.0';
const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] ?? true : null; };
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function graph(metodo, caminho, params = {}) {
  const url = new URL(`https://graph.facebook.com/${V}/${caminho}`);
  const opts = { method: metodo, headers: { Authorization: `Bearer ${process.env.META_TOKEN}` } };
  if (metodo === 'GET') Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  else { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(params); }
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${caminho}: ${j.error?.message || `HTTP ${r.status}`} ${j.error?.error_user_msg || ''}`.trim());
  return j;
}

async function main() {
  const url = arg('--url');
  if (!url) throw new Error('informe --url com o endereço público do JPG');
  if (!process.env.META_TOKEN || !process.env.IG_USER_ID) throw new Error('faltam os secrets META_TOKEN e IG_USER_ID');

  const marca = fs.existsSync(MARCA) ? JSON.parse(fs.readFileSync(MARCA, 'utf8')) : {};
  if (marca.data === hoje && !arg('--forcar')) {
    console.log(`ℹ️  story de ${hoje} já foi publicado (id ${marca.id}); nada a fazer.`);
    return;
  }

  const ig = process.env.IG_USER_ID;
  console.log(`📤 criando story com ${url}`);
  const { id: container } = await graph('POST', `${ig}/media`, { image_url: url, media_type: 'STORIES' });
  for (let i = 0; i < 30; i++) {
    const { status_code } = await graph('GET', container, { fields: 'status_code' });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`a Meta recusou a imagem (${status_code})`);
    await esperar(3000);
  }
  const { id } = await graph('POST', `${ig}/media_publish`, { creation_id: container });
  fs.writeFileSync(MARCA, JSON.stringify({ data: hoje, id, publicadoEm: new Date().toISOString(), url }, null, 2));
  console.log(`✅ story publicado no Instagram (id ${id})`);
}

main().catch((e) => { console.error(`❌ ${e.message}`); process.exit(1); });
