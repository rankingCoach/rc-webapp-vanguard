/**
 * WebGL shader for the ado.ai conversation header gradient.
 *
 * Raw WebGL: a full-screen quad runs a fragment shader that animates three
 * blobs over a background color, distorted by a displacement-map texture,
 * with an optional raster/halftone mode that stamps a brand-mark symbol per
 * grid cell.
 *
 * The presets below (P_LIGHT_START/END, P_DARK_START/END) are the live
 * tuning targets — the production background morphs between START (no
 * scroll) and END (after scroll) per theme via lerpParams().
 */

export const VERTEX_SRC =
  'attribute vec3 aPosition;void main(){vec4 p=vec4(aPosition,1.0);p.xy=p.xy*2.0-1.0;gl_Position=p;}';

export const FRAGMENT_SRC = `#ifdef GL_ES
precision highp float;
#endif
uniform vec2 u_resolution; uniform float u_time; uniform float u_dpr;
uniform vec3 u_col1; uniform float u_opacity1;
uniform vec3 u_col2; uniform float u_opacity2;
uniform vec3 u_col3; uniform float u_opacity3;
uniform vec3 u_bg; uniform float u_rand;
uniform float u_b1_radius; uniform float u_b2_radius; uniform float u_b3_radius;
uniform float u_blur; uniform float u_distort; uniform float u_noise_amt;
uniform float u_bx; uniform float u_by; uniform int u_blend;
uniform sampler2D u_displace; uniform float u_use_displace; uniform float u_displace_scale;
uniform float u_b1_fx; uniform float u_b1_fy; uniform float u_b1_ox; uniform float u_b1_oy;
uniform float u_b2_fx; uniform float u_b2_fy; uniform float u_b2_ox; uniform float u_b2_oy;
uniform float u_b3_fx; uniform float u_b3_fy; uniform float u_b3_ox; uniform float u_b3_oy;
// raster / halftone symbol mode
uniform sampler2D u_symbol;
uniform float u_raster;
uniform float u_grid;
uniform vec3  u_raster_bg;
uniform float u_sym_min;
uniform float u_sym_max;
uniform float u_rot_amt;
uniform float u_gamma;
uniform float u_gap;
uniform float u_raster_opacity;
float rand(vec2 co){return fract(sin(dot(co,vec2(12.9898,78.233)))*43758.5453)/u_dpr;}
float blob(vec2 st,vec2 c,float r,float b){return 1.0-smoothstep(r,r+b,distance(st,c)*2.0);}
vec3 blendScreen(vec3 a,vec3 b){return a+b-a*b;}
vec3 blendMultiply(vec3 a,vec3 b){return a*b;}
vec3 blendOverlay(vec3 a,vec3 b){return mix(2.0*a*b,1.0-2.0*(1.0-a)*(1.0-b),step(0.5,a));}
vec3 blend(vec3 a,vec3 b){if(u_blend==1)return blendMultiply(a,b);if(u_blend==2)return blendOverlay(a,b);if(u_blend==3)return b;return blendScreen(a,b);}
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
vec3 gradientBase(vec2 uv,float o1,float o2,float o3){
  float t=u_time+u_rand;
  float aspect=u_resolution.x/u_resolution.y;
  vec2 dispUv=vec2(uv.x,0.5+(uv.y-0.5)/aspect);
  vec2 td=texture2D(u_displace,dispUv).rg-0.5;
  vec2 st1p=uv; st1p.x+=cos(t*.30+st1p.x*4.)*.21*sin(t*.40+st1p.y*8.)*.29*u_distort; st1p.y+=sin(t*.10+st1p.x*7.)*.37*cos(t*.60+st1p.y*5.)*.12*u_distort;
  vec2 st2p=uv; st2p.x+=cos(t*.45+st2p.x*5.)*.18*sin(t*.35+st2p.y*6.)*.24*u_distort; st2p.y+=sin(t*.20+st2p.x*9.)*.29*cos(t*.55+st2p.y*4.)*.16*u_distort;
  vec2 st3p=uv; st3p.x+=sin(t*.55+st3p.x*3.)*.23*cos(t*.25+st3p.y*7.)*.31*u_distort; st3p.y+=cos(t*.15+st3p.x*6.)*.34*sin(t*.70+st3p.y*3.)*.14*u_distort;
  vec2 st1;
  if(u_use_displace<0.5){st1=st1p;}else if(u_use_displace<1.5){st1=uv+td*u_displace_scale;}else{st1=st1p+td*u_displace_scale;}
  vec2 st2;
  if(u_use_displace<0.5){st2=st2p;}else if(u_use_displace<1.5){st2=uv+td*u_displace_scale;}else{st2=st2p+td*u_displace_scale;}
  vec2 st3;
  if(u_use_displace<0.5){st3=st3p;}else if(u_use_displace<1.5){st3=uv+td*u_displace_scale;}else{st3=st3p+td*u_displace_scale;}
  vec2 c1=vec2(u_bx+cos(t*u_b1_fx)*u_b1_ox,u_by+sin(t*u_b1_fy)*u_b1_oy);
  vec2 c2=vec2(u_bx+cos(t*u_b2_fx)*u_b2_ox,u_by+sin(t*u_b2_fy)*u_b2_oy);
  vec2 c3=vec2(u_bx+cos(t*u_b3_fx)*u_b3_ox,u_by+sin(t*u_b3_fy)*u_b3_oy);
  vec3 color=u_bg/255.0;
  color=mix(color,blend(color,u_col1/255.0),blob(st1,c1,u_b1_radius,u_blur)*o1);
  color=mix(color,blend(color,u_col2/255.0),blob(st2,c2,u_b2_radius,u_blur)*o2);
  color=mix(color,blend(color,u_col3/255.0),blob(st3,c3,u_b3_radius,u_blur)*o3);
  return color;
}
vec3 gradientColor(vec2 uv){
  vec3 color=gradientBase(uv,u_opacity1,u_opacity2,u_opacity3);
  float grain=rand(uv*10.0); float g2=grain*grain*u_noise_amt;
  if(u_blend==1){color=blendScreen(color,vec3(g2));}else if(u_blend==2){color=blendOverlay(color,vec3(0.5+(grain-0.5)*u_noise_amt));}else{color=blendMultiply(color,vec3(1.0-g2));}
  return color;
}
// Opacity-independent luminance for raster symbol sizing/rotation: blobs are
// composited at full strength (gated only by their on/off state via step), so
// gamma/sym-min/max visibly reshape symbol size even when the DISPLAYED blobs
// are very low opacity. The shown color still uses gradientColor (real opacity).
float sizeLuma(vec2 uv){
  return lum(gradientBase(uv,step(1e-4,u_opacity1),step(1e-4,u_opacity2),step(1e-4,u_opacity3)));
}
void main(){
  vec2 uv=gl_FragCoord.xy/u_resolution.xy;
  // At full raster the final mix() discards the plain gradient, so skip its evaluation (one of seven per pixel).
  vec3 plain=u_raster<0.999?gradientColor(uv):vec3(0.0);
  if(u_raster>0.001){
    vec2 cell=floor(gl_FragCoord.xy/u_grid);
    vec2 centerPx=(cell+0.5)*u_grid;
    vec2 centerUV=centerPx/u_resolution.xy;
    vec3 gcol=gradientColor(centerUV);
    float l=sizeLuma(centerUV);
    float scale=mix(u_sym_min,u_sym_max,pow(clamp(l,0.0,1.0),u_gamma));
    float fill=min(clamp(scale,0.0,1.0)*(1.0-u_gap),0.8);
    vec2 e=u_grid/u_resolution.xy;
    float lx=sizeLuma(centerUV+vec2(e.x,0.0))-sizeLuma(centerUV-vec2(e.x,0.0));
    float ly=sizeLuma(centerUV+vec2(0.0,e.y))-sizeLuma(centerUV-vec2(0.0,e.y));
    vec2 grad=vec2(lx,ly);
    float ang=dot(grad,grad)>1e-7?atan(ly,lx)*u_rot_amt:0.0;
    vec2 p=(gl_FragCoord.xy-centerPx)/(u_grid*0.5);
    vec2 sUV=(rot(ang)*p)/max(fill,1e-4)*0.5+0.5;
    sUV.y=1.0-sUV.y;
    float a=0.0;
    if(sUV.x>=0.0&&sUV.x<=1.0&&sUV.y>=0.0&&sUV.y<=1.0){a=texture2D(u_symbol,sUV).a;}
    vec3 rcol=mix(u_raster_bg/255.0,gcol,a*u_raster_opacity);
    gl_FragColor=vec4(mix(plain,rcol,clamp(u_raster,0.0,1.0)),1.0);
    return;
  }
  gl_FragColor=vec4(plain,1.0);
}`;

