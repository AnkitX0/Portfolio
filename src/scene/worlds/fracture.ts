import {
  BufferAttribute,
  BufferGeometry,
  IcosahedronGeometry,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import { onSphere, seeded } from '../random';

export interface Shard {
  centre: Vector3;
  rand: [number, number, number, number];
}

export interface Fractured {
  geometry: BufferGeometry;
  shards: Shard[];
  /** Shard index of every vertex. */
  shardOf: Uint16Array;
  /** Index count of the outer crust alone; the rest is hidden until the planet cracks. */
  crustCount: number;
}

const cache = new Map<number, { pos: Float32Array; tri: Uint32Array; count: number }>();

/** Icosphere with shared vertices, so shards can be cut along its edges. */
function indexedSphere(detail: number) {
  const hit = cache.get(detail);
  if (hit) return hit;
  const g = new IcosahedronGeometry(1, detail);
  const src = g.getAttribute('position').array as Float32Array;
  const n = src.length / 3;
  const ids = new Map<number, number>();
  const tri = new Uint32Array(n);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = src[i * 3];
    const y = src[i * 3 + 1];
    const z = src[i * 3 + 2];
    const key =
      (Math.round((x + 1) * 40000) * 81001 + Math.round((y + 1) * 40000)) * 81001 +
      Math.round((z + 1) * 40000);
    let id = ids.get(key);
    if (id === undefined) {
      id = out.length / 3;
      ids.set(key, id);
      out.push(x, y, z);
    }
    tri[i] = id;
  }
  g.dispose();
  const made = { pos: new Float32Array(out), tri, count: out.length / 3 };
  cache.set(detail, made);
  return made;
}

const wob = (x: number, y: number, z: number) =>
  Math.sin(9.1 * x + 3.7 * z) * 0.5 +
  Math.sin(13.3 * y - 6.1 * x) * 0.3 +
  Math.sin(23 * z + 7 * y) * 0.2;

/**
 * Splits a unit sphere into irregular Voronoi shards with thickness.
 * Runs once at load from a fixed seed; all movement happens in the vertex shader.
 */
