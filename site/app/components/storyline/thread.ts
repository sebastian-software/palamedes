/*
 * The thread as spun yarn, drawn by a WebGL shader, ported from the approved draft
 * (faden-gl.js): three twisted strands with a little fuzz; at the drawing front it is still
 * loose fleece that closes into the twist as the front moves on.
 *
 * It runs where WebGL runs on a GPU. Everywhere else the page keeps the SVG thread drawn by
 * the stylesheet: with reduced motion, in the still state, in print, without WebGL, with
 * software rendering, and after a lost context. `?faden=svg` forces the SVG thread.
 *
 * One canvas, one context, hand-written GLSL. The canvas lies in the document (about two
 * windows high), out of the flow, and scrolls natively; it is moved and redrawn before the
 * visible area reaches its edge. Geometry is read from the DOM: the curve paths and the rails
 * are sampled into ribbons that carry arc length and a cross coordinate, so only ribbon pixels
 * are shaded. At the top of the page nothing is drawn, and between the places that carry the
 * thread the loop sleeps until the next scroll.
 */

type Point = [number, number];
type Rect = { l: number; t: number; r: number; b: number; el: Element; clip?: boolean };
type Line = {
  pts: Point[];
  col: [number, number, number];
  el: Element;
  kind: "curve" | "rail";
  k?: number;
  group?: Group;
  stem?: boolean;
  len?: number;
  s0?: number;
  /** Draws along its length while the page scrolls this far, not by the height of its points. */
  run?: number;
};
type Group = Line[] & { base?: number; first?: Line; pending?: boolean };
type Run = { first: number; n: number; y0: number; y1: number };
type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

const VERT =
  "attribute vec2 aPos; attribute vec3 aSTR; attribute vec3 aCol; attribute float aK; uniform vec2 uOrigin, uView;" +
  "varying float vS, vT, vR, vK; varying vec3 vCol;" +
  "void main(){ vS=aSTR.x; vT=aSTR.y; vR=aSTR.z; vCol=aCol; vK=aK; vec2 p=(aPos-uOrigin)/uView; gl_Position=vec4(p.x*2.-1., 1.-p.y*2., 0., 1.); }";
const HEAD =
  "precision highp float; varying float vS, vT, vR, vK; varying vec3 vCol; uniform float uFront, uTime, uW;" +
  "float hash(float n){ return fract(sin(n)*43758.5453123); }" +
  "float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }" +
  "float noise(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(hash(i),hash(i+1.),f); }" +
  "float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x), mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x), f.y); }";
// Three strands twisted around each other, a little fuzz; near the drawing front, fleece.
const FRAG = [
  HEAD,
  "void main(){ float d=uFront-vR; if(d<-90.) discard; float x=vT*uW;",
  "float u=smoothstep(10.,210.,d); float a=0.; vec3 col=vCol;",
  "float tw=vS*0.21-uTime*0.16; float amp=mix(8.5*vK,1.55,u);",
  "float thick=mix(0.75,1.3,u)*(1.+0.22*(noise(vS*0.035)-.5));",
  "float best=-2.;",
  "for(int k=0;k<3;k++){ float fk=float(k); float ph=tw+fk*2.0944;",
  "  float cx=sin(ph)*amp+(1.-u)*(noise(vS*0.016+fk*7.3+uTime*0.12)-.5)*20.*vK;",
  "  float depth=cos(ph); float sa=smoothstep(thick+0.7,thick-0.35,abs(x-cx));",
  "  float ends=smoothstep(0.,26.,d+fk*22.-20.);",
  "  sa*=ends; if(sa>0.01 && depth>best){ best=depth; col=vCol*(0.74+0.26*(depth*.5+.5)); } a=max(a,sa); }",
  "for(int j=0;j<7;j++){ float fj=float(j); float spread=mix(17.*vK,2.4,u);",
  "  float fx=(noise(vS*0.021+fj*13.1+uTime*(0.07+0.02*fj))-.5)*2.*spread+sin(vS*0.05+fj)*1.5*(1.-u);",
  "  float fa=smoothstep(1.05,0.25,abs(x-fx))*(0.62-0.5*u)*(0.4+0.6*vK)*smoothstep(-60.+hash(fj*3.7)*80.,-20.+hash(fj*3.7)*80.,d);",
  "  if(fa>a){ col=mix(col,vCol,0.6); } a=max(a,fa); }",
  "float cell=floor(vS/7.); float loc=fract(vS/7.); float h=hash(cell*1.73); float side=h>.5?1.:-1.;",
  "float len=2.5+hash(cell*9.1)*7.5; float hx=side*(1.4+loc*len);",
  "float hair=step(0.42,hash(cell*4.7))*smoothstep(0.75,0.15,abs(x-hx))*(1.-loc)*0.55*u;",
  "a=max(a,hair);",
  "a*=smoothstep(-70.,-30.,d)+step(0.,d); a=clamp(a,0.,1.); gl_FragColor=vec4(col*a,a); }",
].join("");
/** Half width of the ribbon in CSS px. */
const WIDTH = 24;
/** Milliseconds between frames when nothing but the idle motion happens. */
const IDLE = 90;
/** What lies above the thread: the thread passes behind these, so the ribbon is cut at their edges. */
const OCCLUDERS =
  ".stop__tag, .tag, .photo img, .opening__photo img, .carriers__photo img, .weighed__band img, .wax pre, .sheet, .note, .screen, .slip, .card, .carrier, .plaque, .fired";

