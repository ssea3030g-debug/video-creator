// node render.js <폭> <높이> <출력폴더> [시각...]  : scene.glsl 프레임을 PNG로 저장 (시각 없으면 5초 전체)
let pw; try { pw = require('playwright'); } catch { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const fs = require('fs'), path = require('path');
(async () => {
  const [w, h, out, ...ts] = process.argv.slice(2);
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'] });
  const p = await b.newPage(); p.setDefaultTimeout(0);
  await p.evaluate(([src, w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('webgl', { preserveDrawingBuffer: true }), pr = g.createProgram();
    for (const [type, s] of [[g.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'], [g.FRAGMENT_SHADER, src]]) {
      const sh = g.createShader(type); g.shaderSource(sh, s); g.compileShader(sh);
      if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh));
      g.attachShader(pr, sh);
    }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.viewport(0, 0, w, h); g.uniform2f(g.getUniformLocation(pr, 'R'), w, h); g.enable(g.SCISSOR_TEST);
    window.draw = t => {
      g.uniform1f(g.getUniformLocation(pr, 'T'), t);
      const px = new Uint8Array(4);
      for (let y = 0; y < h; y += 135) { g.scissor(0, y, w, 135); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }
      return c.toDataURL('image/png').split(',')[1];
    };
  }, [fs.readFileSync(path.join(__dirname, 'scene.glsl'), 'utf8'), +w, +h]);
  const times = ts.length ? ts.map(Number) : Array.from({ length: 120 }, (_, i) => i / 24);
  for (let i = 0; i < times.length; i++) fs.writeFileSync(`${out}/${String(i).padStart(4, '0')}.png`, Buffer.from(await p.evaluate(t => draw(t), times[i]), 'base64'));
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
