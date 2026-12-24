// 경기장 3D 모델: 객석·코트·천장·전광판·관중
(function () {
  'use strict';
  const T = THREE, A = ARENA;
  const rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), ((s ^ s >>> 14) >>> 0) / 4294967296))(20261225);
  const FONT = '"Chakra Petch","IBM Plex Sans KR",sans-serif';

  // ---- 삼각형을 모아 하나의 지오메트리로 ----
  class Soup {
    constructor() { this.p = []; this.c = []; this.uv = []; }
    tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    box(cx, cy, cz, w, h, d, col, yaw = 0) {
      const s = Math.sin(yaw), k = Math.cos(yaw), v = (x, y, z) => [cx + x * k + z * s, cy + y, cz - x * s + z * k];
      const x = w / 2, y = h / 2, z = d / 2, P = [v(-x, -y, -z), v(x, -y, -z), v(x, -y, z), v(-x, -y, z), v(-x, y, -z), v(x, y, -z), v(x, y, z), v(-x, y, z)];
      [[4, 7, 6, 5], [0, 1, 2, 3], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]].forEach(f => this.quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]], col));
    }
    bar(a, b, r, col) { // 가는 각재 (트러스·난간)
      const A3 = new T.Vector3(...a), B3 = new T.Vector3(...b), d = B3.clone().sub(A3).normalize();
      const u = new T.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize().multiplyScalar(r);
      const w = d.clone().cross(u).normalize().multiplyScalar(r), q = (P, i, j) => P.clone().addScaledVector(u, i).addScaledVector(w, j).toArray();
      [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]].forEach(([i, j, k, l]) => this.quad(q(A3, i, j), q(A3, k, l), q(B3, k, l), q(B3, i, j), col));
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.computeVertexNormals(); return g;
    }
  }
  const col = h => new T.Color(h);
  const LAY = 1; // 객석·천장 레이어 (중계 카메라는 0번 레이어만 본다)

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    t.redraw = (...a) => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, w, h, ...a); t.needsUpdate = true; };
    t.redraw(); return t;
  }

  window.buildArena = function (M, scene) {
    const { seats, treads, by, front, normals, rails } = M;
    const G = { stands: new T.Group(), roof: new T.Group(), court: new T.Group(), crowd: new T.Group(), seatG: new T.Group(), labels: new T.Group() };
    Object.values(G).forEach(g => scene.add(g));
    const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    // 방향별 거리로 팔각형 만들기
    const octa = off => DIRS.map((d, i) => {
      const e = DIRS[(i + 1) % 8], n = off[d][0], m = off[e][0], a = off[d][1], b = off[e][1], det = n[0] * m[1] - n[1] * m[0];
      return [(a * m[1] - b * n[1]) / det, (n[0] * b - m[0] * a) / det];
    });
    const ring = (lv, add) => octa(Object.fromEntries(DIRS.map(d => [d, [normals[lv + d], front[lv + d] + (typeof add === 'function' ? add(d) : add)]])));
    const strip = (S, P, yP, Q, yQ, c) => P.forEach((p, i) => { const j = (i + 1) % 8; S.quad([p[0], yP, p[1]], [Q[i][0], yQ, Q[i][1]], [Q[j][0], yQ, Q[j][1]], [P[j][0], yP, P[j][1]], c); });

    // ================= 객석 구조 =================
    const S = new Soup(), top = [col('#2b2b3d'), col('#292a3c'), col('#282a3e')], riser = col('#191926'), stair = col('#8b8a9e'), nose = col('#cfcbe0'), cover = col('#2c2757');
    const W = (pt, s, o, y) => [pt.t[0] * s + pt.n[0] * o, y, pt.t[1] * s + pt.n[1] * o];
    treads.forEach(r => {
      const lv = r.sec.lv, bot = lv === 3 ? 12.2 : Math.max(0, r.y - 1.6), c = r.sec.closed ? cover : top[lv - 1], pt = r.pt;
      const a = W(pt, r.a[0], r.o0, r.y), b = W(pt, r.a[1], r.o0, r.y), d = W(pt, r.b[1], r.o1, r.y), e = W(pt, r.b[0], r.o1, r.y), dn = v => [v[0], bot, v[2]];
      S.quad(a, b, d, e, c); S.quad(dn(a), dn(b), b, a, riser); S.quad(dn(b), dn(d), d, b, riser); S.quad(dn(e), dn(a), a, e, riser); S.quad(dn(d), dn(e), e, d, riser);
    });
    // 구역 사이 계단, 3층 출입구(붉은 벽)
    const red = col('#c2262e'), redD = col('#7d1720'), aisleRails = [], notchRails = [];
    [1, 2, 3].forEach(lv => {
      for (let i = 1; i <= 20; i++) {
        const P = by[lv * 100 + i], Q = by[lv * 100 + i % 20 + 1];
        let pa = P.parts[0], pb = Q.parts[0];
        if (lv === 3) P.parts.forEach(p => Q.parts.forEach(q => { if (p.d === q.d) { pa = p; pb = q; } }));
        const L = A.LEVELS[lv], end = (pt, k, side) => { const r = pt.k.filter(q => q.k === k); return r.length ? r.reduce((m, q) => (side ? q.a[1] > m.a[1] : q.a[0] < m.a[0]) ? q : m) : null; };
        const open = [];
        for (let k = 0; k < 20; k++) {
          const u = end(pa, k, 0), v = end(pb, k, 1); if (!u || !v) continue;
          const y = L.base + k * L.rise, a0 = W(pa, u.a[0], u.o0, y), a1 = W(pa, u.b[0], u.o1, y), b0 = W(pb, v.a[1], v.o0, y), b1 = W(pb, v.b[1], v.o1, y);
          const w = Math.hypot(a0[0] - b0[0], a0[2] - b0[2]), dn = (p, h) => [p[0], p[1] - h, p[2]], mid = (p, q) => p.map((x, j) => (x + q[j]) / 2);
          if (lv === 3 && w > 2.2) { open.push({ k, a0, a1, b0, b1, y }); continue; }
          if (w < 0.05) continue;
          const dark = P.closed || Q.closed || w > 2.6, am = mid(a0, a1), bm = mid(b0, b1), h = L.rise / 2;
          // 한 줄에 반 계단씩 두 칸
          [[dn(a0, h), dn(am, h), dn(bm, h), dn(b0, h)], [am, a1, b1, bm]].forEach(q => { S.quad(q[0], q[3], q[2], q[1], dark ? (P.closed || Q.closed ? cover : top[lv - 1]) : stair); S.quad(dn(q[0], L.rise + (lv === 3 ? 6 : 1)), dn(q[3], L.rise + (lv === 3 ? 6 : 1)), q[3], q[0], dark ? riser : nose); });
          if (!dark && k % 3 === 1 && k > 1) aisleRails.push([mid(a0, b0), mid(a1, b1)]);
        }
        if (open.length) {
          const l = open[open.length - 1], f = 12.3, up = l.y + 0.35, at = (p, y) => [p[0], y, p[2]], dark = P.closed && Q.closed;
          const c1 = dark ? cover : red, c2 = dark ? cover : redD;
          S.quad(at(l.a1, f), at(l.b1, f), at(l.b1, up), at(l.a1, up), c1); S.quad(at(l.b1, f), at(l.a1, f), at(l.a1, up), at(l.b1, up), c2);
          // 문
          const q = (t, y) => [l.a1[0] + (l.b1[0] - l.a1[0]) * t, y, l.a1[2] + (l.b1[2] - l.a1[2]) * t], nn = pa.n, sh = p => [p[0] - nn[0] * 0.04, p[1], p[2] - nn[1] * 0.04];
          S.quad(sh(q(0.22, f)), sh(q(0.78, f)), sh(q(0.78, f + 2.3)), sh(q(0.22, f + 2.3)), col('#0b0a12')); S.quad(sh(q(0.78, f)), sh(q(0.22, f)), sh(q(0.22, f + 2.3)), sh(q(0.78, f + 2.3)), col('#0b0a12'));
          open.slice(-7).forEach(o => {
            const side = (p, r, sgn) => { const v = z => [z[0] + pa.t[0] * sgn * 0.03, 0, z[2] + pa.t[1] * sgn * 0.03], g = v(p), h2 = v(r); S.quad(at(g, f), at(h2, f), at(h2, o.y), at(g, o.y), c1); S.quad(at(h2, f), at(g, f), at(g, o.y), at(h2, o.y), c1); };
            side(o.a0, o.a1, -1); side(o.b0, o.b1, 1);
          });
          if (!dark) {
            open.forEach(o => { notchRails.push([o.a0, o.a1], [o.b0, o.b1]); });
            notchRails.push([at(l.a1, up), at(l.b1, up)]);
          }
        }
      }
    });
    // 층 사이 통로와 벽
    const d1 = 13 * 0.83, d2 = 14 * 0.79, floorC = col('#22222f'), wallC = col('#14131f'), dk = col('#0d0c16');
    const f1 = ring(1, 0), b1 = ring(1, d1 - 0.9), f2 = ring(2, 0), b2 = ring(2, d2 - 0.4), f3 = ring(3, 0), con = ring(3, 7), b3 = ring(3, 13.9), wall = ring(3, 15.4);
    strip(S, b1, 4.15, f2, 4.15, floorC); strip(S, f2, 4.15, f2, 4.75, riser);
    strip(S, b2, 9.05, con, 9.05, floorC); strip(S, con, 9.05, con, 11.3, wallC);
    strip(S, f3, 12.25, b3, 12.25, col('#1d1c2a')); strip(S, con, 11.2, f3, 11.2, dk);
    strip(S, b3, 18.7, wall, 18.7, floorC); strip(S, b3, 12.2, b3, 18.7, riser);
    // 212~214, 202~204 뒤쪽 통로
    [[120.4, 208.8, 27.7, 35.8, 9.05], [121.4, 207.5, 251.1, 258.8, 8.35]].forEach(([x0, x1, y0, y1, y]) => { const a = A.warp([x0, y0]), b = A.warp([x1, y1]); S.box((a[0] + b[0]) / 2, y - 0.5, (a[1] + b[1]) / 2, b[0] - a[0], 1, b[1] - a[1], floorC); });
    // 2층 뒤 벽의 조명 띠
    strip(S, ring(3, 6.9), 10.7, ring(3, 6.9), 10.78, col('#ffd9b0'));
    const stands = new T.Mesh(S.geo(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); G.stands.add(stands);

    const Wl = new Soup(); strip(Wl, wall, 18.7, wall, 28, col('#2a2552')); strip(Wl, ring(3, 15.3), 23.4, ring(3, 15.3), 23.7, col('#c9c2ff')); strip(Wl, ring(3, 15.3), 19.9, ring(3, 15.3), 20.0, col('#ff9a80'));
    G.roof.add(new T.Mesh(Wl.geo(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));

    // 난간: 손잡이(불투명) + 유리
    const R = new Soup(), Gl = new Soup(), steel = col('#9c9bb0'), gc = col('#aebcff');
    const glass = (a, b, y, h, hand = 0.028) => {
      Gl.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h - 0.04, b[1]], [a[0], y + h - 0.04, a[1]], gc);
      R.bar([a[0], y + h, a[1]], [b[0], y + h, b[1]], hand, steel);
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6));
      for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; R.bar([x, y, z], [x, y + h, z], 0.018, steel); }
    };
    rails.filter(r => !r.closed).forEach(r => glass(r.a, r.b, r.y, r.h));
    f3.forEach((p, i) => { const q = f3[(i + 1) % 8]; glass(p, q, 12.25, 0.9, 0.02); });
    notchRails.forEach(([a, b]) => { const m = Math.max(a[1], b[1]); Gl.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], m + 1, b[2]], [a[0], m + 1, a[2]], gc); R.bar([a[0], m + 1, a[2]], [b[0], m + 1, b[2]], 0.025, steel); });
    aisleRails.forEach(([a, b]) => { const h = 0.9; R.bar(a, [a[0], a[1] + h, a[2]], 0.022, steel); R.bar(b, [b[0], b[1] + h, b[2]], 0.022, steel); R.bar([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.022, steel); });
    G.stands.add(new T.Mesh(R.geo(), new T.MeshLambertMaterial({ vertexColors: true })));
    const gm = new T.Mesh(Gl.geo(), new T.MeshBasicMaterial({ color: '#8f9cff', transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false })); gm.renderOrder = 5; G.stands.add(gm);

    // 휠체어석 바닥 표시
    const ww = new Soup(); seats.filter(s => s.g === 'wheel' && s.no % 2).forEach(s => ww.box(s.x, s.y + 0.012, s.z, 0.9, 0.02, 0.7, col('#5b7dff'), Math.atan2(s.n[0], s.n[1])));
    G.stands.add(new T.Mesh(ww.geo(), new T.MeshLambertMaterial({ vertexColors: true })));

    // ================= LED 띠 (3층 앞면) =================
    const ribbonTex = canvasTex(2800, 64, (x, w, h, m) => {
      x.fillStyle = '#07061a'; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.font = `700 40px ${FONT}`;
      const t = m ? ['THE SIX', `${m.ea}  VS  ${m.eb}`, m.date.replace(/ .*/, '') + '  ' + m.time] : ['THE SIX', 'NAVER ARENA', '12.25 – 12.27'];
      const cs = ['#ffffff', '#ff9a80', '#b9b3ff'], ws = t.map(q => x.measureText(q).width), gap = (w / 2 - ws[0] - ws[1] - ws[2]) / 3; x.textAlign = 'left';
      for (let k = 0; k < 2; k++) { let q = k * w / 2 + gap / 2; t.forEach((v, i) => { x.fillStyle = cs[i]; x.fillText(v, q, h / 2 + 3); q += ws[i] + gap; }); }
    });
    ribbonTex.wrapS = T.RepeatWrapping;
    const rg = new T.BufferGeometry(), rp = [], ru = []; let L0 = 0;
    f3.forEach((p, i) => {
      const q = f3[(i + 1) % 8], l = Math.hypot(q[0] - p[0], q[1] - p[1]), u0 = L0 / 38, u1 = (L0 + l) / 38, y0 = 11.2, y1 = 12.15; L0 += l;
      // 안쪽에서 볼 때 글자가 바로 보이도록 u를 배치
      [[q, y0, u1], [p, y0, u0], [p, y1, u0], [q, y0, u1], [p, y1, u0], [q, y1, u1]].forEach(([v, y, u]) => { rp.push(v[0], y, v[1]); ru.push(u, y === y0 ? 0 : 1); });
    });
    rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new T.Float32BufferAttribute(ru, 2));
    G.stands.add(new T.Mesh(rg, new T.MeshBasicMaterial({ map: ribbonTex, side: T.DoubleSide, color: '#d8d8d8' })));

    // ================= 코트 =================
    const C = A.COURT, court = G.court;
    const grain = canvasTex(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 238 + rnd() * 17; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); });
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    const plane = (w, d, y, c, rep) => { const g = grain.clone(); g.repeat.set(w / rep, d / rep); g.needsUpdate = true; const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ color: c, map: g })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; court.add(m); return m; };
    const ground = plane(140, 125, -0.06, '#191823', 6);
    plane(43.6, 28.6, 0, '#5d5c66', 2.5);
    plane(36.6, 18.3, 0.015, '#c95a4b', 3);
    const ln = new Soup(), wh = col('#ffffff');
    const line = (x0, z0, x1, z1) => ln.box((x0 + x1) / 2, 0.021, (z0 + z1) / 2, x1 - x0, 0.004, z1 - z0, wh);
    const hl = C.L / 2, hw = C.W / 2, hs = C.S / 2, w = 0.05;
    [-1, 1].forEach(s => {
      line(-hl, s > 0 ? hw - w : -hw, hl, s > 0 ? hw : -hw + w); line(-hl, s > 0 ? hs - w : -hs, hl, s > 0 ? hs : -hs + w);
      line(s > 0 ? hl - 0.1 : -hl, -hw, s > 0 ? hl : -hl + 0.1, hw); line(s * C.SV - w / 2, -hs, s * C.SV + w / 2, hs);
      line(s > 0 ? hl - 0.2 : -hl, -w / 2, s > 0 ? hl : -hl + 0.2, w / 2);
    });
    line(-C.SV, -w / 2, C.SV, w / 2);
    const lm = new T.Mesh(ln.geo(), new T.MeshLambertMaterial({ vertexColors: true })); lm.receiveShadow = true; court.add(lm);
    const flat = (tex, w, h, x, y, z, ry, rx = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85 })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); court.add(m); return m; };
    const mark = canvasTex(1024, 128, (x, w, h) => { x.fillStyle = '#fff'; x.font = `700 104px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('THE SIX', w / 2, h / 2 + 6); });
    flat(mark, 6.4, 0.8, 0, 0.026, -7.4, Math.PI, -Math.PI / 2); flat(mark, 6.4, 0.8, 0, 0.026, 7.4, 0, -Math.PI / 2);
    flat(mark, 6.4, 0.8, -15.2, 0.026, 0, -Math.PI / 2, -Math.PI / 2); flat(mark, 6.4, 0.8, 15.2, 0.026, 0, Math.PI / 2, -Math.PI / 2);

    // 네트
    const netTex = canvasTex(64, 64, (x, w, h) => { x.strokeStyle = 'rgba(10,10,14,.95)'; x.lineWidth = 7; x.strokeRect(0, 0, w, h); });
    netTex.wrapS = netTex.wrapT = T.RepeatWrapping; netTex.repeat.set(180, 14);
    const NW = hw + 0.914, ng = new T.PlaneGeometry(NW * 2, 1, 24, 1), tape = new Soup();
    const netH = z => 0.914 + (1.07 - 0.914) * Math.min(1, Math.abs(z) / NW);
    for (let i = 0; i < ng.attributes.position.count; i++) { const x = ng.attributes.position.getX(i), t = ng.attributes.position.getY(i) > 0; ng.attributes.position.setY(i, t ? netH(x) - 0.03 : 0.03); }
    const net = new T.Mesh(ng, new T.MeshLambertMaterial({ map: netTex, transparent: true, side: T.DoubleSide, depthWrite: false })); net.rotation.y = Math.PI / 2; net.renderOrder = 3; court.add(net);
    for (let i = 0; i < 24; i++) { const a = -NW + i * NW / 12, b = a + NW / 12; tape.bar([0, netH(a) - 0.03, a], [0, netH(b) - 0.03, b], 0.032, wh); }
    tape.box(0, 0.45, 0, 0.03, 0.9, 0.05, wh);
    const props = tape, blk = col('#17161f'), grey = col('#6e6d7a'), wood = col('#3a3945');
    [-1, 1].forEach(s => props.box(0, 0.54, s * NW, 0.09, 1.08, 0.09, blk));
    // 심판대 (남쪽)
    const uz = NW + 1.15;
    [[-0.42, -0.5], [0.42, -0.5], [-0.42, 0.6], [0.42, 0.6]].forEach(([x, z]) => props.bar([x, 0, uz + z], [x * 0.75, 1.85, uz + z * 0.55], 0.03, blk));
    props.box(0, 0.95, uz - 0.34, 0.66, 1.5, 0.03, blk); props.box(0, 1.85, uz, 0.7, 0.06, 0.62, wood); props.box(0, 2.25, uz + 0.3, 0.6, 0.75, 0.05, blk);
    for (let i = 1; i < 6; i++) props.box(0, i * 0.31, uz + 0.62 - i * 0.05, 0.66, 0.03, 0.12, grey);
    // 선수 벤치·음료함·볼키즈 의자
    [-1, 1].forEach(s => {
      props.box(s * 3.2, 0.42, uz + 0.5, 1.9, 0.08, 0.5, blk); props.box(s * 3.2, 0.75, uz + 0.78, 1.9, 0.5, 0.06, blk);
      props.box(s * 3.2 - 0.8, 0.2, uz + 0.5, 0.08, 0.42, 0.45, grey); props.box(s * 3.2 + 0.8, 0.2, uz + 0.5, 0.08, 0.42, 0.45, grey);
      props.box(s * 3.65, 0.5, uz + 0.5, 0.5, 0.1, 0.42, col('#e9e6f5')); props.box(s * 4.75, 0.34, uz + 0.55, 0.62, 0.68, 0.55, col('#2b2a55'));
      props.box(s * 2.6, 0.62, uz + 0.52, 0.72, 0.32, 0.34, s > 0 ? col('#c7f03c') : col('#f2f2f7'));
    });
    const pm = new T.Mesh(props.geo(), new T.MeshLambertMaterial({ vertexColors: true })); pm.castShadow = true; pm.receiveShadow = true; court.add(pm);

    // 광고판(행사 이름만)
    const boardTex = canvasTex(2048, 128, (x, w, h, m) => {
      x.fillStyle = '#0d0c18'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff8466'; x.fillRect(0, h - 7, w, 7); x.textAlign = 'center'; x.textBaseline = 'middle';
      const t = ['THE SIX', m ? `${m.ea} – ${m.eb}` : 'THE SIX', 'THE SIX', 'INCHEON 2026']; t.forEach((s, i) => { x.fillStyle = i % 2 ? '#a9a3dd' : '#fff'; x.font = `700 ${i % 2 ? 44 : 66}px ${FONT}`; x.fillText(s, (i + 0.5) * w / 4, h / 2); });
    });
    boardTex.wrapS = T.RepeatWrapping;
    const bx = 21.8, bz = 14.35, ch = 2.1, loop = [[-bx + ch, -bz], [bx - ch, -bz], [bx, -bz + ch], [bx, bz - ch], [bx - ch, bz], [-bx + ch, bz], [-bx, bz - ch], [-bx, -bz + ch]], bg = new T.BufferGeometry(), bp = [], bu = [];
    let bl = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % 8], l = Math.hypot(q[0] - p[0], q[1] - p[1]), a = bl / 16, b = (bl + l) / 16; bl += l; [[p, 0, a], [q, 0, b], [q, 1.02, b], [p, 0, a], [q, 1.02, b], [p, 1.02, a]].forEach(([v, y, u]) => { bp.push(v[0], y, v[1]); bu.push(u, y ? 1 : 0); }); });
    bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(bu, 2));
    court.add(new T.Mesh(bg, new T.MeshBasicMaterial({ map: boardTex, side: T.DoubleSide, color: '#dcdcdc' })));

    // ================= 천장: 철골·트러스·조명·전광판 =================
    const Rf = new Soup(), beam = col('#4a466f'), trC = col('#b4b2c9');
    Rf.box(0, 28.2, 0, 130, 0.2, 112, col('#1a1733'));
    for (let x = -60; x <= 60; x += 10) Rf.box(x, 26.9, 0, 0.45, 1.3, 108, beam);
    for (let z = -50; z <= 50; z += 10) Rf.box(0, 26.2, z, 124, 0.8, 0.35, beam);
    for (let x = -55; x <= 55; x += 5) Rf.box(x, 25.6, 0, 0.12, 0.12, 104, col('#5a5685'));
    const truss = (a, b, y) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.1), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, q = 0.38;
      const P = (s, i, j) => [a[0] + ux * s - uz * q * i, y + j * q, a[1] + uz * s + ux * q * i];
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([i, j]) => Rf.bar(P(0, i, j), P(l, i, j), 0.045, trC));
      for (let k = 0; k < n; k++) { const s0 = k * l / n, s1 = (k + 1) * l / n, f = k % 2 ? 1 : -1; [[1, 0], [-1, 0]].forEach(([i]) => Rf.bar(P(s0, i, f), P(s1, i, -f), 0.025, trC)); Rf.bar(P(s0, f, 1), P(s1, -f, 1), 0.022, trC); Rf.bar(P(s0, f, -1), P(s1, -f, -1), 0.022, trC); }
      for (let s = 4; s < l; s += 9) Rf.bar(P(s, 0, 1), [P(s, 0, 1)[0], 26, P(s, 0, 1)[2]], 0.02, grey);
    };
    const TX = 21, TZ = 13.5, TY = 18.6;
    truss([-TX, -TZ], [TX, -TZ], TY); truss([TX, -TZ], [TX, TZ], TY); truss([TX, TZ], [-TX, TZ], TY); truss([-TX, TZ], [-TX, -TZ], TY);
    truss([-34, -27], [34, -27], 21); truss([-34, 27], [34, 27], 21);
    // 라인어레이 스피커
    [[-25, -17], [25, -17], [-25, 17], [25, 17]].forEach(([x, z]) => { const yaw = Math.atan2(x, z); for (let i = 0; i < 9; i++) Rf.box(x + Math.sin(yaw) * i * i * 0.012, 21.4 - i * 0.36, z + Math.cos(yaw) * i * i * 0.012, 1.15, 0.31, 0.5, blk, yaw); Rf.bar([x, 21.6, z], [x, 26, z], 0.03, grey); });
    const lamps = [], heads = [];
    const lampRow = (a, b, n, y) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; Rf.box(x, y - 0.65, z, 0.42, 0.42, 0.42, blk, Math.atan2(x, z)); const d = Math.hypot(x, z) || 1; heads.push([x - x / d * 0.3, y - 0.78, z - z / d * 0.3]); } };
    lampRow([-TX, -TZ], [TX, -TZ], 16, TY); lampRow([-TX, TZ], [TX, TZ], 16, TY); lampRow([-TX, -TZ], [-TX, TZ], 9, TY); lampRow([TX, -TZ], [TX, TZ], 9, TY);
    lampRow([-34, -27], [34, -27], 14, 21); lampRow([-34, 27], [34, 27], 14, 21);
    heads.forEach(h => lamps.push(...h));
    const glow = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,250,240,1)'); g.addColorStop(0.18, 'rgba(255,240,220,.85)'); g.addColorStop(0.4, 'rgba(190,180,255,.22)'); g.addColorStop(1, 'rgba(120,110,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lamps, 3));
    G.roof.add(new T.Points(lg, new T.PointsMaterial({ map: glow, size: 1.9, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
    // 전광판
    const cube = new T.Group(), CW = 7.8, CH = 4.4, CY = 14.9;
    Rf.box(0, CY, 0, CW + 0.25, CH + 0.35, CW + 0.25, blk); Rf.box(0, CY - CH / 2 - 0.25, 0, CW + 0.3, 0.1, CW + 0.3, col('#6b3029'));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => Rf.bar([i * 3, CY + 2.3, j * 3], [i * 3, 26, j * 3], 0.03, grey));
    G.roof.add(new T.Mesh(Rf.geo(), new T.MeshLambertMaterial({ vertexColors: true })));
    const card = canvasTex(1024, 576, (x, w, h, m) => {
      x.fillStyle = '#1a1546'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff7a5c'; x.beginPath(); x.moveTo(w * 0.56, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * 0.4, h); x.fill();
      if (!m) return; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `700 52px ${FONT}`; x.fillText('THE SIX', 46, 64);
      x.textAlign = 'right'; x.fillStyle = '#1a1546'; x.font = `700 50px ${FONT}`; x.fillText(`${m.round} ${m.no}`, w - 44, 64);
      const fit = (s, px, max) => { do { x.font = `700 ${px}px ${FONT}`; px -= 4; } while (x.measureText(s).width > max); };
      x.fillStyle = '#fff'; x.textAlign = 'left'; fit(m.ea, 104, 560); x.fillText(m.ea, 46, 232); x.textAlign = 'right'; x.fillStyle = '#1a1546'; fit(m.eb, 104, 620); x.fillText(m.eb, w - 44, 372);
      x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `600 44px ${FONT}`; x.fillText(`${m.date} ${m.time}`, 46, h - 62);
    });
    const live = new T.WebGLRenderTarget(768, 432, { samples: 4 }), screens = [];
    live.texture.colorSpace = T.SRGBColorSpace;
    const smat = new T.MeshBasicMaterial({ map: card, toneMapped: false });
    for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.PlaneGeometry(CW, CH), smat), a = i * Math.PI / 2; m.position.set(Math.sin(a) * (CW / 2 + 0.14), CY, Math.cos(a) * (CW / 2 + 0.14)); m.rotation.y = a; cube.add(m); screens.push(m); }
    G.roof.add(cube);

    // ================= 의자와 관중 (구역별 인스턴싱) =================
    const part = (g, c, mask, m4) => { g = g.index ? g.toNonIndexed() : g; if (m4) g.applyMatrix4(m4); return { g, c: col(c), mask }; };
    const tr = (x, y, z, rx = 0) => new T.Matrix4().makeRotationX(rx).setPosition(x, y, z);
    const merge = L => {
      const n = L.reduce((s, q) => s + q.g.attributes.position.count, 0), p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), k = new Float32Array(n); let o = 0;
      L.forEach(q => { p.set(q.g.attributes.position.array, o * 3); nn.set(q.g.attributes.normal.array, o * 3); for (let i = 0; i < q.g.attributes.position.count; i++) { c.set([q.c.r, q.c.g, q.c.b], (o + i) * 3); k[o + i] = q.mask; } o += q.g.attributes.position.count; });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('aMask', new T.BufferAttribute(k, 1)); return g;
    };
    const B = (w, h, d) => new T.BoxGeometry(w, h, d);
    const rb = (w, h, d, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, -d / 2); return g; };
    // 앉는 방향이 +z
    const seatHi = merge([part(rb(0.46, 0.46, 0.05, 0.09), '#ffffff', 1, tr(0, 0.66, -0.2, -0.16)), part(rb(0.45, 0.42, 0.06, 0.07), '#e6e6e6', 1, tr(0, 0.43, 0.03, -Math.PI / 2 + 0.05)), part(B(0.05, 0.42, 0.3), '#777777', 1, tr(-0.25, 0.42, -0.02)), part(B(0.3, 0.38, 0.05), '#444444', 1, tr(0, 0.2, -0.1))]);
    const seatLo = merge([part(B(0.46, 0.46, 0.05), '#ffffff', 1, tr(0, 0.66, -0.2, -0.16)), part(B(0.45, 0.06, 0.42), '#e6e6e6', 1, tr(0, 0.43, 0.03))]);
    const sph = (r, a, b) => new T.SphereGeometry(r, a, b), sc = (x, y, z, sx, sy, sz) => new T.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
    const cap = (r, l, a) => new T.CapsuleGeometry(r, l, 3, a);
    const man = hi => {
      const L = [];
      if (hi) {
        L.push(part(cap(0.165, 0.3, 9), '#ffffff', 1, sc(0, 0.74, -0.06, 1.18, 1, 0.78)), part(sph(0.1, 12, 8), '#e2b597', 0, sc(0, 1.17, -0.015, 0.92, 1.18, 1)), part(sph(0.106, 12, 8), '#ffffff', 2, sc(0, 1.2, -0.032, 0.97, 1.06, 1)), part(cap(0.075, 0.1, 9), '#ffffff', 3, sc(0, 1.1, -0.075, 1.15, 1, 0.62)), part(new T.CylinderGeometry(0.05, 0.06, 0.12, 8), '#d6a88b', 0, tr(0, 1.05, -0.05)));
        [-1, 1].forEach(s => { L.push(part(cap(0.052, 0.24, 7), '#f4f4f4', 1, tr(s * 0.235, 0.8, -0.03, 0.15)), part(cap(0.045, 0.2, 7), '#efefef', 1, tr(s * 0.2, 0.61, 0.13, 1.2)), part(sph(0.045, 7, 6), '#e2b597', 0, tr(s * 0.13, 0.58, 0.27)), part(cap(0.078, 0.34, 7), '#1b1c28', 0.1, tr(s * 0.1, 0.52, 0.17, Math.PI / 2)), part(cap(0.058, 0.32, 7), '#181923', 0.1, tr(s * 0.1, 0.28, 0.4))); });
      } else {
        L.push(part(new T.CylinderGeometry(0.15, 0.2, 0.52, 5), '#ffffff', 1, sc(0, 0.76, -0.06, 1.2, 1, 0.8)), part(new T.OctahedronGeometry(0.115, 1), '#e2b597', 0, sc(0, 1.16, -0.01, 0.95, 1.15, 1)), part(new T.OctahedronGeometry(0.128, 0), '#ffffff', 2, sc(0, 1.215, -0.045, 1, 0.95, 1)), part(B(0.34, 0.14, 0.42), '#1b1c28', 0.1, tr(0, 0.52, 0.18)));
      }
      return merge(L);
    };
    const manHi = man(true), manLo = man(false);
    const inst = new T.MeshLambertMaterial({ vertexColors: true });
    // aMask: 0~1 옷 색이 섞이는 정도, 2 머리카락, 3 긴 머리(절반만). 머리색은 자리마다 다르다
    inst.onBeforeCompile = q => {
      q.vertexShader = 'attribute float aMask;\nfloat hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n' + q.vertexShader
        .replace('#include <color_vertex>', `vColor = color;
          #ifdef USE_INSTANCING
          vec2 hp = floor(instanceMatrix[3].xz * 50.0); float h1 = hsh(hp), h2 = hsh(hp + 7.0);
          if (aMask > 1.5) vColor = h1 < 0.5 ? vec3(0.022,0.017,0.02) : h1 < 0.78 ? vec3(0.07,0.036,0.022) : h1 < 0.92 ? vec3(0.17,0.085,0.045) : vec3(0.36,0.33,0.33);
          #endif
          #ifdef USE_INSTANCING_COLOR
          if (aMask <= 1.5) vColor = color * mix(vec3(1.0), instanceColor, aMask); else if (h2 > 0.95) vColor = instanceColor * 0.8 + 0.03;
          #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          if (aMask > 2.5 && hsh(floor(instanceMatrix[3].xz * 50.0) + 3.0) < 0.5) transformed *= 0.0;
          #endif`);
      // 코트 조명을 등지고 앉은 윤곽에 얇은 역광
      q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        outgoingLight += rim * (diffuseColor.rgb * 0.7 + 0.05) * vec3(1.0, 0.72, 0.66) * step(length(vViewPosition), 14.0);
        #include <opaque_fragment>`);
    };
    const wear = ['#14141b', '#1b1c26', '#22232e', '#2d2f3c', '#e9e7ee', '#d8d4dc', '#8c8a96', '#5c5b68', '#2a3560', '#6d2f38', '#4b3a2f', '#b99a7c', '#c65a48', '#3f5f50', '#e4c8cf', '#f0efe9'].map(col);
    const Gc = Object.fromEntries(Object.entries(A.GRADES).map(([k, g]) => [k, col(g.color)])), navy = [col('#343b6e'), col('#39417a'), col('#2f3563')], dim = col('#2b2947'), black = col('#17171f'), white = col('#ffffff');
    const blocks = [], dummy = new T.Object3D(), tmp = new T.Color();
    A.SECTIONS.filter(s => s.seats && s.seats.length).forEach(s => {
      const list = s.seats, mk = (g, n) => { const m = new T.InstancedMesh(g, inst, Math.max(1, n)); m.count = n; m.layers.set(LAY); return m; };
      const sm = mk(seatLo, list.length), who = list.filter(o => o.g === 'wheel' ? o.no % 2 && rnd() < 0.7 : rnd() < 0.93), pmesh = mk(manLo, who.length);
      list.forEach((o, i) => { dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, Math.atan2(-o.n[0], -o.n[1]), 0); dummy.scale.setScalar(o.g === 'wheel' ? 0.0001 : 1); dummy.updateMatrix(); sm.setMatrixAt(i, dummy.matrix); sm.setColorAt(i, Gc[o.g]); });
      const at = {};
      who.forEach((o, i) => { at[o.i] = i; const h = 0.93 + rnd() * 0.12; dummy.position.set(o.x + (rnd() - 0.5) * 0.13, o.y, o.z + (rnd() - 0.5) * 0.13); dummy.rotation.set((rnd() - 0.4) * 0.1, Math.atan2(-o.x * 0.5 - o.n[0] * 22, -o.z * 0.9 - o.n[1] * 22) + (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.06, 'YXZ'); dummy.scale.set(h, h, h); dummy.updateMatrix(); pmesh.setMatrixAt(i, dummy.matrix); pmesh.setColorAt(i, wear[Math.floor(rnd() * wear.length)]); });
      const c = list.reduce((a, o) => [a[0] + o.x, a[1] + o.y, a[2] + o.z], [0, 0, 0]).map(v => v / list.length);
      G.seatG.add(sm); G.crowd.add(pmesh);
      const rad = Math.max(...list.map(o => Math.hypot(o.x - c[0], o.y - c[1], o.z - c[2])));
      s.c = c; s.rad = rad; blocks.push({ s, sm, pmesh, at, c: new T.Vector3(...c), rad });
    });
    // 볼키즈·심판
    const kids = [[-1.2, -NW - 0.5], [1.2, -NW - 0.5], [-17.6, -5], [-17.6, 5], [17.6, -5], [17.6, 5]];
    const st = new Soup(); kids.forEach(([x, z]) => st.box(x, 0.15, z, 0.36, 0.3, 0.36, col('#2b2a55'))); court.add(new T.Mesh(st.geo(), new T.MeshLambertMaterial({ vertexColors: true })));
    const km = new T.InstancedMesh(manHi, inst, 7); kids.forEach(([x, z], i) => { dummy.position.set(x, -0.12, z); dummy.rotation.set(0, Math.atan2(-x, -z * 0.2), 0); dummy.scale.setScalar(0.95); dummy.updateMatrix(); km.setMatrixAt(i, dummy.matrix); km.setColorAt(i, col('#3b38c9')); });
    dummy.position.set(0, 1.42, uz + 0.05); dummy.rotation.set(0, Math.PI, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); km.setMatrixAt(6, dummy.matrix); km.setColorAt(6, col('#23253a')); km.castShadow = true; court.add(km);

    // 구역 번호
    A.SECTIONS.filter(s => !s.closed).forEach(s => {
      const t = canvasTex(160, 80, (x, w, h) => { x.font = `700 58px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = 'rgba(15,12,40,.85)'; x.lineJoin = 'round'; x.strokeText(s.id, w / 2, h / 2 + 3); x.fillStyle = '#fff'; x.fillText(s.id, w / 2, h / 2 + 3); });
      const sp = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.position.set(s.c[0], s.c[1] + 1.8, s.c[2]); sp.scale.set(5.2, 2.6, 1); sp.renderOrder = 9; sp.userData = { sec: s.id, tex: t }; G.labels.add(sp);
    });

    // 선택 구역 외곽선
    const outline = new T.LineLoop(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); outline.renderOrder = 8; outline.visible = false; scene.add(outline);
    // 선택 좌석 표시
    const pin = new T.Mesh(new T.ConeGeometry(0.35, 1.1, 4), new T.MeshBasicMaterial({ color: '#ffffff', depthTest: false })); pin.rotation.x = Math.PI; pin.renderOrder = 10; pin.visible = false; scene.add(pin);

    [G.stands, G.roof, G.labels].forEach(g => g.traverse(o => o.layers.set(LAY))); [outline, pin].forEach(o => o.layers.set(LAY));

    // ================= 조명 =================
    const hemi = new T.HemisphereLight('#6d78ff', '#2a1f3c', 1), bounce = new T.PointLight('#ffd3c2', 300, 90, 1.7); bounce.position.set(0, 6.5, 0);
    const key = [[-13, 21, -10], [13, 21, 10]].map((p, i) => { const l = new T.SpotLight('#fff6ec', 900, 70, 0.98, 0.85, 1.6); l.position.set(...p); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 8; l.shadow.camera.far = 40; l.shadow.bias = -0.0006; l.shadow.radius = 4; l.target.position.set(0, 0, i ? 1 : -1); scene.add(l, l.target); return l; });
    const sun = new T.DirectionalLight('#ffffff', 0); sun.position.set(-30, 60, 40);
    const wash = new T.PointLight('#6a6dff', 520, 120, 1.7); wash.position.set(0, 19.5, 0);
    scene.add(hemi, bounce, sun, wash); [hemi, bounce, sun, wash, ...key].forEach(l => l.layers.enableAll());

    let hidden = null;
    const api = {
      groups: G, blocks, live, screens, card, net,
      setMatch(m) { ribbonTex.redraw(m); boardTex.redraw(m); card.redraw(m); mark.redraw(); },
      relabel() { G.labels.children.forEach(s => s.userData.tex.redraw()); },
      // 전체 보기: 등급 색 + 밝은 조명 / 좌석 시점: 실제 공연장 조명
      mood(over) {
        G.roof.visible = ground.visible = !over; G.labels.visible = over;
        hemi.intensity = over ? 2.5 : 1.5; hemi.color.set(over ? '#ffffff' : '#a3a4f2'); hemi.groundColor.set(over ? '#8a83b5' : '#5b3f50');
        bounce.intensity = over ? 30 : 190; sun.intensity = over ? 1.7 : 0; wash.intensity = over ? 0 : 420; key.forEach(k => k.intensity = over ? 60 : 270);
      },
      paint(over, on, hot) { // on: 켜진 등급 집합, hot: 강조 구역
        blocks.forEach(b => {
          b.s.seats.forEach((o, i) => {
            if (over) { tmp.copy(on.has(o.g) ? Gc[o.g] : dim); if (hot && hot === b.s.id) !api.focus && tmp.lerp(white, 0.4); else if (hot && api.focus) tmp.lerp(dim, 0.62); }
            else tmp.copy(o.lv === 0 ? black : navy[(o.i * 7) % 3]);
            b.sm.setColorAt(i, tmp);
          });
          b.sm.instanceColor.needsUpdate = true;
        });
      },
      outline(id) {
        const s = id && by[id]; outline.visible = !!s; if (!s) return;
        const L = A.LEVELS[s.lv], pts = s.m.map(p => { let y = 0.1; if (L) { const pt = s.parts.length > 1 && A.inPoly([p[0] * 0.999, p[1] * 0.999], s.parts[1].poly) ? s.parts[1] : s.parts[0]; y = L.base + Math.max(0, (p[0] * pt.n[0] + p[1] * pt.n[1] - pt.front) / L.tread) * L.rise + 0.95; } return new T.Vector3(p[0], y, p[1]); });
        outline.geometry.dispose(); outline.geometry = new T.BufferGeometry().setFromPoints(pts);
      },
      pin(o) { pin.visible = !!o; if (o) pin.position.set(o.x, o.y + 2.1, o.z); },
      occupy(o) { // 내 자리의 관객은 숨긴다
        if (hidden) { hidden.m.setMatrixAt(hidden.i, hidden.mat); hidden.m.instanceMatrix.needsUpdate = true; hidden = null; }
        if (!o) return; const b = blocks.find(q => q.s.id === o.sec), i = b.at[o.i]; if (i === undefined) return;
        const mat = new T.Matrix4(); b.pmesh.getMatrixAt(i, mat); hidden = { m: b.pmesh, i, mat }; b.pmesh.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); b.pmesh.instanceMatrix.needsUpdate = true;
      },
      lod(p, far) { blocks.forEach(b => { const n = Math.max(0, b.c.distanceTo(p) - b.rad) < far; b.pmesh.geometry = n ? manHi : manLo; b.sm.geometry = n ? seatHi : seatLo; }); },
      tick(t) { ribbonTex.offset.x = t * 0.012; pin.position.y += Math.sin(t * 4) * 0.004; },
    };
    return api;
  };
})();