function rgb(value: string | null): [number, number, number] {
  const m = (value ?? "").match(/[\d.]+/gu) ?? ["181", "82", "46"];
  return [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255];
}
const CLAY = rgb("181,82,46");
const LIGHT = rgb("243,183,147");
/** Undyed linen: the other tool's yarn on a comparison page. */
const LINEN = rgb("138,118,88");

export interface ThreadOptions {
  /** What lies above the thread, in place of the home page's list. */
  occluders?: string;
  /** Where the yarn starts; by default the drop under the home page's note. */
  start?: string;
}

/*
 * Pages other than the home page mark their parts with data attributes: `data-yarn` names the
 * color of a straight run, `data-thread-ground` a chapter that covers the threads outside it,
 * `data-thread-shore` one whose upper edge is a wave.
 */

function pageRect(element: Element): Rect {
  const r = element.getBoundingClientRect();
  return {
    l: r.left + scrollX,
    t: r.top + scrollY,
    r: r.right + scrollX,
    b: r.bottom + scrollY,
    el: element,
  };
}
function shown(element: Element | null): element is Element {
  if (!element) return false;
  const r = element.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(element).display !== "none";
}
function resample(pts: Point[], step: number): Point[] {
  const out: Point[] = [pts[0] as Point];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1] as Point;
    const b = pts[i] as Point;
    let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + seg >= step) {
      const k = (step - acc) / seg;
      a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      out.push(a);
      seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      acc = 0;
    }
    acc += seg;
  }
  out.push(pts[pts.length - 1] as Point);
  return out;
}

function railColor(element: Element): [number, number, number] {
  const yarn = (element as HTMLElement).dataset.yarn;
  if (yarn === "linen") return LINEN;
  if (yarn === "light") return LIGHT;
  return element.closest(".fired, .arrival, .close, [data-thread-ground]") ? LIGHT : CLAY;
}

function collect(start: string): Line[] {
  const lines: Line[] = [];
  // curves between two stops
  for (const svg of document.querySelectorAll<SVGSVGElement>(".bridge__line")) {
    if (!shown(svg.parentElement)) continue;
    const path = svg.querySelector("path");
    const m = svg.getScreenCTM();
    if (!path || !m) continue;
    const col = rgb(getComputedStyle(path).stroke);
    const subs = (path.getAttribute("d") ?? "")
      .split(/(?=M)/u)
      .map((s) => s.trim())
      .filter(Boolean);
    const group = [] as Group;
    for (const d of subs) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
      const len = p.getTotalLength();
      const pts: Point[] = [];
      const n = 240;
      for (let i = 0; i <= n; i++) {
        const q = p.getPointAtLength((len * i) / n);
        pts.push([m.a * q.x + m.c * q.y + m.e + scrollX, m.b * q.x + m.d * q.y + m.f + scrollY]);
      }
      svg.removeChild(p);
      // "" : over the height the curve itself covers
      const { run } = svg.dataset;
      const height = (pts[pts.length - 1] as Point)[1] - (pts[0] as Point)[1];
      group.push({
        pts: resample(pts, 5),
        col,
        el: svg,
        kind: "curve",
        k: subs.length > 2 ? 0.34 : 1,
        run: run === undefined ? undefined : Number(run) || height,
      });
    }
    const noStem = svg.dataset.stem === "0";
    group.forEach((line, i) => {
      line.group = group;
      line.stem = !noStem && group.length > 1 && i === group.length - 1;
      lines.push(line);
    });
  }
  // straight runs
  const rails = [...document.querySelectorAll(".rail")];
  const drop = document.querySelector(start);
  if (drop && !rails.includes(drop)) rails.unshift(drop);
  for (const element of rails) {
    if (!shown(element)) continue;
    const r = pageRect(element);
    const cx = (r.l + r.r) / 2;
    const pts: Point[] = [];
    for (let y = r.t; y < r.b; y += 2)
      pts.push([cx + 0.62 * Math.sin(((y - r.t) / 260) * 6.2832), y]);
    pts.push([cx + 0.62 * Math.sin(((r.b - r.t) / 260) * 6.2832), r.b]);
    lines.push({
      pts,
      col: railColor(element),
      el: element,
      kind: "rail",
    });
  }
  return lines;
}

