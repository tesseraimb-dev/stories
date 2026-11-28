// Publicação via APIs oficiais da Meta (Graph API).
// Variáveis de ambiente (configure como "Secrets" no GitHub):
//   META_TOKEN            token de acesso de longa duração (Usuário do Sistema do Gerenciador de Negócios)
//   FB_PAGE_ID            ID da Página do Facebook ligada ao Instagram da Téssera
//   IG_USER_ID            ID da conta profissional do Instagram
//   WA_TOKEN              token do WhatsApp Cloud API (pode ser o mesmo META_TOKEN)
//   WA_PHONE_ID           ID do número remetente no WhatsApp Cloud API
//   WA_DESTINOS           números que recebem, com DDI: 5543999999999,5543988888888
//   WA_TEMPLATE           nome do modelo de mensagem aprovado (cabeçalho do tipo IMAGEM)
//   WA_IDIOMA             idioma do modelo (padrão pt_BR)
//   META_API_VERSAO       versão da Graph API (padrão v23.0)
import fs from 'node:fs';

const V = process.env.META_API_VERSAO || 'v23.0';
const G = `https://graph.facebook.com/${V}`;
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function graph(metodo, caminho, { token, params = {}, form } = {}) {
  const url = new URL(`${G}/${caminho}`);
  if (metodo === 'GET') Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(form || metodo === 'GET' ? {} : { 'Content-Type': 'application/json' }) },
    body: metodo === 'GET' ? undefined : form || JSON.stringify(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${caminho}: ${j.error?.message || r.status} ${j.error?.error_user_msg || ''}`.trim());
  return j;
}

const arquivo = (caminho, tipo = 'image/jpeg') => new Blob([fs.readFileSync(caminho)], { type: tipo });

// O Instagram só publica a partir de uma URL pública. Para não depender de hospedagem externa,
// a imagem é enviada como foto NÃO publicada na Página do Facebook, e usamos a URL que a Meta gera.
async function urlPublica(jpg) {
  if (process.env.IMAGEM_URL_PUBLICA) return process.env.IMAGEM_URL_PUBLICA;
  const token = process.env.META_TOKEN;
  const form = new FormData();
  form.append('source', arquivo(jpg), 'resumo.jpg');
  form.append('published', 'false');
  form.append('temporary', 'true');
  const { id } = await graph('POST', `${process.env.FB_PAGE_ID}/photos`, { token, form });
  const foto = await graph('GET', id, { token, params: { fields: 'images' } });
  return foto.images.sort((a, b) => b.width - a.width)[0].source;
}

export async function postarStory(jpg) {
  const token = process.env.META_TOKEN, ig = process.env.IG_USER_ID;
  if (!token || !ig) throw new Error('faltam META_TOKEN / IG_USER_ID');
  const image_url = await urlPublica(jpg);
  const { id: criacao } = await graph('POST', `${ig}/media`, { token, params: { image_url, media_type: 'STORIES' } });
  for (let i = 0; i < 20; i++) {
    const { status_code } = await graph('GET', criacao, { token, params: { fields: 'status_code' } });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`container do story: ${status_code}`);
    await esperar(3000);
  }
  const { id } = await graph('POST', `${ig}/media_publish`, { token, params: { creation_id: criacao } });
  return id;
}

export async function enviarWhatsApp(jpg, legenda) {
  const token = process.env.WA_TOKEN || process.env.META_TOKEN, tel = process.env.WA_PHONE_ID;
  const destinos = (process.env.WA_DESTINOS || '').split(',').map((s) => s.replace(/\D/g, '')).filter(Boolean);
  if (!token || !tel || !destinos.length) throw new Error('faltam WA_TOKEN / WA_PHONE_ID / WA_DESTINOS');

  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'image/jpeg');
  form.append('file', arquivo(jpg), 'resumo.jpg');
  const { id: media } = await graph('POST', `${tel}/media`, { token, form });

  const enviados = [];
  for (const to of destinos) {
    // Mensagens iniciadas pela empresa exigem um modelo aprovado pela Meta (cabeçalho = imagem).
    const params = process.env.WA_TEMPLATE
      ? { messaging_product: 'whatsapp', to, type: 'template',
          template: { name: process.env.WA_TEMPLATE, language: { code: process.env.WA_IDIOMA || 'pt_BR' },
            components: [{ type: 'header', parameters: [{ type: 'image', image: { id: media } }] }] } }
      : { messaging_product: 'whatsapp', to, type: 'image', image: { id: media, caption: legenda } };
    const r = await graph('POST', `${tel}/messages`, { token, params });
    enviados.push(`${to}: ${r.messages?.[0]?.id}`);
  }
  return enviados;
}