/**
 * Every time frequency in the shader (the hardcoded warp rates and the preset `b*_f*` orbits) is a multiple of 0.01, so
 * the animation repeats exactly every 2π / 0.01 time units. Wrapping u_time at that period is seamless and keeps it small
 * enough for 32-bit float precision; an ever-growing u_time makes the per-frame step coarser until the motion stutters.
 * A new frequency must stay a multiple of 0.01, or the wrap shows as a jump every ~12 minutes.
 */
export const SHADER_TIME_PERIOD = 200 * Math.PI;

export const UNIFORM_NAMES = [
  'resolution',
  'time',
  'dpr',
  'bg',
  'col1',
  'opacity1',
  'rand',
  'b1_radius',
  'b2_radius',
  'b3_radius',
  'blur',
  'distort',
  'noise_amt',
  'bx',
  'by',
  'blend',
  'use_displace',
  'displace_scale',
  'b1_fx',
  'b1_fy',
  'b1_ox',
  'b1_oy',
  'col2',
  'opacity2',
  'b2_fx',
  'b2_fy',
  'b2_ox',
  'b2_oy',
  'col3',
  'opacity3',
  'b3_fx',
  'b3_fy',
  'b3_ox',
  'b3_oy',
  'displace',
  'symbol',
  'raster',
  'grid',
  'raster_bg',
  'sym_min',
  'sym_max',
  'rot_amt',
  'gamma',
  'gap',
  'raster_opacity',
] as const;

