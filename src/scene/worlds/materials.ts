import {
  AdditiveBlending,
  Color,
  DoubleSide,
  NormalBlending,
  ShaderMaterial,
  Vector3,
  type CubeTexture,
  type IUniform,
} from 'three';
import { BURST, NOISE, OUTPUT, REGIONS, ROTATE } from '../glsl';
import { U } from '../frame';
import { LAVA } from './bake';

const SURFACE_FRAG = /* glsl */ `
precision highp float; precision highp int;
uniform samplerCube uMapA, uMapB, uCloud;
uniform vec3 uSun, uGlow, uAir;
uniform float uP, uTime, uDive, uCloudAmt, uCloudSpeed, uFocus, uFocusAmt;
uniform vec4 uCloudMask;
varying vec3 vObj, vWorld; varying vec4 vRot; varying vec2 vKind; varying float vHeat, vContact;
${NOISE}
${REGIONS}
${ROTATE}
${LAVA}
vec3 lava(float t){ // black body-ish ramp, HDR
  return vec3(3.6,0.85,0.13)*smoothstep(0.0,0.55,t) + vec3(2.6,2.3,0.95)*smoothstep(0.5,1.0,t) + vec3(0.8,1.2,1.6)*smoothstep(0.85,1.25,t); }
void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 dir = normalize(vObj);
  vec3 col;
  if(vKind.x < 0.5){
    vec4 A = textureCube(uMapA, dir), B = textureCube(uMapB, dir);
    vec3 alb = A.rgb*A.rgb; float gloss = A.a, glow = B.a;
    vec3 n = normalize(B.xyz*2.0-1.0);
    #ifdef CLOSE_DETAIL
    if(uDive > 0.02){
      float land = 1.0 - gloss;
      #ifdef RUIN
      // Close to the ground the Forge recomputes its lava, so the flows stay sharp.
      if(regionAt(dir).x == 1.0) glow = mix(glow, lavaNet(dir)*(0.75+noise(dir*60.0)*0.8), uDive);
      #endif
      float d1 = noise(dir*130.0), d2 = noise(dir*310.0 + 5.0);
      vec3 g = vec3(noise(dir*170.0+3.0), noise(dir*170.0+19.0), noise(dir*170.0+37.0));
      alb *= 1.0 + (d1*0.35 + d2*0.40)*uDive*land;
      n = normalize(n + (g - dir*dot(g,dir))*0.42*uDive*land);
    }
    #endif
    vec3 N = qrot(vRot, n), S = qrot(vRot, dir);
    float ndl = dot(N,uSun), sdl = dot(S,uSun);
    float day = smoothstep(-0.06,0.16,sdl);
    vec3 warm = mix(vec3(1.0,0.42,0.18), vec3(1.0,0.965,0.91), smoothstep(-0.04,0.34,sdl));
    vec3 cdir = qrot(qaxis(vec3(0,1,0), uTime*uCloudSpeed), dir + 0.012*(uSun - S*sdl));
    float shade = 1.0 - 0.62*uCloudAmt*dot(textureCube(uCloud,cdir), uCloudMask);
    vec3 sun = warm*2.7*max(ndl,0.0)*day*shade;
    col = alb*(sun + vec3(0.010,0.013,0.020));
    // Sun glint on water and polished plates.
    vec3 H = normalize(uSun+V); float nh = max(dot(N,H),0.0);
    float fr = 0.03 + 0.97*pow(1.0-max(dot(V,H),0.0),5.0);
    col += gloss*warm*day*shade*max(ndl,0.0)*(pow(nh,260.0)*7.0 + pow(nh,34.0)*0.16)*(0.35+fr);
    float night = 1.0 - smoothstep(-0.10,0.14,sdl);
    #ifdef RUIN
      vec3 r = regionAt(dir); int id = int(r.x+0.5);
      vec3 rc = RCOL[id];
      vec3 g = id==1 ? lava(0.35+glow*0.55)*1.1 : id==2 ? vec3(0.15,1.5,1.35) : id==0 ? vec3(1.9,1.65,1.25) : id==5 ? vec3(0.8,1.5,2.1) : vec3(2.7,1.25,0.45);
      col += g*glow*(id==1 ? 0.9 : id==2 ? 0.35+0.65*night : (0.10+0.90*night));
      // Seams between regions: molten at first, then a thin ember line that never dies.
      float flick = 0.75 + 0.45*noise(dir*9.0 + vec3(0.0,uTime*0.10,0.0)) + 0.35*noise(dir*42.0);
      float cool = smoothstep(0.545,0.66,uP);
      float wide = mix(0.075,0.013,cool);
      float s = smoothstep(wide,0.0,r.y + noise(dir*30.0)*0.009);
      col = mix(col, lava(s*mix(1.15,0.62,cool)*flick), s*mix(1.0,0.86,cool));
      col += vec3(0.95,0.17,0.03)*exp(-r.y*mix(16.0,46.0,cool))*mix(0.9,0.10,cool);
      // Region facing the visitor, or under the pointer.
      float on = 1.0 - smoothstep(0.1,0.4,abs(r.x-uFocus));
      float rim = exp(-pow((r.y-0.020)*70.0,2.0));
      col += on*uFocusAmt*(rc*rim*1.15 + rc*alb*0.35*day);
      col *= 1.0 - (1.0-on)*uFocusAmt*0.22;
      // Joints between individual shards glow while they lock, then disappear.
      float joint = pow(clamp(1.0-vKind.y,0.0,1.0), 1.6)*(1.0-smoothstep(0.53,0.625,uP));
      col += lava(joint*0.70)*joint*0.55;
      float melted = smoothstep(0.62,0.20,noise(dir*8.0)*0.55 + noise(dir*21.0)*0.35 + 0.5 + (0.75-vHeat)*0.55);
      col = mix(col*(1.0-0.75*min(1.0,vHeat*1.4)), lava(0.16+0.42*melted)*0.5, melted*smoothstep(0.0,0.35,vHeat));
    #else
      col += uGlow*glow*mix(uGlow.b > 1.0 ? 0.0 : 0.12, 1.0, night);
      float joint = pow(clamp(1.0-vKind.y,0.0,1.0), 1.4);
      float n0 = noise(dir*11.0)*0.5+0.5;
      float vein = pow(joint,3.4)*smoothstep(0.10,0.70,n0+vHeat*0.30);
      col += lava(0.25+vein*0.45)*vein*vHeat*0.75;
      col = mix(col, lava(0.42+n0*0.62)*0.85, clamp(vContact*vContact*(0.4+n0*1.2),0.0,1.0));
      col *= 1.0 - 0.45*vHeat; // scorched
    #endif
    // Air in front of the ground, thicker toward the limb.
    float limb = pow(1.0 - max(dot(S,V),0.0), 3.2);
    col = mix(col, uAir*3.0*day*warm, limb*(0.48-0.30*uDive)*uCloudAmt);
  } else {
    vec3 fn = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if(dot(fn,V) < 0.0) fn = -fn;
    float r = length(vObj)/length(dir*1.0);
    float n1 = fbm(vObj*13.0,4), n2 = noise(vObj*34.0);
    fn = normalize(fn + vec3(n1,n2,-n1)*0.7);
    float strata = 0.5+0.5*sin(r*60.0 + n1*9.0);
    vec3 rock = mix(vec3(0.050,0.038,0.034), vec3(0.155,0.115,0.092), strata)*(1.0+n2);
    col = rock*(vec3(3.0,2.85,2.6)*max(dot(fn,uSun),0.0) + vec3(0.012,0.014,0.02));
    float depth = vKind.x > 1.5 ? 1.0 : smoothstep(1.0,0.72,vKind.y);
    float melt = depth*depth*smoothstep(-0.16,0.30,n1 + n2*0.25)*0.62 + depth*0.05;
    col += lava(clamp(melt,0.0,0.6))*vHeat*(vKind.x > 1.5 ? 0.42 : 0.55);
  }
  gl_FragColor = vec4(col,1.0);
  ${OUTPUT}
}`;

