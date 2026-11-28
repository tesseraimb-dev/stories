{
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v, dec = 0) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
const n1 = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const CORES = { social: '#e9dcc4', intimo: '#d6e4da', banho: '#cfe0ea', servico: '#e6e1d8', externo: '#dfe9c9', circulacao: '#eeeeea' };
const CORES_PROX = { lazer: '#2e8b57', mercado: '#c58a1b', escola: '#3b6fb6', saude: '#c2453a', compras: '#8a4fb0', centro: '#5f6b66' };
const NOMES_PROX = { lazer: 'Lazer', mercado: 'Mercado', escola: 'Escola', saude: 'Saúde', compras: 'Compras', centro: 'Centro' };

const ICONE_ZAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z"/></svg>';

/* ---------- código do imóvel ---------- */
function codigoAtual() {
  const q = new URLSearchParams(location.search).get('codigo') || new URLSearchParams(location.search).get('cod');
  const h = location.hash.replace('#', '');
  const c = (q || (/^[A-Za-z]{1,4}\d{2,}$/.test(h) ? h : '') || 'AP0123').toUpperCase();
  return c.replace(/[^A-Z0-9-]/g, '');
}

$('#busca').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#cod').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!c) return;
  if (location.protocol.startsWith('http') && !location.hostname.endsWith('claude.ai') && !location.hostname.includes('claudeusercontent')) {
    location.search = '?codigo=' + c;
  } else {
    location.hash = c; carregar();
  }
});
addEventListener('hashchange', () => carregar());

