{
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v, dec = 0) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
const n1 = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const lista = v => (Array.isArray(v) ? v : v ? [v] : []);

const CATS = {
  lazer: { nome: 'Lazer', cor: '#4caf7a' },
  compras: { nome: 'Compras', cor: '#e0a85a' },
  educacao: { nome: 'Educação', cor: '#5b8def' },
  saude: { nome: 'Saúde', cor: '#e0574a' },
  servicos: { nome: 'Serviços', cor: '#b58cd9' },
  transporte: { nome: 'Transporte', cor: '#d9c24a' },
};
// Contato fixo em todas as páginas de imóvel
const CORRETOR = {
  nome: 'Gabriel Zulian', cargo: 'Corretor e angariador', imobiliaria: 'Téssera Negócios Imobiliários',
  creci: 'CRECI 8380J', telefone: '(43) 99987-7766', whatsapp: '5543999877766',
};
// ordem em que os ambientes aparecem na página
const CORES = { social: '#e9dcc4', intimo: '#d6e4da', banho: '#cfe0ea', servico: '#e6e1d8', externo: '#dfe9c9', circulacao: '#eeeeea' };
const ORDEM_AMBIENTES = ['Fachada', 'Sala', 'Cozinha', 'Área gourmet', 'Varanda', 'Suítes', 'Quartos', 'Banheiros', 'Escritório',
  'Área de serviço', 'Área interna', 'Área externa', 'Garagem', 'Terreno', 'Área rural', 'Área comum', 'Vista', 'Outros', 'Fotos'];
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

const ICONE_ZAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z"/></svg>';

/* ---------- marca e corretor ---------- */
const params = new URLSearchParams(location.search);
// ?marca=livin troca logo, cores e textos; sem nada, Téssera
const MARCAS = {
  tessera: {
    nome: 'Téssera Negócios Imobiliários', curto: 'Téssera', creci: 'CRECI 8380J', site: 'https://www.tessera.imb.br',
    logo: 'assets/logo.png', logoClaro: 'assets/marca-branca.png', contato: CORRETOR,
  },
  livin: {
    nome: 'Livin Negócios Imobiliários', curto: 'Livin', creci: '', site: 'https://livin.imb.br',
    logo: 'assets/livin-noite.png', logoClaro: 'assets/livin-cal.png',
    contato: { nome: 'Livin Negócios Imobiliários', cargo: 'Atendimento', creci: '', telefone: '(43) 98837-0005', whatsapp: '5543988370005' },
  },
};
const MARCA_ID = Object.hasOwn(MARCAS, params.get('marca') || '') ? params.get('marca') : 'tessera';
const MARCA = MARCAS[MARCA_ID];
document.documentElement.dataset.marca = MARCA_ID;
// imóveis cadastrados no sistema interno (Livin e Téssera), publicados no site
const API_SISTEMA = 'https://sistema.livin.imb.br/api/apresentacao/';

const soDigitos = t => String(t || '').replace(/\D/g, '');
function fmtTel(dig) {
  const d = dig.startsWith('55') && dig.length > 11 ? dig.slice(2) : dig;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return dig;
}
// O sistema interno gera o link com ?c=... (dados do corretor logado, em base64url)
function corretorDoLink() {
  const c = params.get('c');
  if (!c) return null;
  try {
    const bin = atob(c.replace(/-/g, '+').replace(/_/g, '/'));
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0))));
    const nome = String(j.n || '').trim().slice(0, 60);
    if (!nome) return null;
    let zap = soDigitos(j.t);
    if (zap && !zap.startsWith('55')) zap = '55' + zap;
    return {
      nome, cargo: String(j.g || 'Corretor de imóveis').slice(0, 60), creci: String(j.r || '').slice(0, 30),
      telefone: zap ? fmtTel(zap) : MARCA.contato.telefone, whatsapp: zap.length >= 12 ? zap : MARCA.contato.whatsapp,
    };
  } catch { return null; }
}
const COR = { ...(corretorDoLink() || MARCA.contato), imobiliaria: MARCA.nome };
const primeiroNome = n => n === MARCA.nome ? MARCA.curto : n.split(' ')[0];

// logo e nome da marca no topo
{
  const logo = document.getElementById('logoTopo');
  logo.src = MARCA.logo; logo.alt = MARCA.nome;
  document.getElementById('marcaLink').setAttribute('aria-label', MARCA.nome);
  document.title = `Imóvel ${MARCA.curto}`;
}
// Gerar PDF: carrega todas as fotos antes de abrir a janela de impressão ("Salvar como PDF")
async function gerarPDF() {
  const b = $('#pdf');
  b.disabled = true;
  document.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
  await Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => {
    i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 8000);
  })));
  b.disabled = false;
  print();
}
$('#pdf').addEventListener('click', gerarPDF);

/* ---------- código do imóvel ---------- */
function codigoAtual() {
  const q = params.get('codigo') || params.get('cod');
  const h = location.hash.replace('#', '');
  const c = (q || (/^[A-Za-z]{1,4}\d{2,}$/.test(h) ? h : '')).toUpperCase();
  return c.replace(/[^A-Z0-9-]/g, '');
}
$('#busca').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#cod').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!c) return;
  if (/^https?:$/.test(location.protocol) && !/claude/.test(location.hostname)) { params.set('codigo', c); location.search = params.toString(); }
  else { location.hash = c; carregar(); }
});
addEventListener('hashchange', () => carregar());