const COMMON_VERT = /* glsl */ `
attribute vec3 aCentre; attribute vec4 aRand; attribute vec2 aKind;
uniform float uP, uRadius; uniform vec3 uKernel, uEmber, uAxis;
varying vec3 vObj, vWorld; varying vec4 vRot; varying vec2 vKind; varying float vHeat, vContact;
${ROTATE}`;

const PLANET_VERT = /* glsl */ `
${COMMON_VERT}
${BURST}
uniform vec4 uSpin; uniform vec3 uPos, uOther; uniform float uOtherRadius;
void main(){
  vec3 o = position*uRadius;
  vec3 toOther = normalize(uOther - uPos);
  vec3 c = qrot(uSpin, aCentre), pr = qrot(uSpin, o);
  float near = distance(uPos + pr, uOther) - uOtherRadius;
  // Fractures race outward from the point of contact.
  float crack = smoothstep(0.0,0.7,(uP-0.292)/0.040*3.0 - near);
  float e = burstEase(uP, c, toOther);
  vec3 axis = normalize(aRand.zxy - 0.5 + 0.001);
  vec4 tumble = qaxis(axis, e*(1.2 + 4.2*aRand.y));
  float size = 1.0 - smoothstep(0.405 + 0.03*aRand.x, 0.462 + 0.03*aRand.x, uP);
  vec3 pivot = c*uRadius*0.86;
  vec3 w = uPos + pivot + qrot(tumble, pr - pivot)*size
         + c*crack*0.030*(0.4+aRand.x) + burstDir(c,aRand,toOther)*e*burstSpeed(aRand);
  vObj = position; vRot = qmul(tumble, uSpin);
  vKind = vec2(aKind.x, aKind.x > 0.5 ? length(position) : aKind.y);
  vHeat = crack*mix(1.0, 0.5, smoothstep(0.35,0.45,uP));
  vContact = smoothstep(0.30,-0.03,near)*smoothstep(0.272,0.306,uP)*(1.0-smoothstep(0.37,0.45,uP));
  vWorld = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
}`;

