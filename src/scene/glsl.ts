import { REGION_DIRS } from './worlds/motion';
import { regions } from '../content';
import { Color } from 'three';

const f = (n: number) => n.toFixed(5);
const vec = (v: { x: number; y: number; z: number }) => `vec3(${f(v.x)},${f(v.y)},${f(v.z)})`;

/** Integer hash: identical on every GPU, unlike sin-based hashes. */
export const HASH = /* glsl */ `
uvec3 pcg3(uvec3 v){
  v = v*1664525u + 1013904223u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  v ^= v >> 16u;
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
  return v;
}
vec3 hash3(vec3 p){ return vec3(pcg3(uvec3(ivec3(p) + 32768)))*(1.0/4294967295.0); }
`;

/**
 * Gradient noise read from a small volume that the GPU fills once at load (see bake.ts).
 * Computing it inline made Windows shader compilers take tens of seconds.
 */
export const NOISE = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
${HASH}
float noise(vec3 p){ return textureLod(uNoise, p*0.0625, 0.0).r; }
vec3 noise3(vec3 p){ return textureLod(uNoise, p*0.0625, 0.0).gba; }
const mat3 TURN = mat3(0.00,0.80,0.60, -0.80,0.36,-0.48, -0.60,-0.48,0.64);
float fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for(int i=0;i<oct;i++){ s += a*noise(p); p = TURN*p*2.03 + vec3(17.3,9.1,4.7); a *= 0.5; }
  return s;
}
/** Three independent fields at once, for domain warping. */
vec3 fbm3(vec3 p, int oct){
  float a = 0.5; vec3 s = vec3(0.0);
  for(int i=0;i<oct;i++){ s += a*noise3(p); p = TURN*p*2.03 + vec3(17.3,9.1,4.7); a *= 0.5; }
  return s;
}
float ridged(vec3 p, int oct){
  float a = 0.5, s = 0.0, w = 1.0;
  for(int i=0;i<oct;i++){
    float n = 1.0 - abs(noise(p))*1.9; n *= n; n *= w; w = clamp(n*1.7,0.0,1.0);
    s += a*n; p = TURN*p*2.07 + vec3(5.1,13.7,8.3); a *= 0.5;
  }
  return s;
}
`;

/** x: distance to nearest cell point, y: to the second, z: cell random. Bake-time only. */
export const CELLS = /* glsl */ `
vec3 cells(vec3 p){
  vec3 i = floor(p), w = p - i; float d1 = 9.0, d2 = 9.0, id = 0.0;
  for(int k=0;k<27;k++){
    vec3 o = vec3(float(k%3), float((k/3)%3), float(k/9)) - 1.0;
    vec3 h = hash3(i+o); vec3 r = o + h - w; float d = dot(r,r);
    if(d<d1){ d2 = d1; d1 = d; id = h.x; } else if(d<d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
`;

/** Mirrors regionWarp/regionAt in motion.ts. */
export const REGIONS = /* glsl */ `
const vec3 RDIR[6] = vec3[6](${REGION_DIRS.map(vec).join(',')});
const vec3 RCOL[6] = vec3[6](${regions
  .map((r) => {
    const c = new Color(r.accent);
    return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`;
  })
  .join(',')});
vec3 regionWarp(vec3 v){
  const float w = 0.085; const float u = 0.034;
  return normalize(vec3(
    v.x + w*sin(5.1*v.y+1.3) + w*sin(4.3*v.z+4.1) + u*sin(17.0*v.y+11.0*v.z),
    v.y + w*sin(4.7*v.z+2.2) + w*sin(5.7*v.x+0.4) + u*sin(16.0*v.z+13.0*v.x),
    v.z + w*sin(5.3*v.x+5.2) + w*sin(4.9*v.y+3.3) + u*sin(18.0*v.x+12.0*v.y)));
}
/** x: region index, y: distance to the seam, z: neighbouring region. */
vec3 regionAt(vec3 v){
  vec3 q = regionWarp(v); float b = -2.0, s = -2.0; float id = 0.0, id2 = 0.0;
  for(int i=0;i<6;i++){ float d = dot(q,RDIR[i]);
    if(d>b){ s=b; id2=id; b=d; id=float(i); } else if(d>s){ s=d; id2=float(i); } }
  return vec3(id, b-s, id2);
}
`;

export const ROTATE = /* glsl */ `
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz,v) + q.w*v); }
vec4 qaxis(vec3 a, float t){ return vec4(a*sin(t*0.5), cos(t*0.5)); }
vec4 qmul(vec4 a, vec4 b){ return vec4(a.w*b.xyz + b.w*a.xyz + cross(a.xyz,b.xyz), a.w*b.w - dot(a.xyz,b.xyz)); }
`;

/** Mirrors `burst` in motion.ts. */
export const BURST = /* glsl */ `
vec3 burstDir(vec3 c, vec4 r, vec3 toOther){
  vec3 d = normalize(c*0.9 - toOther*0.35 + vec3(r.x-0.5,(r.y-0.5)*0.7,r.z-0.5)*0.9);
  if(r.w > 0.86) d = normalize(d + vec3(0.0,0.0,1.3));
  return d;
}
float burstEase(float p, vec3 c, vec3 toOther){
  float t0 = 0.325 + 0.022*(1.0 - dot(c,toOther))*0.5;
  float t = clamp((p-t0)/(0.47-t0),0.0,1.0);
  return 1.0 - pow(1.0-t, 2.6);
}
float burstSpeed(vec4 r){ return 1.5 + 2.6*r.w*r.w + (r.w > 0.86 ? 3.2 : 0.0); }
`;

/**
 * End of every fragment shader. The clamp matters: one NaN or infinite pixel is spread over the
 * whole picture by bloom.
 */
export const OUTPUT = /* glsl */ `
gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 64.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