async function carregar() {
  const cod = codigoAtual();
  $('#cod').value = cod;
  if (!cod) {
    $('#app').innerHTML = `<div class="vazio"><h1>Qual imóvel você quer ver?</h1>
      <p class="sub">Digite o código do imóvel no campo acima, por exemplo CA0183.</p></div>`;
    $('#cod').focus();
    return;
  }
  try {
    render(await buscarDados(cod));
  } catch (e) {
    const zap = `https://wa.me/${COR.whatsapp}?text=${encodeURIComponent(`Olá, ${primeiroNome(COR.nome)}! Tenho interesse no imóvel ${cod}.`)}`;
    $('#app').innerHTML = `<div class="vazio"><h1>Imóvel ${esc(cod)} ainda não está nesta página</h1>
      <p class="sub">Confira o código. Imóveis recém-cadastrados entram aqui na atualização diária (de madrugada).
      Enquanto isso, veja o anúncio no site da ${MARCA.curto} ou fale com o corretor.</p>
      <p class="acoes-vazio"><a class="btn laranja" href="${MARCA.site}/imovel/${encodeURIComponent(cod.toLowerCase())}" target="_blank" rel="noopener">Ver no site da ${MARCA.curto}</a>
      <a class="btn contorno" href="${zap}" target="_blank" rel="noopener">WhatsApp · ${esc(COR.nome)}</a></p></div>`;
    document.title = `Imóvel não encontrado · ${MARCA.curto}`;
  }
}

// Téssera: primeiro os dados copiados do site (sincronização diária), depois o sistema interno.
// Livin: só o sistema interno (os imóveis da Livin não estão no site da Téssera).
async function buscarDados(cod) {
  const fontes = MARCA_ID === 'livin' ? [API_SISTEMA + cod] : [`dados/${cod}.json`, API_SISTEMA + cod];
  for (const url of fontes) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (r.ok) return await r.json();
    } catch { /* tenta a próxima fonte */ }
  }
  throw new Error('nao-encontrado');
}

