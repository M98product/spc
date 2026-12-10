// Golden-hour sky with drifting volumetric-looking clouds and first stars.
// Plain WebGL fragment shader (fbm noise), rendered at reduced resolution and paused off-screen.
const FRAG = `
precision highp float;
uniform vec2 r; uniform float t; uniform float night;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1.,0.)), f.x), mix(h(i+vec2(0.,1.)), h(i+1.), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 6; i++){ v += a*n(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / r; float asp = r.x / r.y; vec2 p = vec2(uv.x*asp, uv.y);
  float y = uv.y;
  vec3 hor = mix(vec3(1.0, .80, .58), vec3(.95,.55,.42), night);
  vec3 low = mix(vec3(.98, .60, .47), vec3(.55,.33,.48), night);
  vec3 mid = mix(vec3(.47, .45, .74), vec3(.22,.21,.45), night);
  vec3 top = mix(vec3(.17, .20, .45), vec3(.06,.07,.20), night);
  vec3 col = mix(hor, low, smoothstep(0., .2, y));
  col = mix(col, mid, smoothstep(.16, .58, y));
  col = mix(col, top, smoothstep(.52, 1., y));
  vec2 sp = vec2(.62*asp, .04);
  float d = length((p - sp) * vec2(1., 1.6));
  col += vec3(1., .62, .36) * exp(-d*3.2) * .55;
  // stars
  vec2 sg = floor(gl_FragCoord.xy / 1.5);
  float s = step(.9982, h(sg)) * smoothstep(.42, .95, y) * (.55 + .45*sin(t*2. + h(sg+3.)*60.));
  col += s * (.7 + night*.6);
  // cumulus band: lit warm from below, cooler on top, soft self-shadow
  vec2 q = vec2(p.x*1.25 + t*.010, p.y*3.0);
  float c = fbm(q*1.5);
  float mask = smoothstep(.46, .7, c) * smoothstep(.66, .3, y) * smoothstep(.02, .14, y);
  float sh = fbm(q*1.5 + vec2(.04, .09));
  vec3 lit = mix(vec3(1., .78, .64), vec3(.86, .66, .74), smoothstep(.1, .45, y));
  vec3 shade = mix(vec3(.62, .45, .58), vec3(.42, .40, .62), smoothstep(.1, .5, y));
  vec3 ccol = mix(lit, shade, smoothstep(.45, .8, sh));
  ccol = mix(ccol, ccol*vec3(.55,.5,.75), night*.6);
  col = mix(col, ccol, mask * .92);
  // high cirrus streaks
  float w = fbm(vec2(p.x*.7 - t*.004, p.y*10.));
  col = mix(col, vec3(1., .86, .82), smoothstep(.62, .86, w) * .22 * smoothstep(.35, .75, y));
  // grain, so gradients never band
  col += (h(gl_FragCoord.xy + t) - .5) * .018;
  gl_FragColor = vec4(col, 1.);
}`;
const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';

export function mountSky(canvas, { night = 0, scale = 0.6 } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) { canvas.style.background = 'linear-gradient(#2b2f63, #7b6fb3 55%, #f3a782)'; return; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uN = gl.getUniformLocation(prog, 'night');
  function size() {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * scale * Math.min(devicePixelRatio, 1.5)));
    canvas.height = Math.max(1, Math.round(r.height * scale * Math.min(devicePixelRatio, 1.5)));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  new ResizeObserver(size).observe(canvas);
  size();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true, raf = 0, last = 0;
  const t0 = performance.now() / 1000 + Math.random() * 200;
  function draw(now) {
    raf = 0;
    if (now - last > 33) { // ~30 fps is plenty for clouds
      last = now;
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, now / 1000 - t0 + 400);
      gl.uniform1f(uN, night);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (visible && !reduce) raf = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(draw); }).observe(canvas);
  raf = requestAnimationFrame(draw);
}