// ── Params ──────────────────────────────────────────────────────────────────

export interface ShaderParams {
  bg: number[];
  col1: number[];
  op1: number;
  col2: number[];
  op2: number;
  col3: number[];
  op3: number;
  /** 0 screen · 1 multiply · 2 overlay · 3 normal (the blob colour replaces the base). */
  blend: number;
  speed: number;
  blur: number;
  distort: number;
  noise: number;
  bx: number;
  by: number;
  b1_radius: number;
  b2_radius: number;
  b3_radius: number;
  useDisplace: number;
  displaceScale: number;
  b1_fx: number;
  b1_fy: number;
  b1_ox: number;
  b1_oy: number;
  b2_fx: number;
  b2_fy: number;
  b2_ox: number;
  b2_oy: number;
  b3_fx: number;
  b3_fy: number;
  b3_ox: number;
  b3_oy: number;
  // per-blob on/off (blob 1 is always on); disabled blobs zero their opacity
  active2: boolean;
  active3: boolean;
  // raster / halftone mode
  raster: boolean;
  grid: number;
  rasterBg: number[];
  symMin: number;
  symMax: number;
  rotAmt: number;
  gamma: number;
  gap: number;
  rasterOpacity: number;
  // Runtime-only continuous raster-layer opacity (0–1), set by lerpParams during
  // the scroll morph so the raster look crossfades in/out instead of snapping.
  rasterMix?: number;
  // CSS custom-property prefix for the live colors (theme tokens in default-theme.scss),
  // e.g. "agent-shader-light-start" → `--agent-shader-light-start-{bg,col1,col2,col3}-rgb`.
  // When set, `applyCssShaderColors` overrides bg/rasterBg/col1/col2/col3; preset values are the fallback.
  cssColorVarPrefix?: string;
}

export const P_LIGHT_START: ShaderParams = {
  bg: [245, 249, 255],
  col1: [0, 73, 93],
  op1: 0.22,
  col2: [41, 236, 250],
  op2: 0.18,
  col3: [224, 201, 253],
  op3: 0.55,
  blend: 1,
  speed: 8.8,
  blur: 0.5,
  distort: 0.8,
  noise: 0.03,
  bx: 0.5,
  by: 0.5,
  b1_radius: 0.59,
  b2_radius: 0.54,
  b3_radius: 0.4,
  useDisplace: 2,
  displaceScale: 1.94,
  b1_fx: 0.4,
  b1_fy: 0.3,
  b1_ox: 0.3,
  b1_oy: 0.5,
  b2_fx: 0.57,
  b2_fy: 0.43,
  b2_ox: 0.35,
  b2_oy: 0.45,
  b3_fx: 0.33,
  b3_fy: 0.61,
  b3_ox: 0.28,
  b3_oy: 0.4,
  active2: true,
  active3: true,
  raster: false,
  grid: 19,
  rasterBg: [245, 249, 255],
  symMin: 0,
  symMax: 2.5,
  rotAmt: 2.5,
  gamma: 4,
  gap: 0.32,
  rasterOpacity: 0.91,
  cssColorVarPrefix: 'agent-shader-light-start',
};

