#!/usr/bin/env node
// Mostra os IDs necessários a partir do token: META_TOKEN=... node src/descobrir-ids.js
const V = process.env.META_API_VERSAO || 'v23.0';
const token = process.env.META_TOKEN;
if (!token) { console.error('Defina META_TOKEN'); process.exit(1); }
const g = async (p) => {
  const r = await fetch(`https://graph.facebook.com/${V}/${p}${p.includes('?') ? '&' : '?'}access_token=${token}`);
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j;
};
const paginas = await g('me/accounts?fields=id,name,instagram_business_account{id,username}');
for (const p of paginas.data) {
  console.log(`Página: ${p.name}\n  FB_PAGE_ID = ${p.id}`);
  if (p.instagram_business_account) console.log(`  IG_USER_ID = ${p.instagram_business_account.id} (@${p.instagram_business_account.username})`);
  else console.log('  (sem Instagram profissional ligado a esta página)');
}
try {
  const negocios = await g('me/businesses?fields=id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}');
  for (const n of negocios.data) for (const w of n.owned_whatsapp_business_accounts?.data || [])
    for (const t of w.phone_numbers?.data || []) console.log(`WhatsApp ${t.display_phone_number} (${t.verified_name})\n  WA_PHONE_ID = ${t.id}`);
} catch (e) { console.log('WhatsApp: não consegui listar (', e.message, ') — veja o ID em developers.facebook.com > WhatsApp > Configuração da API'); }
