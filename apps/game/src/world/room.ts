// The shop shell: slab, floor tiles, cutaway walls (-Z and -X only), sign, menu board, back bar,
// front counter, door mat and the chalk A-frame sign. Ported from the prototype's buildRoom and
// paintFloor. Final GDD §6.1 and §9.4 (every texture is drawn in code).
import * as THREE from 'three';
import { cellToWorld, doorIndex, levelInfo, type GameState, type Layout } from '@afecto/core';
import { DRINKS } from '@afecto/data';
import type { ToonKit } from './materials';
import { P, WOOD, WORLD } from './config';

export type FloorMode = 'live' | 'build';

/** Floor tile colours: checker, and the greener checker that marks free walkable cells while building. */
const FLOOR = { a: 0xf4efe8, b: 0xeae6e1, buildA: 0xd3e6d2, buildB: 0xbfd8c0 };

export interface Room {
  root: THREE.Group;
  floor: THREE.InstancedMesh;
}

/** Recolours the floor tiles; while building, free cells reachable from the door turn green. */
export function paintFloor(
  floor: THREE.InstancedMesh,
  state: GameState,
  layout: Layout,
  mode: FloorMode,
): void {
  const n = state.grid.n;
  const col = new THREE.Color();
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const odd = (r + c) % 2 === 1;
    let hx = odd ? FLOOR.b : FLOOR.a;
    if (mode === 'build' && r > 0 && !state.grid.cells[i] && layout.reach.has(i))
      hx = odd ? FLOOR.buildB : FLOOR.buildA;
    floor.setColorAt(i, col.setHex(hx));
  }
  floor.instanceColor!.needsUpdate = true;
}