async function carregar() {
  const cod = codigoAtual();
  $('#cod').value = cod;
  const app = $('#app');
  try {
    const r = await fetch(`dados/${cod}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error('nao-encontrado');
    const d = await r.json();
    render(d);
  } catch (e) {
    app.innerHTML = `<div class="vazio"><h1>Imóvel ${esc(cod)} não encontrado</h1>
      <p class="sub">Confira o código e tente de novo, ou fale com a gente no WhatsApp <b class="num">(43) 98837-0005</b>.</p></div>`;
    document.title = 'Imóvel não encontrado · Téssera';
  }
}

/* ---------- página ---------- */
function render(d) {
  const v = d.valores, m = d.medidas, c = d.condominio || {}, end = d.endereco;
  const iptuMes = v.iptuAnual ? v.iptuAnual / 12 : 0;
  const totalMes = (v.condominio || 0) + iptuMes;
  const m2 = v.venda && m.areaPrivativa ? v.venda / m.areaPrivativa : 0;
  const zap = `https://wa.me/${d.corretor.whatsapp}?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel ${d.codigo} (${d.titulo}). Podemos agendar uma visita?`)}`;
  $('#zapTopo').href = zap;
  document.title = `${d.tipo} ${end.bairro} · ${d.codigo} · Téssera`;

  const fatos = [
    [n1(m.areaPrivativa), 'm²', 'área privativa'],
    [m.quartos, '', m.suites === m.quartos ? 'suítes' : m.suites ? `quartos, ${plural(m.suites, 'suíte', 'suítes')}` : 'quartos'],
    [m.banheiros, '', 'banheiros'],
    [m.vagas, '', m.vagas === 1 ? 'vaga' : 'vagas'],
    m.andar ? [m.andar + 'º', '', 'andar'] : null,
    m.posicaoSolar ? [m.posicaoSolar, '', 'sol'] : null,
  ].filter(Boolean);

  const app = $('#app');
  app.innerHTML = `
  ${d.exemplo ? '<div class="exemplo">Dados e fotos de exemplo, para aprovação do layout</div>' : ''}
  <section class="band galeria"><div class="wrap">
    <div class="mosaico">${d.fotos.slice(0, 5).map((f, i) => fotoBtn(f, i, d.codigo)).join('')}</div>
    <div class="carrossel">${d.fotos.map((f, i) => fotoBtn(f, i, d.codigo)).join('')}</div>
    <button class="vertodas" data-foto="0">${iconeGrade()} Ver as ${d.fotos.length} fotos</button>
  </div></section>

  <div class="band"><div class="wrap corpo">
    <div class="titulo">
      <div class="cab"><span class="tag cod">Cód. ${esc(d.codigo)}</span><span class="tag">${esc(d.finalidade)}</span><span class="tag">${esc(d.tipo)}</span></div>
      <h1>${esc(d.titulo)}</h1>
      <p class="end">${esc(end.bairro)}, ${esc(end.cidade)}/${esc(end.uf)}${c.nome ? ` · ${esc(c.nome)}` : ''}</p>
      <div class="fatos">${fatos.map(([n, u, l]) => `<div class="fato"><b>${esc(n)}${u ? ` <small>${u}</small>` : ''}</b><span>${esc(l)}</span></div>`).join('')}</div>
    </div>
    <aside class="lateral">
      <div class="valores">
        <small>Valor de venda</small>
        <div class="preco num">${brl(v.venda)}</div>
        ${m2 ? `<div class="m2"><span class="num">${brl(m2)}</span> por m² privativo</div>` : ''}
        <div class="linhas">
          ${v.condominio ? `<div><span>Condomínio</span><b class="num">${brl(v.condominio)}</b></div>` : ''}
          ${v.iptuAnual ? `<div><span>IPTU <span class="sub">(${brl(v.iptuAnual)}/ano)</span></span><b class="num">${brl(iptuMes)}</b></div>` : ''}
          ${totalMes ? `<div class="total"><span>Total mensal</span><b class="num">${brl(totalMes)}</b></div>` : ''}
        </div>
        <div class="aceita">${[v.aceitaFinanciamento && 'Aceita financiamento', v.fgts && 'Aceita FGTS', v.aceitaPermuta && 'Aceita permuta'].filter(Boolean).map(t => `<span>${t}</span>`).join('')}</div>
        <a class="btn cheio" href="${zap}" target="_blank" rel="noopener">${ICONE_ZAP} Falar no WhatsApp</a>
        <a class="btn linha" href="#financiamento">Simular financiamento</a>
        <p class="contato-txt">${esc(d.corretor.nome)}<br><b class="num">${esc(d.corretor.telefone)}</b> · ${esc(d.corretor.creci)}</p>
      </div>
    </aside>
    <div class="principal">

      <section class="sec desc" id="descricao">
        <h2>Sobre o imóvel</h2>
        ${d.descricao.map(p => `<p>${esc(p)}</p>`).join('')}
      </section>

      <section class="sec" id="caracteristicas">
        <h2>Características</h2>
        <div class="carac" style="margin-top:16px">${Object.entries(d.caracteristicas).map(([g, itens]) =>
          `<div><h3>${esc(g)}</h3><ul>${itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>
      </section>

      ${d.planta ? `<section class="sec" id="planta">
        <h2>Planta ${d.planta.ilustrativa ? 'ilustrativa' : ''}</h2>
        <p class="lead">${n1(m.areaPrivativa)} m² privativos em ${d.planta.comodos.length} ambientes. Gire com o dedo ou o mouse.</p>
        <div class="planta">
          <div class="abas" role="group" aria-label="Visualização da planta">
            <button aria-pressed="true" data-vista="3d">3D</button>
            <button aria-pressed="false" data-vista="2d">Planta baixa</button>
            <span class="dica">Arraste para girar · role para aproximar</span>
          </div>
          <div class="palco" id="palco"></div>
          <div class="legenda">${legendaPlanta(d.planta)}</div>
        </div>
        ${d.planta.ilustrativa ? '<p class="aviso">Planta montada a partir das medidas e ambientes anunciados. Disposição e medidas são aproximadas; a planta oficial está com a construtora.</p>' : ''}
      </section>` : ''}

      ${d.condominio ? `<section class="sec" id="condominio">
        <h2>${esc(c.nome)}</h2>
        <p class="lead">O condomínio</p>
        <div class="cond">
          <div><p style="margin:0 0 16px">${esc(c.sobre)}</p>
            <div class="ficha">${[
              ['Construtora', c.construtora], ['Entrega', c.entrega], ['Torres', c.torres], ['Pavimentos', c.pavimentos],
              ['Unidades por andar', c.unidadesPorAndar], ['Total de unidades', c.totalUnidades], ['Elevadores', c.elevadores], ['Administradora', c.administradora],
            ].filter(x => x[1] != null && x[1] !== '').map(([k, x]) => `<div><span>${esc(k)}</span><b>${esc(x)}</b></div>`).join('')}</div>
            <span class="fonte">Informações do condomínio: ${esc(d.fontes?.condominio || 'Téssera')}</span>
          </div>
          <div><h3>Lazer e serviços</h3><div class="carac" style="grid-template-columns:minmax(0,1fr)"><ul>${(d.caracteristicas['Condomínio'] || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul></div></div>
        </div>
      </section>` : ''}

      ${d.regiao ? `<section class="sec" id="regiao">
        <h2>${esc(end.bairro)} e arredores</h2>
        <p class="lead">${esc(d.regiao.sobre)}</p>
        <div class="regiao">
          <div class="mapa" id="mapa" role="img" aria-label="Distâncias até os pontos de interesse"></div>
          <div><ul class="prox">${[...d.regiao.proximidades].sort((a, b) => a.km - b.km).map((p, i) => `
            <li><i style="background:${CORES_PROX[p.tipo] || '#888'}">${i + 1}</i><span>${esc(p.nome)}<span class="sub" style="display:block;font-size:13px">${esc(NOMES_PROX[p.tipo] || p.tipo)}</span></span>
            <span class="km num">${n1(p.km)} km<span class="min">${tempo(p.km)}</span></span></li>`).join('')}</ul>
            <p class="aviso">Distâncias em linha reta, aproximadas. <a href="https://www.google.com/maps/search/?api=1&query=${end.lat},${end.lng}" rel="noopener" target="_blank">Ver no mapa</a></p>
          </div>
        </div>
      </section>` : ''}

      ${v.aceitaFinanciamento ? `<section class="sec" id="financiamento">
        <h2>Simule o financiamento</h2>
        <p class="lead">Estimativa para planejamento. A aprovação e as taxas finais dependem do banco.</p>
        <div class="sim">
          <div>
            <div class="campo"><label for="sEnt">Entrada <output id="oEnt"></output></label><input type="range" id="sEnt" min="20" max="80" step="5" value="30"></div>
            <div class="campo"><label for="sPrazo">Prazo <output id="oPrazo"></output></label><input type="range" id="sPrazo" min="5" max="35" step="1" value="30"></div>
            <div class="campo"><label for="sJuros">Juros ao ano <output id="oJuros"></output></label><input type="range" id="sJuros" min="8" max="14" step="0.1" value="11.5"></div>
          </div>
          <div class="res" aria-live="polite">
            <small class="sub">Primeira parcela (SAC)</small>
            <div class="grande num" id="rSac"></div>
            <div class="linhas">
              <div><span>Entrada</span><b class="num" id="rEnt"></b></div>
              <div><span>Valor financiado</span><b class="num" id="rFin"></b></div>
              <div><span>Última parcela (SAC)</span><b class="num" id="rUlt"></b></div>
              <div><span>Parcela fixa (Price)</span><b class="num" id="rPrice"></b></div>
              <div class="total"><span>Renda familiar sugerida</span><b class="num" id="rRenda"></b></div>
            </div>
          </div>
        </div>
      </section>` : ''}

      <section class="sec" id="ficha">
        <h2>Ficha técnica</h2>
        <div class="tecnica" style="margin-top:12px"><table><tbody>${[
          ['Código', d.codigo], ['Tipo', d.tipo], ['Finalidade', d.finalidade],
          ['Área privativa', `${n1(m.areaPrivativa)} m²`], ['Área total', m.areaTotal ? `${n1(m.areaTotal)} m²` : null],
          ['Quartos', `${m.quartos}${m.suites ? ` (${plural(m.suites, 'suíte', 'suítes')})` : ''}`], ['Banheiros', m.banheiros], ['Vagas de garagem', m.vagas],
          ['Andar', m.andar ? `${m.andar}º` : null], ['Posição solar', m.posicaoSolar], ['Face', m.face],
          ['Valor de venda', v.venda ? brl(v.venda) : null], ['Valor do m²', m2 ? brl(m2) : null],
          ['Condomínio', v.condominio ? `${brl(v.condominio)} por mês` : null], ['IPTU', v.iptuAnual ? `${brl(v.iptuAnual)} por ano` : null],
          ['Edifício', c.nome], ['Construtora', c.construtora], ['Ano de entrega', c.entrega],
          ['Endereço', `${end.rua}, ${end.bairro}, ${end.cidade}/${end.uf}${end.cep ? ', CEP ' + end.cep : ''}`],
          ['Informações atualizadas em', new Date(d.atualizadoEm + 'T12:00').toLocaleDateString('pt-BR')],
        ].filter(x => x[1] != null && x[1] !== '').map(([k, x]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(x)}</td></tr>`).join('')}</tbody></table></div>
      </section>
    </div>

  </div></div>

  <section class="band fim"><div class="wrap">
    <div><h2>Quer conhecer o ${esc(d.codigo)} pessoalmente?</h2><p>Agende uma visita. Respondemos no WhatsApp em horário comercial.</p></div>
    <div class="btns"><a class="btn cheio" href="${zap}" target="_blank" rel="noopener">${ICONE_ZAP} Agendar visita</a><a class="btn linha" href="tel:+${esc(d.corretor.whatsapp)}">${esc(d.corretor.telefone)}</a></div>
  </div></section>
  <footer class="band"><div class="wrap">
    <img src="assets/marca-branca.png" alt="Téssera">
    <span>${esc(d.corretor.creci)} · Londrina/PR · Valores sujeitos a alteração sem aviso prévio.</span>
  </div></footer>`;

  galeria(d);
  if (d.planta) iniciarPlanta(d.planta);
  if (d.regiao) mapa(d.regiao.proximidades);
  if (v.aceitaFinanciamento) simulador(v.venda);
}

function fotoBtn(f, i, cod) {
  return `<button class="foto" data-foto="${i}" aria-label="Abrir foto: ${esc(f.legenda)}">
    <img src="${esc(f.src)}" alt="${esc(f.legenda)}" loading="${i < 3 ? 'eager' : 'lazy'}" draggable="false">
    ${marcaDagua(cod)}</button>`;
}
const marcaDagua = cod => `<span class="marca"><img src="assets/marca-branca.png" alt=""><span>Téssera · Cód. ${esc(cod)}</span></span>`;
const iconeGrade = () => '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z"/></svg>';
const tempo = km => km <= 1.5 ? `${Math.max(1, Math.round(km / 5 * 60))} min a pé` : `${Math.max(2, Math.round(km / 25 * 60))} min de carro`;

/* ---------- galeria + lightbox ---------- */
function galeria(d) {
  const lb = $('#lb'); let atual = 0;
  const mostrar = i => {
    atual = (i + d.fotos.length) % d.fotos.length;
    const f = d.fotos[atual];
    $('#lbQuadro').innerHTML = `<img src="${esc(f.src)}" alt="${esc(f.legenda)}" draggable="false">${marcaDagua(d.codigo)}`;
    $('#lbTxt').textContent = `${atual + 1} de ${d.fotos.length} · ${f.legenda}`;
    $('#lbTiras').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === atual));
    $('#lbTiras').children[atual]?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  $('#lbTiras').innerHTML = d.fotos.map((f, i) => `<button data-i="${i}" aria-label="${esc(f.legenda)}"><img src="${esc(f.src)}" alt="" loading="lazy"></button>`).join('');
  $('#lbTiras').onclick = e => { const b = e.target.closest('button'); if (b) mostrar(+b.dataset.i); };
  document.querySelectorAll('[data-foto]').forEach(b => b.onclick = () => { lb.hidden = false; document.body.style.overflow = 'hidden'; mostrar(+b.dataset.foto); $('#lbFechar').focus(); });
  const fechar = () => { lb.hidden = true; document.body.style.overflow = ''; };
  $('#lbFechar').onclick = fechar;
  $('#lbAnt').onclick = () => mostrar(atual - 1);
  $('#lbProx').onclick = () => mostrar(atual + 1);
  document.onkeydown = e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') fechar();
    if (e.key === 'ArrowLeft') mostrar(atual - 1);
    if (e.key === 'ArrowRight') mostrar(atual + 1);
  };
  let x0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) mostrar(atual + (dx < 0 ? 1 : -1)); x0 = null; });
  // dificulta salvar as fotos pelo botão direito
  document.addEventListener('contextmenu', e => { if (e.target.closest('.foto, .lb .quadro')) e.preventDefault(); });
}

