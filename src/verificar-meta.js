#!/usr/bin/env node
// Verifica as chaves da Meta SEM postar nada. Uso: node src/verificar-meta.js <etapa>
// etapas: secrets | token | conta | permissao
const V = process.env.META_API_VERSAO || 'v23.0';
const { META_TOKEN: token, IG_USER_ID: ig } = process.env;
const etapa = process.argv[2];
const ok = (m) => { console.log(`✅ ${m}`); console.log(`::notice title=${etapa}::${m}`); };
const falha = (m) => { console.error(`❌ ${m}`); console.log(`::error title=${etapa}::${m}`); process.exit(1); };
const g = async (p) => {
  const r = await fetch(`https://graph.facebook.com/${V}/${p}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error?.message || `HTTP ${r.status}`);
  return j;
};

try {
  if (etapa === 'secrets') {
    if (!token) falha('secret META_TOKEN não encontrado');
    if (!ig) falha('secret IG_USER_ID não encontrado');
    if (!/^\d+$/.test(ig.trim())) falha('IG_USER_ID deve ter só números');
    ok(`secrets presentes (token com ${token.length} caracteres)`);
  } else if (etapa === 'token') {
    const me = await g('me?fields=id,name');
    ok(`token válido (${me.name || me.id})`);
  } else if (etapa === 'conta') {
    const c = await g(`${ig.trim()}?fields=username,name`);
    if (!c.username) falha('o IG_USER_ID não é de uma conta profissional do Instagram');
    ok(`conta do Instagram: @${c.username}`);
  } else if (etapa === 'permissao') {
    const lim = await g(`${ig.trim()}/content_publishing_limit?fields=config,quota_usage`);
    const q = lim.data?.[0];
    ok(`permissão de publicar OK (posts usados nas últimas 24 h: ${q?.quota_usage ?? '?'} de ${q?.config?.quota_total ?? '?'})`);
  } else falha(`etapa desconhecida: ${etapa}`);
} catch (e) {
  falha(e.message);
}