export const P_LIGHT_END: ShaderParams = {
  bg: [245, 249, 255],
  col1: [31, 158, 158],
  op1: 1,
  col2: [172, 235, 234],
  op2: 1,
  col3: [224, 201, 253],
  op3: 1,
  blend: 1,
  speed: 8.8,
  blur: 1.15,
  distort: 1.2,
  noise: 0,
  bx: 0.5,
  by: 0.5,
  b1_radius: 0.16,
  b2_radius: 0.25,
  b3_radius: 0.25,
  useDisplace: 2,
  displaceScale: 1.96,
  b1_fx: 0.4,
  b1_fy: 0.3,
  b1_ox: 0.3,
  b1_oy: 0.5,
  b2_fx: 0.57,
  b2_fy: 0.43,
  b2_ox: 0.35,
  b2_oy: 0.45,
  b3_fx: 0.33,
  b3_fy: 0.61,
  b3_ox: 0.28,
  b3_oy: 0.4,
  active2: true,
  active3: true,
  raster: true,
  grid: 9,
  rasterBg: [245, 249, 255],
  symMin: 0,
  symMax: 2.31,
  rotAmt: 2.8,
  gamma: 4,
  gap: 0.41,
  rasterOpacity: 0.84,
  cssColorVarPrefix: 'agent-shader-light-end',
};

/**
 * Ado mode's app-wide background: the designer's Hub v2 Ripple (`rippleV2`, mocks ado-main 0c9afac, 2026-10-13). A
 * near-white sky with one pale blue blob multiplied in (blend 1); blobs 2 and 3 are switched off. The visible blob sits in
 * slot 1 with the designer's blob-3 orbit, because the designer's engine warps its first visible blob with slot 1's warp.
 * Pairs with `displacement-ripple.jpg` and the render props in `ado-mode-shader.ts`.
 */
export const P_ADO_MODE: ShaderParams = {
  bg: [245, 252, 255],
  col1: [240, 250, 255],
  op1: 1,
  col2: [221, 243, 255],
  op2: 1,
  col3: [250, 255, 254],
  op3: 1,
  blend: 1,
  speed: 8.8,
  blur: 1.6,
  distort: 5.5,
  noise: 0,
  bx: 0.5,
  by: 0.5,
  b1_radius: 0.25,
  b2_radius: 0.25,
  b3_radius: 0.25,
  useDisplace: 2,
  displaceScale: 3.65,
  b1_fx: 0.33,
  b1_fy: 0.61,
  b1_ox: 0.28,
  b1_oy: 0.4,
  b2_fx: 0.57,
  b2_fy: 0.43,
  b2_ox: 0.35,
  b2_oy: 0.45,
  b3_fx: 0.33,
  b3_fy: 0.61,
  b3_ox: 0.28,
  b3_oy: 0.4,
  active2: false,
  active3: false,
  raster: false,
  grid: 19,
  rasterBg: [242, 242, 242],
  symMin: 0,
  symMax: 2.5,
  rotAmt: 2.5,
  gamma: 4,
  gap: 0.32,
  rasterOpacity: 0,
};