/* ---------- planta ---------- */
function legendaPlanta(p) {
  return p.comodos.map(r => `<div><span><i style="background:${CORES[r.tipo] || '#eee'}"></i>${esc(r.nome)}</span><span class="num sub">${n1(r.w * r.h)} m²</span></div>`).join('');
}
function iniciarPlanta(p) {
  const palco = $('#palco');
  let vista = window.THREE ? '3d' : '2d';
  let parar = null;
  const abrir = () => {
    parar?.(); parar = null; palco.innerHTML = '';
    document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === vista));
    if (vista === '3d' && window.THREE) parar = Planta.tresD(palco, p, CORES);
    else parar = Planta.duasD(palco, p, CORES, n1, esc);
  };
  document.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { vista = b.dataset.vista; abrir(); });
  if (!window.THREE) $('[data-vista="3d"]').hidden = true;
  abrir();
}

/* ---------- região: anéis de distância ---------- */
function mapa(lista) {
  const el = $('#mapa');
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 22;
    const max = Math.max(...lista.map(p => p.km), 1);
    const esc2 = km => Math.sqrt(km / max) * R;
    const aneis = [0.5, 1, 2, 5].filter(k => k <= max * 1.05);
    const ord = [...lista].sort((a, b) => a.km - b.km);
    const pts = ord.map((p, i) => {
      const ang = p.ang ?? (-90 + i * (360 / ord.length) + (i % 2 ? 14 : 0)) * Math.PI / 180;
      const r = esc2(p.km);
      return { ...p, x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">
      ${aneis.map(k => `<circle cx="${cx}" cy="${cy}" r="${esc2(k)}" fill="none" stroke="var(--linha)" stroke-width="1.5" stroke-dasharray="4 5"/>
        <text x="${cx + 4}" y="${cy - esc2(k) - 4}" style="font-weight:500;fill:var(--sub)">${String(k).replace('.', ',')} km</text>`).join('')}
      ${pts.map(p => `<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="${CORES_PROX[p.tipo] || '#888'}" stroke-opacity=".35" stroke-width="1.5"/>`).join('')}
      ${pts.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="12" fill="${CORES_PROX[p.tipo] || '#888'}" stroke="var(--card)" stroke-width="2"/>
        <text x="${p.x}" y="${p.y + 4}" text-anchor="middle" style="fill:#fff;stroke:none">${i + 1}</text>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="16" fill="#0e4a33"/>
      <path d="M${cx - 7} ${cy + 1} L${cx} ${cy - 6} L${cx + 7} ${cy + 1} M${cx - 5} ${cy} V${cy + 7} H${cx + 5} V${cy}" stroke="#fff" stroke-width="2" fill="none" stroke-linejoin="round"/>
    </svg>`;
  };
  const ro = new ResizeObserver(draw); ro.observe(el);
}

/* ---------- financiamento ---------- */
function simulador(preco) {
  const ids = ['sEnt', 'sPrazo', 'sJuros'];
  const calc = () => {
    const ent = +$('#sEnt').value / 100, anos = +$('#sPrazo').value, ja = +$('#sJuros').value / 100;
    const fin = preco * (1 - ent), n = anos * 12, i = Math.pow(1 + ja, 1 / 12) - 1;
    const amort = fin / n, sac1 = amort + fin * i, sacN = amort + amort * i;
    const price = fin * i / (1 - Math.pow(1 + i, -n));
    $('#oEnt').textContent = `${Math.round(ent * 100)}%`;
    $('#oPrazo').textContent = `${anos} anos`;
    $('#oJuros').textContent = `${(ja * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%`;
    $('#rSac').textContent = brl(sac1);
    $('#rEnt').textContent = brl(preco * ent);
    $('#rFin').textContent = brl(fin);
    $('#rUlt').textContent = brl(sacN);
    $('#rPrice').textContent = brl(price);
    $('#rRenda').textContent = brl(sac1 / 0.3);
  };
  ids.forEach(id => $('#' + id).addEventListener('input', calc));
  calc();
}

carregar();
}
