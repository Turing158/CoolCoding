import fs from 'node:fs';

const p1 = 'D:\\EducationalData\\project-show\\cool-coding\\godzilla-ds41f\\.build\\p1_core.js';
let src = fs.readFileSync(p1, 'utf8');

const startMark = 'const waterMat = new T.ShaderMaterial({';
const endMark = 'waterMat.defines =';
const i0 = src.indexOf(startMark);
const i1 = src.indexOf(endMark);
if (i0 < 0 || i1 < 0) { console.log('MARKER NOT FOUND'); process.exit(1); }

const frag = [
  "'uniform float uTime; uniform float uFlash;',",
  "'uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uLight; uniform vec3 uFoam; uniform vec3 uSky;',",
  "'uniform vec3 uGlowA; uniform vec3 uGlowB;',",
  "'uniform vec3 uMecha; uniform vec3 uKaiju;',",
  "'varying vec3 vW; varying vec3 vN; varying float vH; varying vec2 vQ;',",
  "'float hash(vec2 p){ p = fract(p*vec2(127.1,311.7)); p += dot(p,p+34.7); return fract(p.x*p.y); }',",
  "'void main(){',",
  "'  vec3 N = normalize(vN);',",
  "'  vec3 V = normalize(cameraPosition - vW);',",
  "'  vec3 L = normalize(vec3(0.40, 0.88, 0.26));',",
  "'  float d = dot(N, L);',",
  "'  float ndv = clamp(dot(N, V), 0.0, 1.0);',",
  // 三渲二硬阶：深 -> 中 -> 亮 -> 高光
  "'  vec3 col = uDeep;',",
  "'  col = mix(col, uMid, step(0.28, d));',",
  "'  col = mix(col, uLight, step(0.60, d));',",
  "'  col = mix(col, mix(uLight, uFoam, 0.62), step(0.88, d));',",
  // 阶与阶之间压一道墨线，强调卡通分界
  "'  float bw = step(0.28, d) * (1.0 - step(0.34, d)) + step(0.60, d) * (1.0 - step(0.66, d));',",
  "'  col *= 1.0 - 0.16 * bw;',",
  // 波峰白线：窄带 + 断续条纹
  "'  float band = smoothstep(0.40, 0.45, vH) * (1.0 - smoothstep(0.50, 0.57, vH));',",
  "'  float stripe = 0.45 + 0.55 * sin(vQ.x * 4.2 + vQ.y * 3.0 + uTime * 1.5);',",
  "'  col = mix(col, uFoam, clamp(band * stripe, 0.0, 1.0) * 0.85);',",
  // 战斗区翻腾泡沫
  "'  float dC = length(vQ);',",
  "'  float churn = smoothstep(0.34, 0.52, vH) * exp(-dC * 0.30);',",
  "'  col = mix(col, uFoam, churn * 0.55);',",
  // 方形边界：整齐涌浪亮边
  "'  float e = max(abs(vW.x), abs(vW.z));',",
  "'  float pulse = 0.5 + 0.5 * sin(e * 2.0 - uTime * 1.9);',",
  "'  float lip = smoothstep(BASE_HALF - 1.25, BASE_HALF - 0.05, e);',",
  "'  col = mix(col, uFoam, clamp(lip * (0.38 + 0.40 * pulse), 0.0, 1.0));',",
  "'  float lip2 = smoothstep(BASE_HALF - 2.1, BASE_HALF - 1.85, e) * (1.0 - smoothstep(BASE_HALF - 1.8, BASE_HALF - 1.55, e));',",
  "'  col = mix(col, uLight, lip2 * 0.6);',",
  // 雨点涟漪
  "'  vec2 cell = floor(vQ * 1.1);',",
  "'  vec2 f = fract(vQ * 1.1) - 0.5;',",
  "'  float ph = fract(uTime * 0.7 + hash(cell));',",
  "'  float rip = smoothstep(0.09, 0.0, abs(length(f) - ph * 0.44)) * (1.0 - ph);',",
  "'  col = mix(col, uFoam * 0.85, rip * 0.20);',",
  // 动漫硬高光
  "'  vec3 H = normalize(L + V);',",
  "'  float spec = pow(max(dot(N, H), 0.0), 34.0);',",
  "'  col += vec3(1.0, 0.99, 0.95) * step(0.62, spec) * 0.40;',",
  // 天光反射
  "'  col = mix(col, uSky, pow(1.0 - ndv, 4.0) * 0.30);',",
  // 角色能量反光
  "'  float dM = length(vQ - uMecha.xz);',",
  "'  float dK = length(vQ - uKaiju.xz);',",
  "'  col += uGlowA * exp(-dM * 0.55) * 0.22 * (0.7 + 0.3 * sin(uTime * 5.0));',",
  "'  col += uGlowB * exp(-dK * 0.52) * 0.24 * (0.7 + 0.3 * sin(uTime * 4.2 + 1.5));',",
  // 涉水环
  "'  col += uFoam * smoothstep(0.90, 1.0, sin(dM * 3.4 - uTime * 3.4) * 0.5 + 0.5) * exp(-dM * 0.62) * 0.30;',",
  "'  col += uFoam * smoothstep(0.90, 1.0, sin(dK * 3.1 - uTime * 3.0 + 2.0) * 0.5 + 0.5) * exp(-dK * 0.62) * 0.30;',",
  "'  col += vec3(0.55, 0.76, 1.0) * uFlash * 0.45;',",
  "'  gl_FragColor = vec4(col, 1.0);',",
  "'}'"
].join('\n');