/* ---------- página ---------- */
function render(d) {
  marcaGravada = !!d.fotosComMarca;
  fotosDoSite = !!d.fotosRemotas;
  const v = d.valores, m = d.medidas, c = d.condominio || {}, end = d.endereco, cor = COR;
  const grupos = agrupar(d.fotos);
  const fins = [v.venda && 'venda', v.locacao && 'locacao'].filter(Boolean);
  const finInicial = fins.includes(params.get('finalidade')) ? params.get('finalidade') : fins[0];
  const fachada = d.fotos.find(f => /fachada/i.test(f.legenda)) || d.fotos[d.fotos.length > 1 ? 1 : 0];
  const zapLink = fin => `https://wa.me/${cor.whatsapp}?text=${encodeURIComponent(`Olá, ${primeiroNome(cor.nome)}! Tenho interesse ${fin === 'locacao' ? 'em alugar' : fin === 'venda' ? 'em comprar' : 'n'}o imóvel ${d.codigo} (${d.titulo}).`)}`;

  document.title = `${d.tipo} ${end.bairro} · ${d.codigo} · ${MARCA.curto}`;
  $('#pdf').hidden = false;
  $('#onde').innerHTML = `<b>${esc(d.tipo)} · ${esc(end.bairro)}</b>${esc(end.cidade)} · ${esc(end.uf)}`;

  const un = m.unidade || 'm²';
  const rArea = m.rotuloArea || 'Área privativa', rTotal = m.rotuloAreaTotal || 'Área total';
  const suitesTxt = !m.quartos ? null : m.suites === m.quartos ? plural(m.suites, 'suíte', 'suítes') : plural(m.quartos, 'quarto', 'quartos');
  const capaDados = [
    m.areaPrivativa ? [rArea, fmtArea(m.areaPrivativa, un), true] : m.areaTotal ? [rTotal, fmtArea(m.areaTotal, un), true] : null,
    suitesTxt ? ['Tipologia', suitesTxt] : null,
    m.vagas ? ['Vagas', plural(m.vagas, 'vaga', 'vagas')] : null,
    m.andar ? ['Andar', `${m.andar}º`] : m.banheiros ? ['Banheiros', m.banheiros] : null,
    v.venda ? ['Venda', brl(v.venda), true] : null,
    v.locacao ? ['Aluguel', brl(v.locacao) + '/mês', true] : null,
    !v.venda && !v.locacao ? ['Valor', 'Sob consulta', true] : null,
  ].filter(Boolean);

  const dados = [
    ['Quartos', m.quartos || null], ['Suítes', m.suites || null], ['Banheiros', m.banheiros || null], ['Vagas', m.vagas || null],
    ['Andar', m.andar && `${m.andar}º`], ['Posição solar', m.posicaoSolar], ['Face', m.face], ['Situação', d.situacao],
  ].filter(x => x[1] != null && x[1] !== '');

  $('#app').innerHTML = `
  ${d.exemplo ? '<div class="exemplo">Dados e fotos de exemplo, para aprovação do layout</div>' : ''}
  ${d.indisponivel ? '<div class="exemplo">Este imóvel saiu do site da ${MARCA.curto} e pode não estar mais disponível. Fale com o corretor.</div>' : ''}
  <section class="capa">
    <div class="capa-txt">
      <span class="sobre">${fins.length ? fins.map(f => f === 'venda' ? 'Venda' : 'Locação').join(' · ') : 'Sob consulta'}</span>
      <span class="barra"></span>
      <h1>${esc(d.titulo)}</h1>
      <p class="end">${end.rua ? `${esc(end.rua)} · ` : ''}${esc(end.bairro)}, ${esc(end.cidade)}/${esc(end.uf)}</p>
      ${c.nome ? `<p class="chamada">${esc(c.nome)}${c.entrega ? ` · entregue em ${esc(c.entrega)}` : ''}</p>` : ''}
      <div class="pils"><span class="pilula">Cód. ${esc(d.codigo)}</span>${d.situacao ? `<span class="pilula l">${esc(d.situacao)}</span>` : ''}</div>
      <div class="capa-dados">${capaDados.map(([k, x, l]) => `<div><span class="rotulo">${esc(k)}</span><b class="num ${l ? 'l' : ''}">${esc(x)}</b></div>`).join('')}</div>
    </div>
    <div class="capa-foto">${fotoBtn(d.fotos[0], 0, d.codigo)}</div>
  </section>

  <div class="band"><div class="wrap">
    <div class="faixa">${d.fotos.slice(1, 6).map((f, k) => fotoBtn(f, k + 1, d.codigo, k === 4 && d.fotos.length > 6 ? d.fotos.length - 6 : 0)).join('')}</div>
  </div></div>

  <div class="band"><div class="wrap corpo">
    <aside class="lateral">
      <div class="valores">
        ${fins.length > 1 ? `<div class="tabs" role="group" aria-label="Finalidade">${fins.map(f => `<button data-fin="${f}" aria-pressed="${f === finInicial}">${f === 'venda' ? 'Venda' : 'Locação'}</button>`).join('')}</div>` : ''}
        <div class="in" id="valoresIn"></div>
      </div>
    </aside>

    <div class="principal">
      ${ambientesHTML(grupos, d.codigo)}

      <section class="sec desc" id="imovel">
        <div class="cab-sec"><div><h2>O imóvel</h2></div><p>${esc(d.tipo)} · ${esc(end.bairro)}</p></div>
        ${d.descricao.map(p => Array.isArray(p) ? `<ul class="lista lista-desc">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(p)}</p>`).join('')}
        ${d.avisoDescricao ? `<p class="aviso">${esc(d.avisoDescricao)}</p>` : ''}
        <div class="dados">${dados.map(([k, x, l]) => `<div><span class="rotulo">${esc(k)}</span><b class="${l ? 'l' : ''}">${esc(x)}</b></div>`).join('')}</div>
      </section>

      ${metragemHTML(d, rArea, rTotal)}

      ${d.planta ? `<section class="sec" id="planta">
        <div class="cab-sec"><div><h2>Planta 3D</h2></div><p>${n1(m.areaPrivativa || 0)} m² em ${d.planta.comodos.filter(r => r.tipo !== 'circulacao').length} ambientes</p></div>
        <div class="planta">
          <div class="abas" role="group" aria-label="Visualização da planta">
            <button aria-pressed="true" data-vista="3d">3D</button>
            <button aria-pressed="false" data-vista="2d">Planta baixa</button>
            <span class="dica">Arraste para girar · role para aproximar</span>
          </div>
          <div class="palco" id="palco"></div>
          <div class="legenda-planta">${d.planta.comodos.filter(r => r.tipo !== 'circulacao').map(r => `<div><span><i style="background:${CORES[r.tipo] || '#eee'}"></i>${esc(r.nome)}</span><span class="num sub">${n1(r.w * r.h)} m²</span></div>`).join('')}</div>
        </div>
        ${d.planta.ilustrativa ? '<p class="aviso">Planta ilustrativa, montada a partir da área, dos cômodos e dos ambientes citados no anúncio. Disposição e medidas são aproximadas.</p>' : ''}
      </section>` : ''}
      ${!d.planta && typeof d.plantaUrl === 'string' && d.plantaUrl.startsWith(new URL(API_SISTEMA).origin + '/planta-3d/') ? `<section class="sec planta-externa" id="planta">
        <div class="cab-sec"><div><h2>Planta 3D</h2></div><p>Arraste para girar · role para aproximar</p></div>
        <iframe class="palco" src="${esc(d.plantaUrl)}" title="Planta 3D" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" loading="lazy" style="width:100%;border:1px solid var(--linha);border-radius:14px"></iframe>
      </section>` : ''}

      ${lista(d.destaques).length || lista(d.caracteristicas?.['Imóvel']).length ? `<section class="sec" id="caracteristicas">
        <div class="listas">
          ${lista(d.destaques).length ? `<div><h3>Destaques</h3><ul class="lista forte">${d.destaques.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          ${lista(d.caracteristicas?.['Imóvel']).length ? `<div><h3>No imóvel</h3><ul class="lista">${d.caracteristicas['Imóvel'].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        </div>
      </section>` : ''}

      ${d.condominio && (c.sobre || c.construtora || c.entrega || c.torres || c.totalUnidades || lista(d.caracteristicas?.['Condomínio']).length) ? `<section class="sec" id="condominio">
        <div class="cab-sec"><div><h2>${esc(c.nome)}</h2></div><p>O condomínio</p></div>
        ${c.sobre ? `<p style="margin:0;max-width:68ch">${esc(c.sobre)}</p>` : ''}
        <div class="ficha">${[
          ['Construtora', c.construtora], ['Entrega', c.entrega], ['Estrutura', [c.torres && plural(c.torres, 'torre', 'torres'), c.pavimentos && `${c.pavimentos} pavimentos`].filter(Boolean).join(' · ')],
          ['Unidades', [c.totalUnidades && `${c.totalUnidades} unidades`, c.unidadesPorAndar && `${c.unidadesPorAndar} por andar`].filter(Boolean).join(' · ')],
          ['Elevadores', c.elevadores], ['Administradora', c.administradora],
        ].filter(x => x[1] != null && x[1] !== '').map(([k, x]) => `<div><span class="rotulo">${esc(k)}</span><b>${esc(x)}</b></div>`).join('')}</div>
        ${lista(d.caracteristicas?.['Condomínio']).length ? `<h3 style="margin-top:28px">Lazer e áreas comuns</h3>
          <div class="listas">${metades(d.caracteristicas['Condomínio']).map(p => `<ul class="lista">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</div>` : ''}
        ${d.fontes?.condominio ? `<span class="fonte">Fonte das informações do condomínio: ${esc(d.fontes.condominio)}</span>` : ''}
      </section>` : ''}

      ${d.regiao ? regiaoHTML(d) : ''}

      <section class="sec" id="ficha">
        <div class="cab-sec"><div><h2>Ficha técnica</h2></div><p>Atualizada em ${new Date(d.atualizadoEm + 'T12:00').toLocaleDateString('pt-BR')}</p></div>
        <div class="tecnica"><table><tbody>${[
          ['Código', d.codigo], ['Anúncio', d.tituloSite], ['Tipo', d.tipo], ['Finalidade', fins.map(f => f === 'venda' ? 'Venda' : 'Locação').join(' e ') || null],
          [rArea, fmtArea(m.areaPrivativa, un)], [rTotal, fmtArea(m.areaTotal, un)],
          ['Quartos', m.quartos ? `${m.quartos}${m.suites ? ` (${plural(m.suites, 'suíte', 'suítes')})` : ''}` : null], ['Banheiros', m.banheiros || null], ['Vagas de garagem', m.vagas || null],
          ['Andar', m.andar ? `${m.andar}º` : null], ['Posição solar', m.posicaoSolar],
          ['Valor de venda', v.venda ? brl(v.venda) : null], [un === 'm²' ? `Valor do m² (${rArea.toLowerCase()})` : `Valor por ${un === 'alqueire' ? 'alqueire' : 'hectare'}`, v.venda && m.areaPrivativa ? brl(v.venda / m.areaPrivativa) : null],
          ['Aluguel', v.locacao ? `${brl(v.locacao)} por mês` : null],
          ['Condomínio', v.condominio ? `${brl(v.condominio)} por mês` : null], ['IPTU', v.iptuAnual ? `${brl(v.iptuAnual)} por ano` : null],
          ['Edifício', c.nome], ['Construtora', c.construtora],
          ['Localização', `${end.rua ? end.rua + ', ' : ''}${end.bairro}, ${end.cidade}/${end.uf}${end.cep ? ', CEP ' + end.cep : ''}`],
        ].filter(x => x[1] != null && x[1] !== '').map(([k, x]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(x)}</td></tr>`).join('')}</tbody></table></div>
      </section>
    </div>
  </div></div>

  <section class="fim">
    <div class="fim-txt">
      <span class="sobre">Fale com o corretor</span>
      <span class="barra"></span>
      <h1>${esc(cor.nome)}</h1>
      <p>${esc(cor.cargo)} · ${esc(cor.imobiliaria)}${cor.creci && cor.creci !== MARCA.creci ? ` · ${esc(cor.creci)}` : ''}</p>
      <a class="tel num" href="tel:+${esc(cor.whatsapp)}">${esc(cor.telefone)}</a>
      <p style="font-size:14px">Visitas, documentação e condições sob consulta com o corretor.</p>
      <div class="btns"><a class="btn laranja" href="${zapLink()}" target="_blank" rel="noopener">${ICONE_ZAP} Agendar visita</a></div>
      <img src="${MARCA.logoClaro}" alt="${esc(MARCA.nome)}">
      <p class="legal">Imagens e informações sujeitas a alteração sem aviso prévio. Valores de condomínio e IPTU informados pelo proprietário ou administradora.</p>
    </div>
    <div class="fim-foto"><img src="${esc(fachada.src)}" alt=""></div>
  </section>
  <footer class="band"><div class="wrap">
    <span><b>${esc(cor.nome)}</b> · ${esc(cor.telefone)}</span>
    <span>${[cor.creci && cor.creci !== MARCA.creci ? `${cor.nome.split(' ')[0]}: ${cor.creci}` : '', MARCA.nome, MARCA.creci, 'Londrina/PR'].filter(Boolean).map(esc).join(' · ')}</span>
  </div></footer>`;

  // valores por finalidade
  const valores = fin => {
    if (!fin) {
      $('#valoresIn').innerHTML = `<small class="rotulo">Valor</small><div class="preco">Sob consulta</div>
        <p class="obs" style="margin-top:8px">Fale com o corretor para saber valores e condições.</p>
        <a class="btn laranja" href="${zapLink()}" target="_blank" rel="noopener">${ICONE_ZAP} Consultar valor</a>
        <div class="corretor"><span class="ini">${esc(cor.nome.split(' ').map(p => p[0]).slice(0, 2).join(''))}</span>
          <span><b>${esc(cor.nome)}</b><br><span class="sub">${esc(cor.cargo)} · <span class="num">${esc(cor.telefone)}</span></span></span></div>`;
      return;
    }
    const iptuMes = v.iptuAnual ? v.iptuAnual / 12 : 0;
    const linhas = [];
    let topo;
    if (fin === 'venda') {
      topo = `<small class="rotulo">Valor de venda</small><div class="preco num">${brl(v.venda)}</div>
        ${m.areaPrivativa ? `<div class="m2"><span class="num">${brl(v.venda / m.areaPrivativa)}</span> por ${un === 'm²' ? `m² de ${rArea.toLowerCase()}` : un === 'alqueire' ? 'alqueire' : 'hectare'}</div>` : ''}`;
      if (v.condominio) linhas.push(['Condomínio', brl(v.condominio)]);
      else if (c.nome) linhas.push(['Condomínio', '<span class="sub" style="font-weight:500">a consultar</span>']);
      if (iptuMes) linhas.push([`IPTU <span class="sub">(${brl(v.iptuAnual)}/ano)</span>`, brl(iptuMes)]);
      else if (!/rural|terreno/i.test(rArea + d.tipo)) linhas.push(['IPTU', '<span class="sub" style="font-weight:500">a consultar</span>']);
      if (v.condominio && iptuMes) linhas.push(['Encargos mensais', brl(v.condominio + iptuMes), true]);
    } else {
      topo = `<small class="rotulo">Aluguel</small><div class="preco num">${brl(v.locacao)}<small> /mês</small></div>
        <div class="m2">Valor do aluguel, sem os encargos</div>`;
      linhas.push(['Aluguel', brl(v.locacao)]);
      if (v.condominio) linhas.push(['Condomínio', brl(v.condominio)]);
      if (iptuMes) linhas.push(['IPTU', brl(iptuMes)]);
      if (v.seguroIncendioMensal) linhas.push(['Seguro incêndio', brl(v.seguroIncendioMensal)]);
      linhas.push(['Total mensal', brl(v.locacao + (v.condominio || 0) + iptuMes + (v.seguroIncendioMensal || 0)), true]);
    }
    const obs = fin === 'venda'
      ? (v.aceitaPermuta ? '<p class="obs"><b>Aceita permuta</b> · consulte condições</p>' : '')
      : (lista(v.garantias).length ? `<p class="obs"><b>Garantias:</b> ${v.garantias.map(esc).join(', ')}</p>` : '');
    $('#valoresIn').innerHTML = `${topo}
      <div class="linhas">${linhas.map(([k, x, t]) => `<div class="${t ? 'total' : ''}"><span>${k}</span><b class="num">${x}</b></div>`).join('')}</div>
      ${obs}
      <a class="btn laranja" href="${zapLink(fin)}" target="_blank" rel="noopener">${ICONE_ZAP} ${fin === 'venda' ? 'Quero comprar' : 'Quero alugar'}</a>
      <div class="corretor"><span class="ini">${esc(cor.nome.split(' ').map(p => p[0]).slice(0, 2).join(''))}</span>
        <span><b>${esc(cor.nome)}</b><br><span class="sub">${esc(cor.cargo)} · <span class="num">${esc(cor.telefone)}</span></span></span></div>`;
    document.querySelectorAll('[data-fin]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fin === fin));
  };
  document.querySelectorAll('[data-fin]').forEach(b => b.onclick = () => valores(b.dataset.fin));
  valores(finInicial);

  const visor = criarVisor(d.codigo);
  document.querySelectorAll('[data-foto]').forEach(b => b.onclick = () => visor(d.fotos, +b.dataset.foto));
  if (d.planta) iniciarPlanta(d.planta);
  document.querySelectorAll('[data-grupo]').forEach(b => b.onclick = () => visor(grupos[+b.dataset.grupo].fotos, +b.dataset.i));
  if (d.regiao) mapa(d.regiao.proximidades);
}

function agrupar(fotos) {
  const mapa = new Map();
  fotos.forEach(f => { const a = f.ambiente || 'Fotos'; if (!mapa.has(a)) mapa.set(a, []); mapa.get(a).push(f); });
  const pos = a => { const k = ORDEM_AMBIENTES.indexOf(a); return k < 0 ? 99 : k; };
  return [...mapa.entries()].sort((x, y) => pos(x[0]) - pos(y[0])).map(([nome, fotos]) => ({ nome, fotos }));
}

function ambientesHTML(grupos, cod) {
  if (!grupos.length) return '';
  const total = grupos.reduce((s, g) => s + g.fotos.length, 0);
  const so = grupos.length === 1 && grupos[0].nome === 'Fotos';
  return `<section class="sec" id="ambientes">
    <div class="cab-sec"><div><h2>${so ? 'Fotos' : 'Fotos por ambiente'}</h2></div><p>${plural(total, 'foto', 'fotos')}</p></div>
    ${so ? '' : `<nav class="chips" aria-label="Ambientes">${grupos.map(g => `<a href="#amb-${slug(g.nome)}">${esc(g.nome)} <span>${g.fotos.length}</span></a>`).join('')}</nav>`}
    <div class="ambs">${grupos.map((g, gi) => `<div class="amb n${Math.min(g.fotos.length, 3)}" id="amb-${slug(g.nome)}">
      ${so ? '' : `<h3>${esc(g.nome)} <span class="sub">· ${plural(g.fotos.length, 'foto', 'fotos')}</span></h3>`}
      <div class="grade-fotos">${g.fotos.map((f, i) => `<button class="foto ${tamanho(g.fotos.length, i)}" data-grupo="${gi}" data-i="${i}" aria-label="Abrir foto: ${esc(f.legenda)}">
        <img src="${esc(f.src)}" alt="${esc(f.legenda)}" loading="lazy" draggable="false">${marcaDagua(cod)}
        ${/^Foto \d+$/.test(f.legenda) ? '' : `<span class="leg">${esc(f.legenda)}</span>`}</button>`).join('')}</div>
    </div>`).join('')}</div>
  </section>`;
}

// destaca fotos para que a grade de 3 colunas feche sem buracos:
// n múltiplo de 3 (≥6): primeira grande (2×2); resto 2: uma larga; resto 1: duas largas
function tamanho(n, i) {
  if (n < 3) return '';
  if (n % 3 === 0) return n >= 6 && i === 0 ? 'g' : '';
  if (n % 3 === 2) return i === 0 ? 'w' : '';
  return i === 0 || i === 2 ? 'w' : '';
}

// área com a unidade do anúncio (m², alqueire paulista ou hectare)
const ALQ = 24200;
const fmtArea = (x, un = 'm²') => x ? `${n1(x)} ${un === 'alqueire' && x !== 1 ? 'alqueires' : un}` : null;
const emM2 = (x, un = 'm²') => x ? (un === 'alqueire' ? x * ALQ : un === 'ha' ? x * 10000 : x) : null;

function metragemHTML(d, rArea, rTotal) {
  const m = d.medidas, v = d.valores, un = m.unidade || 'm²';
  const aP = m.areaPrivativa || null;
  if (!aP && !m.areaTotal) return '';
  const terreno = m.areaTotal && /terreno/i.test(rTotal);
  const prof = terreno && m.frente ? (m.fundo || m.areaTotal / m.frente) : null;
  const rural = un !== 'm²';
  const base = aP || m.areaTotal;
  const itens = [
    aP ? [rArea, fmtArea(aP, un), true] : null,
    m.areaTotal ? [rTotal, fmtArea(m.areaTotal, un), true] : null,
    rural && un === 'alqueire' ? ['Em hectares', `≈ ${n1(base * 2.42)} ha`] : null,
    rural ? ['Em metros quadrados', `≈ ${Math.round(emM2(base, un)).toLocaleString('pt-BR')} m²`] : null,
    m.frente ? ['Frente do terreno', `${n1(m.frente)} m`] : null,
    prof ? [m.fundo ? 'Fundo do terreno' : 'Profundidade (aprox.)', `${m.fundo ? '' : '≈ '}${n1(prof)} m`] : null,
    v.venda && aP ? [rural ? `Valor por ${un === 'alqueire' ? 'alqueire' : 'hectare'}` : `Valor do m² (${rArea.toLowerCase()})`, brl(v.venda / aP)] : null,
    v.venda && terreno ? ['Valor do m² do terreno', brl(v.venda / m.areaTotal)] : null,
    v.locacao && aP && !rural ? ['Aluguel por m²', brl(v.locacao / aP, 2)] : null,
  ].filter(Boolean);
  const pct = m.areaTotal && aP ? Math.round(aP / m.areaTotal * 100) : null;
  // desenho do terreno em escala, quando há frente; senão, barras comparando as áreas
  let fig = '';
  if (prof) {
    const W = 300, k = Math.min(240 / m.frente, 240 / prof), w = m.frente * k, h = prof * k, x = (W - w) / 2, y = 30;
    fig = `<svg viewBox="0 0 ${W} ${h + 70}" class="lote" role="img" aria-label="Terreno de ${n1(m.frente)} por ${n1(prof)} metros">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="t"/>
      <text x="${W / 2}" y="${y + h / 2 - 4}" text-anchor="middle" class="big">${n1(m.areaTotal)} m²</text>
      <text x="${W / 2}" y="${y + h / 2 + 18}" text-anchor="middle">terreno</text>
      <line x1="${x}" y1="${y + h + 16}" x2="${x + w}" y2="${y + h + 16}" class="c"/>
      <text x="${W / 2}" y="${y + h + 36}" text-anchor="middle">frente ${n1(m.frente)} m</text>
      <line x1="${x - 14}" y1="${y}" x2="${x - 14}" y2="${y + h}" class="c"/>
      <text transform="translate(${x - 22},${y + h / 2}) rotate(-90)" text-anchor="middle">${m.fundo ? '' : '≈ '}${n1(prof)} m</text>
      <text x="${W / 2}" y="${y - 10}" text-anchor="middle" class="rua">rua</text>
    </svg>`;
  } else if (m.areaTotal && aP && pct <= 100) {
    fig = `<div class="barras">
      <div><span>${esc(rTotal)}</span><i style="width:100%"></i><b>${esc(fmtArea(m.areaTotal, un))}</b></div>
      <div><span>${esc(rArea)}</span><i class="a" style="width:${pct}%"></i><b>${esc(fmtArea(aP, un))}</b></div></div>`;
  }
  return `<section class="sec" id="metragem">
    <div class="cab-sec"><div><h2>Metragem</h2></div><p>${pct && terreno ? `${rArea} equivale a ${pct}% do terreno` : 'Áreas informadas no anúncio'}</p></div>
    <div class="metragem ${fig ? '' : 'so'}">
      ${fig ? `<div class="fig-m">${fig}</div>` : ''}
      <div class="ficha">${itens.map(([k, x, l]) => `<div><span class="rotulo">${esc(k)}</span><b class="num ${l ? 'l' : ''}">${esc(x)}</b></div>`).join('')}</div>
    </div>
  </section>`;
}

const metades = arr => { const k = Math.ceil(arr.length / 2); return [arr.slice(0, k), arr.slice(k)]; };

let marcaGravada = false, fotosDoSite = false;
function fotoBtn(f, i, cod, mais = 0) {
  return `<button class="foto" data-foto="${i}" aria-label="Abrir foto: ${esc(f.legenda)}">
    <img src="${esc(f.src)}" alt="${esc(f.legenda)}" loading="${i < 3 ? 'eager' : 'lazy'}" draggable="false">
    ${marcaDagua(cod)}${mais ? `<span class="mais">+${plural(mais, 'foto', 'fotos')}</span>` : ''}</button>`;
}
// fotos do site já têm o emblema da Téssera no centro: só acrescenta o código no canto
const marcaDagua = cod => marcaGravada ? '' : fotosDoSite ? `<span class="marca"><span>${MARCA.curto} · Cód. ${esc(cod)}</span></span>`
  : `<span class="marca"><img src="${MARCA.logoClaro}" alt=""><span>${MARCA.curto} · Cód. ${esc(cod)}</span></span>`;
const tempo = km => km <= 1.5 ? `${Math.max(1, Math.round(km / 5 * 60))} min a pé` : `${Math.max(2, Math.round(km / 30 * 60))} min de carro`;

/* ---------- região ---------- */
function regiaoHTML(d) {
  const ps = [...d.regiao.proximidades].sort((a, b) => a.km - b.km).map((p, i) => ({ ...p, n: i + 1 }));
  const perto = ps.filter(p => p.km <= 1).length;
  const min = t => ps.find(p => p.tipo === t);
  const resumo = [
    [perto, 'locais a até 1 km'],
    min('compras') && [`${n1(min('compras').km)} km`, 'do mercado mais próximo'],
    min('educacao') && [`${n1(min('educacao').km)} km`, 'da escola mais próxima'],
  ].filter(Boolean);
  const grupos = Object.keys(CATS).map(t => [t, ps.filter(p => p.tipo === t)]).filter(([, l]) => l.length);
  return `<section class="sec" id="regiao">
    <div class="cab-sec"><div><h2>O que tem na região</h2></div><p>${esc(d.endereco.bairro)} · ${esc(d.endereco.cidade)}</p></div>
    <div class="regiao">
      <div class="mapa" id="mapa" role="img" aria-label="Distâncias do imóvel até os pontos de interesse"></div>
      <div>
        <p style="margin:0 0 18px">${esc(d.regiao.sobre)}</p>
        <div class="resumo">${resumo.map(([b, s]) => `<div><b class="num">${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>
      </div>
    </div>
        <div class="cats">${grupos.map(([t, l]) => `<div class="cat"><h4><i style="background:${CATS[t].cor}"></i>${CATS[t].nome}</h4><ul>${l.map(p =>
          `<li><span>${esc(p.nome)}${p.categoria ? `<small class="cat-tipo">${esc(p.categoria)}</small>` : ''}</span><b class="num">${n1(p.km)} km<small>${tempo(p.km)}</small></b></li>`).join('')}</ul></div>`).join('')}</div>
    <p class="aviso">Distâncias em linha reta, aproximadas. Fonte: ${esc(d.fontes?.regiao || MARCA.curto)}. <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.endereco.lat != null ? d.endereco.lat + ',' + d.endereco.lng : d.regiao.centro ? d.regiao.centro.lat + ',' + d.regiao.centro.lng : `${d.endereco.bairro}, ${d.endereco.cidade} ${d.endereco.uf}`)}" target="_blank" rel="noopener">Ver no mapa</a></p>
  </section>`;
}

function mapa(lista) {
  const el = $('#mapa');
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 26;
    const max = Math.max(...lista.map(p => p.km), 1);
    const r = km => Math.sqrt(km / max) * R;
    const aneis = [0.5, 1, 2, 5, 10].filter(k => k <= max * 1.05);
    // cada categoria ocupa um setor, para os pontos não se amontoarem
    const tipos = Object.keys(CATS).filter(t => lista.some(p => p.tipo === t));
    const pts = tipos.flatMap((t, ti) => {
      const l = lista.filter(p => p.tipo === t).sort((a, b) => a.km - b.km);
      const a0 = -Math.PI / 2 + ti * 2 * Math.PI / tipos.length, setor = 2 * Math.PI / tipos.length;
      return l.map((p, i) => {
        const ang = p.ang ?? a0 + setor * (i + 0.5) / l.length;
        return { ...p, x: cx + Math.cos(ang) * r(p.km), y: cy + Math.sin(ang) * r(p.km), cor: CATS[t].cor };
      });
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">
      ${aneis.map(k => `<circle cx="${cx}" cy="${cy}" r="${r(k)}" fill="none" stroke="#2c5a47" stroke-width="1.5" stroke-dasharray="4 5"/>
        <text x="${cx + 5}" y="${cy - r(k) - 5}" fill="#9fb5a9">${String(k).replace('.', ',')} km</text>`).join('')}
      ${pts.map(p => `<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="${p.cor}" stroke-opacity=".35" stroke-width="1.5"/>`).join('')}
      ${pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="7" fill="${p.cor}" stroke="#0b2a20" stroke-width="2"><title>${esc(p.nome)}: ${n1(p.km)} km</title></circle>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="17" fill="#eadcc2"/>
      <path d="M${cx - 7} ${cy + 1} L${cx} ${cy - 6} L${cx + 7} ${cy + 1} M${cx - 5} ${cy} V${cy + 7} H${cx + 5} V${cy}" stroke="#0b2a20" stroke-width="2" fill="none" stroke-linejoin="round"/>
      ${tipos.map((t, i) => `<g transform="translate(14,${H - 14 - (tipos.length - 1 - i) * 18})"><circle r="5" cy="-4" fill="${CATS[t].cor}"/><text x="10" fill="#dfe8e3">${CATS[t].nome}</text></g>`).join('')}
    </svg>`;
  };
  const ro = new ResizeObserver(draw); ro.observe(el);
}

/* ---------- visor de fotos ---------- */
function criarVisor(cod) {
  const lb = $('#lb'); let fotos = [], atual = 0, comMarca = true;
  const mostrar = i => {
    atual = (i + fotos.length) % fotos.length;
    const f = fotos[atual];
    $('#lbQuadro').innerHTML = `<img src="${esc(f.src)}" alt="${esc(f.legenda)}" draggable="false">${comMarca ? marcaDagua(cod) : ''}`;
    $('#lbTxt').textContent = `${atual + 1} de ${fotos.length} · ${f.legenda}`;
    $('#lbTiras').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === atual));
    $('#lbTiras').children[atual]?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  const fechar = () => { lb.hidden = true; document.body.style.overflow = ''; };
  $('#lbTiras').onclick = e => { const b = e.target.closest('button'); if (b) mostrar(+b.dataset.i); };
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
  lb.ontouchstart = e => { x0 = e.touches[0].clientX; };
  lb.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) mostrar(atual + (dx < 0 ? 1 : -1)); x0 = null; };
  document.addEventListener('contextmenu', e => { if (e.target.closest('.foto, .lb .quadro')) e.preventDefault(); });
  return (lista, i, marca = true) => {
    fotos = lista; comMarca = marca;
    $('#lbTiras').innerHTML = fotos.map((f, k) => `<button data-i="${k}" aria-label="${esc(f.legenda)}"><img src="${esc(f.src)}" alt="" loading="lazy"></button>`).join('');
    lb.hidden = false; document.body.style.overflow = 'hidden'; mostrar(i); $('#lbFechar').focus();
  };
}

/* ---------- planta 3D / baixa ---------- */
function iniciarPlanta(p) {
  const palco = $('#palco');
  let vista = window.THREE ? '3d' : '2d', parar = null;
  const abrir = () => {
    parar?.(); parar = null; palco.innerHTML = '';
    document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === vista));
    parar = vista === '3d' && window.THREE ? Planta.tresD(palco, p, CORES) : Planta.duasD(palco, p, CORES, n1, esc);
  };
  document.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { vista = b.dataset.vista; abrir(); });
  if (!window.THREE) $('[data-vista="3d"]').hidden = true;
  // no PDF a planta sai em 2D (o 3D não imprime)
  addEventListener('beforeprint', () => { if (vista === '3d') { vista = '2d'; abrir(); } });
  abrir();
}

document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName === 'IMG' && img.closest('.foto')) img.closest('.foto').hidden = true;
}, true);

carregar();
}
