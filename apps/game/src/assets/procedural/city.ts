// The city block around the shop (procedural): roads, lots, trees and cars. Ported from the
// prototype's buildCity and mergeStatic. Final GDD §6.1: shop on a street corner, roads in front
// (+Z) and right (+X), buildings, parks and cottages behind and left, only low items across the street.
// Static pieces are merged per material and do not cast shadows (GDD §9.3).
import * as THREE from 'three';
import { createRng } from '@afecto/core';
import type { AssetBuilder, BuiltAsset } from '../types';
import type { ToonKit } from '../../world/materials';
import { P, WORLD } from '../../world/config';

export interface CityOpts {
  kit: ToonKit;
  /** Grid size of the shop the city surrounds. */
  n: number;
  /** World x of the door cell, where the crosswalk is drawn. */
  doorX: number;
}

/** Merges every mesh under a group into one mesh per material (positions and normals only). */
function mergeStatic(grp: THREE.Group): void {
  grp.updateMatrixWorld(true);
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const inv = new THREE.Matrix4().copy(grp.matrixWorld).invert();
  grp.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = o.geometry as THREE.BufferGeometry;
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const list = byMaterial.get(o.material as THREE.Material) ?? [];
    list.push(g);
    byMaterial.set(o.material as THREE.Material, list);
  });
  while (grp.children.length) grp.remove(grp.children[0]!);
  byMaterial.forEach((geos, mat) => {
    const count = geos.reduce((a, g) => a + g.attributes['position']!.count, 0);
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    let off = 0;
    geos.forEach((g) => {
      pos.set(g.attributes['position']!.array, off * 3);
      nor.set(g.attributes['normal']!.array, off * 3);
      off += g.attributes['position']!.count;
      g.dispose();
    });
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const m = new THREE.Mesh(mg, mat);
    m.userData['merged'] = true;
    grp.add(m);
  });
}