function occluders(covers: string): Rect[] {
  const list = [...document.querySelectorAll(covers)].filter(shown).map((element) => {
    const r = pageRect(element);
    // the yarn reaches a little over the edge of a label, so it ends at the label, not before it
    return element.matches(".stop__tag") ? { ...r, t: r.t + 4, b: r.b - 4 } : r;
  });
  // Threads outside the two green sections are covered where the green is. The first one ends in
  // a wave: threads inside it end where the green ends, so the colour changes at one place.
  for (const element of document.querySelectorAll<HTMLElement>(".arrival, .close")) {
    const r = pageRect(element);
    if (element.classList.contains("arrival")) {
      const shore = Number.parseFloat(getComputedStyle(element).paddingTop) || 60;
      r.t += shore * 0.46;
      r.b -= shore * 0.42;
      r.clip = true;
    }
    list.push(r);
  }
  for (const element of document.querySelectorAll<HTMLElement>("[data-thread-ground]")) {
    const r = pageRect(element);
    if (element.dataset.threadShore !== undefined) {
      r.t += (Number.parseFloat(getComputedStyle(element).paddingTop) || 60) * 0.5;
      r.clip = true;
    }
    list.push(r);
  }
  return list;
}

export function startThread({
  occluders: covers = OCCLUDERS,
  start = ".opening__drop",
}: ThreadOptions = {}): () => void {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let mode: "svg" | "garn" = "svg";
  let gl: WebGLRenderingContext | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let program: Program | null = null;
  let buf: WebGLBuffer | null = null;
  let runs: Run[] = [];
  let top = 0;
  let cssH = 0;
  let cssW = 0;
  let front = 0;
  let startY = 0;
  let raf = 0;
  let lastT = 0;
  let lastDraw = 0;
  let needsBuild = true;
  let drawn = false;
  let lost = false;
  let rebuild = 0;
  const t0 = performance.now();

  function compile(type: number, src: string) {
    if (!gl) throw new Error("no context");
    const shader = gl.createShader(type);
    if (!shader) throw new Error("no shader");
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "compile");
    }
    return shader;
  }
  function getProgram(): Program {
    if (program) return program;
    if (!gl) throw new Error("no context");
    const p = gl.createProgram();
    if (!p) throw new Error("no program");
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FRAG));
    for (const [i, name] of ["aPos", "aSTR", "aCol", "aK"].entries())
      gl.bindAttribLocation(p, i, name);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? "link");
    const u: Program["u"] = {};
    for (const name of ["uOrigin", "uView", "uFront", "uTime", "uW"])
      u[name] = gl.getUniformLocation(p, name);
    program = { p, u };
    return program;
  }

  function setupContext(): boolean {
    if (!canvas) return false;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      gl = null;
    }
    if (!gl) return false;
    // Software rendering presents a canvas of this size far too slowly: keep the SVG thread.
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : "";
    const soft = /swiftshader|llvmpipe|software|basic render/iu.test(renderer);
    if (soft && !/[?&]faden-soft\b/u.test(location.search)) {
      gl = null;
      return false;
    }
    buf = gl.createBuffer();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    try {
      getProgram();
    } catch (error) {
      console.warn(`thread: ${(error as Error).message}`);
      gl = null;
      return false;
    }
    return true;
  }
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
    root.classList.remove("faden-gl");
  };
  const onRestored = () => {
    lost = false;
    program = null;
    gl = null;
    setMode(want());
  };
  function initGL(): boolean {
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "faden-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onRestored);
    }
    return setupContext();
  }

  function build() {
    if (!gl) return;
    needsBuild = false;
    const lines = collect(start);
    const occ = occluders(covers);
    const dropElement = document.querySelector(start);
    startY = dropElement ? pageRect(dropElement).t : 0;
    // arc length that continues along the whole thread: s = y + the extra length the curves have added
    lines.sort((a, b) => (a.pts[0] as Point)[1] - (b.pts[0] as Point)[1]);
    let extra = 0;
    const done: Group[] = [];
    for (const line of lines) {
      let len = 0;
      for (let i = 1; i < line.pts.length; i++) {
        const a = line.pts[i - 1] as Point;
        const b = line.pts[i] as Point;
        len += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      line.len = len;
      if (line.kind === "curve" && line.group) {
        const g = line.group;
        const first = g[0] as Line;
        if (!done.includes(g)) {
          done.push(g);
          g.base = (first.pts[0] as Point)[1] + extra;
          g.first = first;
          g.pending = true;
        }
        line.s0 = line.stem ? (g.base ?? 0) + (g.first?.len ?? 0) : (g.base ?? 0);
        if (g.pending && line === g[g.length - 1]) {
          const total = line.stem ? (g.first?.len ?? 0) + len : len;
          const y0 = (first.pts[0] as Point)[1];
          const y1 = (line.pts[line.pts.length - 1] as Point)[1];
          extra += total - (y1 - y0);
          g.pending = false;
        }
      } else {
        line.s0 = (line.pts[0] as Point)[1] + extra;
      }
    }
    const data: number[] = [];
    runs = [];
    for (const line of lines) {
      const mine = occ.filter((o) => !o.el.contains(line.el));
      const clips = occ.filter((o) => o.clip && o.el.contains(line.el));
      const hidden = (p: Point) => {
        for (const o of mine) if (p[0] > o.l && p[0] < o.r && p[1] > o.t && p[1] < o.b) return true;
        for (const c of clips) if (p[1] < c.t || p[1] > c.b) return true;
        return false;
      };
      let s = line.s0 ?? 0;
      let cur: Run | null = null;
      const pts = line.pts;
      const k = line.k ?? 1;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i] as Point;
        if (i) s += Math.hypot(p[0] - (pts[i - 1] as Point)[0], p[1] - (pts[i - 1] as Point)[1]);
        if (hidden(p)) {
          if (cur && cur.n >= 4) runs.push(cur);
          cur = null;
          continue;
        }
        const a = pts[Math.max(0, i - 1)] as Point;
        const b = pts[Math.min(pts.length - 1, i + 1)] as Point;
        let tx = b[0] - a[0];
        let ty = b[1] - a[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        cur ??= { first: data.length / 9, n: 0, y0: p[1], y1: p[1] };
        const [r, g, bl] = line.col;
        // where the drawing front has to be for this point to show
        const at =
          line.run === undefined
            ? p[1]
            : (pts[0] as Point)[1] + (line.run * (s - (line.s0 ?? 0))) / (line.len || 1);
        data.push(p[0] - ty * WIDTH, p[1] + tx * WIDTH, s, -1, at, r, g, bl, k);
        data.push(p[0] + ty * WIDTH, p[1] - tx * WIDTH, s, 1, at, r, g, bl, k);
        cur.n += 2;
        cur.y0 = Math.min(cur.y0, p[1]);
        cur.y1 = Math.max(cur.y1, p[1]);
      }
      if (cur && cur.n >= 4) runs.push(cur);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  }

  function place() {
    if (!gl || !canvas) return;
    const vh = window.innerHeight;
    const docH = root.scrollHeight;
    cssW = root.clientWidth;
    cssH = Math.min(Math.ceil(vh * 2), docH);
    top = Math.max(0, Math.min(docH - cssH, Math.round(window.scrollY - vh * 0.5)));
    const dpr = Math.min(window.devicePixelRatio || 1, cssW <= 800 ? 2 : 1.5);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }
    canvas.style.transform = `translate3d(0,${top}px,0)`;
    gl.viewport(0, 0, w, h);
  }
  const inCanvas = (r: Run) => r.y1 >= top - 40 && r.y0 <= top + cssH + 40 && r.y0 <= front + 120;
  function draw(now: number) {
    if (!gl) return;
    const pr = getProgram();
    gl.useProgram(pr.p);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const layout: [number, number, number][] = [
      [0, 2, 0],
      [1, 3, 8],
      [2, 3, 20],
      [3, 1, 32],
    ];
    for (const [index, size, offset] of layout) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 36, offset);
    }
    gl.uniform2f(pr.u.uOrigin ?? null, 0, top);
    gl.uniform2f(pr.u.uView ?? null, cssW, cssH);
    gl.uniform1f(pr.u.uFront ?? null, front);
    gl.uniform1f(pr.u.uTime ?? null, (now - t0) / 1000);
    gl.uniform1f(pr.u.uW ?? null, WIDTH);
    for (const r of runs) if (inCanvas(r)) gl.drawArrays(gl.TRIANGLE_STRIP, r.first, r.n);
    lastDraw = now;
  }
  // At the top nothing is drawn: the yarn starts at the note once scrolling begins and catches
  // up with the usual drawing line (58 % of the window) over the first stretch.
  const goal = (y: number, vh: number) => Math.min(y + vh * 0.58, startY - 30 + y * 2.6);
  function frame(now: number) {
    raf = 0;
    if (mode === "svg" || lost || !gl || document.hidden) return;
    if (needsBuild) {
      place();
      build();
    }
    const vh = window.innerHeight;
    const y = window.scrollY;
    const dt = Math.min(0.1, (now - lastT) / 1000 || 0.016);
    lastT = now;
    if (
      (y < top + vh * 0.12 && top > 0) ||
      (y + vh > top + cssH - vh * 0.12 && top + cssH < root.scrollHeight)
    ) {
      place();
    }
    const target = goal(y, vh);
    const moving = Math.abs(target - front) > 0.4;
    // eases after the scroll
    if (moving) front += (target - front) * (1 - Math.exp(-dt * 8.5));
    else front = target;
    const yarn = runs.some(inCanvas);
    // the last frame of a stretch leaves the canvas empty
    if ((yarn || drawn) && (moving || now - lastDraw >= IDLE)) draw(now);
    drawn = yarn;
    if (yarn || moving) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && mode !== "svg" && !lost && gl && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  const want = () => (/[?&]faden=svg\b/u.test(location.search) ? "svg" : "garn");
  function setMode(next: "svg" | "garn") {
    let ok = next === "garn" && !reduce.matches && !root.classList.contains("is-still");
    if (ok) {
      mode = "garn";
      ok = gl && !lost ? true : initGL();
    }
    if (!ok) {
      mode = "svg";
      root.classList.remove("faden-gl");
      cancelAnimationFrame(raf);
      raf = 0;
      if (canvas) canvas.style.display = "none";
      return;
    }
    root.classList.add("faden-gl");
    if (canvas) canvas.style.display = "block";
    needsBuild = true;
    front = Math.max(front, goal(window.scrollY, window.innerHeight));
    wake();
  }
  const relayout = () => {
    window.clearTimeout(rebuild);
    rebuild = window.setTimeout(() => {
      needsBuild = true;
      wake();
    }, 140);
  };
  const onMotionChange = () => setMode(want());
  const beforePrint = () => {
    if (canvas) canvas.style.display = "none";
  };
  const afterPrint = () => {
    if (canvas && mode !== "svg") canvas.style.display = "block";
  };

  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", relayout);
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("toggle", relayout, true);
  window.addEventListener("load", relayout);
  window.addEventListener("beforeprint", beforePrint);
  window.addEventListener("afterprint", afterPrint);
  reduce.addEventListener("change", onMotionChange);
  void document.fonts?.ready.then(relayout);
  const observer = new ResizeObserver(relayout);
  observer.observe(document.querySelector("main") ?? document.body);

  setMode(want());

  return () => {
    cancelAnimationFrame(raf);
    window.clearTimeout(rebuild);
    observer.disconnect();
    window.removeEventListener("scroll", wake);
    window.removeEventListener("resize", relayout);
    document.removeEventListener("visibilitychange", wake);
    document.removeEventListener("toggle", relayout, true);
    window.removeEventListener("load", relayout);
    window.removeEventListener("beforeprint", beforePrint);
    window.removeEventListener("afterprint", afterPrint);
    reduce.removeEventListener("change", onMotionChange);
    root.classList.remove("faden-gl");
    canvas?.remove();
  };
}
