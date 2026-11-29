// Shop furniture (procedural), pivot at the base centre of a 1x1 tile. Ported from the prototype's
// BUILD table. Final GDD §6.4 and §9.2. An authored .glb replaces a piece by exposing the same anchors.
import * as THREE from 'three';
import type { ItemId } from '@afecto/data';
import type { AssetBuilder, BuiltAsset } from '../types';
import type { ToonKit } from '../../world/materials';
import { P, WOOD } from '../../world/config';

/**
 * Anchors: for each seat k, `seat{k}` (position on the floor plane, rotation.y = facing,
 * `userData.height` = seat height) and `cup{k}` (where a used cup sits).
 */
export const furnitureBuilder: AssetBuilder<{ kit: ToonKit; kind: ItemId }> = {
  build(_scene, { kit, kind }): BuiltAsset {
    const { B, C, Sp, mk, M, MB, geo, blob } = kit;
    const g = new THREE.Group();
    const anchors: Record<string, THREE.Object3D> = {};
    const seat = (
      k: number,
      x: number,
      z: number,
      ry: number,
      h: number,
      cup: [number, number, number],
    ): void => {
      const s = new THREE.Object3D();
      s.position.set(x, 0, z);
      s.rotation.y = ry;
      s.userData['height'] = h;
      const c = new THREE.Object3D();
      c.position.set(...cup);
      g.add(s, c);
      anchors[`seat${k}`] = s;
      anchors[`cup${k}`] = c;
    };

    const chair = (x: number, z: number, ry: number, col: number): void => {
      const c = new THREE.Group();
      c.position.set(x, 0, z);
      c.rotation.y = ry;
      [
        [-0.12, -0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [0.12, 0.12],
      ].forEach(([a, b]) => c.add(mk(B(0.04, 0.42, 0.04), 0x8e6a45, a!, 0.21, b!)));
      c.add(mk(B(0.32, 0.05, 0.32), col, 0, 0.44, 0, true));
      [-0.12, 0.12].forEach((a) => c.add(mk(B(0.04, 0.38, 0.04), col, a, 0.65, -0.14, true)));
      c.add(mk(B(0.32, 0.1, 0.045), col, 0, 0.8, -0.14, true));
      c.add(mk(B(0.04, 0.3, 0.025), col, 0, 0.62, -0.14));
      g.add(c);
    };
    const tableTop = (r: number): void => {
      g.add(mk(C(0.2, 0.24, 0.04, 14), 0x3e2723, 0, 0.02, 0, true));
      g.add(mk(C(0.04, 0.05, 0.66, 10), 0x3e2723, 0, 0.35, 0));
      g.add(mk(C(r, r - 0.01, 0.06, 20), WOOD, 0, 0.7, 0, true));
      g.add(blob(1.25, 0.004));
    };

    switch (kind) {
      case 'table':
        tableTop(0.32);
        chair(-0.4, 0, Math.PI / 2, WOOD);
        chair(0.4, 0, -Math.PI / 2, WOOD);
        g.add(mk(C(0.03, 0.025, 0.08, 8), P.ivory, 0.06, 0.77, 0.1, true));
        g.add(mk(Sp(0.04, 6, 5), P.sage, 0.06, 0.84, 0.1));
        seat(0, -0.4, 0, Math.PI / 2, 0.46, [-0.17, 0.75, 0]);
        seat(1, 0.4, 0, -Math.PI / 2, 0.46, [0.17, 0.75, 0]);
        break;
      case 'stool':
        g.add(blob(0.7, 0.004));
        g.add(mk(C(0.15, 0.17, 0.03, 12), 0x3e2723, 0, 0.015, 0, true));
        g.add(mk(C(0.035, 0.035, 0.52, 8), 0x3e2723, 0, 0.28, 0));
        g.add(
          mk(
            geo('ring', () => new THREE.TorusGeometry(0.12, 0.012, 4, 12).rotateX(Math.PI / 2)),
            0x3e2723,
            0,
            0.25,
            0,
          ),
        );
        g.add(mk(C(0.18, 0.17, 0.07, 14), WOOD, 0, 0.57, 0, true));
        seat(0, 0, 0, Math.PI, 0.6, [0.16, 0.62, 0.12]);
        break;
      case 'lamp':
        g.add(mk(C(0.15, 0.16, 0.04, 10), P.ink, 0, 0.02, 0));
        g.add(mk(C(0.022, 0.022, 1.15, 6), P.ink, 0, 0.6, 0));
        g.add(mk(C(0.11, 0.24, 0.24, 10), P.gold, 0, 1.22, 0, true));
        g.add(mk(Sp(0.07, 8, 6), MB(0xfff1b8), 0, 1.1, 0));
        break;
      case 'art': {
        const a = new THREE.Group();
        a.rotation.x = -0.12;
        a.add(mk(B(0.04, 1.05, 0.04), P.dwood, -0.18, 0.5, -0.02));
        a.add(mk(B(0.04, 1.05, 0.04), P.dwood, 0.18, 0.5, -0.02));
        a.add(mk(B(0.56, 0.44, 0.04), P.ivory, 0, 0.82, 0.02, true));
        a.add(mk(B(0.2, 0.2, 0.01), P.terra, -0.08, 0.84, 0.045));
        const dot = mk(C(0.08, 0.08, 0.01, 10), P.sage, 0.12, 0.78, 0.045);
        dot.rotation.x = Math.PI / 2;
        a.add(dot);
        a.add(mk(B(0.5, 0.03, 0.08), P.dwood, 0, 0.58, 0.04));
        g.add(a);
        const back = mk(B(0.04, 0.9, 0.04), P.dwood, 0, 0.43, -0.24);
        back.rotation.x = 0.25;
        g.add(back);
        break;
      }
      case 'plant':
        g.add(blob(0.8, 0.004));
        g.add(mk(C(0.2, 0.15, 0.32, 10), P.terra, 0, 0.16, 0, true));
        g.add(mk(C(0.21, 0.21, 0.05, 10), P.terra, 0, 0.32, 0));
        g.add(
          mk(
            geo('dod.27', () => new THREE.DodecahedronGeometry(0.27)),
            P.sage,
            0,
            0.6,
            0,
            true,
          ),
        );
        g.add(
          mk(
            geo('dod.18', () => new THREE.DodecahedronGeometry(0.18)),
            P.lsage,
            0.14,
            0.78,
            0.06,
          ),
        );
        g.add(
          mk(
            geo('dod.16', () => new THREE.DodecahedronGeometry(0.16)),
            P.lsage,
            -0.15,
            0.72,
            -0.05,
          ),
        );
        break;
      case 'sofa':
        g.add(blob(1.25, 0.004));
        g.add(mk(B(0.92, 0.22, 0.5), P.sage, 0, 0.17, 0, true));
        g.add(mk(B(0.42, 0.1, 0.42), P.lsage, -0.22, 0.33, 0.03));
        g.add(mk(B(0.42, 0.1, 0.42), P.lsage, 0.22, 0.33, 0.03));
        g.add(mk(B(0.92, 0.42, 0.13), P.sage, 0, 0.45, -0.2, true));
        g.add(mk(B(0.11, 0.32, 0.5), P.sage, -0.46, 0.3, 0));
        g.add(mk(B(0.11, 0.32, 0.5), P.sage, 0.46, 0.3, 0));
        seat(0, -0.22, 0.04, 0, 0.4, [-0.46, 0.48, 0.1]);
        seat(1, 0.22, 0.04, 0, 0.4, [0.46, 0.48, 0.1]);
        break;
      case 'pastry': {
        g.add(blob(1.2, 0.004));
        g.add(mk(B(0.86, 0.6, 0.5), 0xf3ebdd, 0, 0.3, 0, true));
        g.add(mk(B(0.88, 0.06, 0.52), WOOD, 0, 0.62, 0, true));
        g.add(mk(B(0.8, 0.02, 0.44), P.ivory, 0, 0.8, 0));
        const gl = mk(
          geo(
            'case',
            () => new THREE.CylinderGeometry(0.27, 0.27, 0.84, 16, 1, true, -Math.PI / 2, Math.PI),
          ),
          M(P.glass, 0.6),
          0,
          0.65,
          0,
        );
        gl.rotation.z = Math.PI / 2;
        gl.scale.set(1, 1, 0.85);
        gl.castShadow = false;
        g.add(gl);
        [
          [-0.25, 0.68, 0.06],
          [-0.08, 0.68, 0.1],
          [0.1, 0.68, 0.04],
          [0.27, 0.68, 0.08],
        ].forEach(([x, y, z]) => {
          const c = mk(
            geo('croissant', () => new THREE.TorusGeometry(0.045, 0.026, 5, 8, Math.PI)),
            P.gold,
            x!,
            y!,
            z!,
            true,
          );
          c.rotation.x = -Math.PI / 2;
          g.add(c);
        });
        [
          [-0.2, 0.82, -0.04],
          [0.02, 0.82, -0.06],
          [0.22, 0.82, -0.03],
        ].forEach(([x, y, z], i) => {
          g.add(
            mk(
              C(0.06, 0.06, 0.07, 10),
              [0xf3e3c7, 0xe8b79a, 0x6b432d][i]!,
              x!,
              y! + 0.035,
              z!,
              true,
            ),
          );
          g.add(
            mk(C(0.062, 0.062, 0.015, 10), [0xf2a3b1, P.ivory, P.gold][i]!, x!, y! + 0.075, z!),
          );
        });
        break;
      }
      case 'communal': {
        g.add(blob(1.4, 0.004));
        g.add(mk(B(0.94, 0.06, 0.58), WOOD, 0, 0.72, 0, true));
        [
          [-0.4, -0.22],
          [0.4, -0.22],
          [-0.4, 0.22],
          [0.4, 0.22],
        ].forEach(([x, z]) => g.add(mk(B(0.05, 0.69, 0.05), P.dwood, x!, 0.35, z!)));
        const stools: [number, number, number][] = [
          [-0.25, -0.42, 0],
          [0.25, -0.42, 0],
          [-0.25, 0.42, Math.PI],
          [0.25, 0.42, Math.PI],
        ];
        stools.forEach(([x, z, ry], k) => {
          g.add(mk(C(0.03, 0.03, 0.4, 6), P.dwood, x, 0.2, z));
          g.add(mk(C(0.13, 0.13, 0.06, 10), P.terra, x, 0.43, z, true));
          seat(k, x, z, ry, 0.46, [x, 0.77, z * 0.4]);
        });
        break;
      }
      case 'patio':
        tableTop(0.3);
        chair(-0.4, 0, Math.PI / 2, P.sage);
        chair(0.4, 0, -Math.PI / 2, P.sage);
        g.add(mk(C(0.02, 0.02, 1.2, 6), P.ink, 0, 1.2, 0));
        g.add(
          mk(
            geo('cone1', () => new THREE.ConeGeometry(0.62, 0.3, 8)),
            P.terra,
            0,
            1.85,
            0,
            true,
          ),
        );
        g.add(
          mk(
            geo('cone2', () => new THREE.ConeGeometry(0.2, 0.11, 8)),
            P.ivory,
            0,
            2.03,
            0,
          ),
        );
        seat(0, -0.4, 0, Math.PI / 2, 0.46, [-0.16, 0.75, 0]);
        seat(1, 0.4, 0, -Math.PI / 2, 0.46, [0.16, 0.75, 0]);
        break;
      case 'stage': {
        g.add(mk(B(0.96, 0.16, 0.96), P.dwood, 0, 0.08, 0, true));
        g.add(mk(C(0.38, 0.38, 0.012, 16), P.terra, 0, 0.166, 0));
        g.add(mk(B(0.22, 0.38, 0.2), P.ink, 0.32, 0.35, -0.32, true));
        const sp = mk(C(0.06, 0.06, 0.01, 10), P.gold, 0.32, 0.4, -0.215);
        sp.rotation.x = Math.PI / 2;
        g.add(sp);
        g.add(mk(C(0.012, 0.012, 0.85, 6), P.ink, -0.25, 0.58, 0.2));
        g.add(mk(Sp(0.04, 8, 6), P.ink, -0.25, 1.02, 0.2));
        break;
      }
    }
    return { root: g, anchors, animations: [] };
  },
};
