#!/usr/bin/env python3
"""수학Ⅱ 오답 4문항(수능특강 26009-0122·0123·0170·0171) → 독서 시험지 양식 PDF.
make_exam_pdf.py의 양식(머리말·결재란·2단·정답표·배점표)을 그대로 쓰고, 수식만 HTML로 직접 적는다.
사용: python3 -I exam-n/sets/math2/build.py <출력.pdf>
"""
import os, sys, tempfile, shutil
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../tools"))
import make_exam_pdf as M
from pypdf import PdfReader, PdfWriter

TITLE = "수학Ⅱ 오답 4문항"
CSS = M.CSS + """
.v { font-family: 'Times New Roman', 'Nimbus Roman', serif; font-style: italic; font-size: 1.08em; }
.fr { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; line-height: 1.15; margin: 0 1px; }
.fr > span:first-child { border-bottom: .6pt solid #000; padding: 0 2px; }
.opts { display: flex; justify-content: space-between; margin: 6px 4px 0 2px; align-items: center; }
.opts .opt { padding: 0; text-indent: 0; margin: 0; }
.box { border: .85pt solid #000; padding: 5px 8px; margin: 5px 2px; line-height: 1.75; }
.pw { display: inline-flex; vertical-align: middle; font-size: 2.1em; font-weight: 200; line-height: 1; margin-right: 2px; }
.pc { display: inline-flex; flex-direction: column; vertical-align: middle; line-height: 1.7; }
.q .body { line-height: 1.8; }
.q { margin-top: 14px; }
.q .qh { font-weight: 400; }
.q.brk { break-before: column; margin-top: 0; }
"""
def v(s): return f'<span class="v">{s}</span>'
def fr(a, b): return f'<span class="fr"><span>{a}</span><span>{b}</span></span>'
x, t, a, b, c, p, f, g = (v(ch) for ch in "xtabcpfg")
def opts(*o): return '<div class="opts">' + "".join(f'<div class="opt">{"①②③④⑤"[i]} {s}</div>' for i, s in enumerate(o)) + "</div>"

Q = [
 # 26009-0122
 (f"<b>1.</b> 최고차항의 계수가 1인 사차함수 {f}({x})가 다음 조건을 만족시킨다. <span style='white-space:nowrap'>[25점]</span>",
  f'<div class="box">(가) {f}′(−2)={f}′(0)={f}(0)=0<br>'
  f'(나) 양수 {t}에 대하여 닫힌구간 [{t}, {t}+2]에서 함수 {f}({x})의 최댓값과 최솟값을 각각 {v("M")}({t}), {v("m")}({t})라 할 때, '
  f'{v("M")}(1)+{v("m")}(2)&gt;0이다.</div>'
  f'{f}′({p})=0을 만족시키는 자연수 {p}가 존재할 때, {f}({p})의 값은?',
  ["−" + fr(5, 3), "−1", "−" + fr(1, 3), fr(1, 3), "1"]),
 # 26009-0123
 (f"<b>2.</b> 함수 {f}({x})=({x}−2)<sup>2</sup>+{a}와 함수 {g}({x})=−{x}<sup>3</sup>+{b}{x}<sup>2</sup>+{c}{x}가 다음 조건을 만족시키도록 하는 세 정수 {a}, {b}, {c}의 모든 순서쌍 ({a}, {b}, {c})에 대하여 {g}(2)−|{f}(2)|의 최솟값은? <span style='white-space:nowrap'>[25점]</span>",
  f'<div class="box">(가) {f}(0){f}(2)&lt;0이고, 함수 {g}({x})는 {x}=2에서 극대이다.<br>'
  f'(나) 모든 양수 {x}에 대하여 부등식 |{f}({x})|≥{g}({x})가 성립한다.</div>',
  ["−11", "−10", "−9", "−8", "−7"]),
 # 26009-0170
 (f"<b>3.</b> 양수 {a}에 대하여 함수 {f}({x})가 <span style='white-space:nowrap'>[25점]</span>",
  f'<div style="margin:4px 0 4px 1.2em">{f}({x})=<span class="pw">{{</span><span class="pc">'
  f'<span>{x}+3 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;({x}&lt;0)</span>'
  f'<span>{x}<sup>2</sup>−{a}{x}+3 &nbsp;&nbsp;({x}≥0)</span></span></div>'
  f'이다. 실수 {t}에 대하여 닫힌구간 [{t}, {t}+2]에서 함수 {f}({x})의 최댓값을 {g}({t})라 하자. {t}≥0에서 함수 {g}({t})의 최솟값이 0일 때, '
  f'함수 {v("y")}={g}({t})의 그래프와 {t}축으로 둘러싸인 부분의 넓이는?',
  [fr(71, 6), "12", fr(73, 6), fr(37, 3), fr(25, 2)]),
 # 26009-0171
 (f"<b>4.</b> 함수 {f}({x})={x}<sup>3</sup>−6{x}<sup>2</sup>+8{x}에 대하여 곡선 {v('y')}={f}({x}) 위의 점 P({t}, {f}({t}))(0&lt;{t}&lt;1)에서의 접선이 "
  f"곡선 {v('y')}={f}({x})와 만나는 점 중에서 P가 아닌 점을 Q라 하고, 점 Q에서 {x}축에 내린 수선의 발을 H라 하자. "
  f"0≤{x}≤2에서 곡선 {v('y')}={f}({x})와 {x}축으로 둘러싸인 부분의 넓이를 {v('S')}<sub>1</sub>, {x}≥4에서 곡선 {v('y')}={f}({x})와 {x}축 및 선분 QH로 "
  f"둘러싸인 부분의 넓이를 {v('S')}<sub>2</sub>라 할 때, {v('S')}<sub>1</sub>={v('S')}<sub>2</sub>이다. 두 점 P, Q의 {v('y')}좌표의 곱은? <span style='white-space:nowrap'>[25점]</span>",
  "", ["24", "28", "32", "36", "40"]),
]

