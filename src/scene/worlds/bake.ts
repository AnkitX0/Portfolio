/**
 * Bakes expensive procedural terrain into cube maps once at load, so the frame loop only samples
 * textures. Each surface gives two maps:
 *   A: albedo (square-root encoded) + water/gloss mask
 *   B: object-space normal + emission mask (city lights, lava)
 * Work is split into small passes because Windows compiles big shaders very slowly.
 */
import {
  BackSide,
  CubeCamera,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  UnsignedByteType,
  WebGL3DRenderTarget,
  WebGLCubeRenderTarget,
  type CubeTexture,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { U } from '../frame';
import { CELLS, HASH, NOISE, REGIONS } from '../glsl';

const VOLUME = 96;

/** Tiling volume of four independent gradient-noise fields, 16 cells across. */
export function bakeNoise(gl: WebGLRenderer) {
  const target = new WebGL3DRenderTarget(VOLUME, VOLUME, VOLUME, {
    format: RGBAFormat,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    depthBuffer: false,
  });
  target.texture.wrapS = target.texture.wrapT = target.texture.wrapR = RepeatWrapping;
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uZ: { value: 0 } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; uniform float uZ; out vec4 outColor;
${HASH}
void main(){
  vec3 p = vec3(gl_FragCoord.xy, uZ + 0.5)*(16.0/${VOLUME}.0);
  vec3 i = floor(p), w = p - i, u = w*w*w*(w*(w*6.0-15.0)+10.0);
  vec4 s = vec4(0.0);
  for(int k=0;k<8;k++){
    vec3 o = vec3(float(k&1), float((k>>1)&1), float((k>>2)&1));
    vec3 c = mod(i+o,16.0), d = w-o, m = mix(1.0-u,u,o); float g = m.x*m.y*m.z;
    vec3 h1 = hash3(c)*2.0-1.0, h2 = hash3(c+40.0)*2.0-1.0, h3 = hash3(c+80.0)*2.0-1.0, h4 = hash3(c+120.0)*2.0-1.0;
    s += g*vec4(dot(h1,d),dot(h2,d),dot(h3,d),dot(h4,d));
  }
  outColor = s;
}`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera();
  for (let z = 0; z < VOLUME; z++) {
    material.uniforms.uZ.value = z;
    gl.setRenderTarget(target, z);
    gl.render(scene, camera);
  }
  gl.setRenderTarget(null);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

export function bakeCube(
  gl: WebGLRenderer,
  size: number,
  body: string,
  { uniforms = {}, float = false }: { uniforms?: Record<string, IUniform>; float?: boolean } = {},
) {
  const target = new WebGLCubeRenderTarget(size, {
    format: RGBAFormat,
    type: float ? HalfFloatType : UnsignedByteType,
    generateMipmaps: !float,
    minFilter: float ? LinearFilter : LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  target.texture.anisotropy = 4;
  const material = new ShaderMaterial({
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uNoise: U.uNoise, ...uniforms },
    vertexShader: VERT,
    fragmentShader: `precision highp float; precision highp int; varying vec3 vDir;\n${NOISE}\n${CELLS}\n${body}`,
  });
  const mesh = new Mesh(new SphereGeometry(5, 32, 16), material);
  const scene = new Scene();
  scene.add(mesh);
  new CubeCamera(0.1, 10, target).update(gl, scene);
  mesh.geometry.dispose();
  material.dispose();
  return target;
}

/** Height, colour and normals of one planet as separate jobs, to be run one per frame. */
export function planetJobs(gl: WebGLRenderer, size: number, body: PlanetBody) {
  let heights: WebGLCubeRenderTarget;
  const uH = { value: null as CubeTexture | null };
  return [
    () => {
      heights = bakeCube(gl, size, body.height + mainH, { float: true });
      uH.value = heights.texture;
      return null;
    },
    () => bakeCube(gl, size, body.surface + mainA, { uniforms: { uH } }),
    () => {
      const t = bakeCube(gl, size, body.glow + mainN(body.relief, size), { uniforms: { uH } });
      heights.dispose();
      return t;
    },
  ];
}

interface PlanetBody {
  relief: number;
  height: string;
  surface: string;
  glow: string;
}

const mainH = /* glsl */ `
void main(){ vec3 p = normalize(vDir); gl_FragColor = vec4(height(p),0.0,0.0,1.0); }`;
const mainA = /* glsl */ `
uniform samplerCube uH;
void main(){ vec3 p = normalize(vDir); vec3 c; float gloss; surface(p, textureCube(uH,p).r, c, gloss);
  gl_FragColor = vec4(sqrt(clamp(c,0.0,1.0)), gloss); }`;
const mainN = (relief: number, size: number) => /* glsl */ `
uniform samplerCube uH;
void main(){ vec3 p = normalize(vDir); float h = textureCube(uH,p).r;
  vec3 t = normalize(abs(p.y)<0.9 ? cross(p,vec3(0,1,0)) : cross(p,vec3(1,0,0))), b = cross(p,t);
  const float e = ${(1.6 / size).toFixed(6)};
  float hx = textureCube(uH,p+t*e).r - textureCube(uH,p-t*e).r, hy = textureCube(uH,p+b*e).r - textureCube(uH,p-b*e).r;
  vec3 n = normalize(p - (t*hx + b*hy)/(2.0*e)*${relief.toFixed(4)});
  gl_FragColor = vec4(n*0.5+0.5, glow(p,h)); }`;

const KERNEL: PlanetBody = {
  relief: 0.075,
  // Water is flat at 0.055, so oceans get smooth normals without a separate mask.
  height: /* glsl */ `
float height(vec3 p){
  vec3 q = p*1.45 + vec3(3.1,1.7,8.2); vec3 w = fbm3(q*1.3,4);
  float h = fbm(q + w*0.95, 9)*1.75;
  h += smoothstep(0.03,0.2,h)*ridged(q*3.4 + w, 6)*0.34;
  return max(h, 0.055);
}`,
  surface: /* glsl */ `
void surface(vec3 p, float h, out vec3 c, out float gloss){
  float n = fbm(p*22.0,5), n2 = fbm(p*7.0+3.0,4);
  vec3 q = p*1.45 + vec3(3.1,1.7,8.2);
  float raw = fbm(q + fbm3(q*1.3,4)*0.95, 6)*1.75;
  float land = smoothstep(0.0552,0.062,h);
  c = mix(vec3(0.004,0.020,0.062), vec3(0.012,0.115,0.165), smoothstep(-0.16,0.056,raw + n*0.05))*(1.0+n2*0.5);
  float e = h - 0.055;
  vec3 low = mix(vec3(0.050,0.066,0.040), vec3(0.150,0.130,0.090), smoothstep(-0.12,0.18,n2 + n*0.3));
  vec3 g = mix(low, vec3(0.20,0.19,0.185), smoothstep(0.2,0.55,e + n*0.12));
  g = mix(g, vec3(0.74,0.80,0.86), smoothstep(0.52,0.66,e + n*0.14));
  c = mix(c, g, land);
  float ice = smoothstep(0.80,0.86,abs(p.y) + n2*0.22 + n*0.08);
  c = mix(c, vec3(0.70,0.79,0.86), ice);
  gloss = (1.0-land)*(1.0-ice);
}`,
  // Cities: dense near coasts, joined by thin arteries, absent on peaks and ice.
  glow: /* glsl */ `
float glow(vec3 p, float h){
  float e = h-0.055, land = smoothstep(0.001,0.007,e);
  float pop = smoothstep(0.0,0.22,fbm(p*4.2+11.0,4)+0.06)*land*(1.0-smoothstep(0.76,0.84,abs(p.y)))*(1.0-smoothstep(0.18,0.42,e));
  float coast = 1.0 - smoothstep(0.0,0.22,e);
  vec3 cl = cells(p*58.0), cs = cells(p*150.0);
  float town = smoothstep(0.42,0.05,cl.x)*step(0.35,cl.z), spark = smoothstep(0.36,0.08,cs.x)*step(0.38,cs.z);
  float road = smoothstep(0.035,0.0,abs(noise(p*13.0)))*smoothstep(0.4,0.1,cs.x);
  return clamp(pop*(0.35+0.85*coast)*(town*0.75 + spark*0.7*(0.25+town) + road*0.6),0.0,1.0);
}`,
};

const CRACKS = /* glsl */ `
float cracks(vec3 p){
  vec3 w = noise3(p*3.0)*0.55;
  float a = abs(noise(p*3.1+w)), b = abs(noise(p*7.4+w*2.0+4.0));
  float m = smoothstep(-0.12,0.16,fbm(p*1.7+9.0,3));
  return max(smoothstep(0.030,0.0,a), smoothstep(0.032,0.0,b)*0.75*smoothstep(0.16,0.02,a))*m;
}`;
const EMBER: PlanetBody = {
  relief: 0.085,
  height: /* glsl */ `
${CRACKS}
float crater(vec3 p, float s){ vec3 c = cells(p*s); float r = 0.18+0.24*c.z; float d = c.x/r;
  return c.z<0.42 ? (smoothstep(1.0,0.6,d)*-0.7 + exp(-pow((d-1.0)*5.0,2.0))*0.4)*r : 0.0; }
float height(vec3 p){
  vec3 q = p*1.7 + vec3(8.4,2.2,5.5); float w = fbm(q*1.6,4);
  float h = fbm(q + w*1.1, 9)*1.2 + ridged(q*2.1 + w*0.7, 6)*0.42;
  return h + crater(p,5.0)*0.55 + crater(p+3.0,11.0)*0.45 - cracks(p)*0.10;
}`,
  surface: /* glsl */ `
${CRACKS}
void surface(vec3 p, float h, out vec3 c, out float gloss){
  float n = fbm(p*18.0,5), n2 = fbm(p*4.0+5.0,5);
  float band = fbm(vec3(p.x*2.0,p.y*9.0,p.z*2.0)+n2,4);
  c = mix(vec3(0.150,0.046,0.018), vec3(0.42,0.175,0.066), smoothstep(-0.05,0.55,h+n*0.18));
  c = mix(c, vec3(0.56,0.33,0.17), smoothstep(0.02,0.36,band)*0.55);
  c = mix(c, vec3(0.040,0.026,0.024), smoothstep(0.06,0.34,n2 + n*0.2)*0.85);
  c *= 1.0 + n*0.7;
  c = mix(c, vec3(0.03,0.012,0.008), smoothstep(0.0,0.35,cracks(p)));
  gloss = 0.0;
}`,
  glow: /* glsl */ `
${CRACKS}
float glow(vec3 p, float h){ return clamp(cracks(p)*(0.75+fbm(p*18.0,5)*1.6),0.0,1.0); }`,
};

export const LAVA = /* glsl */ `
float lavaNet(vec3 p){ vec3 w = noise3(p*4.0)*0.6 + noise3(p*13.0)*0.09;
  float m = smoothstep(-0.10,0.24,fbm(p*2.3+3.0,3)); float a = abs(noise(p*3.7+w)), b = abs(noise(p*9.0+w*2.0));
  float river = smoothstep(0.004+0.040*m,0.0,a);
  return max(river, smoothstep(0.020,0.0,b)*0.6*m*smoothstep(0.20,0.03,a)); }`;
const RUIN: PlanetBody = {
  relief: 0.085,
  height: /* glsl */ `
${REGIONS}
${LAVA}
float height(vec3 p){
  vec3 r = regionAt(p); int id = int(r.x+0.5);
  float h;
  if(id==0) h = ridged(p*3.6+2.0,8)*0.62 + fbm(p*9.0,4)*0.1;
  else if(id==1) h = fbm(p*4.0+7.0,8)*0.55 + ridged(p*7.0,5)*0.16 - lavaNet(p)*0.12 + 0.1;
  else if(id==2){ vec3 c = cells(p*5.0+noise3(p*3.0)*0.5), d = cells(p*17.0); h = c.z*0.26*smoothstep(0.0,0.05,c.y-c.x) + d.z*0.075*smoothstep(0.0,0.10,d.y-d.x) + ridged(p*4.0,5)*0.12; }
  else if(id==3){ float s = (fbm(p*2.2+1.0,5)*0.9+0.3)*11.0 + ridged(p*7.0,4)*0.9; h = (floor(s)+smoothstep(0.45,1.0,fract(s)))/11.0 + fbm(p*20.0,5)*0.05; }
  else if(id==4){ vec3 c = cells(p*4.5+2.0); h = fbm(p*3.4+21.0,8)*0.36 + 0.12 + (c.z<0.4 ? smoothstep(1.0,0.72,c.x/0.3)*-0.22 : 0.0); }
  else h = max(fbm(p*3.1+31.0,8)*1.1 + ridged(p*6.0,4)*0.10 - 0.02, 0.03);
  float edge = smoothstep(0.0,0.10,r.y);
  return h*edge + (1.0-edge)*(0.14+fbm(p*12.0,5)*0.22) + exp(-r.y*r.y*420.0)*0.20 - smoothstep(0.026,0.0,r.y)*0.16;
}`,
  surface: /* glsl */ `
${REGIONS}
${LAVA}
void surface(vec3 p, float h, out vec3 c, out float gloss){
  vec3 r = regionAt(p); int id = int(r.x+0.5);
  float n = fbm(p*24.0,5), n2 = fbm(p*6.0+5.0,5); gloss = 0.0;
  if(id==0){
    c = mix(vec3(0.050,0.056,0.070), vec3(0.20,0.21,0.235), smoothstep(0.12,0.5,h+n*0.2));
    c = mix(c, vec3(0.52,0.57,0.65)*(1.0+n*0.5), smoothstep(0.30,0.62,h+n*0.35+n2*0.3));
  } else if(id==1){
    c = mix(vec3(0.020,0.017,0.018), vec3(0.090,0.066,0.056), smoothstep(-0.05,0.5,h+n*0.35))*(1.0+n2*0.9);
    c = mix(c, vec3(0.02,0.008,0.006), lavaNet(p));
  } else if(id==2){
    vec3 v = cells(p*5.0+noise3(p*3.0)*0.5), d = cells(p*17.0); float gap = max(smoothstep(0.05,0.0,v.y-v.x), smoothstep(0.09,0.0,d.y-d.x)*0.7);
    c = mix(vec3(0.030,0.048,0.054), vec3(0.120,0.165,0.170), d.z*0.6+v.z*0.4)*(1.0+n*0.8+n2*0.6);
    c = mix(c, vec3(0.115,0.060,0.034), smoothstep(0.05,0.34,n2+n*0.4)*0.55);
    c = mix(c, vec3(0.008,0.014,0.017), gap); gloss = (1.0-gap)*0.34*step(0.5,d.z)*(1.0-smoothstep(0.0,0.2,n2));
  } else if(id==3){
    float band = 0.5+0.5*sin(h*46.0 + n2*2.0), fine = 0.5+0.5*sin(h*150.0 + n*3.0);
    c = mix(vec3(0.155,0.078,0.040), vec3(0.42,0.285,0.155), smoothstep(-0.1,0.75,h+n*0.25));
    c = mix(c, vec3(0.25,0.115,0.058), band*0.55)*(0.80+0.28*fine)*(1.0+n*0.7);
  } else if(id==4){
    vec3 w = cells(p*4.5+2.0); float pit = step(w.z,0.4)*smoothstep(0.32,0.26,w.x);
    c = mix(vec3(0.105,0.046,0.034), vec3(0.250,0.130,0.085), smoothstep(-0.18,0.30,n2+n*0.5));
    c = mix(c, vec3(0.060,0.050,0.050), smoothstep(0.08,0.30,fbm(p*3.0+12.0,5)));
    c = mix(c, vec3(0.055,0.048,0.048), pit)*(1.0+n*0.8);
    vec3 g = abs(fract(p*22.0+n2*0.15)-0.5); float grid = smoothstep(0.045,0.0,min(g.x,min(g.y,g.z)));
    c = mix(c, vec3(0.10,0.09,0.085), grid*smoothstep(-0.02,0.12,fbm(p*5.0+2.0,3)+0.05)*0.7);
  } else {
    float land = smoothstep(0.031,0.05,h);
    c = mix(vec3(0.006,0.045,0.085), vec3(0.020,0.150,0.180), smoothstep(-0.2,0.2,n2+n*0.2));
    c = mix(c, mix(vec3(0.085,0.105,0.070), vec3(0.46,0.50,0.50), smoothstep(0.1,0.42,h+n*0.15)), land); gloss = 1.0-land;
  }
  // Fused rock along the seams.
  float s = smoothstep(0.10,0.0,r.y + n*0.05);
  c = mix(c, vec3(0.042,0.030,0.028)*(1.0+n), s); gloss *= 1.0-s;
}`,
  glow: /* glsl */ `
${REGIONS}
${LAVA}
float glow(vec3 p, float h){
  vec3 r = regionAt(p); int id = int(r.x+0.5);
  float n = fbm(p*24.0,5), g = 0.0;
  vec3 cs = cells(p*120.0), cl = cells(p*34.0);
  float spark = smoothstep(0.38,0.06,cs.x)*step(0.4,cs.z);
  if(id==0) g = spark*smoothstep(0.30,0.05,cl.x)*step(0.72,cl.z)*0.8;
  else if(id==1) g = lavaNet(p)*(0.8+n*1.5);
  else if(id==2){ vec3 v = cells(p*5.0+noise3(p*3.0)*0.5); g = smoothstep(0.020,0.0,v.y-v.x)*smoothstep(-0.05,0.15,noise(p*7.0))*(0.6+spark); }
  else if(id==4){ vec3 a = abs(fract(p*22.0+fbm(p*6.0+5.0,5)*0.15)-0.5); float grid = smoothstep(0.045,0.0,min(a.x,min(a.y,a.z)));
    g = smoothstep(-0.02,0.12,fbm(p*5.0+2.0,3)+0.05)*(grid*spark*0.95 + spark*smoothstep(0.45,0.1,cl.x)*0.6); }
  else if(id==5) g = smoothstep(0.031,0.05,h)*spark*smoothstep(0.4,0.1,cl.x)*step(0.5,cl.z)*0.8;
  return clamp(g,0.0,1.0)*smoothstep(0.0,0.10,r.y + n*0.05);
}`,
};

export const planets = { kernel: KERNEL, ember: EMBER, ruin: RUIN };

/** One map, four independent cloud decks: Kernel, Ember, Ruinworld, fine detail. */
export const cloudBody = /* glsl */ `
float deck(vec3 p, float s, float stretch, float cover){
  vec3 q = vec3(p.x, p.y*stretch, p.z)*s;
  vec3 w = fbm3(q,4), w2 = fbm3(q+w*1.8+3.0,4);
  return smoothstep(cover, cover+0.42, fbm(q + w*1.6 + w2*1.5, 8)*1.6 + 0.12);
}
void main(){ vec3 p = normalize(vDir);
  gl_FragColor = vec4(deck(p,1.9,1.9,0.10), deck(p+4.0,1.7,2.8,0.05), deck(p+9.0,2.1,1.7,0.22), fbm(p*20.0,5)+0.5); }`;

/** Nebula, unresolved stars and one Milky Way style band. Stored square-rooted to avoid banding. */
export const skyBody = /* glsl */ `
void main(){ vec3 p = normalize(vDir);
  vec3 pole = normalize(vec3(0.42,0.86,-0.28));
  float lat = dot(p,pole);
  vec3 w = fbm3(p*2.0,5);
  float band = exp(-pow((lat + w.x*0.16)*4.6,2.0));
  float core = band*pow(max(0.0,dot(p,normalize(vec3(-0.55,0.10,-0.82)))*0.5+0.5),3.0);
  float lanes = smoothstep(0.02,0.34,ridged(p*3.2+w*1.4,6)*0.75 - abs(lat)*1.6 + 0.05);
  vec3 c = vec3(0.0030,0.0036,0.0060);
  c += band*max(0.0,0.45+1.1*fbm(p*5.0+w*2.0,6))*vec3(0.0100,0.0105,0.0140);
  c += core*vec3(0.034,0.026,0.020)*(0.7+fbm(p*7.0+w,5)*1.4);
  c *= 1.0 - lanes*band*0.78;
  float teal = smoothstep(0.02,0.5,fbm(p*1.5+w*1.7+31.0,6)*1.3+0.06);
  float rust = smoothstep(0.06,0.55,fbm(p*1.3+w*1.9+57.0,6)*1.3+0.04);
  c += teal*teal*vec3(0.0015,0.0060,0.0090) + rust*rust*vec3(0.0080,0.0026,0.0022);
  // Dim unresolved stars, denser in the band.
  for(int i=0;i<3;i++){
    float s = 170.0 + float(i)*110.0; vec3 k = cells(p*s + float(i)*7.0);
    float keep = step(0.93 - band*0.42 - float(i)*0.03, k.z);
    c += keep*smoothstep(0.17,0.0,k.x)*(0.018+0.050*band)*mix(vec3(1.0,0.82,0.66),vec3(0.72,0.84,1.0),fract(k.z*91.0));
  }
  gl_FragColor = vec4(sqrt(clamp(c,0.0,1.0)),1.0); }`;