export const P_DARK_START: ShaderParams = {
  bg: [20, 20, 20],
  col1: [0, 73, 93],
  op1: 0.71,
  col2: [112, 222, 234],
  op2: 0.52,
  col3: [247, 228, 212],
  op3: 0.74,
  blend: 0,
  speed: 8.8,
  blur: 0.4,
  distort: 2.3,
  noise: 0,
  bx: 0.5,
  by: 0.5,
  b1_radius: 0.97,
  b2_radius: 0.25,
  b3_radius: 0.04,
  useDisplace: 2,
  displaceScale: 1.91,
  b1_fx: 0.4,
  b1_fy: 0.3,
  b1_ox: 0.3,
  b1_oy: 0.5,
  b2_fx: 0.57,
  b2_fy: 0.43,
  b2_ox: 0.35,
  b2_oy: 0.45,
  b3_fx: 0.33,
  b3_fy: 0.61,
  b3_ox: 0.28,
  b3_oy: 0.4,
  active2: true,
  active3: true,
  raster: false,
  grid: 18,
  rasterBg: [20, 20, 20],
  symMin: 0,
  symMax: 1.99,
  rotAmt: 2.8,
  gamma: 4,
  gap: 0.33,
  rasterOpacity: 0.38,
  cssColorVarPrefix: 'agent-shader-dark-start',
};

export const P_DARK_END: ShaderParams = {
  bg: [20, 20, 20],
  col1: [52, 223, 223],
  op1: 0.71,
  col2: [0, 153, 255],
  op2: 0.72,
  col3: [130, 78, 212],
  op3: 0.74,
  blend: 0,
  speed: 4.4,
  blur: 1.5,
  distort: 4.8,
  noise: 0,
  bx: 0.5,
  by: 0.5,
  b1_radius: 0.25,
  b2_radius: 0.25,
  b3_radius: 0.47,
  useDisplace: 2,
  displaceScale: 1.86,
  b1_fx: 0.4,
  b1_fy: 0.3,
  b1_ox: 0.3,
  b1_oy: 0.5,
  b2_fx: 0.57,
  b2_fy: 0.43,
  b2_ox: 0.35,
  b2_oy: 0.45,
  b3_fx: 0.33,
  b3_fy: 0.61,
  b3_ox: 0.28,
  b3_oy: 0.4,
  active2: true,
  active3: true,
  raster: true,
  grid: 17,
  rasterBg: [20, 20, 20],
  symMin: 0,
  symMax: 1.02,
  rotAmt: 2.45,
  gamma: 4,
  gap: 0.17,
  rasterOpacity: 0.61,
  cssColorVarPrefix: 'agent-shader-dark-end',
};

// Resolve a preset's bg + three color blobs from CSS custom properties
// (`--<prefix>-{bg,col1,col2,col3}-rgb` triples) scoped to `scope`, falling back to the
// preset's values when a token is absent/malformed or there's no `cssColorVarPrefix`/DOM (SSR).
export function applyCssShaderColors(preset: ShaderParams, scope: Element): ShaderParams {
  if (!preset.cssColorVarPrefix || typeof window === 'undefined') return preset;
  const computed = window.getComputedStyle(scope);
  const readRgb = (field: string, fallback: number[]): number[] => {
    const raw = computed.getPropertyValue(`--${preset.cssColorVarPrefix}-${field}-rgb`).trim();
    if (!raw) return fallback;
    const parts = raw.split(',').map((part) => parseFloat(part));
    return parts.length === 3 && parts.every((n) => Number.isFinite(n)) ? parts : fallback;
  };
  const bg = readRgb('bg', preset.bg);
  return {
    ...preset,
    bg,
    rasterBg: bg,
    col1: readRgb('col1', preset.col1),
    col2: readRgb('col2', preset.col2),
    col3: readRgb('col3', preset.col3),
  };
}

