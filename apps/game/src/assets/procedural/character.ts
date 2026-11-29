// The shared low-poly humanoid, dressed per archetype (procedural). Ported from the prototype's
// makeChar. Final GDD §6.4. Authored .glb characters replace this behind the same AssetBuilder
// and must expose the same anchors (RFC §7).
import * as THREE from 'three';
import type { AssetBuilder, BuiltAsset } from '../types';
import type { ToonKit } from '../../world/materials';
import { CHARACTER_DETAIL, P } from '../../world/config';
import { buildProp, type PropName } from './props';

export type TopType =
  'hoodie' | 'sweater' | 'tee' | 'stripe' | 'jacket' | 'blazer' | 'chef' | 'shirt';
export type HairStyle = 'messy' | 'short' | 'side' | 'bun' | 'long';
export type HatType = 'beanie' | 'cap' | 'toque';
export type SitAction = 'read' | 'work' | 'drink';
export type IdlePose = 'watch' | 'clipboard' | 'clasp';
export type WorkPose = 'pos' | 'clean' | 'tamp' | 'pour' | 'pastry';

/** What one character wears and does (GDD §6.4 archetype tables). */
export interface CharacterOpts {
  skin: number;
  hair: number;
  top: { type: TopType; col: number; stripe?: number; inner?: number };
  pants: number;
  shoes?: number;
  hairS?: HairStyle;
  hat?: HatType;
  hatc?: number;
  glasses?: boolean;
  beard?: boolean;
  watch?: boolean;
  rolled?: boolean;
  crown?: boolean;
  apron?: number;
  logo?: boolean;
  tool?: boolean;
  back?: boolean;
  tote?: boolean;
  handR?: PropName;
  handL?: PropName;
  sit?: SitAction;
  idle?: IdlePose;
  work?: WorkPose;
}

/**
 * Anchors: `body`, `head`, `legL`, `legR`, `armL`, `armR`, `shadow`, and one per carried prop
 * (named after the prop, e.g. `book`, `laptop`).
 */
