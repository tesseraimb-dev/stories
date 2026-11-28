// Monta uma planta ILUSTRATIVA a partir do que o anúncio informa: área, quartos, suítes,
// banheiros, vagas e ambientes citados na descrição. Não é a planta real do imóvel.
// Saída no formato usado pela página: { ilustrativa, peDireito, comodos: [{nome,tipo,x,y,w,h}] } (metros).
export function gerarPlanta({ areaPrivativa, quartos = 0, suites = 0, banheiros = 0, vagas = 0, casa = false, amenities = [], descricao = '' }) {
  if (!areaPrivativa || areaPrivativa < 20) return null;
  const tem = re => re.test(descricao);
  const am = new Set(amenities);
  const r1 = v => Math.round(v * 10) / 10;

  // áreas-base em m², depois escaladas para somar a área do anúncio
  const social = [], intimo = [];
  const varanda = !casa && (am.has('BALCONY') || am.has('GOURMET_BALCONY') || tem(/varanda|sacada/i));
  const gourmet = am.has('BARBECUE_GRILL') || tem(/gourmet|churrasqueira/i);
  if (varanda) social.push({ nome: gourmet ? 'Varanda gourmet' : 'Varanda', tipo: 'externo', a: gourmet ? 11 : 7 });
  social.push({ nome: 'Estar e jantar', tipo: 'social', a: casa ? 34 : 26 });
  social.push({ nome: casa && gourmet ? 'Cozinha e gourmet' : 'Cozinha', tipo: 'servico', a: casa && gourmet ? 22 : 11 });
  social.push({ nome: 'Área de serviço', tipo: 'servico', a: 5 });
  if (tem(/despensa|dispensa/i)) social.push({ nome: 'Despensa', tipo: 'servico', a: 3 });
  const banhosSuite = Math.min(suites, banheiros);
  let sobra = Math.max(0, banheiros - banhosSuite);
  const quartosSimples = Math.max(0, quartos - suites);
  if (sobra > 0 && (quartosSimples > 0 || tem(/social|bwc/i))) { social.push({ nome: 'Banho social', tipo: 'banho', a: 4 }); sobra--; }
  if (sobra > 0) { social.push({ nome: 'Lavabo', tipo: 'banho', a: 2.6 }); sobra--; }
  if (am.has('OFFICE') || tem(/escrit[oó]rio|home office/i)) social.push({ nome: 'Escritório', tipo: 'intimo', a: 8 });

  for (let i = 0; i < suites; i++) {
    const master = i === 0;
    intimo.push({ linha: [
      { nome: master ? 'Suíte master' : `Suíte ${i + 1}`, tipo: 'intimo', a: master ? 16 : 12 },
      { nome: master ? 'Banho master' : `Banho ${i + 1}`, tipo: 'banho', a: master ? 5.5 : 4 },
    ] });
  }
  for (let i = 0; i < quartosSimples; i++) intimo.push({ linha: [{ nome: `Quarto ${suites + i + 1}`, tipo: 'intimo', a: 10 }] });

  const soma = l => l.reduce((s, c) => s + (c.linha ? soma(c.linha) : c.a), 0);
  const base = soma(social) + soma(intimo);
  const circ = base * 0.08;
  const k = areaPrivativa / (base + circ);
  const esc = c => (c.linha ? c.linha.forEach(esc) : (c.a *= k));
  social.forEach(esc); intimo.forEach(esc);

  // profundidade da casa/apto; colunas: social | circulação | íntimo
  const D = Math.sqrt(areaPrivativa / 1.45);
  const comodos = [];
  let x = 0;
  const coluna = (lista, y0 = 0) => {
    const w = soma(lista) / D;
    let y = y0;
    for (const c of lista) {
      const h = (c.linha ? soma(c.linha) : c.a) / w;
      if (c.linha) {
        let xx = x;
        for (const p of c.linha) { const pw = p.a / h; comodos.push({ nome: p.nome, tipo: p.tipo, x: r1(xx), y: r1(y), w: r1(pw), h: r1(h) }); xx += pw; }
      } else comodos.push({ nome: c.nome, tipo: c.tipo, x: r1(x), y: r1(y), w: r1(w), h: r1(h) });
      y += h;
    }
    x += w;
    return w;
  };
  // ambientes pequenos da coluna social ficam lado a lado, em linhas de pelo menos ~2,2 m
  const grandes = social.filter(c => c.a >= 9 * k), pequenos = social.filter(c => c.a < 9 * k);
  const wSocial = soma(social) / D;
  const linhas = [];
  const nLinhas = Math.max(1, Math.floor(soma(pequenos) / wSocial / 2.2));
  const porLinha = Math.ceil(pequenos.length / nLinhas);
  for (let i = 0; i < pequenos.length; i += porLinha) linhas.push({ linha: pequenos.slice(i, i + porLinha) });
  social.splice(0, social.length, ...grandes, ...linhas);
  // garagem coberta na frente da coluna social, nas casas
  let y0 = 0;
  if (casa && vagas > 0) {
    const ag = vagas * 13;
    const hg = ag / wSocial;
    comodos.push({ nome: `Garagem (${vagas} ${vagas === 1 ? 'vaga' : 'vagas'})`, tipo: 'externo', x: 0, y: 0, w: r1(wSocial), h: r1(hg) });
    y0 = hg;
  }
  coluna(social, y0);
  const wc = circ / D;
  comodos.push({ nome: 'Circulação', tipo: 'circulacao', x: r1(x), y: r1(y0), w: r1(wc), h: r1(D) });
  x += wc;
  if (intimo.length) coluna(intimo, y0);
  return { ilustrativa: true, gerada: true, peDireito: casa ? 2.8 : 2.7, comodos };
}
