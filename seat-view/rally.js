// 랠리 시뮬레이션: 특정 선수가 아닌 일반 선수 모형 2명과 포물선으로 나는 공
(function () {
  'use strict';
  const T = THREE, G = 9.81;
  const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);

  function player(kit) {
    const mat = c => new T.MeshLambertMaterial({ color: c }), skin = mat(kit.skin), top = mat(kit.top), skirt = mat(kit.skirt), hair = mat(kit.hair), shoe = mat('#f4f4f8'), dark = mat('#15151d');
    const root = new T.Group(), hip = new T.Group(); root.add(hip); hip.position.y = 0.92;
    const mk = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 10);
    const torso = new T.Group(); hip.add(torso);
    mk(cap(0.135, 0.26), top, 0, 0.3, 0, torso).scale.set(1.12, 1, 0.78);
    mk(new T.CylinderGeometry(0.13, 0.25, 0.3, 14), skirt, 0, -0.02, 0, torso).scale.z = 0.85;
    mk(new T.CylinderGeometry(0.045, 0.05, 0.12, 8), skin, 0, 0.58, 0, torso);
    const head = new T.Group(); head.position.y = 0.73; torso.add(head);
    mk(new T.SphereGeometry(0.105, 16, 12), skin, 0, 0, 0, head).scale.set(0.9, 1.15, 1);
    mk(new T.SphereGeometry(0.115, 16, 10), hair, 0, 0.035, -0.022, head); mk(cap(0.035, 0.2), hair, 0, -0.04, -0.15, head).rotation.x = 0.5;
    mk(new T.CylinderGeometry(0.112, 0.115, 0.04, 16), shoe, 0, 0.07, 0.004, head);
    const limb = (p, x, y, l1, l2, r, m1, m2) => { const a = new T.Group(); a.position.set(x, y, 0); p.add(a); mk(cap(r, l1 - r), m1, 0, -l1 / 2, 0, a); const b = new T.Group(); b.position.y = -l1; a.add(b); mk(cap(r * 0.8, l2 - r), m2, 0, -l2 / 2, 0, b); return { a, b, l2 }; };
    const legs = [-1, 1].map(s => { const L = limb(hip, s * 0.095, -0.05, 0.43, 0.42, 0.07, skin, skin); mk(new T.BoxGeometry(0.095, 0.075, 0.26), shoe, 0, -0.42, 0.05, L.b); return L; });
    const arms = [-1, 1].map(s => limb(torso, s * 0.2, 0.47, 0.28, 0.26, 0.045, skin, skin));
    const rq = new T.Group(); rq.position.y = -0.28; arms[0].b.add(rq); // 오른손 (코트를 향한 +z 기준 -x)
    mk(new T.CylinderGeometry(0.014, 0.016, 0.3, 8), dark, 0, -0.12, 0, rq);
    const hoop = mk(new T.TorusGeometry(0.135, 0.012, 6, 24), mat(kit.racket), 0, -0.42, 0, rq); hoop.scale.set(0.85, 1.15, 1);
    const str = new T.Mesh(new T.CircleGeometry(0.13, 20), new T.MeshBasicMaterial({ color: '#e8f5c8', transparent: true, opacity: 0.35, side: T.DoubleSide })); str.position.y = -0.42; str.scale.set(0.85, 1.15, 1); rq.add(str);
    return { root, hip, torso, head, legs, arms, x: 0, z: 0, phase: 0, v: 0, face: 0 };
  }

  window.Rally = class {
    constructor(parent) {
      this.P = [player({ skin: '#e6b795', top: '#2f6cff', skirt: '#f5f5fa', hair: '#d7b26a', racket: '#101018' }), player({ skin: '#b97f5c', top: '#f7f04a', skirt: '#2a2350', hair: '#1c1412', racket: '#e8e8f0' })];
      this.P.forEach((p, i) => { p.side = i ? 1 : -1; p.x = p.side * 12.4; p.root.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; parent.add(p.root); });
      this.ball = new T.Mesh(new T.SphereGeometry(0.034, 12, 8), new T.MeshBasicMaterial({ color: '#e4ff3a' })); this.ball.castShadow = true; parent.add(this.ball);
      // 공은 멀리서도 놓치지 않게 짧은 꼬리를 단다
      this.trail = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#f2ff9a', transparent: true, opacity: 0.55 })); this.hist = []; parent.add(this.trail);
      this.on = () => {}; this.t = 0; this.playing = true; this.serverSide = 0; this.start(); for (let i = 0; i < 260; i++) this.step(1 / 60); // 첫 화면부터 랠리 중
    }
    start() { // 서브로 포인트 시작
      const s = this.serverSide, dir = s ? -1 : 1, ct = this.court = this.court === 1 ? -1 : 1;
      this.n = 0; this.max = Math.floor(R(5, 13)); this.wait = 2.6; this.shot = null; this.over = 0;
      const S = this.P[s], Q = this.P[1 - s]; this.move(S, -dir * 12.0, ct * 0.7 * dir, 2.2); this.move(Q, dir * 12.6, -ct * 3.0 * dir, 2.2);
      this.pending = { by: s, ct }; this.hist = [];
    }
    move(p, x, z, dur) { p.m = { x0: p.x, z0: p.z, x, z, t0: this.t, d: Math.max(0.05, dur) }; }
    hit(by, from) {
      const dir = by ? -1 : 1, serve = this.n === 0, last = this.n >= this.max, me = this.P[by], op = this.P[1 - by];
      const b = serve ? { x: dir * R(5.2, 6.1), z: -this.pending.ct * dir * R(0.8, 3.6) } : { x: dir * R(8.2, 11.4), z: (last ? 1 : 0.82) * (Math.random() < 0.72 ? -Math.sign(from.z || 1) : Math.sign(from.z || 1)) * R(1.2, 3.8) };
      const d1 = Math.hypot(b.x - from.x, b.z - from.z), sp = serve ? 46 : last ? 31 : R(20, 26); let T1 = d1 / sp;
      // 네트를 넘도록 체공 시간을 늘린다
      const clear = () => { const k = -from.x / (b.x - from.x), t = k * T1, v = (-from.y + 0.034 + G * T1 * T1 / 2) / T1; return from.y + v * t - G * t * t / 2; };
      for (let i = 0; i < 40 && clear() < (serve ? 1.05 : 1.35); i++) T1 += 0.03;
      const vx = (b.x - from.x) / T1, vz = (b.z - from.z) / T1, k = serve ? 0.62 : 0.66, x2 = dir * R(12.3, 13.9);
      const T2 = Math.max(0.2, (x2 - b.x) / (vx * k)), h2 = last ? 0.9 : clamp(R(0.75, 1.15), 0.7, 1.2), v2 = (h2 - 0.034 + G * T2 * T2 / 2) / T2;
      this.shot = { t0: this.t, from: { ...from }, b, T1, T2: last ? T2 * 2 : T2, vx, vz, k, v1: (-from.y + 0.034 + G * T1 * T1 / 2) / T1, v2, by, last, bounced: false };
      const end = { x: b.x + vx * k * T2, y: h2, z: b.z + vz * k * T2 };
      this.next = last ? null : end;
      // 받는 선수는 포핸드/백핸드 자리로, 친 선수는 가운데로
      const off = (end.z > op.z ? 1 : -1) * 0.72; op.fore = off * (1 - by ? 1 : -1) > 0;
      this.move(op, end.x + dir * 0.25, last ? op.z + (end.z - op.z) * 0.6 : end.z - off, (T1 + T2) * 0.93); op.swing = last ? null : { t: this.t + T1 + T2, side: off };
      this.move(me, -dir * 12.7, clamp(from.z * 0.25, -1.4, 1.4), 1.25); me.m.t0 += 0.18;
      me.last = { t: this.t, serve }; this.n++; this.on('hit', from, serve ? 1 : 0.7);
    }
    ballAt(s, t) {
      if (t < s.T1) return [s.from.x + s.vx * t, s.from.y + s.v1 * t - G * t * t / 2, s.from.z + s.vz * t];
      const u = t - s.T1, x = s.b.x + s.vx * s.k * u, z = s.b.z + s.vz * s.k * u; let y = 0.034 + s.v2 * u - G * u * u / 2;
      if (y < 0.034) y = 0.034; return [clamp(x, -21, 21), y, clamp(z, -14, 14)];
    }
    step(dt) {
      if (!this.playing) return; dt = Math.min(dt, 0.05); this.t += dt; const t = this.t;
      if (this.pending) {
        this.wait -= dt; const s = this.P[this.pending.by], d = this.pending.by ? -1 : 1, tw = 0.95;
        if (this.wait < tw) { const u = tw - this.wait; s.serve = u / tw; this.ball.position.set(s.x + d * 0.35, 1.3 + 4.9 * u - G * u * u / 2 * 0.82, s.z + d * 0.15); }
        else { s.serve = 0; this.ball.position.set(s.x + d * 0.25, 1.0, s.z - d * 0.2); }
        if (this.wait <= 0) { const p = this.pending; const from = { x: s.x + d * 0.4, y: 2.62, z: s.z + d * 0.1 }; this.hit(p.by, from); this.pending = null; s.serve = 0; }
      } else if (this.shot) {
        const s = this.shot, u = t - s.t0; this.ball.position.set(...this.ballAt(s, u));
        if (!s.bounced && u >= s.T1) { s.bounced = true; this.on('bounce', { x: s.b.x, y: 0, z: s.b.z }, 0.35); }
        if (u >= s.T1 + s.T2) { if (s.last) { if (!this.over) { this.over = t; this.on('point', { x: 0, y: 2, z: 0 }, 1); this.serverSide = Math.random() < 0.8 ? this.serverSide : 1 - this.serverSide; } if (t - this.over > 1.2) this.start(); } else this.hit(1 - s.by, this.next); }
      }
      this.hist.push(this.ball.position.clone()); if (this.hist.length > 9) this.hist.shift();
      this.trail.visible = !!this.shot && !this.pending; this.trail.geometry.setFromPoints(this.hist.length > 1 ? this.hist : [this.ball.position, this.ball.position]);
      this.trail.geometry.computeBoundingSphere();
      this.P.forEach((p, i) => this.pose(p, i, dt));
    }
    pose(p, i, dt) {
      const t = this.t, m = p.m, ox = p.x, oz = p.z;
      if (m) { const k = ease(clamp((t - m.t0) / m.d, 0, 1)); if (t >= m.t0) { p.x = m.x0 + (m.x - m.x0) * k; p.z = m.z0 + (m.z - m.z0) * k; } else { m.x0 = p.x; m.z0 = p.z; } }
      const sp = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3); p.v += (sp - p.v) * Math.min(1, dt * 12); p.phase += dt * (4 + p.v * 2.4);
      const f = i ? -Math.PI / 2 : Math.PI / 2, lat = (p.z - oz) / Math.max(dt, 1e-3) * (i ? -1 : 1), run = clamp(p.v / 4, 0, 1);
      p.face += (clamp(-lat * 0.16, -0.95, 0.95) - p.face) * Math.min(1, dt * 9);
      const ready = 1 - run; p.root.position.set(p.x, 0, p.z); p.root.rotation.y = f + p.face;
      const A = 0.85 * run, s = Math.sin(p.phase), bob = ready * Math.sin(t * 7 + i) * 0.015;
      p.hip.position.y = 0.92 - 0.075 * ready - 0.03 * run + Math.abs(s) * 0.05 * run + bob; p.hip.rotation.x = 0.1 * ready + 0.13 * run;
      p.legs[0].a.rotation.set(-0.35 * ready + s * A, 0, -0.2 * ready); p.legs[1].a.rotation.set(-0.35 * ready - s * A, 0, 0.2 * ready);
      p.legs[0].b.rotation.x = 0.55 * ready + clamp(-s, 0, 1) * 1.3 * run + 0.15; p.legs[1].b.rotation.x = 0.55 * ready + clamp(s, 0, 1) * 1.3 * run + 0.15;
      // 팔: 준비 → 테이크백 → 임팩트 → 팔로스루
      let ax = -0.75, ay = 0, az = -0.2, el = -1.0, ty = 0, lx = -0.75, lel = -1.0; const sw = p.swing, la = p.last;
      const mix = (a, b, k) => a + (b - a) * k;
      if (p.serve) { const k = p.serve; lx = mix(-0.75, -2.7, clamp(k * 2.2, 0, 1)); lel = mix(-1, -0.1, clamp(k * 2.2, 0, 1)); ax = mix(-0.75, k < 0.75 ? 0.9 : -2.9, k < 0.75 ? k / 0.75 : (k - 0.75) / 0.25); el = k < 0.8 ? mix(-1, -2.1, k / 0.8) : mix(-2.1, -0.1, (k - 0.8) / 0.2); ty = -0.5 * Math.sin(k * Math.PI); }
      else if (la && t - la.t < 0.5) { const k = ease(clamp((t - la.t) / 0.4, 0, 1)); if (la.serve) { ax = mix(-2.9, -0.3, k); el = mix(-0.1, -0.5, k); ty = 0.5 * Math.sin(k * 3); } else { const fd = p.f || 1; ax = mix(-1.0, -2.0, k); az = mix(-1.0 * fd, 0.9 * fd, k); el = mix(-0.15, -1.3, k); ty = mix(0.1, 0.9, k) * fd; } }
      else if (sw && sw.t - t < 0.62 && sw.t > t) { const k = 1 - (sw.t - t) / 0.62, fd = p.f = (sw.side * (i ? 1 : -1) > 0 ? -1 : 1) * -1; if (k < 0.62) { const q = ease(k / 0.62); az = mix(-0.2, -1.25 * fd, q); ax = mix(-0.75, 0.35, q); el = mix(-1, -0.6, q); ty = mix(0, -1.0 * fd, q); } else { const q = (k - 0.62) / 0.38; az = mix(-1.25 * fd, -1.0 * fd, q); ax = mix(0.35, -1.0, q); el = mix(-0.6, -0.15, q); ty = mix(-1.0, 0.1, q) * fd; } }
      p.arms[0].a.rotation.set(ax, ay, az); p.arms[0].b.rotation.x = el; p.arms[1].a.rotation.set(lx + s * 0.3 * run, 0, 0.2); p.arms[1].b.rotation.x = lel; p.torso.rotation.y = ty;
      const b = this.ball.position, hy = Math.atan2(b.x - p.x, b.z - p.z) - p.root.rotation.y - ty; p.head.rotation.y = clamp(Math.atan2(Math.sin(hy), Math.cos(hy)), -1.1, 1.1);
    }
  };
})();