// Interpolate between two presets by t∈[0,1]. Continuous fields lerp linearly
// (incl. color/rasterBg arrays and grid); discrete fields can't blend, so they
// snap to the end value at the midpoint (t>=0.5). The raster on/off booleans
// ramp into `rasterMix` as a smoothstepped 0→1 so the halftone crossfades.
export function lerpParams(a: ShaderParams, b: ShaderParams, t: number): ShaderParams {
  const L = (x: number, y: number) => x + (y - x) * t;
  const A = (x: number[], y: number[]) => x.map((v, i) => v + ((y[i] ?? v) - v) * t);
  const disc = t < 0.5 ? a : b;
  const rawMix = L(a.raster ? 1 : 0, b.raster ? 1 : 0);
  const rasterMix = rawMix * rawMix * (3 - 2 * rawMix);
  return {
    bg: A(a.bg, b.bg),
    col1: A(a.col1, b.col1),
    op1: L(a.op1, b.op1),
    col2: A(a.col2, b.col2),
    op2: L(a.op2, b.op2),
    col3: A(a.col3, b.col3),
    op3: L(a.op3, b.op3),
    blend: disc.blend,
    speed: L(a.speed, b.speed),
    blur: L(a.blur, b.blur),
    distort: L(a.distort, b.distort),
    noise: L(a.noise, b.noise),
    bx: L(a.bx, b.bx),
    by: L(a.by, b.by),
    b1_radius: L(a.b1_radius, b.b1_radius),
    b2_radius: L(a.b2_radius, b.b2_radius),
    b3_radius: L(a.b3_radius, b.b3_radius),
    useDisplace: disc.useDisplace,
    displaceScale: L(a.displaceScale, b.displaceScale),
    b1_fx: L(a.b1_fx, b.b1_fx),
    b1_fy: L(a.b1_fy, b.b1_fy),
    b1_ox: L(a.b1_ox, b.b1_ox),
    b1_oy: L(a.b1_oy, b.b1_oy),
    b2_fx: L(a.b2_fx, b.b2_fx),
    b2_fy: L(a.b2_fy, b.b2_fy),
    b2_ox: L(a.b2_ox, b.b2_ox),
    b2_oy: L(a.b2_oy, b.b2_oy),
    b3_fx: L(a.b3_fx, b.b3_fx),
    b3_fy: L(a.b3_fy, b.b3_fy),
    b3_ox: L(a.b3_ox, b.b3_ox),
    b3_oy: L(a.b3_oy, b.b3_oy),
    active2: disc.active2,
    active3: disc.active3,
    raster: disc.raster,
    grid: L(a.grid, b.grid),
    rasterBg: A(a.rasterBg, b.rasterBg),
    symMin: L(a.symMin, b.symMin),
    symMax: L(a.symMax, b.symMax),
    rotAmt: L(a.rotAmt, b.rotAmt),
    gamma: L(a.gamma, b.gamma),
    gap: L(a.gap, b.gap),
    rasterOpacity: L(a.rasterOpacity, b.rasterOpacity),
    rasterMix,
  };
}

// ── GL setup helpers ────────────────────────────────────────────────────────

export type UniformMap = Record<string, WebGLUniformLocation | null>;

/** Compile + link the program, bind the fullscreen quad, return program + uniform map. */
export function initShaderProgram(gl: WebGLRenderingContext): { prog: WebGLProgram; u: UniformMap } {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX_SRC));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT_SRC));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const pos = gl.getAttribLocation(prog, 'aPosition');
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

  const u: UniformMap = {};
  UNIFORM_NAMES.forEach((n) => {
    u[n] = gl.getUniformLocation(prog, 'u_' + n);
  });
  return { prog, u };
}

/**
 * Create the displacement texture: a 1×1 grey placeholder until the PNG at
 * `displacementUrl` loads, then swapped in. Re-binds to TEXTURE0 in the
 * onload callback so we don't clobber the raster symbol texture on TEXTURE1.
 */
export function createDisplacementTexture(gl: WebGLRenderingContext, displacementUrl: string): WebGLTexture {
  const dispTex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, dispTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255]));
  const dImg = new Image();
  dImg.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, dispTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dImg);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  dImg.src = displacementUrl;
  return dispTex;
}

/** Bake the brand-mark path into a 256×256 alpha mask used by raster mode. */
export function bakeSymbolTexture(gl: WebGLRenderingContext): WebGLTexture {
  const symbolTexture = gl.createTexture()!;
  const SZ = 256;
  const oc = document.createElement('canvas');
  oc.width = oc.height = SZ;
  const cx = oc.getContext('2d')!;
  const path = new Path2D(
    'M27.6274 1.56514C37.8211 14.346 42.0691 21.716 48.151 36.8525C48.755 38.3564 48.8929 40.0046 48.5469 41.5866C48.2009 43.1685 47.3868 44.6122 46.2088 45.7331C45.0307 46.854 43.5422 47.6012 41.9335 47.879C40.3248 48.1569 38.669 47.9529 37.1779 47.2931L26.0749 42.3787C24.9361 41.8747 23.7972 41.8747 22.6583 42.3787L11.5553 47.2931C10.0642 47.9529 8.40848 48.1569 6.79978 47.879C5.19109 47.6012 3.70256 46.854 2.52449 45.7331C1.34642 44.6122 0.532357 43.1685 0.186377 41.5866C-0.159603 40.0046 -0.0217773 38.3564 0.582233 36.8525C6.6642 21.716 10.9121 14.346 21.1059 1.56514C21.495 1.07721 21.9904 0.682933 22.5552 0.411872C23.1199 0.14081 23.7392 0 24.3666 0C24.9941 0 25.6134 0.14081 26.1781 0.411872C26.7428 0.682933 27.2383 1.07721 27.6274 1.56514Z',
  );
  const pad = 0.86;
  const s = (SZ / 49) * pad;
  cx.translate((SZ - 49 * s) / 2, (SZ - 48 * s) / 2);
  cx.scale(s, s);
  cx.fillStyle = '#fff';
  cx.fill(path);

  gl.bindTexture(gl.TEXTURE_2D, symbolTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, oc);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return symbolTexture;
}

