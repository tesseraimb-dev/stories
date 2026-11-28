import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Se existir assets/logo.png (ou .svg), ele substitui o logo desenhado em SVG.
function arquivoBase64(rel) {
  for (const ext of ['.png', '.svg', '.jpg', '.webp']) {
    const p = path.join(RAIZ, rel + ext);
    if (fs.existsSync(p)) {
      const mime = { '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[ext];
      return `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
    }
  }
  return null;
}

// Foto de fundo opcional por story: assets/fundos/<slug>.jpg (ou padrao.jpg)
export function fotoFundo(slug) {
  return arquivoBase64(`assets/fundos/${slug}`);
}

export const emblema = (cor = 'currentColor', w = 3) => `
<svg viewBox="0 0 100 112" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">
  <path d="M50 4 C74 16 92 36 92 62 C92 88 72 106 50 108 C28 106 8 88 8 62 C8 36 26 16 50 4Z"/>
  <path d="M32 40 H68 M35 46 H65"/>
  <path d="M38 46 V84 M46 46 V84 M54 46 V84 M62 46 V84"/>
  <path d="M34 84 H66 M30 90 H70"/>
</svg>`;

function logo(marca, grande = false) {
  const img = arquivoBase64('assets/logo');
  if (img) return `<img class="logo-img ${grande ? 'g' : ''}" src="${img}" alt="">`;
  return `
  <div class="logo ${grande ? 'g' : ''}">
    <div class="logo-emb">${emblema('#fff', 4)}</div>
    <div>
      <div class="logo-nome">${marca.nome}</div>
      <div class="logo-sub">${marca.subtitulo}</div>
    </div>
  </div>`;
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
:root{
  --v950:#071f17; --v900:#0b2a20; --v800:#0f3528; --v700:#164536; --v600:#1f5843;
  --creme:#eadcc2; --creme2:#d8c29c; --branco:#fff;
  --t2:rgba(255,255,255,.80); --t3:rgba(255,255,255,.55); --linha:rgba(255,255,255,.16);
  --sobe:#bfe3b4; --desce:#f2b29b;
}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--v900)}
body{font-family:'Plus Jakarta Sans','Inter Display','Inter',sans-serif;color:var(--branco);-webkit-font-smoothing:antialiased;position:relative}
.fundo{position:absolute;inset:0;
  background:
    radial-gradient(900px 700px at 85% 8%, rgba(70,130,100,.35), transparent 60%),
    radial-gradient(800px 900px at 0% 100%, rgba(5,20,14,.7), transparent 70%),
    linear-gradient(180deg,#1b4c3b 0%,#11392b 40%,#0b2a20 75%,#071f17 100%);}
.fundo.foto{background-size:cover;background-position:center top}
.fundo.foto::after{content:"";position:absolute;inset:0;
  background:linear-gradient(180deg,rgba(11,42,32,.25) 0%,rgba(11,42,32,.35) 25%,rgba(15,53,40,.88) 48%,#0f3528 60%,#071f17 100%)}
.grade{position:absolute;inset:0;opacity:.07;
  background-image:linear-gradient(var(--branco) 1px,transparent 1px),linear-gradient(90deg,var(--branco) 1px,transparent 1px);
  background-size:120px 120px;mask-image:radial-gradient(ellipse at 70% 20%,#000 0%,transparent 65%)}
.marca-dagua{position:absolute;color:#fff;opacity:.10}
.marca-dagua svg{width:100%;height:100%}

.topo{position:absolute;top:120px;left:84px;right:84px;display:flex;justify-content:space-between;align-items:center;z-index:2}
.logo{display:flex;align-items:center;gap:18px}
.logo-emb{width:62px;height:70px}
.logo-nome{font-weight:800;font-size:46px;letter-spacing:.03em;line-height:1}
.logo-sub{font-size:13px;font-weight:600;letter-spacing:.32em;margin-top:6px;color:var(--t2)}
.logo.g{flex-direction:column;gap:22px;text-align:center}
.logo.g .logo-emb{width:130px;height:146px}
.logo.g .logo-nome{font-size:96px}
.logo.g .logo-sub{font-size:24px}
.logo-img{height:100px;display:block}.logo-img.g{height:220px}
.ref{font-size:24px;letter-spacing:.18em;color:var(--t2);font-weight:600;text-transform:uppercase}

.conteudo{position:absolute;left:84px;right:84px;bottom:300px;z-index:2}
.tag{display:inline-block;background:var(--creme);color:var(--v900);font-weight:700;font-size:26px;letter-spacing:.1em;
  text-transform:uppercase;padding:13px 30px;border-radius:999px;margin-bottom:34px}
h1{font-weight:800;font-size:96px;line-height:1.02;letter-spacing:-.025em}
h1.m{font-size:84px}
.sub{font-size:36px;color:var(--t2);margin-top:22px;font-weight:500}
.chips{display:flex;flex-wrap:wrap;gap:16px;margin-top:40px}
.chip{border:2px solid rgba(255,255,255,.38);border-radius:999px;padding:13px 28px;font-size:28px;font-weight:500}
.chip b{font-weight:700}
.valor{font-weight:800;font-size:168px;color:var(--creme);letter-spacing:-.035em;line-height:1;margin-top:46px}
.valor small{font-size:.42em;letter-spacing:-.01em;margin-right:10px}
.rodape{position:absolute;left:84px;right:84px;bottom:190px;display:flex;justify-content:space-between;gap:24px;
  font-size:24px;color:var(--t3);z-index:2;font-weight:500}
.sobe{color:var(--sobe)}.desce{color:var(--desce)}

.painel{background:rgba(255,255,255,.055);border:1.5px solid var(--linha);border-radius:40px;padding:14px 44px;margin-top:44px;backdrop-filter:blur(6px)}
.linha{display:flex;justify-content:space-between;align-items:center;padding:30px 0;border-bottom:1.5px solid var(--linha)}
.linha:last-child{border-bottom:0}
.linha .nome{font-size:34px;font-weight:700}
.linha .det{font-size:24px;color:var(--t3);margin-top:6px;font-weight:500}
.linha .num{font-size:52px;font-weight:800;color:var(--creme);text-align:right;letter-spacing:-.02em}
.linha .var{font-size:26px;text-align:right;margin-top:4px;font-weight:600}

.duo{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:44px}
.card{background:rgba(255,255,255,.055);border:1.5px solid var(--linha);border-radius:36px;padding:36px 36px 34px}
.card .rot{font-size:24px;letter-spacing:.12em;text-transform:uppercase;color:var(--t3);font-weight:700}
.card .big{font-size:96px;font-weight:800;color:var(--creme);letter-spacing:-.03em;line-height:1.05;margin-top:12px}
.card .big small{font-size:.45em}
.card .leg{font-size:24px;color:var(--t2);margin-top:8px}
.texto{font-size:38px;line-height:1.42;color:var(--t2);margin-top:34px;font-weight:500}
.texto b{color:var(--branco)}
.demo{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:22px;letter-spacing:.3em;color:#ffd38a;font-weight:700;z-index:9}
`;

export function pagina({ marca, slug, ref = '', corpo, rodape = '', marcaDagua = true, centro = false, demo = false }) {
  const foto = fotoFundo(slug) || fotoFundo('padrao');
  const fundo = foto
    ? `<div class="fundo foto" style="background-image:url('${foto}')"></div>`
    : `<div class="fundo"></div><div class="grade"></div>`;
  const md = marcaDagua
    ? `<div class="marca-dagua" style="width:560px;height:628px;right:-120px;top:330px">${emblema('#fff', 1.6)}</div>`
    : '';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${CSS}</style></head>
<body>
  ${fundo}${md}
  ${demo ? '<div class="demo">DADOS DE EXEMPLO · NÃO PUBLICAR</div>' : ''}
  ${centro ? '' : `<div class="topo">${logo(marca)}<div class="ref">${ref}</div></div>`}
  ${centro ? corpo(logo(marca, true)) : `<div class="conteudo">${corpo}</div>`}
  ${rodape ? `<div class="rodape">${rodape}</div>` : ''}
</body></html>`;
}
