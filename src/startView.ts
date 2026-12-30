import type { PlainReason, View } from './store';

export interface StartInput {
  /** The ?view= parameter. */
  param: string | null;
  reducedMotion: boolean;
  webgl: boolean;
}

/** Which version a visitor gets first. An explicit choice wins, but nothing beats missing WebGL. */
export function startView(i: StartInput): { view: View; plainReason: PlainReason | null } {
  if (i.param === 'plain') return { view: 'plain', plainReason: 'chosen' };
  if (!i.webgl) return { view: 'plain', plainReason: 'no-webgl' };
  if (i.reducedMotion && i.param !== '3d') return { view: 'plain', plainReason: 'reduced-motion' };
  return { view: '3d', plainReason: null };
}

export function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
