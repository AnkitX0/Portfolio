import { create } from 'zustand';
import { regions, type RegionId } from './content';
import type { SceneId } from './scroll/timeline';

export type View = '3d' | 'plain';
export type PlainReason = 'reduced-motion' | 'no-webgl' | 'context-lost' | 'chosen';

interface State {
  view: View;
  plainReason: PlainReason | null;
  /** The 3D scene has baked its textures and drawn a frame. */
  ready: boolean;
  scene: SceneId;
  /** Region facing the camera while exploring, or -1. */
  focus: number;
  hover: number;
  open: RegionId | null;
  visited: RegionId[];
  menu: boolean;
  sound: boolean;
  skill: string | null;
  set: (s: Partial<Omit<State, 'set' | 'openRegion'>>) => void;
  openRegion: (id: RegionId | null) => void;
}

export const useStore = create<State>((set) => ({
  view: 'plain',
  plainReason: null,
  ready: false,
  scene: 'cover',
  focus: -1,
  hover: -1,
  open: null,
  visited: [],
  menu: false,
  sound: false,
  skill: null,
  set: (s) => set(s),
  openRegion: (id) =>
    set((s) => ({
      open: id,
      skill: null,
      hover: -1,
      visited: id && !s.visited.includes(id) ? [...s.visited, id] : s.visited,
    })),
}));

export const allVisited = (visited: RegionId[]) => visited.length === regions.length;

/**
 * Values read every frame. They live outside React on purpose so scrolling and mouse movement
 * never cause a re-render.
 */
export const live = {
  /** Raw scroll progress. */
  target: 0,
  /** Lightly smoothed progress; everything in the collision is a function of this. */
  progress: 0,
  /** While a panel is open, the scene can sit at another progress without moving the page. */
  override: null as number | null,
  /** 0 orbit view, 1 fully dived to the open region. */
  dive: 0,
  diveIndex: 0,
  pointer: { x: 0, y: 0, active: false },
  spin: { yaw: 0, pitch: 0, vyaw: 0, vpitch: 0, dragging: false },
  lastInput: 0,
  /** Freezes ambient clocks so two screenshots of one progress value can be compared. */
  freeze: false,
};
