// 틀린 문제 모음: 채점 결과에서 시험지 파일 이름과 틀린(·풀지 않은) 문항을 자동으로 뽑아 마크다운으로 만든다.
// 외부로 자동 전송하지 않는다(사용자가 복사하거나 파일로 받는다).

const CIRC = '①②③④⑤';
const cell = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function fileLabel(rec) {
  const f = (rec.src || '').split('/').pop();
  return f || `${rec.name}.pdf`;
}

export function buildReport(rec, parsed, st, result) {
  const items = result.items;
  const qItems = items.filter((x) => x.kind === 'q');
  const sItems = items.filter((x) => x.kind === 's');
  const wrongQ = qItems.filter((x) => !x.ok && x.mine);
  const unmarked = qItems.filter((x) => !x.ok && !x.mine);
  const wrongS = sItems.filter((x) => !x.ok);
  const byN = new Map(parsed.questions.map((q) => [q.n, q]));

  const lines = [];
  lines.push(`# 틀린 문제 모음 · ${rec.name}`);
  lines.push('');
  lines.push(`- 시험지 이름: ${rec.name}`);
  lines.push(`- 파일 이름: ${fileLabel(rec)}`);
  lines.push(`- 점수: ${result.earned} / ${result.total}점`);
  lines.push(`- 선택형: 맞힘 ${qItems.length - wrongQ.length - unmarked.length} · 틀림 ${wrongQ.length} · 미표시 ${unmarked.length} (전체 ${qItems.length})`);
  if (sItems.length) lines.push(`- 단답형 빈칸: 맞힘 ${sItems.length - wrongS.length} · 틀림 ${wrongS.length} (전체 ${sItems.length})`);
  lines.push('');

  lines.push(`## 틀린 문제 (${wrongQ.length}개)`);
  if (wrongQ.length) {
    for (const x of wrongQ) {
      const q = byN.get(x.n);
      lines.push(`- **${x.n}번** · 내 답 ${CIRC[x.mine - 1] ?? x.mine} / 정답 ${CIRC[x.answer - 1] ?? '?'}${q?.passage ? ` · ${cell(q.passage)}` : ''}`);
      if (q?.text) lines.push(`  > ${cell(q.text)}`);
    }
  } else {
    lines.push('없음.');
  }
  lines.push('');

  if (unmarked.length) {
    lines.push(`## 풀지 않은 문제 (${unmarked.length}개)`);
    lines.push(unmarked.map((x) => `${x.n}번(정답 ${CIRC[x.answer - 1] ?? '?'})`).join(', '));
    lines.push('');
  }

  if (wrongS.length) {
    lines.push('## 틀린 단답형 빈칸');
    for (const x of wrongS) {
      lines.push(`- 단답형 ${x.id} ${x.label}: 내 답 "${cell(x.mine) || '(비움)'}" / 정답 "${cell(x.answer) || '?'}"`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
