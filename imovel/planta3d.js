/* Planta do imóvel: 3D (Three.js r128) e planta baixa (SVG).
   Entrada: { peDireito, comodos: [{ nome, tipo, x, y, w, h }] } com medidas em metros,
   x para a direita e y para baixo (como no desenho da planta baixa). */
window.Planta = (() => {
  const limites = p => {
    const W = Math.max(...p.comodos.map(r => r.x + r.w));
    const D = Math.max(...p.comodos.map(r => r.y + r.h));
    return { W, D };
  };

  // Paredes únicas: cada aresta de cômodo vira um segmento; arestas repetidas são unidas.
  function paredes(p) {
    const { W, D } = limites(p);
    const mapa = new Map();
    const add = (x1, y1, x2, y2, tipo) => {
      const k = [x1, y1, x2, y2].map(v => v.toFixed(2)).join(',');
      const borda = (x1 === x2 && (x1 === 0 || x1 === W)) || (y1 === y2 && (y1 === 0 || y1 === D));
      const atual = mapa.get(k);
      if (!atual) mapa.set(k, { x1, y1, x2, y2, borda, vidro: borda && tipo === 'externo' });
      else if (tipo !== 'externo') atual.vidro = false;
    };
    for (const r of p.comodos) {
      add(r.x, r.y, r.x + r.w, r.y, r.tipo);
      add(r.x, r.y + r.h, r.x + r.w, r.y + r.h, r.tipo);
      add(r.x, r.y, r.x, r.y + r.h, r.tipo);
      add(r.x + r.w, r.y, r.x + r.w, r.y + r.h, r.tipo);
    }
    return [...mapa.values()];
  }

  function tresD(el, p, cores) {
    const T = window.THREE;
    const { W, D } = limites(p);
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const rot = document.createElement('div'); rot.className = 'rotulos'; el.appendChild(rot);

    const cena = new T.Scene();
    const cam = new T.PerspectiveCamera(38, 1, 0.1, 200);
    cena.add(new T.HemisphereLight(0xffffff, 0xb9b2a4, 0.75));
    const sol = new T.DirectionalLight(0xffffff, 0.7);
    sol.position.set(-8, 16, -6); sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
    cena.add(sol);

    const grupo = new T.Group(); grupo.position.set(-W / 2, 0, -D / 2); cena.add(grupo);

    // base (laje)
    const laje = new T.Mesh(new T.BoxGeometry(W + 0.6, 0.18, D + 0.6), new T.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 1 }));
    laje.position.set(W / 2, -0.1, D / 2); laje.receiveShadow = true; grupo.add(laje);

    // pisos
    for (const r of p.comodos) {
      const piso = new T.Mesh(new T.BoxGeometry(r.w - 0.02, 0.04, r.h - 0.02),
        new T.MeshStandardMaterial({ color: new T.Color(cores[r.tipo] || '#eeeeee'), roughness: 0.9 }));
      piso.position.set(r.x + r.w / 2, 0.02, r.y + r.h / 2);
      piso.receiveShadow = true; grupo.add(piso);
    }

    // paredes em corte (casa de bonecas) para enxergar o interior
    const alt = Math.min(1.25, (p.peDireito || 2.7) * 0.46);
    const matParede = new T.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.8 });
    const matTopo = new T.MeshStandardMaterial({ color: 0x2b3a33, roughness: 0.9 });
    const matVidro = new T.MeshStandardMaterial({ color: 0xa9cfe0, transparent: true, opacity: 0.35, roughness: 0.1 });
    for (const s of paredes(p)) {
      const horiz = s.y1 === s.y2;
      const comp = horiz ? s.x2 - s.x1 : s.y2 - s.y1;
      const esp = s.borda ? 0.2 : 0.12;
      const h = s.vidro ? 1.05 : alt;
      const geo = new T.BoxGeometry(horiz ? comp + esp : esp, h, horiz ? esp : comp + esp);
      const m = new T.Mesh(geo, s.vidro ? matVidro : [matParede, matParede, matTopo, matParede, matParede, matParede]);
      m.position.set(horiz ? (s.x1 + s.x2) / 2 : s.x1, h / 2, horiz ? s.y1 : (s.y1 + s.y2) / 2);
      m.castShadow = !s.vidro; m.receiveShadow = true;
      grupo.add(m);
    }

    // rótulos
    const rotulos = p.comodos.filter(r => r.tipo !== 'circulacao').map(r => {
      const d = document.createElement('div'); d.textContent = r.nome; rot.appendChild(d);
      return { d, v: new T.Vector3(r.x + r.w / 2 - W / 2, 0.1, r.y + r.h / 2 - D / 2), area: r.w * r.h };
    });

    // órbita simples: arrastar gira, roda/pinça aproxima
    const raioBase = Math.max(W, D) * 1.35;
    let teta = -0.6, fi = 0.95, raio = raioBase, auto = !reduzir, arr = null, pinca = null;
    const pts = new Map();
    const lim = () => { fi = Math.max(0.25, Math.min(1.45, fi)); raio = Math.max(raioBase * 0.5, Math.min(raioBase * 1.8, raio)); };
    el.addEventListener('pointerdown', e => { auto = false; pts.set(e.pointerId, e); el.setPointerCapture(e.pointerId); arr = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, e);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinca) { raio *= pinca / dist; lim(); }
        pinca = dist; return;
      }
      if (!arr) return;
      teta -= (e.clientX - arr.x) * 0.008; fi -= (e.clientY - arr.y) * 0.006; lim();
      arr = { x: e.clientX, y: e.clientY };
    });
    const solta = e => { pts.delete(e.pointerId); pinca = null; arr = pts.size ? arr : null; };
    el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta);
    el.addEventListener('wheel', e => { e.preventDefault(); auto = false; raio *= 1 + Math.sign(e.deltaY) * 0.08; lim(); }, { passive: false });

    const tam = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      // em telas estreitas afasta a câmera para caber a planta inteira
      raio = Math.max(raio, raioBase * Math.max(1, 1.7 / cam.aspect));
    };
    const ro = new ResizeObserver(tam); ro.observe(el); tam();

    let raf, visivel = true;
    const io = new IntersectionObserver(([en]) => { visivel = en.isIntersecting; if (visivel) laco(); });
    io.observe(el);
    const v = new T.Vector3();
    function laco() {
      cancelAnimationFrame(raf);
      if (!visivel) return;
      if (auto) teta += 0.0025;
      cam.position.set(Math.sin(teta) * Math.sin(fi) * raio, Math.cos(fi) * raio, Math.cos(teta) * Math.sin(fi) * raio);
      cam.lookAt(0, 0, 0);
      renderer.render(cena, cam);
      const w = el.clientWidth, h = el.clientHeight;
      for (const r of rotulos) {
        v.copy(r.v).project(cam);
        r.d.style.left = ((v.x + 1) / 2 * w) + 'px';
        r.d.style.top = ((1 - v.y) / 2 * h) + 'px';
        r.d.style.display = r.area < 8 && w < 520 ? 'none' : '';
      }
      raf = requestAnimationFrame(laco);
    }
    laco();

    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); renderer.dispose(); };
  }

  function duasD(el, p, cores, n1, esc) {
    const { W, D } = limites(p);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'svgPlanta'; el.appendChild(svg);
    const draw = () => {
      const w = el.clientWidth, h = el.clientHeight, m = 44;
      const k = Math.min((w - m * 2) / W, (h - m * 2) / D);
      const ox = (w - W * k) / 2, oy = (h - D * k) / 2;
      const X = x => ox + x * k, Y = y => oy + y * k;
      const salas = p.comodos.map(r => {
        const pw = r.w * k, ph = r.h * k, cx = X(r.x + r.w / 2), cy = Y(r.y + r.h / 2);
        const cabe = r.nome.length * 6.6 < pw - 8;
        const nome = cabe ? r.nome : (r.nome.split(' ')[0].length * 6.6 < pw - 6 ? r.nome.split(' ')[0] : '');
        const area = ph > 36 && pw > 40;
        return `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${pw}" height="${ph}" fill="${cores[r.tipo] || '#eee'}"/>
          ${nome ? `<text x="${cx}" y="${cy - (area ? 4 : -4)}" text-anchor="middle">${esc(nome)}</text>` : ''}
          ${area ? `<text class="area" x="${cx}" y="${cy + 13}" text-anchor="middle">${n1(r.w * r.h)} m²</text>` : ''}`;
      }).join('');
      const linhas = p.comodos.map(r => `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${r.w * k}" height="${r.h * k}" fill="none" stroke="#2b3a33" stroke-width="3"/>`).join('');
      const cota = (x1, y1, x2, y2, txt, vert) => `<g stroke="var(--sub)" stroke-width="1"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>
        <line x1="${x1 - (vert ? 4 : 0)}" y1="${y1 - (vert ? 0 : 4)}" x2="${x1 + (vert ? 4 : 0)}" y2="${y1 + (vert ? 0 : 4)}"/>
        <line x1="${x2 - (vert ? 4 : 0)}" y1="${y2 - (vert ? 0 : 4)}" x2="${x2 + (vert ? 4 : 0)}" y2="${y2 + (vert ? 0 : 4)}"/></g>
        <text x="${(x1 + x2) / 2 + (vert ? -8 : 0)}" y="${(y1 + y2) / 2 + (vert ? 4 : -7)}" text-anchor="${vert ? 'end' : 'middle'}" style="fill:var(--sub);font-weight:500">${txt}</text>`;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.innerHTML = `${salas}${linhas}
        ${cota(X(0), oy - 18, X(W), oy - 18, n1(W) + ' m', false)}
        ${w > 480 ? cota(ox - 18, Y(0), ox - 18, Y(D), n1(D) + ' m', true) : ''}
        <g transform="translate(${w - 26},${h - 34})"><path d="M0 -14 L7 6 L0 2 L-7 6Z" fill="var(--acento)"/><text y="20" text-anchor="middle" style="fill:var(--sub)">N</text></g>`;
    };
    const ro = new ResizeObserver(draw); ro.observe(el);
    return () => ro.disconnect();
  }

  return { tresD, duasD };
})();