const block = [
  'const waterMat = new T.ShaderMaterial({',
  '  uniforms: waterUniforms,',
  '  vertexShader: [',
  "    'uniform float uTime; uniform vec3 uBattle; uniform vec3 uMecha; uniform vec3 uKaiju;',",
  "    'varying vec3 vW; varying vec3 vN; varying float vH; varying vec2 vQ;',",
  '    WAVE_GLSL,',
  "    'float turbulence(vec2 q, float t){',",
  "    '  float h = 0.0;',",
  "    '  float r1 = length(q - uBattle.xz);',",
  "    '  h += sin(r1*2.05 - t*3.35)*0.175*exp(-r1*0.40);',",
  "    '  h += sin(r1*4.4 - t*5.1)*0.055*exp(-r1*0.52);',",
  "    '  float r2 = length(q - uMecha.xz);',",
  "    '  h += sin(r2*3.4 - t*4.2)*0.075*exp(-r2*0.75);',",
  "    '  float r3 = length(q - uKaiju.xz);',",
  "    '  h += sin(r3*3.1 - t*3.8)*0.085*exp(-r3*0.70);',",
  "    '  return h;',",
  "    '}',",
  "    'float totalH(vec2 q, float t){ return waveH(q,t) + turbulence(q,t); }',",
  "    'void main(){',",
  "    '  vec3 p = position;',",
  "    '  vec2 q = p.xz;',",
  "    '  float h = totalH(q, uTime);',",
  "    '  p.y += h;',",
  "    '  float e = 0.28;',",
  "    '  float dx = totalH(q + vec2(e,0.0), uTime) - totalH(q - vec2(e,0.0), uTime);',",
  "    '  float dz = totalH(q + vec2(0.0,e), uTime) - totalH(q - vec2(0.0,e), uTime);',",
  "    '  vN = normalize(vec3(-dx/(2.0*e), 1.0, -dz/(2.0*e)));',",
  "    '  vH = h;',",
  "    '  vQ = q;',",
  "    '  vec4 wp = modelMatrix * vec4(p, 1.0);',",
  "    '  vW = wp.xyz;',",
  "    '  gl_Position = projectionMatrix * viewMatrix * wp;',",
  "    '}'",
  '  ].join(\'\\n\'),',
  '  fragmentShader: [',
  frag,
  '  ].join(\'\\n\')',
  '});',
  ''
].join('\n');

src = src.slice(0, i0) + block + src.slice(i1);

// 环境与配色
src = src.replace('const hemi = new T.HemisphereLight(0x446088, 0x070c14, 0.95);', 'const hemi = new T.HemisphereLight(0x3c5578, 0x05080f, 0.70);');
src = src.replace('const keyLight = new T.DirectionalLight(0x9dbcff, 1.62);', 'const keyLight = new T.DirectionalLight(0x9dbcff, 1.28);');
src = src.replace('renderer.toneMappingExposure = 0.98;', 'renderer.toneMappingExposure = 0.92;');
src = src.replace("uDeep: { value: new T.Color(0x05131d) },", "uDeep: { value: new T.Color(0x061722) },");
src = src.replace("uMid: { value: new T.Color(0x0b2b3e) },", "uMid: { value: new T.Color(0x0e3348) },");
src = src.replace("uLight: { value: new T.Color(0x1c5a72) },", "uLight: { value: new T.Color(0x2c7d97) },");
src = src.replace("uSky: { value: new T.Color(0x27455c) },", "uSky: { value: new T.Color(0x39607a) },");
src = src.replace("uFoam: { value: new T.Color(0xe6f6ff) },", "uFoam: { value: new T.Color(0xdff2fb) },");

fs.writeFileSync(p1, src, 'utf8');
console.log('water shader replaced; size', src.length);