const RUIN_VERT = /* glsl */ `
${COMMON_VERT}
${REGIONS}
attribute vec3 aOrigin; uniform vec4 uRuinQ; uniform float uLift[6];
vec3 roty(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x); }
void main(){
  vec3 o = position*uRadius;
  float t0 = 0.418 + 0.034*aRand.x;
  float t = clamp((uP - t0)/(0.112 + 0.012*aRand.y), 0.0, 1.0);
  float e = t*t*t*(t*(t*6.0-15.0)+10.0);
  float size = smoothstep(0.412 + 0.03*aRand.z, 0.470 + 0.03*aRand.z, uP);
  float swirl = -2.3*(1.0-e);
  float ol = length(aOrigin);
  vec3 d = normalize(mix(aOrigin/ol, aCentre, e));
  vec3 centre = roty(d, swirl)*mix(ol, uRadius*0.86, e);
  vec4 tumble = qaxis(normalize(aRand.yzx - 0.5 + 0.001), (1.0-e)*(1.5 + 4.0*aRand.w));
  vec3 local = o - aCentre*uRadius*0.86;
  vec3 v = centre + roty(qrot(tumble, local), swirl)*size;
  float lift = 0.0;
  if(e > 0.999){
    vec3 r = regionAt(aCentre*0.0 + normalize(position));
    lift = uLift[int(r.x+0.5)]*smoothstep(0.02,0.10,r.y);
    v += normalize(position)*lift*0.035;
  }
  vObj = position;
  vRot = qmul(uRuinQ, qmul(qaxis(vec3(0,1,0), swirl), tumble));
  vKind = vec2(aKind.x, aKind.x > 0.5 ? length(position) : aKind.y);
  vHeat = aKind.x > 0.5 ? 0.62 : (1.0 - smoothstep(0.44,0.555,uP - 0.02*aRand.x))*0.6;
  vContact = 0.0;
  vWorld = qrot(uRuinQ, v); gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.0);
}`;

export interface SurfaceOptions {
  maps: [CubeTexture, CubeTexture];
  radius: number;
  glow: [number, number, number];
  air: string;
  cloud: [number, number, number, number];
  cloudSpeed: number;
  ruin?: boolean;
  closeDetail: boolean;
  extra?: Record<string, IUniform>;
}

export function surfaceMaterial(o: SurfaceOptions) {
  return new ShaderMaterial({
    defines: { ...(o.ruin ? { RUIN: 1 } : {}), ...(o.closeDetail ? { CLOSE_DETAIL: 1 } : {}) },
    uniforms: {
      ...U,
      uMapA: { value: o.maps[0] },
      uMapB: { value: o.maps[1] },
      uRadius: { value: o.radius },
      uGlow: { value: new Vector3(...o.glow) },
      uAir: { value: new Color(o.air) },
      uCloudMask: { value: o.cloud },
      uCloudAmt: { value: 1 },
      uCloudSpeed: { value: o.cloudSpeed },
      ...o.extra,
    },
    vertexShader: o.ruin ? RUIN_VERT : PLANET_VERT,
    fragmentShader: SURFACE_FRAG,
    side: DoubleSide,
  });
}

const SHELL_VERT = /* glsl */ `
varying vec3 vWorld; uniform vec3 uPos; uniform float uShell;
void main(){ vWorld = uPos + position*uShell; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.0); }`;

