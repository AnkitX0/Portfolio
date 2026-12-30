import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import { frame } from './frame';

/** Shows its children only while progress is inside [from, to). */
export function Stage({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = frame.p >= from && frame.p < to;
  });
  return <group ref={ref}>{children}</group>;
}