ANS = """| 번호 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| 정답 | ① | ⑤ | ① | ③ |

**1. ①** (수능특강 26009-0122)
- f(0)=0, f′(0)=f′(−2)=0이므로 f′(x)=4x(x+2)(x−k). f′(p)=0인 자연수 p는 k뿐이므로 k는 자연수, p=k.
- f(x)=x⁴+(4/3)(2−k)x³−4kx². 따라서 f(1)=(11−16k)/3, f(2)=(112−80k)/3, f(3)=153−72k.
- k=1: x≥1에서 f는 증가 → M(1)=f(3)=81, m(2)=f(2)=32/3, 합>0 (만족).
- k=2: M(1)=max{f(1), f(3)}=max{−7, 9}=9, m(2)=f(2)=−16 → 합 −7<0 (불만족).
- k≥3: [1, 3]에서 f는 감소 → M(1)=f(1)<0이고 m(2)≤f(2)<0 → 불만족.
- 따라서 k=1, f(p)=f(1)=(11−16)/3=−5/3.

**2. ⑤** (수능특강 26009-0123)
- (가) f(0)f(2)=(a+4)a<0 → −4<a<0, a∈{−3, −2, −1}.
- g′(x)=−3x²+2bx+c, g′(2)=0 → c=12−4b. g′(x)=−(x−2)(3x+6−2b)이고 x=2에서 극대이려면 (2b−6)/3<2, 즉 b<6.
- (나)에 x=2를 넣으면 |f(2)|=−a≥g(2)=16−4b → 4b≥16+a≥13 → b≥4. 따라서 b∈{4, 5}.
- b=4: g(x)=−x(x−2)²≤0, b=5: g(x)=−x(x²−5x+8)<0 (x>0)이므로 두 경우 모두 (나)는 항상 성립.
- g(2)−|f(2)|=16−4b+a. b=5, a=−3일 때 최소 −7. ((a, b, c)=(−3, 5, −8))

**3. ①** (수능특강 26009-0170)
- x≥0에서 f(x)=(x−a/2)²+3−a²/4. t≥0일 때 g(t)=max{f(t), f(t+2)}이고, f(t)=f(t+2)가 되는 t=a/2−1에서 g가 최소.
- a<2이면 최솟값이 g(0)≥f(0)=3이 되어 모순. a≥2이면 최솟값 f(a/2+1)=4−a²/4=0 → a=4, f(x)=x²−4x+3 (x≥0).
- g(t): t≤−2이면 t+5, −2≤t≤0이면 f(0)=3, 0≤t≤1이면 f(t)=t²−4t+3, t≥1이면 f(t+2)=t²−1.
- g(t)=0인 t는 −5, 1이므로 넓이 = ∫₋₅⁻² (t+5)dt + 3×2 + ∫₀¹ (t²−4t+3)dt = 9/2 + 6 + 4/3 = 71/6.

**4. ③** (수능특강 26009-0171)
- f(x)=x(x−2)(x−4). 접선과 곡선의 교점 x좌표는 t, t, q이고 근과 계수의 관계로 2t+q=6, q=6−2t (4<q<6).
- F(x)=x⁴/4−2x³+4x²라 하면 S₁=F(2)−F(0)=4, F(4)=0이므로 S₂=F(q)=q²(q−4)²/4.
- S₁=S₂ → q(q−4)=4 → q=2+2√2, t=(6−q)/2=2−√2.
- Q의 y좌표: f(q)=q(q−4)(q−2)=4×2√2=8√2.
- P의 y좌표: f(t)=t(t−4)(t−2)=(−2)×(−√2)=2√2.
- 곱: 8√2×2√2=32.
"""

def exam_html():
    M.FIRSTN, M.LASTN = 1, len(Q)
    hd_inst = M.build_exam_html("", [], "", None, len(Q))
    head = hd_inst.split('<div class="set">')[0].replace(M.CSS, CSS)
    body = [head, '<div class="set">[1~4] 다음 물음에 답하시오.</div>']
    for i, (h, mid, o) in enumerate(Q):
        body.append(f'<div class="q{" brk" if i == 2 else ""}"><div class="qh">{h}</div><div class="body">{mid}</div>{opts(*o)}</div>')
    body.append('<div class="end">끝. 수고했습니다.</div></div></body></html>')
    return "\n".join(body)

def build(out):
    d = tempfile.mkdtemp()
    open(f"{d}/q.html", "w", encoding="utf-8").write(exam_html())
    M.chrome_pdf(f"{d}/q.html", f"{d}/q0.pdf")
    M.overlay(f"{d}/q0.pdf", f"{d}/q1.pdf", TITLE, "num", True, True)
    open(f"{d}/a.html", "w", encoding="utf-8").write(M.build_ans_html(ANS).replace("</tr></table>", "</tr><tr><td class=\"n\">배점</td>" + "<td>25.0</td>" * 4 + "</tr></table>", 1))
    M.chrome_pdf(f"{d}/a.html", f"{d}/a0.pdf")
    M.overlay(f"{d}/a0.pdf", f"{d}/a1.pdf", TITLE + " 정답·해설", "teacher", False, False)
    w = PdfWriter()
    for fn in ("q1", "a1"):
        for pg in PdfReader(f"{d}/{fn}.pdf").pages: w.add_page(pg)
    with open(out, "wb") as fh: w.write(fh)
    shutil.rmtree(d)

if __name__ == "__main__":
    build(sys.argv[1]); print("ok", sys.argv[1])