/** Moving cloud deck: two samples of the baked map drifting against each other, sunlit. */
export function cloudMaterial(o: {
  radius: number;
  mask: [number, number, number, number];
  tint: string;
  speed: number;
  dark: number;
  extra: Record<string, IUniform>;
}) {
  return new ShaderMaterial({
    uniforms: {
      ...U,
      uShell: { value: o.radius * 1.014 },
      uMask: { value: o.mask },
      uTint: { value: new Color(o.tint) },
      uSpeed: { value: o.speed },
      uDark: { value: o.dark },
      uAmt: { value: 1 },
      uSpin: { value: null },
      ...o.extra,
    },
    vertexShader: SHELL_VERT,
    fragmentShader: /* glsl */ `
precision highp float;
uniform samplerCube uCloud; uniform vec3 uSun, uPos, uTint; uniform vec4 uMask, uSpin; uniform float uTime, uSpeed, uAmt, uDark;
varying vec3 vWorld;
${ROTATE}
float dens(vec3 d){
  float a = dot(textureCube(uCloud, qrot(qaxis(vec3(0,1,0), uTime*uSpeed), d)), uMask);
  float b = textureCube(uCloud, qrot(qaxis(normalize(vec3(0.2,1,0.1)), -uTime*uSpeed*1.6), d)).a;
  return clamp(a*(0.62 + b*0.95) - 0.10, 0.0, 1.0);
}
void main(){
  vec3 N = normalize(vWorld-uPos), V = normalize(cameraPosition-vWorld);
  vec4 inv = vec4(-uSpin.xyz,uSpin.w);
  vec3 d = qrot(inv,N), s = qrot(inv,uSun);
  float a = dens(d);
  float sdl = dot(N,uSun);
  // Thickness difference toward the sun gives the deck visible relief.
  float relief = clamp(0.5 + (a - dens(normalize(d + s*0.016)))*2.6, 0.0, 1.4);
  float day = smoothstep(-0.10,0.22,sdl);
  vec3 warm = mix(vec3(1.0,0.36,0.14), vec3(1.0,0.97,0.93), smoothstep(-0.03,0.32,sdl));
  vec3 c = uTint*(warm*day*(0.55+max(sdl,0.0)*2.0)*0.62*mix(uDark,1.0,relief) + vec3(0.006,0.008,0.013));
  float edge = smoothstep(0.0,0.22,dot(N,V));
  gl_FragColor = vec4(c, a*0.95*uAmt*edge);
  ${OUTPUT}
}`,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  });
}

/** Analytic limb glow: integrates a thin shell of air along the view ray. */
export function atmosphereMaterial(o: {
  radius: number;
  colour: string;
  thickness: number;
  extra: Record<string, IUniform>;
}) {
  return new ShaderMaterial({
    uniforms: {
      ...U,
      uShell: { value: o.radius * (1 + o.thickness) },
      uR: { value: o.radius },
      uTint: { value: new Color(o.colour) },
      uAmt: { value: 1 },
      uRage: { value: 0 },
      ...o.extra,
    },
    vertexShader: SHELL_VERT,
    fragmentShader: /* glsl */ `
precision highp float;
uniform vec3 uSun, uPos, uTint; uniform float uR, uShell, uAmt, uRage; varying vec3 vWorld;
void main(){
  vec3 rd = normalize(vWorld-cameraPosition), oc = cameraPosition-uPos;
  float b = dot(oc,rd); vec3 close = oc - rd*b; float m = length(close);
  float alt = (m-uR)/(uShell-uR);
  vec3 n; float d;
  if(m > uR){ n = close/m; d = exp(-alt*5.2)*(1.0-smoothstep(0.55,1.0,alt)); }
  else { float h = sqrt(uR*uR-m*m); n = normalize(oc + rd*(-b-h)); d = pow(1.0-h/uR, 3.4); }
  float s = dot(n,uSun);
  float day = smoothstep(-0.20,0.42,s);
  vec3 dusk = mix(vec3(1.0,0.30,0.10), uTint, smoothstep(-0.18,0.30,s));
  float forward = 1.0 + 2.2*pow(max(dot(rd,uSun),0.0),6.0);
  vec3 c = mix(dusk, vec3(1.0,0.16,0.07), uRage*0.8)*d*day*forward*1.55*uAmt;
  c += vec3(1.0,0.12,0.05)*d*uRage*0.5*uAmt;
  gl_FragColor = vec4(c,1.0);
  ${OUTPUT}
}`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
}