export const characterBuilder: AssetBuilder<{ kit: ToonKit; outfit: CharacterOpts }> = {
  build(_scene, { kit, outfit: o }): BuiltAsset {
    const { B, C, Sp, mk, MB, geo, blob } = kit;
    const D = CHARACTER_DETAIL;
    /** Upper half of a sphere for hair and hats. */
    const cap = (r: number): THREE.SphereGeometry =>
      geo(
        `cap${r},${D.hairCap.w},${D.hairCap.h}`,
        () => new THREE.SphereGeometry(r, D.hairCap.w, D.hairCap.h, 0, Math.PI * 2, 0, Math.PI / 2),
      );
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const legs: THREE.Group[] = [];
    const arms: THREE.Group[] = [];
    const tc = o.top.col;
    const shadow = blob(0.66);
    g.add(shadow);

    [-1, 1].forEach((s) => {
      const p = new THREE.Group();
      p.position.set(s * 0.09, 0.42, 0);
      p.add(mk(C(0.074, 0.066, 0.37, 8), o.pants, 0, -0.18, 0, true));
      p.add(mk(B(0.12, 0.07, 0.2), o.shoes ?? 0x3e2723, 0, -0.385, 0.035, true));
      body.add(p);
      legs.push(p);
    });
    body.add(mk(C(0.17, 0.2, 0.45, 12), tc, 0, 0.64, 0, true));

    const ty = o.top.type;
    if (ty === 'stripe')
      [0.5, 0.6, 0.7, 0.8].forEach((y) => {
        const r = 0.2 - ((y - 0.42) / 0.45) * 0.03 + 0.006;
        body.add(mk(C(r, r, 0.035, 12), o.top.stripe!, 0, y, 0));
      });
    if (ty === 'hoodie') {
      const hd = mk(
        geo('hood', () => new THREE.TorusGeometry(0.12, 0.055, 6, 12)),
        tc,
        0,
        0.87,
        -0.07,
        true,
      );
      hd.rotation.x = (Math.PI / 2) * 0.75;
      body.add(hd);
      body.add(mk(B(0.2, 0.09, 0.03), 0x4f7a5a, 0, 0.54, 0.185));
      [-0.04, 0.04].forEach((x) => body.add(mk(C(0.007, 0.007, 0.12, 4), P.ivory, x, 0.76, 0.18)));
    }
    if (ty === 'sweater' || ty === 'tee' || ty === 'stripe')
      body.add(mk(C(0.1, 0.115, 0.04, 12), ty === 'sweater' ? 0xd9a440 : tc, 0, 0.865, 0));
    if (ty === 'jacket' || ty === 'blazer') {
      body.add(mk(B(0.11, 0.42, 0.02), o.top.inner!, 0, 0.645, 0.178));
      [-1, 1].forEach((s) => {
        const l = mk(B(0.05, 0.16, 0.02), tc, s * 0.06, 0.78, 0.19, true);
        l.rotation.z = s * 0.35;
        body.add(l);
      });
      if (ty === 'jacket')
        [-1, 1].forEach((s) => body.add(mk(B(0.06, 0.05, 0.02), 0x4a6680, s * 0.11, 0.66, 0.19)));
    }
    if (ty === 'chef') {
      [-1, 1].forEach((s) =>
        [0.52, 0.62, 0.72].forEach((y) =>
          body.add(mk(Sp(0.016, 5, 4), 0xc9b8a0, s * 0.06, y, 0.19)),
        ),
      );
      body.add(mk(C(0.11, 0.12, 0.06, 12), P.ivory, 0, 0.87, 0, true));
    }
    if (ty === 'shirt')
      [-1, 1].forEach((s) => {
        const c = mk(B(0.08, 0.05, 0.02), tc, s * 0.05, 0.85, 0.12);
        c.rotation.z = s * 0.5;
        body.add(c);
      });
    if (o.apron !== undefined) {
      body.add(mk(B(0.3, 0.4, 0.03), o.apron, 0, 0.56, 0.19, true));
      body.add(mk(B(0.18, 0.1, 0.02), o.apron, 0, 0.8, 0.17));
      if (o.logo) {
        const lg = new THREE.Mesh(
          kit.geo('logoPlane', () => new THREE.PlaneGeometry(0.19, 0.066)),
          kit.logo(),
        );
        lg.position.set(0, 0.62, 0.207);
        body.add(lg);
      }
      if (o.tool)
        [-0.08, 0.08].forEach((x) =>
          body.add(mk(B(0.09, 0.09, 0.02), 0x4a2e22, x, 0.46, 0.21, true)),
        );
    }

    [-1, 1].forEach((s) => {
      const p = new THREE.Group();
      p.position.set(s * 0.225, 0.83, 0);
      const sl = o.rolled ? 0.17 : 0.31;
      p.add(mk(C(0.058, 0.052, sl, 8), tc, 0, -sl / 2, 0, true));
      if (o.rolled) p.add(mk(C(0.047, 0.044, 0.16, 8), o.skin, 0, -0.25, 0, true));
      p.add(mk(Sp(0.058, D.hand.w, D.hand.h), o.skin, 0, -0.36, 0, D.hand.outline));
      body.add(p);
      arms.push(p);
    });
    if (o.watch) arms[0]!.add(mk(B(0.12, 0.035, 0.035), P.gold, 0, -0.3, 0));
    body.add(mk(C(0.06, 0.07, 0.08, 8), o.skin, 0, 0.89, 0));

    const head = new THREE.Group();
    head.position.y = 1.13;
    body.add(head);
    head.add(mk(Sp(0.24, D.head.w, D.head.h), o.skin, 0, 0, 0, true));
    [-1, 1].forEach((s) => {
      head.add(mk(Sp(0.05, D.ear.w, D.ear.h), o.skin, s * 0.235, -0.02, 0));
      head.add(mk(Sp(0.033, D.eye.w, D.eye.h), MB(0x2c1e16), s * 0.085, 0.01, 0.212));
      head.add(mk(Sp(0.011, 4, 3), MB(0xffffff), s * 0.085 + 0.012, 0.025, 0.24));
      head.add(mk(B(0.075, 0.02, 0.02), MB(o.hair), s * 0.088, 0.085, 0.215));
      const blush = mk(Sp(0.045, D.blush.w, D.blush.h), MB(0xf0a090), s * 0.145, -0.06, 0.18);
      blush.scale.z = 0.4;
      head.add(blush);
    });
    const smile = mk(
      geo('smile', () => new THREE.TorusGeometry(0.038, 0.009, 4, 8, Math.PI)),
      MB(0x6b3a2a),
      0,
      -0.075,
      0.226,
    );
    smile.rotation.z = Math.PI;
    head.add(smile);
    const hairCap = mk(cap(0.255), o.hair, 0, 0.02, -0.02, true);
    hairCap.rotation.x = -0.28;
    head.add(hairCap);
    if (o.hairS === 'messy')
      [
        [-0.1, 0.2, 0.08],
        [0.05, 0.23, 0.1],
        [0.14, 0.17, 0.06],
        [-0.02, 0.25, -0.04],
      ].forEach(([x, y, z]) =>
        head.add(
          mk(
            geo('tuft', () => new THREE.DodecahedronGeometry(0.08)),
            o.hair,
            x!,
            y!,
            z!,
            true,
          ),
        ),
      );
    if (o.hairS === 'short' || o.hairS === 'side') {
      const side = o.hairS === 'side';
      const f = mk(Sp(0.12, D.fringe.w, D.fringe.h), o.hair, side ? 0.05 : 0, 0.15, 0.14, true);
      f.scale.set(side ? 1.9 : 1.7, 0.55, 0.8);
      if (side) f.rotation.z = -0.3;
      head.add(f);
    }
    if (o.hairS === 'bun') head.add(mk(Sp(0.1, D.bun.w, D.bun.h), o.hair, 0, 0.2, -0.14, true));
    if (o.hairS === 'long') {
      head.add(mk(B(0.42, 0.34, 0.14), o.hair, 0, -0.13, -0.13, true));
      [-1, 1].forEach((s) => head.add(mk(B(0.07, 0.3, 0.12), o.hair, s * 0.21, -0.1, 0.02, true)));
    }
    if (o.beard) {
      head.add(
        mk(
          geo(
            'beard',
            () =>
              new THREE.SphereGeometry(
                0.248,
                D.beard.w,
                D.beard.h,
                0,
                Math.PI * 2,
                Math.PI * 0.55,
                Math.PI * 0.45,
              ),
          ),
          o.hair,
          0,
          0,
          0.012,
          true,
        ),
      );
      head.add(mk(B(0.12, 0.03, 0.03), o.hair, 0, -0.045, 0.23));
    }
    if (o.glasses) {
      [-1, 1].forEach((s) =>
        head.add(
          mk(
            geo('lens', () => new THREE.TorusGeometry(0.052, 0.012, 5, 12)),
            MB(0x2c1e16),
            s * 0.085,
            0.01,
            0.236,
          ),
        ),
      );
      head.add(mk(B(0.06, 0.012, 0.012), MB(0x2c1e16), 0, 0.02, 0.24));
    }
    if (o.hat === 'beanie') {
      const b = mk(cap(0.27), o.hatc!, 0, 0.04, 0, true);
      b.scale.y = 1.08;
      head.add(b);
      head.add(mk(C(0.272, 0.272, 0.08, 16), o.hatc!, 0, 0.05, 0, true));
      head.add(mk(Sp(0.055, 6, 5), o.hatc!, 0, 0.33, 0, true));
    }
    if (o.hat === 'cap') {
      head.add(mk(C(0.25, 0.262, 0.12, 14), o.hatc!, 0, 0.17, 0, true));
      head.add(mk(B(0.26, 0.03, 0.18), o.hatc!, 0, 0.13, 0.25, true));
    }
    if (o.hat === 'toque') {
      head.add(mk(C(0.2, 0.21, 0.14, 14), P.ivory, 0, 0.22, 0, true));
      const puff = mk(Sp(0.23, D.puff.w, D.puff.h), P.ivory, 0, 0.38, 0, true);
      puff.scale.set(1, 0.75, 1);
      head.add(puff);
    }
    if (o.crown)
      head.add(
        mk(
          geo('crown', () => new THREE.ConeGeometry(0.12, 0.14, 5)),
          P.gold,
          0,
          o.hat ? 0.48 : 0.34,
          0,
          true,
        ),
      );

    const anchors: Record<string, THREE.Object3D> = {};
    const carry = (arm: THREE.Group, name: PropName | undefined): void => {
      if (!name) return;
      const p = buildProp(kit, name);
      p.position.set(0, -0.4, 0.06);
      arm.add(p);
      anchors[name] = p;
    };
    carry(arms[1]!, o.handR);
    carry(arms[0]!, o.handL);
    if (o.back) {
      const bp = buildProp(kit, 'backpack');
      bp.position.set(0, 0.66, -0.24);
      body.add(bp);
      anchors['backpack'] = bp;
    }
    if (o.tote) {
      const tb = buildProp(kit, 'tote');
      tb.position.set(-0.27, 0.5, 0.03);
      body.add(tb);
      anchors['tote'] = tb;
    }
    if (anchors['book']) anchors['book'].rotation.x = Math.PI / 2;
    if (anchors['laptop']) {
      anchors['laptop'].rotation.z = Math.PI / 2;
      anchors['laptop'].position.set(0.03, -0.32, 0.05);
    }
    if (anchors['clipboard']) anchors['clipboard'].rotation.x = -0.4;
    if (anchors['tray']) anchors['tray'].position.set(0, -0.38, 0.1);

    Object.assign(anchors, {
      body,
      head,
      legL: legs[0]!,
      legR: legs[1]!,
      armL: arms[0]!,
      armR: arms[1]!,
      shadow,
    });
    return { root: g, anchors, animations: [] };
  },
};
