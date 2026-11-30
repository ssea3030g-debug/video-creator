// 필기: 굵기가 일정한 볼펜 선. 단위는 PDF 포인트(pt)라서 확대해도 선명하다.
// 받은 점을 그대로 잇고(지연·뭉개짐 없음), 점 사이만 부드러운 곡선으로 연결한다.
export const PEN_SIZE = 1.25;
export const INK = '#111';
const cache = new WeakMap();

/** 완성된 획의 중심선 Path2D (캐시) */
export function strokePath(st) {
  let p = cache.get(st);
  if (p) return p;
  const a = st.pts;
  p = new Path2D();
  const n = a.length / 3;
  if (n >= 2) {
    p.moveTo(a[0], a[1]);
    for (let i = 1; i < n - 1; i++) {
      const x = a[i * 3], y = a[i * 3 + 1];
      p.quadraticCurveTo(x, y, (x + a[i * 3 + 3]) / 2, (y + a[i * 3 + 4]) / 2);
    }
    p.lineTo(a[(n - 1) * 3], a[(n - 1) * 3 + 1]);
  }
  cache.set(st, p);
  return p;
}

export function setPen(ctx, size) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/** 획 하나 그리기 (점 하나짜리는 동그란 점) */
export function drawStroke(ctx, st) {
  setPen(ctx, st.size);
  if (st.pts.length <= 3) {
    ctx.beginPath();
    ctx.arc(st.pts[0], st.pts[1], st.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else ctx.stroke(strokePath(st));
}

/** 쓰는 도중: 새로 들어온 구간만 덧그린다. from = 이미 그린 점 개수 */
export function drawSegments(ctx, st, from) {
  const a = st.pts;
  const n = a.length / 3;
  setPen(ctx, st.size);
  if (n === 1) {
    ctx.beginPath();
    ctx.arc(a[0], a[1], st.size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  for (let i = Math.max(1, from); i < n; i++) {
    const px = a[(i - 1) * 3], py = a[(i - 1) * 3 + 1];
    const x = a[i * 3], y = a[i * 3 + 1];
    if (i === 1) {
      ctx.moveTo(px, py);
      ctx.lineTo((px + x) / 2, (py + y) / 2);
    } else {
      const qx = a[(i - 2) * 3], qy = a[(i - 2) * 3 + 1];
      ctx.moveTo((qx + px) / 2, (qy + py) / 2);
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
    }
  }
  // 펜끝까지 바로 이어서 지연이 느껴지지 않게
  const lx = a[(n - 1) * 3], ly = a[(n - 1) * 3 + 1];
  const mx = (a[(n - 2) * 3] + lx) / 2, my = (a[(n - 2) * 3 + 1] + ly) / 2;
  ctx.moveTo(mx, my);
  ctx.lineTo(lx, ly);
  ctx.stroke();
}

export function bbox(st) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < st.pts.length; i += 3) {
    x0 = Math.min(x0, st.pts[i]); x1 = Math.max(x1, st.pts[i]);
    y0 = Math.min(y0, st.pts[i + 1]); y1 = Math.max(y1, st.pts[i + 1]);
  }
  return [x0, y0, x1, y1];
}

function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx - px, cy = ay + t * dy - py;
  return cx * cx + cy * cy;
}

/** 지우개 원(반지름 r)이 획과 닿는지 */
export function hitStroke(st, x, y, r) {
  const rr = r + st.size / 2;
  const b = st.bb || (st.bb = bbox(st));
  if (x < b[0] - rr || x > b[2] + rr || y < b[1] - rr || y > b[3] + rr) return false;
  const p = st.pts;
  if (p.length === 3) return (p[0] - x) ** 2 + (p[1] - y) ** 2 <= rr * rr;
  for (let i = 0; i + 5 < p.length; i += 3) {
    if (segDist2(x, y, p[i], p[i + 1], p[i + 3], p[i + 4]) <= rr * rr) return true;
  }
  return false;
}