export function fracture(count: number, detail: number, seed: number): Fractured {
  const rnd = seeded(seed);
  const sphere = indexedSphere(detail);

  // Best-candidate sampling: irregular but without slivers.
  const seeds: Vector3[] = [];
  for (let i = 0; i < count; i++) {
    let best: Vector3 | null = null;
    let bestD = -1;
    for (let k = 0; k < 5; k++) {
      const c = new Vector3(...onSphere(rnd));
      let d = 4;
      for (const s of seeds) d = Math.min(d, c.distanceToSquared(s));
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    seeds.push(best!);
  }

  const { tri } = sphere;
  const triCount = tri.length / 3;
  const pos = sphere.pos.slice();
  const warped = new Float32Array(pos.length);
  for (let i = 0; i < sphere.count; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    warped[i * 3] = x + 0.05 * wob(x, y, z);
    warped[i * 3 + 1] = y + 0.05 * wob(y, z, x);
    warped[i * 3 + 2] = z + 0.05 * wob(z, x, y);
  }

  const owner = new Uint16Array(triCount);
  for (let t = 0; t < triCount; t++) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k] * 3;
      x += warped[v];
      y += warped[v + 1];
      z += warped[v + 2];
    }
    let best = -9;
    for (let s = 0; s < count; s++) {
      const d = x * seeds[s].x + y * seeds[s].y + z * seeds[s].z;
      if (d > best) {
        best = d;
        owner[t] = s;
      }
    }
  }

  // Snap border vertices onto the true cell boundary so edges are clean, not saw-toothed.
  const first = new Int32Array(sphere.count).fill(-1);
  const other = new Int32Array(sphere.count).fill(-1);
  for (let i = 0; i < tri.length; i++) {
    const v = tri[i];
    const o = owner[(i / 3) | 0];
    if (first[v] < 0) first[v] = o;
    else if (first[v] !== o && other[v] < 0) other[v] = o;
  }
  const n = new Vector3();
  const ring = new Uint8Array(sphere.count).fill(3);
  for (let v = 0; v < sphere.count; v++) {
    if (other[v] < 0) continue;
    ring[v] = 0;
    n.subVectors(seeds[first[v]], seeds[other[v]]).normalize();
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const z = pos[v * 3 + 2];
    const d = (warped[v * 3] * n.x + warped[v * 3 + 1] * n.y + warped[v * 3 + 2] * n.z) * 0.85;
    const p = new Vector3(x - n.x * d, y - n.y * d, z - n.z * d).normalize();
    pos[v * 3] = p.x;
    pos[v * 3 + 1] = p.y;
    pos[v * 3 + 2] = p.z;
  }
  for (let pass = 1; pass < 3; pass++) {
    for (let t = 0; t < triCount; t++) {
      const a = tri[t * 3];
      const b = tri[t * 3 + 1];
      const c = tri[t * 3 + 2];
      const m = Math.min(ring[a], ring[b], ring[c]) + 1;
      if (m !== pass) continue;
      if (ring[a] > m) ring[a] = m;
      if (ring[b] > m) ring[b] = m;
      if (ring[c] > m) ring[c] = m;
    }
  }

  const sums = seeds.map(() => new Vector3());
  for (let t = 0; t < triCount; t++) {
    const s = sums[owner[t]];
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k] * 3;
      s.x += pos[v];
      s.y += pos[v + 1];
      s.z += pos[v + 2];
    }
  }
  const shards: Shard[] = sums.map((s) => ({
    centre: s.normalize(),
    rand: [rnd(), rnd(), rnd(), rnd()],
  }));

  const P: number[] = [];
  const C: number[] = [];
  const Q: number[] = [];
  const K: number[] = [];
  const S: number[] = [];
  const crust: number[] = [];
  const inside: number[] = [];
  const add = (v: number, s: number, radius: number, kind: number, edge: number) => {
    const sh = shards[s];
    P.push(pos[v * 3] * radius, pos[v * 3 + 1] * radius, pos[v * 3 + 2] * radius);
    C.push(sh.centre.x, sh.centre.y, sh.centre.z);
    Q.push(...sh.rand);
    K.push(kind, edge);
    S.push(s);
    return P.length / 3 - 1;
  };
  const innerRadius = (v: number, s: number) => {
    const x = pos[v * 3];
    const y = pos[v * 3 + 1];
    const z = pos[v * 3 + 2];
    return 0.7 + shards[s].rand[0] * 0.1 + 0.05 * wob(x * 2.1, y * 2.1, z * 2.1);
  };

  const topIds = new Map<number, number>();
  const botIds = new Map<number, number>();
  const edges = new Map<number, [number, number, number]>();
  for (let t = 0; t < triCount; t++) {
    const s = owner[t];
    const ids: number[] = [];
    const low: number[] = [];
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k];
      const key = s * sphere.count + v;
      let a = topIds.get(key);
      if (a === undefined) {
        a = add(v, s, 1, 0, ring[v] / 3);
        topIds.set(key, a);
      }
      let b = botIds.get(key);
      if (b === undefined) {
        b = add(v, s, innerRadius(v, s), 2, ring[v] / 3);
        botIds.set(key, b);
      }
      ids.push(a);
      low.push(b);
      const w = tri[t * 3 + ((k + 1) % 3)];
      // An edge seen from both sides by the same shard is interior and cancels out.
      const back = (s * sphere.count + w) * sphere.count + v;
      if (edges.has(back)) edges.delete(back);
      else edges.set((s * sphere.count + v) * sphere.count + w, [s, v, w]);
    }
    crust.push(ids[0], ids[1], ids[2]);
    inside.push(low[2], low[1], low[0]);
  }
  for (const [s, v, w] of edges.values()) {
    const steps = 3;
    let pa = add(v, s, 1, 1, 0);
    let pb = add(w, s, 1, 1, 0);
    const ra = innerRadius(v, s);
    const rb = innerRadius(w, s);
    for (let k = 1; k <= steps; k++) {
      const f = k / steps;
      const a = add(v, s, 1 + (ra - 1) * f, 1, 0);
      const b = add(w, s, 1 + (rb - 1) * f, 1, 0);
      inside.push(pa, a, pb, pb, a, b);
      pa = a;
      pb = b;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  geometry.setAttribute('aCentre', new BufferAttribute(new Float32Array(C), 3));
  geometry.setAttribute('aRand', new BufferAttribute(new Float32Array(Q), 4));
  geometry.setAttribute('aKind', new BufferAttribute(new Float32Array(K), 2));
  geometry.setIndex(new BufferAttribute(new Uint32Array(crust.concat(inside)), 1));
  geometry.boundingSphere = new Sphere(new Vector3(), 1e4);
  return { geometry, shards, shardOf: new Uint16Array(S), crustCount: crust.length };
}

/**
 * Gives every Ruinworld shard a starting point: the resting place of a real piece of Kernel or
 * Ember, chosen so paths cross as little as possible.
 */
export function assignOrigins(ruin: Fractured, wreckage: Vector3[], orientation: Quaternion) {
  const inv = orientation.clone().invert();
  const free = wreckage.map((w) => {
    const v = w.clone().applyQuaternion(inv);
    const len = Math.min(4.6, Math.max(2.2, v.length()));
    return v.normalize().multiplyScalar(len);
  });
  const origins = ruin.shards.map(({ centre }) => {
    let best = 0;
    let bestD = -9;
    free.forEach((f, i) => {
      const d = centre.dot(f) / f.length();
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    });
    return free.splice(best, 1)[0] ?? centre.clone().multiplyScalar(3);
  });
  const { geometry, shardOf } = ruin;
  const out = new Float32Array(shardOf.length * 3);
  shardOf.forEach((s, v) => origins[s].toArray(out, v * 3));
  geometry.setAttribute('aOrigin', new BufferAttribute(out, 3));
}
