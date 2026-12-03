#!/usr/bin/env python3
"""선지가 지문 문장을 얼마나 옮겼는지 잰다 (핵심-틀 원칙 6).

사용: python3 quote_ratio.py <문항.md> <시험지.pdf> [--detail]
 - 지문: pdftotext(일반 모드)로 뽑은 PDF에서 "[a~b] 다음 글을" 머리말 ~ 첫 문항 번호 사이.
 - 인용 비율: 공백·부호를 뺀 선지 글자 중, 지문과 6자 이상 연속으로 같은 부분이 차지하는 비율.
 - 최장 인용: 지문과 연속으로 같은 가장 긴 길이.
"""
import re, subprocess, sys, statistics as st
C = "①②③④⑤"
K = 6

def norm(s): return re.sub(r"[^0-9A-Za-z가-힣]", "", s)

def passages(pdf):
    t = subprocess.run(["pdftotext", pdf, "-"], capture_output=True, text=True).stdout
    sets, cur = [], None
    for ln in t.splitlines():
        m = re.match(r"\[(\d+)~(\d+)[^\]]*\]\s*다음", ln)
        if m: cur = {"lo": int(m[1]), "hi": int(m[2]), "txt": [], "open": True}; sets.append(cur); continue
        if cur and cur["open"]:
            if re.match(r"^\d+\.\s", ln): cur["open"] = False
            else: cur["txt"].append(ln)
    for s in sets: s["txt"] = norm("".join(s["txt"]))
    return sets

def covered(opt, psg):
    n = len(opt); mark = [False] * n; longest = 0
    for i in range(n - K + 1):
        if opt[i:i+K] in psg:
            j = i + K
            while j < n and opt[i:j+1] in psg: j += 1
            for x in range(i, j): mark[x] = True
            longest = max(longest, j - i)
    return sum(mark) / max(n, 1), longest

def parse(md):
    t = open(md, encoding="utf-8").read()
    body, key = t.split("# 정답과 해설")
    ans = [c for row in re.findall(r"\|((?:\s*[①-⑤]\s*\|)+)", key) for c in re.findall(r"[①-⑤]", row)][:33]
    qs = re.split(r"\n\*\*(\d+)\. ", body)[1:]
    out = {}
    for i in range(0, len(qs), 2):
        n = int(qs[i]); opts = dict(re.findall(r"^([①-⑤])\s*(.+)$", qs[i+1], re.M))
        if len(opts) == 5 and n <= 33: out[n] = (ans[n-1], opts)
    return out

def main():
    md, pdf = sys.argv[1], sys.argv[2]; detail = "--detail" in sys.argv
    ps = passages(pdf); Q = parse(md)
    ca, wa, wmax, lc, lw, hi = [], [], [], [], [], 0
    for n, (a, opts) in sorted(Q.items()):
        s = next((p for p in ps if p["lo"] <= n <= p["hi"]), None)
        if not s: continue
        r = {c: covered(norm(o), s["txt"]) for c, o in opts.items()}
        w = [r[c][0] for c in C if c != a]
        ca.append(r[a][0]); wa.append(st.mean(w)); wmax.append(max(w))
        lc.append(r[a][1]); lw.append(max(r[c][1] for c in C if c != a))
        flag = r[a][0] > max(w)
        hi += flag
        if detail: print(f"{n:>2}번 정답{a} 인용 {r[a][0]:.2f} (최장 {r[a][1]:>2}자) | 오답 평균 {st.mean(w):.2f} 최대 {max(w):.2f} (최장 {lw[-1]:>2}자){'  ← 정답이 더 많이 인용' if flag else ''}")
    print(f"문항 {len(ca)} | 정답 인용 평균 {st.mean(ca):.2f} 중앙 {st.median(ca):.2f} | 오답 평균 {st.mean(wa):.2f} | 정답이 오답 최대보다 높은 문항 {hi}/{len(ca)} | 정답 최장 인용 중앙 {st.median(lc)}자, 15자 이상 {sum(x>=15 for x in lc)}문항")

main()
