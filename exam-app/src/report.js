// 틀린 문제 모음: 채점 결과에서 시험지 파일 이름과 틀린(·풀지 않은) 문항을 자동으로 뽑아 마크다운으로 만든다.
// 외부로 자동 전송하지 않는다(사용자가 복사하거나 파일로 받는다).

const CIRC = '①②③④⑤';
const cell = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function fileLabel(rec) {
  const f = (rec.src || '').split('/').pop();
  return f || `${rec.name}.pdf`;
}

// 한 줄 형식: "12: 3, 7, 15" (Course 번호/강 번호: 틀린·풀지 않은 문항 번호). 번호가 없으면 시험지 이름.
export function buildReport(rec, parsed, st, result) {
  const m = rec.name.match(/Course\s*(\d+)/i) || rec.name.match(/(\d+)\s*강/);
  const label = m ? String(Number(m[1])) : rec.name;
  const nums = result.items.filter((x) => x.kind === 'q' && !x.ok).map((x) => x.n);
  const sub = result.items.filter((x) => x.kind === 's' && !x.ok).map((x) => `단${x.id}`);
  return `${label}: ${[...nums, ...sub].join(', ') || '없음'}`;
}
