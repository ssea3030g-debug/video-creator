// 화면 구성, 카메라 이동, 좌석 선택
(function () {
  'use strict';
  const $ = i => document.getElementById(i), A = ARENA, won = n => n.toLocaleString('ko-KR') + '원';
  const app = $('app'), stage = $('stage'), cv = $('gl'), load = $('load');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('thesix-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('thesix-' + k, JSON.stringify(v)); } catch { /* 저장 불가 */ } } };
  const M = A.build(), byId = Object.fromEntries(M.seats.map(s => [s.id, s]));
  const S = { mode: 'over', sec: null, seat: null, match: A.MATCHES.find(m => m.id === store.get('match')) || A.MATCHES[0], on: new Set(Object.keys(A.GRADES)), hot: null, zoom: 1, saved: store.get('saved', []) };
  const price = g => A.GRADES[g].price[S.match.tier];

  // ================= 패널 (3D가 없어도 동작) =================
  const NS = 'http://www.w3.org/2000/svg', pathOf = p => 'M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
  const mapG = {};
  function drawMap() {
    const shown = A.SECTIONS.filter(s => !s.closed), cc = [[-11.885, -5.485], [11.885, 5.485]].map(A.unwarp);
    const bb = p => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
    let h = '<defs>' + shown.map(s => `<clipPath id="c${s.id}"><path d="${pathOf(s.p)}"/></clipPath>`).join('') + '</defs>';
    h += `<rect x="${cc[0][0]}" y="${cc[0][1]}" width="${cc[1][0] - cc[0][0]}" height="${cc[1][1] - cc[0][1]}" fill="#d9583f" stroke="#fff" stroke-width="1"/><path d="M164.4 ${cc[0][1] - 3}V${cc[1][1] + 3}" stroke="#fff" stroke-width="1.4"/>`;
    let names = '';
    shown.forEach(s => {
      const b = bb(s.p), z = A.ZONES.filter(q => { const c = bb(q[1]); return c[0] < b[2] && c[2] > b[0] && c[1] < b[3] && c[3] > b[1]; });
      const g = A.GRADES[s.g], c = s.id === '216' ? [266, 79] : s.p.length > 5 || s.d2 || s.p.length === 4 && s.lv ? A.unwarp([s.seats.reduce((a, o) => a + o.x, 0) / s.seats.length, s.seats.reduce((a, o) => a + o.z, 0) / s.seats.length]) : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      h += `<g data-s="${s.id}" tabindex="0" role="button" aria-label="${s.id} 구역, ${[...new Set(s.seats.map(o => A.GRADES[o.g].name))].join(', ')}"><path class="sec" d="${pathOf(s.p)}" fill="${g.color}"/><g class="z" clip-path="url(#c${s.id})">${z.map(q => `<path d="${pathOf(q[1])}" fill="${q[0] === 'none' ? '#1a1638' : A.GRADES[q[0]].color}"/>`).join('')}</g></g>`;
      names += `<text class="${s.lv === 3 || s.lv === 0 ? 'lt' : ''}" x="${c[0].toFixed(1)}" y="${c[1].toFixed(1)}">${s.id}</text>`;
    });
    h += names + '<g id="me" pointer-events="none" visibility="hidden"><path id="cone" d="M0 0L-26 -52A58 58 0 0 1 26 -52Z" fill="#fff" opacity=".38"/><circle r="4.6" fill="#fff" stroke="#1a1638" stroke-width="2"/></g>';
    $('map').innerHTML = h;
    $('map').querySelectorAll('g[data-s]').forEach(g => {
      const id = g.dataset.s; mapG[id] = g;
      g.addEventListener('click', () => openSec(id)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSec(id); } });
      g.addEventListener('pointerenter', () => setHot(id)); g.addEventListener('pointerleave', () => setHot(null));
    });
  }
  function paintMap() {
    Object.entries(mapG).forEach(([id, g]) => { const s = M.by[id] || A.SECTIONS.find(q => q.id === id); g.classList.toggle('off', !s.seats.some(o => S.on.has(o.g))); g.classList.toggle('on', id === S.sec); g.setAttribute('aria-pressed', id === S.sec); });
  }
  const secOf = id => A.SECTIONS.find(s => s.id === id);

  function drawGrades() {
    const all = S.on.size === Object.keys(A.GRADES).length;
    $('grades').innerHTML = Object.entries(A.GRADES).map(([k, g]) => `<li><button type="button" data-g="${k}" aria-pressed="${S.on.has(k)}"><i style="background:${g.color}"></i>${g.name}<span>${won(price(k))}</span></button></li>`).join('');
    $('grades').querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = b.dataset.g; if (all) S.on = new Set([k]); else if (S.on.has(k)) S.on.delete(k); else S.on.add(k);
      if (!S.on.size) S.on = new Set(Object.keys(A.GRADES)); drawGrades(); paintMap(); repaint(); $('grades').querySelector(`[data-g=${k}]`).focus();
    });
  }

  const near = (list, f) => list.reduce((m, o) => f(o) < f(m) ? o : m);
  const PICKS = [
    ['중계 화면처럼', '208 구역, 베이스라인 뒤 위쪽', () => near(secOf('208').seats, o => Math.abs(o.row - 5) * 3 + Math.abs(o.z))],
    ['선수 바로 옆', 'On-Court, 1열 네트 쪽', () => near(secOf('B').seats, o => o.row * 9 + Math.abs(o.x))],
    ['서비스라인 옆', '112 구역 Courtside', () => near(secOf('112').seats, o => Math.abs(o.row - 2) * 5 + Math.abs(o.x + 6.4))],
    ['가장 싼 자리', '313 옆 시야 방해석 B', () => near(M.seats.filter(o => o.g === 'obsB' && o.sec === '312'), o => o.row + Math.abs(o.x) * 0.2)],
  ];
  $('picks').innerHTML = PICKS.map((p, i) => `<button type="button" data-i="${i}"><b>${p[0]}</b><small>${p[1]}</small></button>`).join('');
  $('picks').querySelectorAll('button').forEach(b => b.onclick = () => sit(PICKS[b.dataset.i][2]()));

  function chart(s, cur) {
    const n = s.parts.length > 1 ? [s.parts[0].n[0] + s.parts[1].n[0], s.parts[0].n[1] + s.parts[1].n[1]] : s.seats[0].n, l = Math.hypot(...n), N = [n[0] / l, n[1] / l], t = [N[1], -N[0]];
    const P = s.seats.map(o => [o.x * t[0] + o.z * t[1], o.x * N[0] + o.z * N[1]]), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const x0 = Math.min(...xs) - 1.5, y0 = Math.min(...ys) - 0.5, w = Math.max(...xs) - x0 + 0.5, h = Math.max(...ys) - y0 + 0.5, rows = {};
    s.seats.forEach((o, i) => { const r = rows[o.row]; if (!r || P[i][0] < r[0]) rows[o.row] = P[i]; });
    const ang = s.parts.length > 1 ? o => Math.atan2(o.n[0] * t[0] + o.n[1] * t[1], o.n[0] * N[0] + o.n[1] * N[1]) * -180 / Math.PI : () => 0;
    return `<p class="ch">코트 쪽</p><svg id="chart" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" role="img" aria-label="${s.id} 구역 좌석표. 좌석을 누르면 그 자리로 이동합니다.">` +
      s.seats.map((o, i) => { const c = o === cur, a = ang(o), [x, y] = P[i]; return `<rect x="${(x - 0.215).toFixed(2)}" y="${(y - 0.26).toFixed(2)}" width=".43" height=".52" rx=".1" fill="${c ? '#fff' : A.GRADES[o.g].color}"${c ? ' stroke="#ff8466" stroke-width=".22"' : ''}${a ? ` transform="rotate(${a.toFixed(0)} ${x.toFixed(2)} ${y.toFixed(2)})"` : ''}/>`; }).join('') +
      Object.entries(rows).filter(([r]) => r == 1 || r % 5 === 0).map(([r, p]) => `<text x="${(p[0] - 0.5).toFixed(2)}" y="${(p[1] + 0.22).toFixed(2)}" font-size=".62" text-anchor="end" fill="#bbb4de">${r}</text>`).join('') + '</svg>';
  }
  function bindChart(s) {
    const c = $('chart'); if (!c) return;
    const at = e => { const m = c.getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); let b = -1, d = 1.2; [...c.querySelectorAll('rect')].forEach((r, i) => { const k = Math.hypot(+r.getAttribute('x') + 0.215 - q.x, +r.getAttribute('y') + 0.26 - q.y); if (k < d) { d = k; b = i; } }); return s.seats[b]; };
    c.addEventListener('click', e => { const o = at(e); if (o) sit(o); });
    c.addEventListener('pointermove', e => { const o = at(e); c.setAttribute('aria-description', o ? label(o) : ''); if (view) { view.arena.pin(S.mode === 'sec' ? o : null); view.dirty = true; } });
    c.addEventListener('pointerleave', () => { if (view) { view.arena.pin(null); view.dirty = true; } });
  }
  const label = o => `${o.sec} 구역 ${o.row}열 ${o.no}번`;
  const chip = g => `<p class="g"><i style="background:${A.GRADES[g].color}"></i>${A.GRADES[g].name}</p>`;

  function sayOf(o, a) {
    const L = [], pc = v => Math.round(v * 100) + '%';
    if (o.lv === 0) L.push(o.row === 1 ? '코트 바닥과 같은 높이입니다. 앞을 가리는 사람 없이 선수의 발놀림과 타구 소리까지 가깝습니다.' : '평지에 놓은 의자라 앞줄 사람 머리에 코트 일부가 가릴 수 있습니다.');
    else if (a.side > 66 && a.side < 114) L.push('베이스라인 뒤편입니다. 중계 화면과 비슷한 방향이라 공의 좌우 코스와 회전이 잘 보입니다.');
    else if (a.side < 38 || a.side > 142) L.push('코트 옆면입니다. 공의 속도와 네트 위 높이가 잘 보이고, 랠리를 따라 고개를 좌우로 돌리게 됩니다.');
    else L.push('코트 모서리 쪽입니다. 양 선수를 대각선으로 한눈에 담습니다.');
    if (a.bar > 0.03) L.push(`3층 난간 손잡이가 코트의 약 ${pc(a.bar)}를 가로지릅니다.`);
    if (a.glass > 0.1) L.push(`코트의 약 ${pc(a.glass)}는 난간 유리 너머로 보입니다.`);
    if (o.g === 'obsB') L.push('공식 시야 방해석 B입니다. 현장 설치물에 따라 이 화면보다 더 가릴 수 있습니다.');
    else if (o.g === 'obsA') L.push('공식 시야 방해석 A입니다.');
    if (o.g === 'wheel') L.push('정확한 자리는 경기 당일 현장에서 배정됩니다.');
    if (a.dist > 48) L.push('표정은 쌍안경이나 전광판으로 봐야 합니다.');
    return L.join(' ');
  }
  function detail() {
    const d = $('detail'), s = S.sec && secOf(S.sec); $('over').hidden = S.mode !== 'over'; if (!s || S.mode === 'over') { d.innerHTML = ''; return; }
    const o = S.seat;
    if (S.mode === 'sec') {
      const gs = {}; s.seats.forEach(q => gs[q.g] = (gs[q.g] || 0) + 1);
      d.innerHTML = `<h2>${s.id} 구역</h2>` + Object.keys(gs).map(g => `<div class="gp">${chip(g)}<b>${won(price(g))}</b></div>`).join('') + chart(s) + '<div class="row"><button class="btn main" type="button" id="mid">가운데 좌석에 앉기</button><button class="btn" type="button" id="all">전체 보기</button></div>';
      $('mid').onclick = () => sit(midSeat(s)); $('all').onclick = home;
    } else {
      const a = A.analyse(o, M.rails), sv = S.saved.some(q => q.id === o.id), nb = moves(o);
      d.innerHTML = `<h2>${label(o)}</h2>${chip(o.g)}<p class="pr"><b>${won(price(o.g))}</b> 네이버 현대카드 ${won(price(o.g) * 0.9)}</p>` +
        `<dl><div><dt>코트 중앙까지</dt><dd>${a.dist.toFixed(0)}<small>m</small></dd></div><div><dt>눈높이</dt><dd>${a.height.toFixed(1)}<small>m</small></dd></div><div><dt>내려다보는 각도</dt><dd>${a.tilt.toFixed(0)}<small>°</small></dd></div><div><dt>팔 뻗은 거리에서 본 선수 키</dt><dd>${a.arm.toFixed(1)}<small>cm</small></dd></div></dl><p class="say">${sayOf(o, a)}</p>` +
        `<div class="row" id="nb">${[['l', '왼쪽'], ['r', '오른쪽'], ['f', '앞줄'], ['b', '뒷줄']].map(([k, t]) => `<button class="btn" type="button" data-k="${k}" ${nb[k] ? '' : 'disabled'}>${t}</button>`).join('')}</div><div class="row"><button class="btn main" type="button" id="keep" ${sv ? 'disabled' : ''}>${sv ? '담아 둔 좌석' : '비교에 담기'}</button><button class="btn" type="button" id="link">링크 복사</button></div>` + chart(s, o);
      d.querySelectorAll('#nb button').forEach(b => b.onclick = () => { const k = b.dataset.k; sit(moves(S.seat)[k]); $('detail').querySelector(`[data-k=${k}]`)?.focus(); });
      $('keep').onclick = keep; $('link').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(location.href.split('#')[0] + '#' + o.id); b.textContent = '복사했습니다'; } catch { b.textContent = '#' + o.id; } };
    }
    bindChart(s);
  }
  const midSeat = s => { const r = Math.round(s.rows * 0.45) || 1, L = s.seats.filter(o => o.row === r && o.g !== 'wheel'); return L[Math.floor(L.length / 2)] || s.seats[0]; };
  function moves(o) {
    const L = secOf(o.sec).seats, nx = d => { const q = L.filter(p => p.row === o.row + d); return q.length ? near(q, p => Math.hypot(p.x - o.x, p.z - o.z)) : null; };
    return { l: L.find(p => p.row === o.row && p.no === o.no - 1), r: L.find(p => p.row === o.row && p.no === o.no + 1), f: nx(-1), b: nx(1) };
  }

  function drawSaved() {
    S.saved = S.saved.filter(q => byId[q.id]); $('cmp').hidden = !S.saved.length;
    $('cards').innerHTML = S.saved.map((q, i) => { const o = byId[q.id], a = A.analyse(o, M.rails); return `<div class="card"><button type="button" class="go" data-i="${i}" aria-label="${label(o)}로 이동"><img src="${/^data:image\/jpeg;base64,[\w+/=]+$/.test(q.img) ? q.img : ''}" alt=""><div><b>${o.sec} · ${o.row}열 ${o.no}번</b>${A.GRADES[o.g].name}, ${won(price(o.g))}<br>${a.dist.toFixed(0)}m, 눈높이 ${a.height.toFixed(1)}m</div></button><button type="button" class="x" data-i="${i}" aria-label="${label(o)} 빼기">×</button></div>`; }).join('');
    $('cards').querySelectorAll('.go').forEach(b => b.onclick = () => sit(byId[S.saved[b.dataset.i].id]));
    $('cards').querySelectorAll('.x').forEach(b => b.onclick = () => { S.saved.splice(b.dataset.i, 1); store.set('saved', S.saved); drawSaved(); if (S.mode === 'seat') detail(); });
  }
  function keep() {
    let img = ''; if (view) img = view.shot();
    S.saved = [{ id: S.seat.id, img }, ...S.saved].slice(0, 6); store.set('saved', S.saved); drawSaved(); detail();
  }

  $('match').innerHTML = A.MATCHES.map(m => `<option value="${m.id}">${m.date} ${m.time} ${m.round}, ${m.a} 대 ${m.b}</option>`).join('');
  $('match').value = S.match.id;
  $('match').onchange = e => { S.match = A.MATCHES.find(m => m.id === e.target.value); store.set('match', S.match.id); drawGrades(); detail(); drawSaved(); view && view.arena.setMatch(S.match); };

  // ================= 상태 전환 =================
  let view = null, own = false;
  function setMode(m) { S.mode = m; app.dataset.mode = m; $('where').hidden = m === 'over'; $('tip').hidden = true; $('hint').textContent = m === 'sec' ? '앉을 좌석을 누르세요.' : '구역을 누르면 좌석이 열립니다. 끌면 돌아가고, 휠이나 두 손가락으로 확대합니다.'; $('back').textContent = m === 'seat' ? '구역 보기' : '전체 보기'; }
  function hash(h) { own = true; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { location.hash = h; } own = false; }
  function home() { S.sec = S.seat = null; setMode('over'); hash(''); paintMap(); detail(); if (view) view.home(); }
  function openSec(id) { if (!secOf(id)) return; S.sec = id; S.seat = null; setMode('sec'); hash('sec-' + id.toLowerCase()); $('wtxt').textContent = id + ' 구역'; paintMap(); detail(); $('panel').scrollTop = 0; if (view) view.sec(secOf(id)); }
  function sit(o) { if (!o) return; const same = S.seat && S.seat.sec === o.sec, y = $('panel').scrollTop; S.sec = o.sec; S.seat = o; setMode('seat'); hash(o.id); $('wtxt').textContent = label(o); paintMap(); detail(); $('panel').scrollTop = same ? y : 0; if (view) view.sit(o); }
  function setHot(id) { if (S.hot === id) return; S.hot = id; if (view && S.mode === 'over') { repaint(); view.arena.outline(id); view.dirty = true; } }
  function repaint() { if (view) view.paint(); }
  function route() { const h = decodeURIComponent(location.hash.slice(1)); if (byId[h]) sit(byId[h]); else if (/^sec-/.test(h) && secOf(h.slice(4).toUpperCase())) openSec(h.slice(4).toUpperCase()); }
  $('back').onclick = () => S.mode === 'seat' ? openSec(S.sec) : home();
  addEventListener('hashchange', () => { if (!own) route(); });

  drawMap(); paintMap(); drawGrades(); drawSaved(); detail();

  // ================= 3D =================
  const fail = m => { load.innerHTML = `<b>3D 화면을 열 수 없습니다</b><span>${m}</span>`; };
  if (!window.THREE) { fail('3D 라이브러리를 불러오지 못했습니다. 새로고침해 주세요.'); route(); return; }
  setTimeout(() => { try { view = start3D(); setMode('over'); route(); if (S.mode === 'over') view.home(true); requestAnimationFrame(() => requestAnimationFrame(() => load.classList.add('off'))); } catch (e) { console.error(e); fail('이 브라우저에서 WebGL을 쓸 수 없습니다. 좌석표와 가격은 옆에서 볼 수 있습니다.'); } }, 60);

  function start3D() {
    const T = THREE, r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    let pr = Math.min(devicePixelRatio || 1, 2), far = matchMedia('(pointer:coarse)').matches ? 3 : 7; r.setPixelRatio(pr);
    const scene = new T.Scene(); const sky = new T.Color('#1b1642'), night = new T.Color('#0c0a1c'); scene.background = sky;
    const cam = new T.PerspectiveCamera(50, 1, 0.08, 400); cam.layers.enable(1);
    const tv = new T.PerspectiveCamera(24, 16 / 9, 0.5, 120); tv.position.set(-34, 13, 0); tv.lookAt(1.5, 0, 0);
    const arena = buildArena(M, scene), rally = new Rally(arena.groups.court); arena.setMatch(S.match);
    if (document.fonts) Promise.all(['700 40px "Chakra Petch"', '600 40px "Chakra Petch"', '600 40px "IBM Plex Sans KR"'].map(f => document.fonts.load(f, 'THE SIX 준결승'))).then(() => { arena.setMatch(S.match); arena.relabel(); V.dirty = true; }).catch(() => {});
    rally.playing = !calm; $('play').setAttribute('aria-pressed', !calm);
    let crowdOn = true, fly = null, last = 0, frame = 0, clock = 0, spin = !calm;
    const orb = { t: new T.Vector3(0, 0, 0), r: 118, th: 0.5, ph: 0.86, min: 20, max: 190 }, look = { yaw: 0, pitch: 0 }, v3 = new T.Vector3(), q4 = new T.Quaternion(), m4 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
    const orbPos = (o = orb) => new T.Vector3(o.t.x + o.r * Math.sin(o.ph) * Math.sin(o.th), o.t.y + o.r * Math.cos(o.ph), o.t.z + o.r * Math.sin(o.ph) * Math.cos(o.th));
    const quatTo = (from, to) => new T.Quaternion().setFromRotationMatrix(m4.lookAt(from, to, UP));
    const seatEye = o => new T.Vector3(o.ex, o.ey, o.ez);
    const baseFov = () => { const a = cam.aspect; if (S.mode === 'seat') return a >= 1.05 ? 56 : Math.min(76, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / a) * 180 / Math.PI); return 40; };
    const fovNow = () => { const b = baseFov(); return S.mode === 'seat' ? 2 * Math.atan(Math.tan(b * Math.PI / 360) / S.zoom) * 180 / Math.PI : b; };
    const fit = (rad, a = cam.aspect) => rad / Math.sin(Math.min(20 * Math.PI / 180, Math.atan(Math.tan(20 * Math.PI / 180) * a)));

    const homeR = () => Math.min(198, Math.max(58 / Math.sin(20 * Math.PI / 180), 74 / Math.sin(Math.atan(Math.tan(20 * Math.PI / 180) * cam.aspect))));

    function go(pos, quat, dur, ctl) {
      if (calm || !dur) { cam.position.copy(pos); cam.quaternion.copy(quat); fly = null; V.dirty = true; return; }
      fly = { p0: cam.position.clone(), q0: cam.quaternion.clone(), p1: pos, q1: quat, c: ctl, t: 0, d: dur, f0: cam.fov };
    }
    const V = {
      arena, dirty: true,
      paint() { arena.focus = S.mode === 'sec'; arena.paint(S.mode !== 'seat', S.on, S.mode === 'sec' ? S.sec : S.hot); V.dirty = true; },
      look() { scene.background = S.mode === 'seat' ? night : sky; arena.mood(S.mode !== 'seat'); arena.groups.crowd.visible = S.mode === 'seat' && crowdOn; arena.outline(S.mode === 'sec' ? S.sec : null); arena.pin(null); arena.groups.labels.children.forEach(s => s.visible = S.mode === 'over'); V.paint(); },
      home(now) { S.zoom = 1; Object.assign(orb, { r: homeR(), ph: 0.8, th: now ? 0.5 : orb.th, min: 30, max: 200 }); orb.t.set(0, 0, 2); arena.occupy(null); V.look(); const p = orbPos(); go(p, quatTo(p, orb.t), now ? 0 : 1.3); },
      sec(s) { S.zoom = 1; spin = false; const c = s.c, th = Math.atan2(-c[0], -c[2]); Object.assign(orb, { r: Math.max(13, fit(s.rad * 1.05)), ph: 0.86, th, min: 6, max: 120 }); orb.t.set(...c); arena.occupy(null); V.look(); const p = orbPos(); go(p, quatTo(p, orb.t), 1.2, new T.Vector3(p.x * 0.7, Math.max(p.y, cam.position.y * 0.6) + 6, p.z * 0.7)); },
      sit(o) {
        spin = false; const e = seatEye(o), first = cam.position.y > 26 || !arena.groups.roof.visible; arena.occupy(o); arena.lod(e, far); V.look(); V.aim(true);
        const d = cam.position.distanceTo(e); go(e, q4.clone(), d < 3 ? 0.35 : first ? 2.1 : 1.6, d < 3 ? null : new T.Vector3(e.x * 0.45, Math.max(9, Math.min(17, e.y + 5)), e.z * 0.45));
      },
      aim(quiet) { const e = seatEye(S.seat), low = Math.min(1, 14 / Math.hypot(e.x, e.z)); q4.copy(quatTo(e, v3.set(e.x * 0.06, 1.0 + low, e.z * 0.06))); const eu = new T.Euler().setFromQuaternion(q4, 'YXZ'); look.yaw = eu.y; look.pitch = eu.x; if (!quiet) go(cam.position.clone(), q4.clone(), 0.5); me(); },
      shot() { draw(true); const c = document.createElement('canvas'); c.width = 396; c.height = 264; const k = Math.max(396 / cv.width, 264 / cv.height), w = cv.width * k, h = cv.height * k; c.getContext('2d').drawImage(cv, (396 - w) / 2, (264 - h) / 2, w, h); return c.toDataURL('image/jpeg', 0.78); },
      debug: { skip: d => { clock += d; }, cam, orb, look, r, rally, scene },
    };
    function me() { const g = $('me'); if (S.mode !== 'seat') { g.setAttribute('visibility', 'hidden'); return; } const u = A.unwarp([S.seat.x, S.seat.z]); g.setAttribute('visibility', 'visible'); g.setAttribute('transform', `translate(${u[0].toFixed(1)} ${u[1].toFixed(1)}) rotate(${(-look.yaw * 180 / Math.PI).toFixed(1)})`); $('cone').setAttribute('transform', `scale(${S.zoom > 1 ? 0.7 / Math.sqrt(S.zoom) : 1} 1)`); }

    // ---- 그리기 ----
    function draw() {
      if (arena.groups.roof.visible && frame % 3 === 0 && arena.liveOn) { r.shadowMap.needsUpdate = true; r.setRenderTarget(arena.live); const bg = scene.background; scene.background = tvBg; r.render(scene, tv); scene.background = bg; r.setRenderTarget(null); }
      r.shadowMap.needsUpdate = true; r.render(scene, cam);
    }
    const tvBg = new T.Color('#0a0916');
    let slow = 0, seen = 0;
    function loop(now) {
      requestAnimationFrame(loop); if (document.hidden) { last = now; return; }
      const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now;
      if (!(rally.playing || fly || V.dirty || spin && S.mode === 'over')) return;
      frame++; clock += dt; rally.step(dt); arena.tick(clock);
      if (arena.groups.roof.visible) { const on = rally.playing && clock % 15 > 5; if (on !== arena.liveOn) { arena.liveOn = on; arena.screens[0].material.map = on ? arena.live.texture : arena.card; } if (frame % 2 === 0) { const b = rally.ball.position; tv.lookAt(3 + b.x * 0.06, 0, b.z * 0.1); } }
      if (fly) {
        fly.t += dt / fly.d; const k = Math.min(1, fly.t), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        if (fly.c) cam.position.set(0, 0, 0).addScaledVector(fly.p0, (1 - e) * (1 - e)).addScaledVector(fly.c, 2 * e * (1 - e)).addScaledVector(fly.p1, e * e); else cam.position.lerpVectors(fly.p0, fly.p1, e);
        cam.quaternion.slerpQuaternions(fly.q0, fly.q1, e); cam.fov = fly.f0 + (fovNow() - fly.f0) * e; if (k >= 1) fly = null;
      } else {
        if (S.mode === 'seat') { cam.quaternion.setFromEuler(new T.Euler(look.pitch, look.yaw, 0, 'YXZ')); cam.position.copy(seatEye(S.seat)); }
        else { if (spin && S.mode === 'over') orb.th += dt * 0.05; cam.position.copy(orbPos()); cam.quaternion.copy(quatTo(cam.position, orb.t)); }
        const f = fovNow(); cam.fov += (f - cam.fov) * (calm ? 1 : Math.min(1, dt * 10)); if (Math.abs(f - cam.fov) > 0.02) V.dirty = true; else V.dirty = false;
      }
      cam.near = S.mode === 'seat' ? 0.08 : Math.max(0.1, Math.min(10, cam.position.distanceTo(orb.t) * 0.1)); // 멀리서 볼 때 바닥 겹침 방지
      cam.updateProjectionMatrix(); draw();
      // 느린 기기에서는 해상도와 세부를 낮춘다
      if (raw < 0.5) { slow += raw; if (++seen === 50) { const ms = slow / seen * 1000; seen = slow = 0; if (ms > 34) { if (pr > 1) { pr = Math.max(1, pr - 0.5); r.setPixelRatio(pr); size(); } else if (far > 1) { far = 1; if (S.seat) arena.lod(seatEye(S.seat), far); } } } }
    }
    function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; if (S.mode === 'over' && !fly) orb.r = homeR(); if (S.mode === 'seat' && !fly) cam.fov = fovNow(); cam.updateProjectionMatrix(); V.dirty = true; }
    const ro = new ResizeObserver(size); ro.observe(stage); size();

    // ---- 좌석 집기 ----
    const ray = new T.Raycaster(), nd = new T.Vector2();
    function pick(e) {
      const b = cv.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(nd, cam);
      const o = ray.ray.origin, d = ray.ray.direction; let best = null, bs = 1e9;
      for (const s of M.seats) {
        const x = s.x - o.x, y = s.y + 0.5 - o.y, z = s.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0) continue;
        const q = x * x + y * y + z * z - t * t, tol = 0.35 + t * 0.006; if (q > tol * tol) continue;
        const sc = S.mode === 'sec' ? (s.sec === S.sec ? 0 : 1000) + Math.sqrt(q) * 40 + t : t + Math.sqrt(q) * 8 + (S.on.has(s.g) ? 0 : 1000); if (sc < bs) { bs = sc; best = s; }
      }
      return best;
    }

    // ---- 입력 ----
    const pts = new Map(); let moved = 0, pinch = 0;
    const zoomBy = k => { if (S.mode === 'seat') { S.zoom = Math.max(1, Math.min(12, S.zoom * k)); zoomUI(); me(); } else { spin = false; orb.r = Math.max(orb.min, Math.min(orb.max, orb.r / k)); } V.dirty = true; };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse' && S.mode !== 'seat' && !fly) hover(e); return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; return; }
      if (moved < 5 || fly) return; cv.classList.add('drag'); $('tip').hidden = true;
      if (S.mode === 'seat') { const k = cam.fov * Math.PI / 180 / stage.clientHeight; look.yaw += dx * k; look.pitch = Math.max(-1.35, Math.min(1.3, look.pitch + dy * k)); me(); }
      else { spin = false; orb.th -= dx * 0.006; orb.ph = Math.max(0.05, Math.min(1.35, orb.ph - dy * 0.005)); }
      V.dirty = true;
    });
    const up = e => { const had = pts.delete(e.pointerId); pinch = 0; cv.classList.remove('drag'); if (had && e.type === 'pointerup' && !pts.size && moved < 6 && !fly && S.mode !== 'seat') { const o = pick(e); if (o) { if (S.mode === 'sec' && o.sec === S.sec) sit(o); else openSec(o.sec); } } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { $('tip').hidden = true; cv.classList.remove('pick'); if (S.mode === 'over') setHot(null); else arena.pin(null); });
    cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    let ht = 0;
    function hover(e) {
      if (e.timeStamp - ht < 30) return; ht = e.timeStamp; const o = pick(e), tip = $('tip'); cv.classList.toggle('pick', !!o); tip.hidden = !o;
      if (S.mode === 'over') setHot(o ? o.sec : null); else { arena.pin(o && o.sec === S.sec ? o : null); V.dirty = true; }
      if (!o) return; const b = stage.getBoundingClientRect(); tip.innerHTML = `<b>${S.mode === 'sec' && o.sec === S.sec ? label(o) : o.sec + ' 구역'}</b><br>${A.GRADES[o.g].name}, ${won(price(o.g))}`;
      const x = e.clientX - b.left + 14, y = e.clientY - b.top + 14; tip.style.transform = `translate(${Math.min(x, b.width - tip.offsetWidth - 8)}px,${Math.min(y, b.height - tip.offsetHeight - 8)}px)`;
    }
    const zoomUI = () => $('zoom').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', Math.abs(S.zoom - b.dataset.z) < 0.06 * b.dataset.z));
    $('zoom').querySelectorAll('button').forEach(b => b.onclick = () => { S.zoom = +b.dataset.z; zoomUI(); me(); V.dirty = true; });
    $('aim').onclick = () => S.seat && V.aim();
    $('crowd').onclick = e => { crowdOn = !crowdOn; e.currentTarget.setAttribute('aria-pressed', crowdOn); arena.groups.crowd.visible = crowdOn && S.mode === 'seat'; V.dirty = true; };
    $('play').onclick = e => { rally.playing = !rally.playing; e.currentTarget.setAttribute('aria-pressed', rally.playing); V.dirty = true; };
    addEventListener('keydown', e => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { if (S.mode === 'seat') openSec(S.sec); else if (S.mode === 'sec') home(); return; }
      const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'f', ArrowDown: 'b' }[e.key]; if (!k || document.activeElement !== cv) return; e.preventDefault();
      if (S.mode === 'seat') sit(moves(S.seat)[k]); else { spin = false; if (k === 'l') orb.th -= 0.12; if (k === 'r') orb.th += 0.12; if (k === 'f') orb.ph = Math.max(0.05, orb.ph - 0.08); if (k === 'b') orb.ph = Math.min(1.35, orb.ph + 0.08); V.dirty = true; }
    });

    // ---- 소리: 거리만큼 늦고 작게 들린다 ----
    let ac = null, noise, room;
    function sound(on) {
      if (!ac) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ac = new C(); noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(); room = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5; room.gain.value = 0.02; s.connect(f).connect(room).connect(ac.destination); s.start();
      }
      on ? ac.resume() : ac.suspend(); return true;
    }
    $('snd').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; if (sound(on)) e.currentTarget.setAttribute('aria-pressed', on); };
    rally.on = (kind, p, g) => {
      if (!ac || ac.state !== 'running') return; const d = cam.position.distanceTo(v3.set(p.x, p.y, p.z)), t = ac.currentTime + d / 343, vol = g * Math.min(1, 9 / (d + 4));
      if (kind === 'point') { room.gain.setTargetAtTime(0.16, t, 0.12); room.gain.setTargetAtTime(0.02, t + 1.3, 0.8); return; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(), o = ac.createOscillator(), b = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = kind === 'hit' ? 1100 : 480; f.Q.value = 1.2; a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0008, t + 0.09); s.connect(f).connect(a).connect(ac.destination); s.start(t, Math.random(), 0.12);
      o.frequency.setValueAtTime(kind === 'hit' ? 330 : 150, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.1); b.gain.setValueAtTime(vol * 0.5, t); b.gain.exponentialRampToValueAtTime(0.0008, t + 0.12); o.connect(b).connect(ac.destination); o.start(t); o.stop(t + 0.13);
    };
    const m0 = setMode; setMode = m => { m0(m); me(); if (m !== 'seat') { S.zoom = 1; zoomUI(); } }; // 모드가 바뀌면 지도 표시도 맞춘다
    window.__view = V; requestAnimationFrame(t => { last = t; loop(t); }); return V;
  }
})();
