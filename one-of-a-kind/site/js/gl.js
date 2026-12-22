// The few lines of WebGL that everything else stands on.
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  return gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? gl : null;
}
export function program(gl, name, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
  return { p, u, use() { gl.useProgram(p); return u; } };
}
export function target(gl, w, h, format = 'half', filter = gl.LINEAR) {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex);
  if (format === 'half') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w, h, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); }, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
}
export const unit = (gl, n, tex, loc) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex); if (loc) gl.uniform1i(loc, n); };
// One vertex array: static corners in slot 0, and per-instance numbers after it.
export function mesh(gl, verts, size, index, inst = []) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
  if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); }
  let ib = null; const stride = inst.reduce((a, b) => a + b, 0); if (inst.length) { ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); let o = 0; inst.forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(i + 1, 1); o += n; }); }
  gl.bindVertexArray(null); const count = index ? index.length : verts.length / size;
  return { stride, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); if (ib) gl.deleteBuffer(ib); }, fill(data, n) { gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * stride), gl.DYNAMIC_DRAW); }, draw(n = 1, mode = gl.TRIANGLES) { gl.bindVertexArray(vao); if (index) gl.drawElementsInstanced(mode, count, gl.UNSIGNED_SHORT, 0, n); else gl.drawArraysInstanced(mode, 0, count, n); } };
}
export function grid(us, vs) { const v = [], i = [], n = vs.length; us.forEach(u => vs.forEach(w => v.push(u, w))); for (let a = 0; a < us.length - 1; a++) for (let b = 0; b < n - 1; b++) { const k = a * n + b; i.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } return [v, i]; }
export const range = (n, a = 0, b = 1) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
