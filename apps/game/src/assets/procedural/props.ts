// Hand-held and worn props for characters (procedural). Ported from the prototype's PROPS.
// Final GDD §6.4. Each prop is a small group with its pivot where a hand or back would hold it.
import * as THREE from 'three';
import type { ToonKit } from '../../world/materials';
import { P } from '../../world/config';

export type PropName =
  | 'book'
  | 'openbook'
  | 'laptop'
  | 'laptopOpen'
  | 'takeaway'
  | 'tote'
  | 'backpack'
  | 'briefcase'
  | 'pos'
  | 'spray'
  | 'towel'
  | 'tamper'
  | 'pitcher'
  | 'tray'
  | 'tongs'
  | 'clipboard'
  | 'tablet';

/** Builds one prop. */
export function buildProp(kit: ToonKit, name: PropName): THREE.Group {
  const { B, C, mk, geo } = kit;
  const g = new THREE.Group();
  switch (name) {
    case 'book':
      g.add(mk(B(0.17, 0.05, 0.22), 0x4f7a5a, 0, 0, 0, true));
      g.add(mk(B(0.16, 0.04, 0.2), P.ivory, 0.01, 0, 0));
      break;
    case 'openbook':
      [-1, 1].forEach((s) => {
        const p = mk(B(0.15, 0.015, 0.2), P.ivory, s * 0.075, 0, 0, true);
        p.rotation.z = s * 0.18;
        g.add(p);
      });
      g.add(mk(B(0.31, 0.01, 0.21), 0x4f7a5a, 0, -0.012, 0));
      break;
    case 'laptop':
      g.add(mk(B(0.27, 0.025, 0.19), 0xb8bec4, 0, 0, 0, true));
      break;
    case 'laptopOpen': {
      g.add(mk(B(0.3, 0.018, 0.2), 0xb8bec4, 0, 0, 0, true));
      const lid = mk(B(0.3, 0.2, 0.014), 0xb8bec4, 0, 0.1, -0.1, true);
      lid.rotation.x = -0.25;
      g.add(lid);
      const screen = mk(B(0.26, 0.16, 0.004), 0x9cccd6, 0, 0.1, -0.09);
      screen.rotation.x = -0.25;
      g.add(screen);
      break;
    }
    case 'takeaway':
      g.add(mk(C(0.048, 0.038, 0.14, 10), P.ivory, 0, 0, 0, true));
      g.add(mk(C(0.05, 0.046, 0.05, 10), P.terra, 0, 0, 0));
      g.add(mk(C(0.052, 0.052, 0.02, 10), P.ink, 0, 0.075, 0));
      break;
    case 'tote':
      g.add(mk(B(0.22, 0.24, 0.06), 0xd9c09e, 0, 0, 0, true));
      g.add(mk(B(0.02, 0.2, 0.02), 0xb08a5e, -0.06, 0.2, 0));
      g.add(mk(B(0.02, 0.2, 0.02), 0xb08a5e, 0.06, 0.2, 0));
      break;
    case 'backpack':
      g.add(mk(B(0.28, 0.32, 0.13), 0x4f7a5a, 0, 0, 0, true));
      g.add(mk(B(0.24, 0.1, 0.03), 0x3f6b4a, 0, -0.06, 0.07));
      break;
    case 'briefcase':
      g.add(mk(B(0.28, 0.2, 0.07), 0x3e2723, 0, -0.08, 0, true));
      g.add(mk(B(0.1, 0.03, 0.02), 0x2c1e16, 0, 0.04, 0));
      break;
    case 'pos':
      g.add(mk(B(0.13, 0.02, 0.19), P.ink, 0, 0, 0, true));
      g.add(mk(B(0.11, 0.006, 0.15), 0x86b08c, 0, 0.012, 0));
      break;
    case 'spray':
      g.add(mk(C(0.035, 0.04, 0.15, 8), 0x9cccd6, 0, 0, 0, true));
      g.add(mk(B(0.04, 0.05, 0.07), P.terra, 0, 0.1, 0.02, true));
      break;
    case 'towel':
      g.add(mk(B(0.13, 0.03, 0.18), P.ivory, 0, 0, 0, true));
      break;
    case 'tamper':
      g.add(mk(C(0.045, 0.045, 0.035, 10), 0xc9cfd4, 0, -0.03, 0, true));
      g.add(mk(C(0.02, 0.026, 0.09, 8), 0x8e6a45, 0, 0.03, 0));
      break;
    case 'pitcher': {
      g.add(mk(C(0.042, 0.052, 0.12, 10), 0xc9cfd4, 0, 0, 0, true));
      const handle = mk(
        geo('pitcherHandle', () => new THREE.TorusGeometry(0.035, 0.01, 4, 8, Math.PI)),
        0xc9cfd4,
        0,
        0,
        -0.05,
      );
      handle.rotation.y = Math.PI / 2;
      g.add(handle);
      break;
    }
    case 'tray':
      g.add(mk(B(0.28, 0.02, 0.2), 0xc9cfd4, 0, 0, 0, true));
      [-0.08, 0, 0.08].forEach((x) => {
        const c = mk(
          geo('trayCroissant', () => new THREE.TorusGeometry(0.035, 0.022, 5, 8, Math.PI)),
          P.gold,
          x,
          0.025,
          0,
          true,
        );
        c.rotation.x = -Math.PI / 2;
        g.add(c);
      });
      break;
    case 'tongs':
      [-1, 1].forEach((s) => {
        const p = mk(B(0.012, 0.012, 0.18), 0xc9cfd4, s * 0.012, 0, 0.06);
        p.rotation.y = s * 0.08;
        g.add(p);
      });
      break;
    case 'clipboard':
      g.add(mk(B(0.19, 0.016, 0.25), 0xc69c6d, 0, 0, 0, true));
      g.add(mk(B(0.16, 0.004, 0.2), P.ivory, 0, 0.01, 0.01));
      break;
    case 'tablet':
      g.add(mk(B(0.14, 0.012, 0.2), P.ink, 0, 0, 0, true));
      break;
  }
  return g;
}

/** The busser's cart with a few cups on it, standing beside the busser's home cell. */
export function buildCart(kit: ToonKit): THREE.Group {
  const { B, C, Sp, mk, blob } = kit;
  const cart = new THREE.Group();
  cart.add(mk(B(0.42, 0.05, 0.26), 0xc9cfd4, 0, 0.32, 0, true));
  cart.add(mk(B(0.42, 0.05, 0.26), 0xc9cfd4, 0, 0.1, 0, true));
  [
    [-0.19, -0.11],
    [0.19, -0.11],
    [-0.19, 0.11],
    [0.19, 0.11],
  ].forEach(([x, z]) => {
    cart.add(mk(B(0.02, 0.32, 0.02), 0x8a9096, x!, 0.2, z!));
    cart.add(mk(Sp(0.03, 5, 4), P.ink, x!, 0.03, z!));
  });
  [
    [-0.1, 0],
    [0, 0.05],
    [0.1, -0.03],
  ].forEach(([x, z]) => cart.add(mk(C(0.04, 0.032, 0.08, 8), P.ivory, x!, 0.39, z!, true)));
  cart.add(blob(0.6));
  return cart;
}
