export type TierName = 'high' | 'medium' | 'low';

export interface Tier {
  name: TierName;
  dpr: number;
  /** Cube face sizes for baked planet and sky textures. */
  planetFace: number;
  ruinFace: number;
  cloudFace: number;
  skyFace: number;
  shardDetail: number;
  ruinDetail: number;
  stars: number;
  galaxy: number;
  dust: number;
  rocks: number;
  post: boolean;
  msaa: number;
  /** Extra per-pixel terrain detail when the camera is close. */
  closeDetail: boolean;
}

export const TIERS: Record<TierName, Tier> = {
  high: {
    name: 'high',
    dpr: 1.75,
    planetFace: 1024,
    ruinFace: 1536,
    cloudFace: 1024,
    skyFace: 1536,
    shardDetail: 40,
    ruinDetail: 48,
    stars: 9000,
    galaxy: 26000,
    dust: 14000,
    rocks: 1800,
    post: true,
    msaa: 4,
    closeDetail: true,
  },
  medium: {
    name: 'medium',
    dpr: 1.25,
    planetFace: 768,
    ruinFace: 1024,
    cloudFace: 512,
    skyFace: 1024,
    shardDetail: 28,
    ruinDetail: 34,
    stars: 5000,
    galaxy: 12000,
    dust: 7000,
    rocks: 900,
    post: true,
    msaa: 0,
    closeDetail: true,
  },
  low: {
    name: 'low',
    dpr: 1.25,
    planetFace: 512,
    ruinFace: 640,
    cloudFace: 384,
    skyFace: 1024,
    shardDetail: 20,
    ruinDetail: 26,
    stars: 2200,
    galaxy: 5000,
    dust: 2600,
    rocks: 320,
    post: false,
    msaa: 0,
    closeDetail: false,
  },
};

export interface DeviceHints {
  gpu: string;
  cores: number;
  memory: number;
  coarsePointer: boolean;
  smallScreen: boolean;
}

/** Pure so it can be unit tested. Unknown hardware lands in the middle. */
export function pickTier(h: DeviceHints): TierName {
  const gpu = h.gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (h.coarsePointer || h.smallScreen) {
    return h.cores >= 8 && h.memory >= 8 && /adreno.*7[3-9]\d|adreno.*8\d\d|apple/.test(gpu)
      ? 'medium'
      : 'low';
  }
  if (h.cores <= 4 || h.memory <= 4) return 'low';
  if (/nvidia|geforce|rtx|radeon (rx|pro)|apple m\d/.test(gpu)) return 'high';
  return 'medium';
}

export function detectTier(gl: WebGLRenderingContext | WebGL2RenderingContext): TierName {
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  return pickTier({
    gpu,
    cores: navigator.hardwareConcurrency || 4,
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8,
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    smallScreen: Math.min(innerWidth, innerHeight) < 600,
  });
}