/** Set every per-frame uniform from a ShaderParams object. */
export function setShaderUniforms(
  gl: WebGLRenderingContext,
  u: UniformMap,
  canvas: HTMLCanvasElement,
  P: ShaderParams,
  ctx: { time: number; rand: number; dispTex: WebGLTexture; symbolTex: WebGLTexture },
): void {
  gl.uniform2fv(u.resolution, [canvas.width, canvas.height]);
  gl.uniform1f(u.time, ctx.time);
  gl.uniform1f(u.dpr, window.devicePixelRatio);
  gl.uniform1f(u.rand, ctx.rand);
  gl.uniform3fv(u.bg, P.bg);
  gl.uniform1f(u.blur, P.blur);
  gl.uniform1f(u.distort, P.distort);
  gl.uniform1f(u.noise_amt, P.noise);
  gl.uniform1f(u.bx, P.bx);
  gl.uniform1f(u.by, P.by);
  gl.uniform1i(u.blend, P.blend);
  gl.uniform3fv(u.col1, P.col1);
  gl.uniform1f(u.opacity1, P.op1);
  gl.uniform3fv(u.col2, P.col2);
  gl.uniform1f(u.opacity2, P.active2 ? P.op2 : 0);
  gl.uniform3fv(u.col3, P.col3);
  gl.uniform1f(u.opacity3, P.active3 ? P.op3 : 0);
  gl.uniform1f(u.b1_radius, P.b1_radius);
  gl.uniform1f(u.b2_radius, P.b2_radius);
  gl.uniform1f(u.b3_radius, P.b3_radius);
  gl.uniform1f(u.use_displace, P.useDisplace);
  gl.uniform1f(u.displace_scale, P.displaceScale);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, ctx.dispTex);
  gl.uniform1i(u.displace, 0);
  gl.uniform1f(u.b1_fx, P.b1_fx);
  gl.uniform1f(u.b1_fy, P.b1_fy);
  gl.uniform1f(u.b1_ox, P.b1_ox);
  gl.uniform1f(u.b1_oy, P.b1_oy);
  gl.uniform1f(u.b2_fx, P.b2_fx);
  gl.uniform1f(u.b2_fy, P.b2_fy);
  gl.uniform1f(u.b2_ox, P.b2_ox);
  gl.uniform1f(u.b2_oy, P.b2_oy);
  gl.uniform1f(u.b3_fx, P.b3_fx);
  gl.uniform1f(u.b3_fy, P.b3_fy);
  gl.uniform1f(u.b3_ox, P.b3_ox);
  gl.uniform1f(u.b3_oy, P.b3_oy);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, ctx.symbolTex);
  gl.uniform1i(u.symbol, 1);
  // u_raster is the raster-layer crossfade amount (0–1), not a boolean gate.
  gl.uniform1f(u.raster, P.rasterMix ?? (P.raster ? 1 : 0));
  gl.uniform1f(u.grid, Math.max(2, P.grid));
  gl.uniform3fv(u.raster_bg, P.rasterBg);
  gl.uniform1f(u.sym_min, P.symMin);
  gl.uniform1f(u.sym_max, P.symMax);
  gl.uniform1f(u.rot_amt, P.rotAmt);
  gl.uniform1f(u.gamma, P.gamma);
  gl.uniform1f(u.gap, P.gap);
  gl.uniform1f(u.raster_opacity, P.rasterOpacity);
}