/** Builds the room for a state. Textures and the floor material are flagged `userData.own` for disposal. */
export function buildRoom(kit: ToonKit, state: GameState, layout: Layout, mode: FloorMode): Room {
  const { B, C, Sp, HS, mk, M, blob, canvasTex, geo } = kit;
  const n = state.grid.n;
  const h = n / 2;
  const D = WORLD.backDepth;
  const zb = -h - D;
  const zc = -D / 2;
  const cx = (i: number): number => cellToWorld(i, n).x;
  const cz = (i: number): number => cellToWorld(i, n).z;
  const root = new THREE.Group();
  const own = <T extends THREE.Object3D>(o: T): T => {
    o.userData['own'] = true;
    return o;
  };

  root.add(mk(B(n + 0.36, 0.5, n + 0.36 + D), P.slab, 0, -0.25, zc));
  root.add(mk(B(n + 0.36, 0.05, n + 0.36 + D), 0xcfc5b8, 0, -0.005, zc));
  root.add(mk(B(n, 0.06, D), 0xd9c09e, 0, 0.03, -h - D / 2));

  const floor = new THREE.InstancedMesh(
    B(0.97, 0.06, 0.97),
    new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: kit.ramp }),
    n * n,
  );
  floor.receiveShadow = true;
  own(floor);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n * n; i++) {
    m4.makeTranslation(cx(i), 0.03, cz(i));
    floor.setMatrixAt(i, m4);
  }
  root.add(floor);
  paintFloor(floor, state, layout, mode);

  // cutaway walls: back (-Z) and left (-X) only
  const wh = 2.3;
  root.add(mk(B(n + 0.2, wh, 0.16), P.ivory, -0.1, wh / 2, zb - 0.08));
  root.add(mk(B(0.16, wh, n + D), P.ivory, -h - 0.08, wh / 2, zc));
  root.add(mk(B(n + 0.2, 0.08, 0.22), P.ink, -0.1, wh + 0.04, zb - 0.08));
  root.add(mk(B(0.22, 0.08, n + D + 0.2), P.ink, -h - 0.08, wh + 0.04, zc - 0.1));
  root.add(mk(B(n, 0.2, 0.05), P.terra, 0, 1.4, zb + 0.02));
  root.add(mk(B(0.05, 0.2, n + D), P.terra, -h + 0.02, 0.78, zc));
  root.add(mk(B(n, 0.1, 0.04), P.dwood, 0, 0.11, zb + 0.02));
  root.add(mk(B(0.04, 0.1, n + D), P.dwood, -h + 0.02, 0.11, zc));

  const signTex = canvasTex(512, 128, (x, w, hh) => {
    x.fillStyle = '#2C1E16';
    x.fillRect(0, 0, w, hh);
    x.strokeStyle = '#E6B85C';
    x.lineWidth = 6;
    x.strokeRect(10, 10, w - 20, hh - 20);
    x.fillStyle = '#FFFDF9';
    x.font = '700 68px Fredoka, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('AFECTO', w / 2 + 28, hh / 2 + 4);
    x.fillStyle = '#E6B85C';
    x.beginPath();
    x.moveTo(70, 52);
    x.lineTo(118, 52);
    x.lineTo(112, 88);
    x.quadraticCurveTo(94, 96, 76, 88);
    x.closePath();
    x.fill();
    x.strokeStyle = '#E6B85C';
    x.lineWidth = 5;
    x.beginPath();
    x.arc(122, 66, 9, -1.4, 1.4);
    x.stroke();
    x.lineWidth = 3;
    [80, 94, 108].forEach((sx) => {
      x.beginPath();
      x.moveTo(sx, 44);
      x.quadraticCurveTo(sx - 5, 36, sx, 28);
      x.stroke();
    });
  });
  const sign = own(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.43),
      new THREE.MeshBasicMaterial({ map: signTex }),
    ),
  );
  sign.position.set(h - 1.25, 1.86, zb + 0.035);
  root.add(sign);
  root.add(mk(B(1.8, 0.52, 0.05), P.ink, h - 1.25, 1.86, zb + 0.005));

  const menu = DRINKS.filter((d) => d.unlockLevel <= levelInfo(state.xp).level).slice(-4);
  const menuTex = canvasTex(256, 192, (x, w, hh) => {
    x.fillStyle = '#3a2a20';
    x.fillRect(0, 0, w, hh);
    x.strokeStyle = '#9A6141';
    x.lineWidth = 10;
    x.strokeRect(0, 0, w, hh);
    x.fillStyle = '#E6B85C';
    x.font = '700 26px Fredoka, sans-serif';
    x.fillText('MENU', 18, 38);
    x.font = '600 18px "Plus Jakarta Sans", sans-serif';
    menu.forEach((d, i) => {
      x.fillStyle = '#FFFDF9';
      x.fillText(d.name.length > 16 ? d.name.slice(0, 15) + '…' : d.name, 18, 72 + i * 30);
      x.fillStyle = '#E6B85C';
      x.textAlign = 'right';
      x.fillText(String(d.price), w - 18, 72 + i * 30);
      x.textAlign = 'left';
    });
  });
  const board = own(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.68),
      new THREE.MeshBasicMaterial({ map: menuTex }),
    ),
  );
  board.rotation.y = Math.PI / 2;
  board.position.set(-h + 0.035, 1.6, -h + 0.35);
  root.add(board);

  // street window (Corner Café and up) and hanging plant (Bistro and up)
  if (n >= 6) {
    const wz = 0.6;
    root.add(mk(B(0.06, 1.0, 1.5), P.ivory, -h + 0.03, 1.45, wz, true));
    const gl = mk(B(0.02, 0.82, 1.32), M(P.glass, 0.65), -h + 0.07, 1.45, wz);
    gl.castShadow = false;
    root.add(gl);
    root.add(mk(B(0.03, 0.82, 0.05), P.ivory, -h + 0.08, 1.45, wz));
  }
  if (n >= 8) {
    root.add(mk(C(0.012, 0.012, 0.7, 4), P.ink, 1, 1.95, -0.6));
    root.add(
      mk(
        geo('dod.2', () => new THREE.DodecahedronGeometry(0.2)),
        P.sage,
        1,
        1.55,
        -0.6,
        true,
      ),
    );
  }

  // back bar against the wall: espresso machine, grinder, shelf
  const bz = zb + 0.24;
  const bw = Math.min(n - 0.6, 3.4);
  const bx = -h + 0.15 + bw / 2;
  root.add(mk(B(bw, 0.88, 0.42), P.wood, bx, 0.44, bz, true));
  root.add(mk(B(bw + 0.06, 0.06, 0.46), P.ivory, bx, 0.91, bz, true));
  root.add(mk(B(bw, 0.04, 0.22), P.dwood, bx, 1.72, zb + 0.12, true));
  [0, 1, 2, 3, 4].forEach((j) => {
    if (-h + 0.4 + j * 0.5 < bx + bw / 2 - 0.2)
      root.add(
        mk(
          C(0.06, 0.05, 0.12, 8),
          [P.ivory, P.terra, P.sage, P.ivory, P.gold][j]!,
          -h + 0.4 + j * 0.5,
          1.8,
          zb + 0.12,
        ),
      );
  });
  const ex = -h + 0.75;
  root.add(mk(B(0.56, 0.42, 0.34), state.golden ? P.gold : P.terra, ex, 1.15, bz - 0.02, true));
  root.add(mk(B(0.58, 0.05, 0.36), P.ink, ex, 1.38, bz - 0.02));
  [-0.13, 0.13].forEach((o) => {
    root.add(mk(C(0.05, 0.05, 0.09, 8), P.ink, ex + o, 0.98, bz + 0.17));
    root.add(mk(C(0.04, 0.032, 0.07, 8), P.ivory, ex + o, 0.98, bz + 0.24));
  });
  root.add(mk(B(0.17, 0.22, 0.17), P.ink, ex + 0.6, 1.05, bz, true));
  root.add(mk(C(0.12, 0.06, 0.2, 8), M(P.tan, 0.85), ex + 0.6, 1.26, bz));

  // front counter (row 0): POS, cups, pastry dome
  const z0 = cz(0) + 0.08;
  root.add(mk(B(n - 0.3, 0.92, 0.5), 0xf3ebdd, 0.05, 0.46, z0 + 0.16, true));
  root.add(mk(B(n - 0.16, 0.07, 0.62), WOOD, 0.05, 0.955, z0 + 0.16, true));
  const counterShadow = blob(1.3, 0.07);
  counterShadow.scale.set(n * 0.8, 1, 0.9);
  counterShadow.position.set(0.05, 0.068, z0 + 0.5);
  root.add(counterShadow);
  root.add(mk(B(n - 0.32, 0.1, 0.02), P.terra, 0.05, 0.2, z0 + 0.42));
  root.add(mk(B(0.28, 0.08, 0.22), P.ink, h - 0.55, 1.03, z0 + 0.15));
  const pos = mk(B(0.26, 0.17, 0.03), P.sage, h - 0.55, 1.14, z0 + 0.12, true);
  pos.rotation.x = -0.4;
  root.add(pos);
  [0, 1, 2].forEach((j) =>
    root.add(mk(C(0.05, 0.04, 0.1, 8), P.ivory, -h + 0.5 + j * 0.13, 1.04, z0 + 0.18, true)),
  );
  if (state.staff.chef) {
    const dome = mk(HS(0.17), M(P.glass, 0.65), 0.1, 0.99, z0 + 0.2);
    dome.scale.set(1.3, 0.8, 0.8);
    root.add(dome);
    root.add(mk(Sp(0.06, 8, 6), P.gold, 0.05, 1.02, z0 + 0.2));
  }
  const door = doorIndex(n);
  root.add(mk(B(0.8, 0.02, 0.42), P.terra, cx(door), 0.07, h - 0.26));

  // chalk A-frame sign on the sidewalk by the door
  const chalk = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 160, (x, w, hh) => {
      x.fillStyle = '#3B2F2F';
      x.fillRect(0, 0, w, hh);
      x.strokeStyle = '#C69C6D';
      x.lineWidth = 10;
      x.strokeRect(0, 0, w, hh);
      x.fillStyle = '#FFFDF9';
      x.font = 'italic 700 34px Fredoka, sans-serif';
      x.textAlign = 'center';
      x.fillText('Afecto', w / 2, 62);
      x.strokeStyle = '#FFFDF9';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(26, 78);
      x.lineTo(102, 74);
      x.stroke();
      x.font = '600 16px Fredoka, sans-serif';
      x.fillStyle = '#E6B85C';
      x.fillText('coffee & bond', w / 2, 110);
      x.fillText('open daily', w / 2, 134);
    }),
  });
  const aframe = new THREE.Group();
  [-1, 1].forEach((side) => {
    const b = new THREE.Group();
    b.add(mk(B(0.4, 0.56, 0.03), WOOD, 0, 0.28, 0, true));
    if (side > 0) {
      const pl = own(
        new THREE.Mesh(
          geo('aframePlane', () => new THREE.PlaneGeometry(0.34, 0.48)),
          chalk,
        ),
      );
      pl.position.set(0, 0.29, 0.017);
      b.add(pl);
    }
    b.rotation.x = side * 0.2;
    b.position.z = side * 0.06;
    aframe.add(b);
  });
  aframe.add(blob(0.7, 0.005));
  aframe.position.set(cx(door) + 1.0, -0.3, h + 0.75);
  aframe.rotation.y = Math.PI / 4;
  root.add(aframe);

  return { root, floor };
}