/** Anchors: `car0`, `car1`, ... with `userData.dir` (+1 or -1 along x) and `userData.speed` (units/s). */
export const cityBuilder: AssetBuilder<CityOpts> = {
  build(_scene, { kit, n, doorX }): BuiltAsset {
    const { B, C, Sp, mk, geo } = kit;
    const h = n / 2;
    const D = WORLD.backDepth;
    const root = new THREE.Group();
    const gy = -0.3;
    const xl = -h - 0.18;
    const zb = -h - D - 0.18;
    const fx = h + 0.18;
    const fz = h + 0.18;
    const R = createRng(WORLD.citySeedBase + n);
    const choose = <T>(list: readonly T[]): T => list[Math.floor(R() * list.length)]!;

    /** A city mesh: cheap, never casts or receives shadows. */
    const cm = (
      g: THREE.BufferGeometry,
      col: number,
      x: number,
      y: number,
      z: number,
      ol = false,
    ): THREE.Mesh => {
      const m = mk(g, col, x, y, z, ol);
      m.castShadow = false;
      m.receiveShadow = false;
      return m;
    };

    root.add(cm(B(60, 0.1, 60), 0xc5d9a8, 0, gy - 0.05, 0));
    root.add(
      cm(B(fx - xl + 2.2, 0.02, fz - zb + 2.2), 0xe8dccb, (xl + fx) / 2, gy + 0.01, (zb + fz) / 2),
    );
    const sw = 1.1;
    const rw = 2.2;
    // roads in front (+z) and right (+x), with dashes and a crosswalk
    root.add(cm(B(60, 0.04, rw), 0x6e5b4e, 0, gy + 0.02, fz + sw + rw / 2));
    root.add(cm(B(rw, 0.04, 60), 0x6e5b4e, fx + sw + rw / 2, gy + 0.02, 0));
    for (let x = -26; x < 26; x += 1.1)
      if (Math.abs(x - (fx + sw + rw / 2)) > rw / 2 + 0.3)
        root.add(cm(B(0.5, 0.01, 0.07), P.cream, x, gy + 0.045, fz + sw + rw / 2));
    for (let z = -26; z < 26; z += 1.1)
      if (Math.abs(z - (fz + sw + rw / 2)) > rw / 2 + 0.3)
        root.add(cm(B(0.07, 0.01, 0.5), P.cream, fx + sw + rw / 2, gy + 0.045, z));
    for (let k = 0; k < 6; k++)
      root.add(
        cm(B(0.16, 0.01, 0.9), P.ivory, doorX - 0.8 + k * 0.32, gy + 0.045, fz + sw + rw / 2),
      );
    // curbs
    root.add(cm(B(60, 0.08, 0.08), P.ivory, 0, gy + 0.04, fz + sw));
    root.add(cm(B(0.08, 0.08, 60), P.ivory, fx + sw, gy + 0.04, 0));

    const lamp = (x: number, z: number): void => {
      root.add(cm(C(0.035, 0.035, 1.7, 6), P.ink, x, gy + 0.85, z));
      root.add(cm(B(0.22, 0.12, 0.22), P.ink, x, gy + 1.72, z));
      root.add(cm(B(0.16, 0.06, 0.16), 0xfff1b8, x, gy + 1.63, z));
    };
    const tree = (x: number, z: number, scale = 1): void => {
      const s = scale * (0.8 + R() * 0.45);
      const k = R();
      root.add(cm(C(0.05 * s, 0.07 * s, 0.6 * s, 6), P.dwood, x, gy + 0.3 * s, z));
      if (k < 0.3) {
        root.add(
          cm(
            geo('pine', () => new THREE.ConeGeometry(0.36, 1, 7)),
            0x4f7a5a,
            x,
            gy + (0.6 + 0.5) * s,
            z,
            true,
          ),
        );
      } else {
        const t = cm(
          geo('tdod', () => new THREE.DodecahedronGeometry(0.42)),
          choose([P.sage, P.lsage, 0x9bbf7a]),
          x,
          gy + 0.85 * s,
          z,
          true,
        );
        t.scale.setScalar(s);
        root.add(t);
      }
    };
    const bush = (x: number, z: number): void => {
      root.add(
        cm(
          geo('bush', () => new THREE.DodecahedronGeometry(0.18)),
          choose([P.sage, 0x9bbf7a]),
          x,
          gy + 0.12,
          z,
          true,
        ),
      );
      if (R() < 0.6)
        root.add(
          cm(
            Sp(0.05, 6, 5),
            choose([0xf2a3b1, P.gold, P.ivory, P.terra]),
            x + 0.08,
            gy + 0.25,
            z + 0.06,
          ),
        );
    };
    const bench = (x: number, z: number, ry: number): void => {
      const g = new THREE.Group();
      g.add(cm(B(0.7, 0.05, 0.22), P.wood, 0, 0.3, 0, true));
      g.add(cm(B(0.7, 0.18, 0.04), P.wood, 0, 0.45, -0.1, true));
      [-0.28, 0.28].forEach((a) => g.add(cm(B(0.04, 0.3, 0.2), P.ink, a, 0.15, 0)));
      g.position.set(x, gy, z);
      g.rotation.y = ry;
      root.add(g);
    };

    const COLS = [0xe9d7bc, 0xd9c09e, 0xc9a27e, 0xb8704f, 0x86b08c, 0xf3e3c7, 0xa7c4b0, 0xe8b79a];
    const bld = (
      x: number,
      z: number,
      w: number,
      d: number,
      hh: number,
      col: number,
      face: 'x' | 'z',
    ): void => {
      root.add(cm(B(w, hh, d), col, x, gy + hh / 2, z, true));
      root.add(cm(B(w + 0.08, 0.12, d + 0.08), P.ink, x, gy + hh + 0.06, z));
      const rows = Math.floor((hh - 0.7) / 0.62);
      for (let r = 0; r < rows; r++) {
        const y = gy + 0.9 + r * 0.62;
        if (face === 'z') {
          const k = Math.max(1, Math.floor(w / 0.6));
          for (let c = 0; c < k; c++)
            root.add(
              cm(
                B(0.26, 0.3, 0.02),
                R() < 0.35 ? 0xffe7a8 : 0x5e7480,
                x - w / 2 + ((c + 0.5) * w) / k,
                y,
                z + d / 2 + 0.011,
              ),
            );
        } else {
          const k = Math.max(1, Math.floor(d / 0.6));
          for (let c = 0; c < k; c++)
            root.add(
              cm(
                B(0.02, 0.3, 0.26),
                R() < 0.35 ? 0xffe7a8 : 0x5e7480,
                x + w / 2 + 0.011,
                y,
                z - d / 2 + ((c + 0.5) * d) / k,
              ),
            );
        }
      }
      if (R() < 0.6) {
        root.add(
          face === 'z'
            ? cm(
                B(Math.min(w - 0.2, 1.1), 0.08, 0.45),
                choose([P.terra, P.sage, P.gold]),
                x,
                gy + 0.95,
                z + d / 2 + 0.22,
                true,
              )
            : cm(
                B(0.45, 0.08, Math.min(d - 0.2, 1.1)),
                choose([P.terra, P.sage, P.gold]),
                x + w / 2 + 0.22,
                gy + 0.95,
                z,
                true,
              ),
        );
      }
    };
    const lot = (
      x: number,
      z: number,
      w: number,
      d: number,
      face: 'x' | 'z',
      kind: string,
    ): void => {
      if (kind === 'park') {
        root.add(cm(B(w, 0.05, d), 0xa9c98a, x, gy + 0.03, z));
        const trees = 1 + Math.floor(R() * 3);
        for (let i = 0; i < trees; i++)
          tree(x + (R() - 0.5) * (w - 0.6), z + (R() - 0.5) * (d - 0.6), 1.1);
        for (let i = 0; i < 4; i++) bush(x + (R() - 0.5) * (w - 0.3), z + (R() - 0.5) * (d - 0.3));
        if (R() < 0.5) {
          const pond = cm(
            C(0.42, 0.42, 0.03, 14),
            0x9cccd6,
            x + (R() - 0.5) * 0.4,
            gy + 0.06,
            z + (R() - 0.5) * 0.4,
          );
          pond.scale.set(1.3, 1, 0.8);
          root.add(pond);
        } else bench(x, z + (face === 'z' ? d / 2 - 0.25 : 0), face === 'z' ? 0 : Math.PI / 2);
      } else if (kind === 'house') {
        const hh = 1.1 + R() * 0.5;
        const col = choose([0xf3e3c7, 0xe9d7bc, 0xe8b79a, 0xa7c4b0]);
        root.add(cm(B(w - 0.5, hh, d - 0.5), col, x, gy + hh / 2, z, true));
        const roof = cm(
          geo('roof', () => new THREE.ConeGeometry(0.75, 0.6, 4)),
          choose([P.terra, 0x8e4f2c, P.dwood]),
          x,
          gy + hh + 0.3,
          z,
          true,
        );
        roof.rotation.y = Math.PI / 4;
        roof.scale.set((w - 0.3) / 1.06, 1, (d - 0.3) / 1.06);
        root.add(roof);
        if (face === 'z') {
          root.add(cm(B(0.24, 0.42, 0.02), P.dwood, x, gy + 0.21, z + (d - 0.5) / 2 + 0.011));
          root.add(
            cm(B(0.24, 0.22, 0.02), 0xffe7a8, x - 0.35, gy + 0.7, z + (d - 0.5) / 2 + 0.011),
          );
        } else {
          root.add(cm(B(0.02, 0.42, 0.24), P.dwood, x + (w - 0.5) / 2 + 0.011, gy + 0.21, z));
          root.add(
            cm(B(0.02, 0.22, 0.24), 0xffe7a8, x + (w - 0.5) / 2 + 0.011, gy + 0.7, z - 0.35),
          );
        }
        bush(
          x + (face === 'z' ? w / 2 - 0.2 : w / 2 - 0.12),
          z + (face === 'z' ? d / 2 - 0.12 : d / 2 - 0.2),
        );
      } else {
        const hh = 2.4 + R() * 2.2;
        bld(x, z, w, d, hh, choose(COLS), face);
      }
    };

    const PAT = ['park', 'bld', 'house', 'bld', 'park', 'house', 'bld', 'park'];
    let ki = n;
    const kindAt = (): string => PAT[ki++ % PAT.length]!;
    lamp(xl - 0.75, fz + sw - 0.2);
    lamp(fx + sw - 0.2, zb - 0.4);
    tree(fx + 0.65, fz + 0.65);
    tree(xl - 0.8, fz + 0.6, 0.9);
    // buildings behind and to the left (they frame the shop and never cover it)
    let x = xl - 7;
    while (x < fx + sw + rw + 4) {
      const w = 1.5 + R() * 1.1;
      lot(x + w / 2, zb - 1.5, w, 1.8, 'z', kindAt());
      x += w + 0.12;
    }
    let z = zb - 0.3;
    while (z < fz + sw + rw + 5) {
      const d = 1.5 + R() * 1.1;
      lot(xl - 1.5, z + d / 2, 1.8, d, 'x', kindAt());
      z += d + 0.12;
    }
    // across the streets: low planters, benches and trees only, so the shop stays in view
    const fz2 = fz + sw + rw;
    const fx2 = fx + sw + rw;
    root.add(cm(B(0.08, 0.08, 60), P.ivory, fx2, gy + 0.04, 0));
    root.add(cm(B(60, 0.08, 0.08), P.ivory, 0, gy + 0.04, fz2));
    for (let xx = xl - 5; xx < fx2 + 6; xx += 1.6 + R() * 1.4) {
      tree(xx, fz2 + 0.7 + R() * 0.8, 0.95);
      bush(xx + 0.7, fz2 + 0.35);
    }
    for (let zz = zb - 5; zz < fz2; zz += 1.6 + R() * 1.4) {
      tree(fx2 + 0.7 + R() * 0.8, zz, 0.95);
      bush(fx2 + 0.35, zz + 0.7);
    }
    bush(xl - 0.45, fz - 0.3);
    bush(xl - 0.45, fz - 0.9);
    bush(fx + 0.45, zb + 0.4);

    mergeStatic(root);

    // cars that drive along the front road (added after the merge so they can move)
    const anchors: Record<string, THREE.Object3D> = {};
    const car = (col: number, lane: number, dir: number, off: number): void => {
      const g = new THREE.Group();
      g.add(cm(B(0.9, 0.26, 0.46), col, 0, 0.2, 0, true));
      g.add(cm(B(0.5, 0.2, 0.42), 0xcfe8ec, -0.05, 0.42, 0, true));
      [
        [-0.28, 0.2],
        [0.28, 0.2],
        [-0.28, -0.2],
        [0.28, -0.2],
      ].forEach(([a, b]) => {
        const w = cm(C(0.09, 0.09, 0.06, 8), P.ink, a!, 0.09, b!);
        w.rotation.x = Math.PI / 2;
        g.add(w);
      });
      g.position.set(off, gy + 0.04, fz + sw + rw / 2 + lane);
      if (dir < 0) g.rotation.y = Math.PI;
      g.userData['dir'] = dir;
      g.userData['speed'] = 1.1 + R() * 0.6;
      root.add(g);
      anchors[`car${Object.keys(anchors).length}`] = g;
    };
    car(P.terra, 0.5, -1, 2);
    car(0xe6b85c, -0.5, 1, -6);
    car(0x86a9c9, 0.5, -1, -12);
    return { root, anchors, animations: [] };
  },
};
