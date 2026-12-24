// THE SIX 좌석 시야 — 데이터와 좌석 기하 (three.js 없이 동작, node에서도 검증 가능)
//
// 구역 꼭짓점은 공식 좌석 배치도(SVG)의 좌표 그대로이고, warp()가 이를 미터로 바꾼다.
// 배치도는 실제 비율이 아니므로 경기장 공식 치수로 보정한다.
//   1층 앞줄 = 가변석을 모두 설치한 바닥 46 x 30 m
//   1층 뒷줄 = 가변석이 없는 바닥 70 x 54 m
//   2·3층    = 관람 후기의 최대 열(2층 N열, 3층 R열)이 들어가는 깊이
// 좌표계: x 동(+)·서(-), z 남(+)·북(-), y 높이. 원점은 코트 중앙.
(function (root) {
  'use strict';

  const GRADES = {
    oncourt:  { name: 'On-Court Experience', color: '#7C68EE', price: [1100000, 1500000, 2200000] },
    royal:    { name: 'Royal Box',           color: '#1CA814', price: [440000, 770000, 880000] },
    loge:     { name: 'Loge',                color: '#17B3FF', price: [330000, 550000, 660000] },
    courtside:{ name: 'Courtside',           color: '#FB7E4E', price: [330000, 550000, 660000] },
    r:        { name: 'R',                   color: '#A0D53F', price: [195000, 390000, 440000] },
    s:        { name: 'S',                   color: '#FFCF23', price: [150000, 280000, 330000] },
    a:        { name: 'A',                   color: '#FF238F', price: [130000, 185000, 215000] },
    obsA:     { name: '시야 방해석 A',        color: '#9A35B5', price: [110000, 150000, 165000] },
    obsB:     { name: '시야 방해석 B',        color: '#3E3BFF', price: [80000, 80000, 80000] },
    wheel:    { name: '휠체어석',             color: '#A9A9B5', price: [30000, 30000, 30000] },
  };

  const MATCHES = [
    { id: 'qf1', tier: 0, round: '준준결승', no: 'Match 1', date: '12.25 금', time: '14:00', a: '사발렌카', b: '오사카', ea: 'SABALENKA', eb: 'OSAKA' },
    { id: 'qf2', tier: 0, round: '준준결승', no: 'Match 2', date: '12.25 금', time: '18:30', a: '시비옹테크', b: '파올리니', ea: 'SWIATEK', eb: 'PAOLINI' },
    { id: 'sf1', tier: 1, round: '준결승', no: 'Match 1', date: '12.26 토', time: '14:00', a: '리바키나', b: '준준결승 1 승자', ea: 'RYBAKINA', eb: 'QF1 WINNER' },
    { id: 'sf2', tier: 1, round: '준결승', no: 'Match 2', date: '12.26 토', time: '18:30', a: '안드레예바', b: '준준결승 2 승자', ea: 'ANDREEVA', eb: 'QF2 WINNER' },
    { id: 'f', tier: 2, round: '결승', no: '시상식 포함', date: '12.27 일', time: '14:00', a: '준결승 1 승자', b: '준결승 2 승자', ea: 'SF1 WINNER', eb: 'SF2 WINNER' },
  ];

  // ---- 배치도 좌표 → 미터 ----
  const CX = 164.39, CY = 145.11;
  const KX = [[0, 0], [60.585, 23], [97.15, 35]], KZ = [[0, 0], [50.58, 15], [87.71, 27]], OUT = 0.44;
  function seg(K, a) {
    const s = Math.sign(a); a = Math.abs(a);
    for (let i = 1; i < K.length; i++) if (a <= K[i][0]) {
      const [a0, b0] = K[i - 1], [a1, b1] = K[i];
      return s * (b0 + (a - a0) * (b1 - b0) / (a1 - a0));
    }
    const l = K[K.length - 1]; return s * (l[1] + (a - l[0]) * OUT);
  }
  function inv(K, b) {
    const s = Math.sign(b); b = Math.abs(b);
    for (let i = 1; i < K.length; i++) if (b <= K[i][1]) {
      const [a0, b0] = K[i - 1], [a1, b1] = K[i];
      return s * (a0 + (b - b0) * (a1 - a0) / (b1 - b0));
    }
    const l = K[K.length - 1]; return s * (l[0] + (b - l[1]) / OUT);
  }
  const warp = p => [seg(KX, p[0] - CX), seg(KZ, p[1] - CY)];
  const unwarp = p => [inv(KX, p[0]) + CX, inv(KZ, p[1]) + CY];

  // ---- 구역 ---- g: 기본 등급, back: 비스듬한 구역의 뒷변(줄 방향 기준)
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const SECTIONS = [
    // 1층 (가변석)
    { id: '101', d: 'S', g: 'r', p: [[211.03, 195.69], [216.05, 195.68], [227.69, 229.12], [211.03, 229.12]] },
    { id: '102', d: 'S', g: 'r', p: box(180.03, 195.65, 207.55, 229.12) },
    { id: '103', d: 'S', g: 'r', p: box(151.65, 195.69, 176.66, 228.98) },
    { id: '104', d: 'S', g: 'r', p: box(121.86, 195.69, 148.07, 228.98) },
    { id: '105', d: 'S', g: 'r', p: [[112.42, 195.7], [120.47, 195.7], [120.47, 229.41], [100.74, 229.41]] },
    { id: '106', d: 'SW', g: 'r', p: [[110.72, 194.62], [103.97, 186.88], [71.77, 200.81], [97.31, 229.01]], back: [2, 3] },
    { id: '107', d: 'W', g: 'loge', p: [[103.69, 171.07], [103.74, 184.55], [70.93, 198.06], [70.93, 171.07]] },
    { id: '108', d: 'W', g: 'loge', p: box(71.05, 128.34, 103.8, 169.07) },
    { id: '109', d: 'W', g: 'loge', p: [[71.05, 126.06], [71.05, 93.08], [103.8, 106.16], [103.8, 126.06]] },
    { id: '110', d: 'NW', g: 'r', p: [[96.94, 61.84], [71.28, 90.19], [103.65, 103.38], [110.29, 94.82]], back: [0, 1] },
    { id: '111', d: 'N', g: 'r', p: [[99.28, 61.21], [118.13, 61.21], [118.13, 94.48], [112.45, 94.48]] },
    { id: '112', d: 'N', g: 'r', p: box(120.87, 61.25, 148.4, 94.53) },
    { id: '113', d: 'N', g: 'r', p: box(150.77, 61.25, 178.3, 94.53) },
    { id: '114', d: 'N', g: 'r', p: box(180.71, 61.25, 208.24, 94.53) },
    { id: '115', d: 'N', g: 'r', p: [[210.34, 61.21], [229.88, 61.21], [216.23, 94.57], [210.34, 94.57]] },
    { id: '116', d: 'NE', g: 'r', p: [[232.3, 61.51], [218.69, 95.55], [224.74, 103.81], [258.02, 90.43]], back: [3, 0] },
    { id: '117', d: 'E', g: 'loge', p: [[224.97, 106.16], [257.73, 93.08], [257.73, 126.06], [224.97, 126.06]] },
    { id: '118', d: 'E', g: 'loge', p: box(224.97, 128.34, 257.73, 169.07) },
    { id: '119', d: 'E', g: 'loge', p: [[224.97, 171.36], [257.73, 171.36], [257.73, 198.34], [224.94, 184.79]] },
    { id: '120', d: 'SE', g: 'r', p: [[218.57, 194.09], [224.97, 187.35], [257.16, 200.81], [231.63, 229.01]], back: [2, 3] },
    // 2층
    { id: '201', d: 'S', g: 's', p: [[210.4, 232.66], [230.93, 232.66], [241.32, 258.79], [210.4, 258.79]] },
    { id: '202', d: 'S', g: 's', p: box(180.21, 233.01, 207.46, 251.18) },
    { id: '203', d: 'S', g: 's', p: box(151.43, 233.13, 176.92, 251.17) },
    { id: '204', d: 'S', g: 's', p: box(121.41, 233.23, 148.75, 251.37) },
    { id: '205', d: 'S', g: 's', p: [[98.42, 233.23], [118.95, 233.23], [118.95, 258.79], [88.03, 258.79]] },
    { id: '206', d: 'SW', g: 'r', p: [[94.82, 232.54], [68.08, 202.95], [45.62, 212.91], [84.87, 255.45]], back: [2, 3] },
    { id: '207', d: 'W', g: 'r', p: [[42.03, 211.05], [67.24, 200.38], [67.24, 171.36], [42.03, 171.36]] },
    { id: '208', d: 'W', g: 'r', p: box(42.03, 128.34, 67.23, 169.07) },
    { id: '209', d: 'W', g: 'r', p: [[67.24, 126.06], [67.24, 91.8], [42.03, 81.21], [42.03, 126.06]] },
    { id: '210', d: 'NW', g: 's', p: [[85.87, 36.98], [44.47, 78.35], [67.89, 88.69], [95.26, 58.07]], back: [0, 1] },
    { id: '211', d: 'N', g: 's', p: [[84.57, 27.7], [118.13, 27.7], [118.13, 57.4], [97.62, 57.4]] },
    { id: '212', d: 'N', g: 's', p: box(120.42, 35.73, 148.87, 57.4) },
    { id: '213', d: 'N', g: 's', p: box(151.16, 35.73, 177.91, 57.4) },
    { id: '214', d: 'N', g: 's', p: box(180.21, 35.73, 208.75, 57.4) },
    { id: '215', d: 'N', g: 's', p: [[211.03, 27.7], [244.59, 27.7], [231.54, 57.4], [211.03, 57.4]] },
    { id: '216', d: 'NE', g: 'r', p: [[243.28, 36.98], [284.68, 78.35], [261.25, 88.69], [233.89, 58.07]], back: [1, 0] },
    { id: '217', d: 'E', g: 'r', p: [[261.54, 126.06], [261.54, 91.8], [286.75, 81.21], [286.75, 126.06]] },
    { id: '218', d: 'E', g: 'r', p: box(261.54, 128.34, 286.75, 169.07) },
    { id: '219', d: 'E', g: 'r', p: [[286.75, 211.05], [261.54, 200.38], [261.54, 171.36], [286.75, 171.36]] },
    { id: '220', d: 'SE', g: 'r', p: [[233.59, 232.27], [260.32, 202.68], [282.79, 212.64], [243.54, 255.17]], back: [2, 3] },
    // 3층 — bend: 구역이 꺾이는 바깥 모서리(그 선에서 줄 방향이 바뀐다)
    { id: '308', d: 'W', g: 'a', p: [[7.53, 116.33], [19.67, 116.33], [19.67, 128.34], [38.21, 128.34], [38.21, 169.07], [17.64, 169.07], [17.64, 178.99], [7.53, 178.99]] },
    { id: '309', d: 'W', d2: 'NW', bend: [7.41, 64.72], g: 'a', p: [[7.41, 113.99], [7.41, 64.72], [28.06, 44.07], [36.55, 52.56], [28.03, 61.08], [38.38, 71.43], [38.38, 113.99]] },
    { id: '310', d: 'NW', g: 'a', p: [[29.74, 42.88], [51.08, 21.54], [73.99, 44.45], [52.96, 65.47]] },
    { id: '311', d: 'N', d2: 'NW', bend: [72.62, 0], g: 'a', p: [[52.55, 20.07], [72.62, 0], [118.25, 0], [118.25, 11.26], [106.39, 11.26], [106.39, 24.54], [84.13, 24.54], [86.4, 30.72], [83.7, 33.42], [69.74, 19.46], [60.88, 28.31]] },
    { id: '312', d: 'N', g: 'a', p: [[148.87, 11.98], [148.87, 0.3], [120.42, 0.3], [120.42, 31.38], [140.18, 31.38], [140.18, 11.98]] },
    { id: '313', d: 'N', g: 'a', p: box(151.16, 0.3, 177.92, 31.38) },
    { id: '314', d: 'N', g: 'a', p: [[180.21, 11.98], [180.21, 0.3], [208.75, 0.3], [208.75, 31.38], [188.92, 31.38], [188.92, 11.98]] },
    { id: '315', d: 'N', d2: 'NE', bend: [258.27, 0.3], g: 'a', p: [[211.03, 0.3], [258.27, 0.3], [278.4, 20.42], [269.38, 29.44], [260.55, 20.6], [250.32, 30.83], [244.19, 24.7], [222.48, 24.7], [222.48, 11.5], [211.03, 11.5]] },
    { id: '316', d: 'NE', g: 'a', p: [[279.74, 22.05], [300.2, 42.51], [277.39, 65.32], [256.84, 44.77]] },
    { id: '317', d: 'E', d2: 'NE', bend: [321.41, 63.97], g: 'a', p: [[301.73, 44.3], [321.41, 63.97], [321.41, 114.05], [290.56, 114.05], [290.56, 75.98], [288.51, 73.92], [301.03, 61.4], [292.65, 53.03]] },
    { id: '318', d: 'E', g: 'a', p: [[321.36, 116.31], [321.36, 181.56], [310.37, 181.56], [310.37, 168.85], [290.56, 168.85], [290.56, 128.34], [309.11, 128.34], [309.11, 116.33]] },
    { id: '319', d: 'E', d2: 'SE', bend: [321.19, 227.25], g: 'a', p: [[321.19, 184.79], [321.19, 227.25], [301.41, 249.36], [292.1, 240.81], [301.06, 230.68], [289.12, 219.64], [291.06, 215.85], [291.06, 184.79]] },
    { id: '320', d: 'SE', g: 'a', p: [[300.19, 250.81], [287.1, 264.54], [266.77, 244.67], [279.48, 231.5]] },
  ];
  // 3층 남쪽(301~307)은 이번 배치도에 없다. 북쪽을 뒤집은 빈 객석으로만 그린다.
  const mir = p => p.map(q => [q[0], 2 * CY - q[1]]).reverse();
  const flip = { N: 'S', NW: 'SW', NE: 'SE', W: 'W', E: 'E' };
  [['307', '309'], ['306', '310'], ['305', '311'], ['304', '312'], ['303', '313'], ['302', '314'], ['301', '315']].forEach(([id, src]) => {
    const s = SECTIONS.find(q => q.id === src);
    SECTIONS.push({ id, d: flip[s.d], d2: s.d2 && flip[s.d2], bend: s.bend && [s.bend[0], 2 * CY - s.bend[1]], g: null, closed: true, p: mir(s.p) });
  });

  // 구역 안에서 등급이 달라지는 부분 (배치도의 색 도형)
  const ZONES = [
    ['royal', box(86.93, 128, 104, 169.5)], ['royal', box(224.5, 128, 241.08, 169.5)],
    ['courtside', box(108, 85.75, 118.5, 95)], ['courtside', box(120.5, 85.8, 208.5, 95)],
    ['courtside', box(109, 195, 207.8, 204.36)],
    ['obsA', [[35.81, 113.99], [33.04, 113.99], [33.04, 66.09], [35.81, 68.77]]],
    ['obsA', box(33.13, 128.34, 35.72, 168.87)],
    ['obsA', [[69.12, 39.56], [48.3, 60.94], [50.28, 62.88], [71.11, 41.49]]],
    ['obsA', [[77.88, 27.59], [75.91, 25.63], [83.25, 18.29], [106.43, 18.29], [106.43, 21.07], [84.4, 21.07]]],
    ['obsA', box(120.42, 23.8, 140.18, 27.02)], ['obsA', box(151.16, 23.8, 177.91, 27.02)], ['obsA', box(188.96, 24.02, 208.74, 26.79)],
    ['obsA', [[252.36, 28.79], [244.63, 21.07], [222.48, 21.07], [222.48, 18.29], [245.78, 18.29], [254.32, 26.83]]],
    ['obsA', [[261.71, 39.95], [259.75, 41.91], [280.03, 62.19], [281.99, 60.23]]],
    ['obsA', [[297.32, 114.05], [294.55, 114.05], [294.55, 79.62], [290.22, 71.92], [292.25, 70.18], [297.32, 78.56]]],
    ['obsA', box(294.39, 128.34, 297.16, 169.07)],
    ['obsA', [[293.07, 223.23], [290.92, 221.3], [294.31, 214.08], [294.31, 184.85], [297.08, 184.85], [297.08, 214.6]]],
    ['obsA', [[282.25, 234.01], [269.22, 247.04], [271.18, 249], [284.21, 235.97]]],
    ['obsB', box(12.44, 169.07, 17.65, 178.99)], ['obsB', box(11.12, 116.33, 19.65, 123.61)],
    ['obsB', [[94.82, 232.54], [93.71, 235.09], [90.06, 231.09], [91.83, 229.23]]],
    ['obsB', [[30.18, 46.18], [23.92, 52.44], [30.31, 58.83], [36.57, 52.57]]],
    ['obsB', [[62.04, 15.23], [54.85, 22.42], [60.8, 28.36], [67.98, 21.18]]],
    ['obsB', [[67.9, 88.69], [65.38, 87.58], [69.54, 83.03], [71.43, 84.74]]],
    ['obsB', box(108.61, 3.5, 118.25, 11.28)], ['obsB', box(137.97, 3.5, 148.87, 11.98)],
    ['obsB', box(180.21, 3.5, 191.21, 11.98)], ['obsB', box(211.03, 3.5, 219.81, 11.48)],
    ['obsB', [[269.69, 16.55], [263.06, 23.18], [269.38, 29.5], [276.01, 22.87]]],
    ['obsB', [[292.57, 53.12], [299.12, 46.78], [306.47, 53.95], [299.92, 60.29]]],
    ['obsB', box(309.1, 116.32, 317.69, 126.06)],
    ['obsB', [[233.89, 58.06], [235.04, 55.47], [250.75, 73], [248.79, 74.75]]],
    ['obsB', box(310.39, 172.43, 317.69, 181.55)],
    ['obsB', [[234.7, 234.84], [233.59, 232.23], [238.4, 226.95], [240.31, 228.69]]],
    ['obsB', [[299.29, 232.7], [292.05, 240.86], [298.42, 246.51], [305.66, 238.36]]],
    ['obsB', [[297.17, 247.94], [285.75, 259.88], [288.77, 262.76], [300.19, 250.82]]],
    ['obsB', [[278.5, 252.32], [276.58, 254.29], [287.09, 264.47], [289.01, 262.49]]],
    ['wheel', [[66.5, 67.47], [76.02, 57.95], [70.58, 52.52], [61.07, 62.03]]],
    ['wheel', [[69.03, 238.48], [59.86, 228.63], [54.23, 233.87], [63.41, 243.72]]],
    ['wheel', [[264.98, 243.25], [274.15, 233.41], [268.53, 228.17], [259.35, 238.01]]],
    ['none', [[252.97, 59.53], [259.84, 53.09], [270.88, 63.64], [263.52, 69.84]]], // 216 안의 흰 칸
  ];

  const ONCOURT = [
    { id: 'A', p: box(120.68, 100.59, 149.13, 107.1), d: 'N' }, { id: 'B', p: box(180.07, 100.59, 208.52, 107.1), d: 'N' },
    { id: 'C', p: box(120.68, 181.48, 149.13, 187.98), d: 'S' }, { id: 'D', p: box(180.07, 181.48, 208.52, 187.98), d: 'S' },
  ];
  const GATES = [['W1', 121.5, 259.7], ['W2', 87.9, 259.7], ['W3', 40.7, 212.3], ['W4', 40.7, 168.9], ['W5', 40.7, 127.2], ['W6', 40.7, 78.8], ['W7', 87.6, 31.4], ['W8', 117.4, 31.4], ['W9', 149.6, 31.4],
    ['E1', 212.7, 259.7], ['E2', 243.2, 259.7], ['E3', 287.5, 212.2], ['E4', 287.5, 170.5], ['E5', 287.5, 125.8], ['E6', 287.5, 78.6], ['E7', 240.2, 31.4], ['E8', 211.6, 31.4], ['E9', 180.4, 31.4]];

  // ---- 층별 단면 ---- base: 첫 줄 바닥 높이, rise: 한 줄 단차, tread: 한 줄 깊이 (m)
  const LEVELS = {
    1: { base: 0.95, rise: 0.27, tread: 0.83 },
    2: { base: 4.75, rise: 0.36, tread: 0.79 },
    3: { base: 12.3, rise: 0.38, tread: 0.76 },
  };
  const PITCH = 0.52, EYE = 1.18, RAIL = 1.3;

  // ---- 기하 도우미 ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  function inPoly(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  // 반평면으로 자르기: dot(q - o, m) >= 0 쪽을 남긴다
  function clip(poly, o, m) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = dot([a[0] - o[0], a[1] - o[1]], m), db = dot([b[0] - o[0], b[1] - o[1]], m);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  const AX = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
  function outward(a, b) { // 변 ab의 바깥(코트 반대쪽) 법선
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    return dot(n, [a[0] + b[0], a[1] + b[1]]) > 0 ? n : [-n[0], -n[1]];
  }
  // 줄 방향으로 off 위치에서 폴리곤을 가르는 구간들 [s0, s1]
  function spans(poly, n, t, off) {
    const xs = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], da = dot(a, n) - off, db = dot(b, n) - off;
      if ((da >= 0) !== (db >= 0)) { const k = da / (da - db); xs.push(dot(a, t) + (dot(b, t) - dot(a, t)) * k); }
    }
    xs.sort((p, q) => p - q);
    const r = []; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.02) r.push([xs[i], xs[i + 1]]);
    return r;
  }

  function build() {
    const by = {}; SECTIONS.forEach(s => { s.lv = +s.id[0]; s.m = s.p.map(warp); by[s.id] = s; });
    // 3층 사선 방향은 310·316·320과 뒤집은 306의 앞변을 기준으로 삼는다
    const D3 = { NW: outward(by[310].m[0], by[310].m[1]), NE: outward(by[316].m[0], by[316].m[1]), SE: outward(by[320].m[0], by[320].m[1]) };
    D3.SW = [D3.NW[0], -D3.NW[1]];
    const front = {};
    const parts = [], normals = {};
    SECTIONS.forEach(s => {
      const nOf = d => AX[d] || (s.lv === 3 ? D3[d] : outward(s.m[s.back[0]], s.m[s.back[1]]));
      const list = [];
      if (s.d2) {
        const o = warp(s.bend), n1 = nOf(s.d), n2 = nOf(s.d2);
        const m = [n1[0] - n2[0], n1[1] - n2[1]]; // 두 방향의 이등분선으로 가른다
        list.push([s.d, clip(s.m, o, m)], [s.d2, clip(s.m, o, [-m[0], -m[1]])]);
      } else list.push([s.d, s.m]);
      s.parts = list.map(([d, poly]) => {
        const n = nOf(d), off = poly.map(q => dot(q, n));
        const pt = { sec: s, d, n, t: [-n[1] * -1, n[0] * -1], poly, min: Math.min(...off), max: Math.max(...off) };
        const key = s.lv + d; normals[key] = n; front[key] = Math.min(front[key] ?? 1e9, pt.min);
        parts.push(pt); return pt;
      });
    });
    // 1·2층 직선 방향의 앞줄 기준을 좌우·남북이 같게 맞춘다
    front['1N'] = front['1S'] = 15; front['1W'] = front['1E'] = 23;
    front['2N'] = front['2S'] = 27; front['2W'] = front['2E'] = 35;

    const seats = [], treads = [];
    SECTIONS.forEach(s => {
      const L = LEVELS[s.lv]; s.seats = []; s.rows = 0; let row = 0;
      const K = {}; // 전역 줄 번호 k → 이 구역의 좌석
      s.parts.forEach(pt => {
        const f = front[s.lv + pt.d]; pt.front = f; pt.k = [];
        for (let k = 0; f + k * L.tread < pt.max - 0.08; k++) {
          const o0 = Math.max(f + k * L.tread, pt.min + 1e-3), o1 = Math.min(f + (k + 1) * L.tread, pt.max - 1e-3);
          if (o1 - o0 < 0.08) continue;
          const y = L.base + k * L.rise, A = spans(pt.poly, pt.n, pt.t, o0), B = spans(pt.poly, pt.n, pt.t, o1), M = spans(pt.poly, pt.n, pt.t, (o0 + o1) / 2);
          const same = A.length === B.length && A.length === M.length;
          M.forEach((m, i) => {
            const a = same ? A[i] : m, b = same ? B[i] : m;
            const tr = { sec: s, pt, k, y, o0, o1, a, b }; treads.push(tr); pt.k.push(tr);
            if (s.closed || o1 - o0 < L.tread * 0.62) return;
            const len = m[1] - m[0] - 0.16, c = Math.floor(len / PITCH); if (c < 1) return;
            const oc = f + (k + 0.56) * L.tread, s0 = (m[0] + m[1]) / 2 - (c - 1) * PITCH / 2;
            for (let j = 0; j < c; j++) {
              const q = s0 + j * PITCH, x = pt.t[0] * q + pt.n[0] * oc, z = pt.t[1] * q + pt.n[1] * oc;
              const u = unwarp([x, z]), hit = ZONES.filter(zz => inPoly(u, zz[1])).map(zz => zz[0]);
              if (hit.includes('none')) continue;
              const g = hit.find(h => h === 'wheel') || hit.find(h => h === 'obsB') || hit[0] || s.g;
              if (g === 'royal' && s.id !== '108' && s.id !== '118') continue;
              (K[k] = K[k] || []).push({ x, y, z, n: pt.n, g, sec: s.id, lv: s.lv, k, q, part: s.parts.indexOf(pt) });
            }
          });
        }
      });
      // 열 = 구역 앞에서부터, 번호 = 코트를 바라볼 때 왼쪽부터
      Object.keys(K).map(Number).sort((a, b) => a - b).forEach(k => {
        row++;
        const list = K[k];
        const ang = o => Math.atan2(o.x, -o.z);
        const mid = ang(list[0]);
        const rel = o => { let a = ang(o) - mid; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
        list.sort((a, b) => rel(b) - rel(a)); // 코트를 보고 앉으면 시계 방향(북→동)이 왼쪽이다
        list.forEach((o, i) => { o.row = row; o.no = i + 1; s.seats.push(o); seats.push(o); });
      });
      s.rows = row;
    });
    ONCOURT.forEach(b => {
      const m = b.p.map(warp), n = AX[b.d], t = [n[1], -n[0]], lo = Math.min(...m.map(q => dot(q, n))), hi = Math.max(...m.map(q => dot(q, n)));
      const x0 = Math.min(...m.map(q => q[0])), x1 = Math.max(...m.map(q => q[0]));
      const s = { id: b.id, lv: 0, g: 'oncourt', p: b.p, m, seats: [], rows: 2, flat: true, parts: [], d: b.d };
      for (let r = 0; r < 2; r++) {
        const o = lo + 0.45 + r * 0.95, c = Math.floor((x1 - x0) / 0.62);
        for (let j = 0; j < c; j++) {
          const xx = (x0 + x1) / 2 + (j - (c - 1) / 2) * 0.62 * (b.d === 'N' ? -1 : 1);
          const e = { x: xx, y: 0, z: n[1] * o, n, g: 'oncourt', sec: b.id, lv: 0, k: r, row: r + 1, no: 0, part: 0 };
          e.no = j + 1; s.seats.push(e); seats.push(e);
        }
      }
      SECTIONS.push(s);
    });
    seats.forEach((o, i) => { o.i = i; o.ex = o.x - o.n[0] * 0.12; o.ez = o.z - o.n[1] * 0.12; o.ey = o.y + EYE; o.id = `s${o.sec.toLowerCase()}-r${o.row}-n${o.no}`; });
    return { seats, treads, by: Object.fromEntries(SECTIONS.map(s => [s.id, s])), front, normals, rails: rails() };

    // ---- 난간 ---- 3층 각 구역 앞줄의 유리 난간 (위 손잡이 높이 RAIL)
    function rails() {
      const R = [];
      SECTIONS.filter(s => s.lv === 3).forEach(s => s.parts.forEach(pt => {
        const seen = [];
        pt.k.forEach(tr => {
          // 바로 앞줄에 바닥이 없으면 그 변이 난간 자리
          const prev = pt.k.filter(q => q.k === tr.k - 1);
          let open = [[tr.a[0], tr.a[1]]];
          prev.forEach(p => { open = open.flatMap(([u, v]) => { const r = []; if (p.b[0] > u + 0.3) r.push([u, Math.min(v, p.b[0])]); if (p.b[1] < v - 0.3) r.push([Math.max(u, p.b[1]), v]); return p.b[1] <= u || p.b[0] >= v ? [[u, v]] : r; }); });
          open.filter(o => o[1] - o[0] > 0.3).forEach(o => seen.push({ o: tr.o0, y: tr.y, s: o }));
        });
        seen.forEach(e => {
          const P = q => [pt.t[0] * q + pt.n[0] * (e.o + 0.03), pt.t[1] * q + pt.n[1] * (e.o + 0.03)];
          R.push({ a: P(e.s[0]), b: P(e.s[1]), y: e.y, h: RAIL, closed: !!s.closed, n: pt.n });
        });
      }));
      return R;
    }
  }

  // ---- 시야 분석 ----
  const COURT = { L: 23.77, W: 10.97, S: 8.23, SV: 6.4 };
  const PTS = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) PTS.push([(i / 12 - 0.5) * COURT.L, (j / 6 - 0.5) * COURT.W]);
  function analyse(o, R) {
    const e = [o.ex, o.ey, o.ez], near = R.filter(r => !r.closed && Math.min(Math.hypot(r.a[0] - o.x, r.a[1] - o.z), Math.hypot(r.b[0] - o.x, r.b[1] - o.z), Math.hypot((r.a[0] + r.b[0]) / 2 - o.x, (r.a[1] + r.b[1]) / 2 - o.z)) < 16);
    let glass = 0, bar = 0;
    PTS.forEach(p => {
      let g = false, b = false;
      near.forEach(r => {
        // 평면도에서 시선 e→p 와 난간 a→b 의 교점
        const dx = p[0] - e[0], dz = p[1] - e[2], ux = r.b[0] - r.a[0], uz = r.b[1] - r.a[1], den = dx * uz - dz * ux;
        if (Math.abs(den) < 1e-9) return;
        const t = ((r.a[0] - e[0]) * uz - (r.a[1] - e[2]) * ux) / den, w = ((r.a[0] - e[0]) * dz - (r.a[1] - e[2]) * dx) / den;
        if (t <= 0 || t >= 1 || w < 0 || w > 1) return;
        const y = e[1] * (1 - t);
        if (y < r.y + r.h - 0.05 && y > r.y - 0.5) g = true;
        if (Math.abs(y - (r.y + r.h)) < 0.07) b = true;
      });
      if (g) glass++; if (b) bar++;
    });
    const d = Math.hypot(e[0], e[1], e[2]);
    const cl = (v, m) => Math.max(-m, Math.min(m, v)), nx = cl(e[0], COURT.L / 2), nz = cl(e[2], COURT.W / 2);
    return {
      dist: d, near: Math.hypot(e[0] - nx, e[1], e[2] - nz), height: o.ey,
      tilt: Math.atan2(e[1], Math.hypot(e[0], e[2])) * 180 / Math.PI,
      side: Math.abs(Math.atan2(e[0], e[2]) * 180 / Math.PI), glass: glass / PTS.length, bar: bar / PTS.length,
      arm: 1.75 / d * 60, // 팔 길이(60cm)에서 본 175cm 선수의 크기(cm)
    };
  }

  root.ARENA = { GRADES, MATCHES, SECTIONS, ZONES, GATES, LEVELS, COURT, EYE, RAIL, PITCH, warp, unwarp, build, analyse, inPoly };
})(typeof window !== 'undefined' ? window : globalThis);
