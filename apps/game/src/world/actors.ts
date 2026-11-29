// Animated figures: a built character plus its walking, posing and pop-in state.
// Ported from the prototype's anim, holdCup and sitProp. Final GDD §6.5 (procedural animations).
import * as THREE from 'three';
import type { BuiltAsset } from '../assets/types';
import { characterBuilder, type CharacterOpts } from '../assets/procedural/character';
import { buildProp } from '../assets/procedural/props';
import type { ToonKit } from './materials';
import { WORLD } from './config';
import type { CrewRole } from './archetypes';

export type ActorState = 'idle' | 'sit' | 'brew' | 'pos' | 'clean' | 'order' | 'play';

/** Where a guest sits: position and facing from the furniture's seat anchor (GDD §9.2). */
export interface SeatSpot {
  x: number;
  z: number;
  ry: number;
  /** Seat height above the floor. */
  h: number;
  /** Where the used cup sits, relative to the furniture. */
  cup: [number, number, number];
}

export interface Actor {
  g: THREE.Group;
  body: THREE.Object3D;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  head: THREE.Object3D;
  shadow: THREE.Object3D;
  props: Record<string, THREE.Object3D>;
  o: CharacterOpts;
  role?: CrewRole;
  state: ActorState;
  path: { x: number; z: number }[];
  /** Animation phase offset so people do not move in lockstep. */
  ph: number;
  until: number;
  speed: number;
  cup: THREE.Object3D | null;
  seatProp: THREE.Object3D | null;
  seat?: SeatSpot;
  home?: number;
  ret?: number | null;
  tag?: HTMLElement;
  onArrive?: (() => void) | null;
  /** Pop-in progress 0..1, or null when done. */
  pop: number | null;
  /** Shrink-out scale 1..0, or null when not leaving. */
  out: number | null;
  dead: boolean;
}

/** Builds a character and wraps it with animation state. */
export function createActor(kit: ToonKit, scene: THREE.Scene, o: CharacterOpts, ph: number): Actor {
  const { root, anchors } = characterBuilder.build(scene, { kit, outfit: o }) as BuiltAsset;
  return {
    g: root as THREE.Group,
    body: anchors['body']!,
    legs: [anchors['legL']!, anchors['legR']!],
    arms: [anchors['armL']!, anchors['armR']!],
    head: anchors['head']!,
    shadow: anchors['shadow']!,
    props: anchors,
    o,
    state: 'idle',
    path: [],
    ph,
    until: 0,
    speed: WORLD.anim.guestSpeed,
    cup: null,
    seatProp: null,
    pop: null,
    out: null,
    dead: false,
  };
}

/** Puts a takeaway cup in the right hand (or takes it away). Staff with a prop in that hand never hold one. */
export function holdCup(kit: ToonKit, a: Actor, on: boolean): void {
  if (a.o.handR) return;
  if (on && !a.cup) {
    a.cup = buildProp(kit, 'takeaway');
    a.cup.position.set(0, -0.4, 0.06);
    a.arms[1]!.add(a.cup);
  }
  if (!on && a.cup) {
    a.arms[1]!.remove(a.cup);
    a.cup = null;
  }
}

/** Shows the open book or laptop in front of a seated guest and hides the carried one. */
export function sitProp(kit: ToonKit, a: Actor, on: boolean): void {
  if (a.seatProp) {
    a.body.remove(a.seatProp);
    a.seatProp = null;
  }
  (['book', 'laptop'] as const).forEach((k) => {
    const p = a.props[k];
    if (p) p.visible = !on;
  });
  if (!on) return;
  if (a.o.sit === 'read') {
    a.seatProp = buildProp(kit, 'openbook');
    a.seatProp.position.set(0, 0.66, 0.3);
    a.seatProp.rotation.x = 0.5;
    a.body.add(a.seatProp);
  }
  if (a.o.sit === 'work') {
    a.seatProp = buildProp(kit, 'laptopOpen');
    const sd = a.seat ?? { h: 0.46, cup: [0, 0.75, 0] as [number, number, number] };
    a.seatProp.position.set(0, sd.cup[1] > 0.7 ? 1.13 - sd.h : 0.5, 0.3);
    a.body.add(a.seatProp);
  }
}

/**
 * Advances one figure by dt: walking along its path, then the pose for its state.
 * `t` is world time in seconds, `walkMul` is the Floor Manager's walking boost. Pose numbers are
 * the prototype's (radians and Hz); they are the feel of GDD §6.5, tune them here.
 */
export function animate(a: Actor, t: number, dt: number, walkMul: number): void {
  const tt = t + a.ph;
  a.legs.forEach((l) => (l.rotation.x = 0));
  a.arms.forEach((x) => {
    x.rotation.x = 0;
    x.rotation.z = 0;
  });
  a.head.rotation.x = 0;
  a.head.rotation.y = 0;
  a.body.position.y = 0;
  a.body.rotation.x = 0;
  const [armL, armR] = a.arms as [THREE.Object3D, THREE.Object3D];
  const busy = t < a.until;
  const o = a.o;

  if (a.path.length) {
    const run = a.role === 'manager' || a.role === 'busser';
    const p = a.path[0]!;
    const dx = p.x - a.g.position.x;
    const dz = p.z - a.g.position.z;
    const d = Math.hypot(dx, dz);
    const sp = a.speed * walkMul * dt;
    if (d <= sp) {
      a.g.position.x = p.x;
      a.g.position.z = p.z;
      a.path.shift();
      if (!a.path.length && a.onArrive) {
        const f = a.onArrive;
        a.onArrive = null;
        f();
      }
    } else {
      a.g.position.x += (dx / d) * sp;
      a.g.position.z += (dz / d) * sp;
      a.g.rotation.y = Math.atan2(dx, dz);
    }
    const w = Math.sin(tt * (run ? 16 : 12.5));
    const amp = run ? 0.75 : 0.6;
    a.legs[0]!.rotation.x = w * amp;
    a.legs[1]!.rotation.x = -w * amp;
    if (!o.handL) armL.rotation.x = -w * 0.5;
    if (!o.handR && !a.cup) armR.rotation.x = w * 0.5;
    else armR.rotation.x = -0.5;
    if (o.handL) armL.rotation.x = o.handL === 'briefcase' ? 0 : -0.6;
    a.body.position.y = Math.abs(w) * 0.035;
    if (run) a.body.rotation.x = 0.08;
  } else if (a.state === 'sit') {
    a.legs.forEach((l) => (l.rotation.x = -1.45));
    if (o.sit === 'read') {
      a.arms.forEach((x) => (x.rotation.x = -1.05));
      armL.rotation.z = 0.25;
      armR.rotation.z = -0.25;
      a.head.rotation.x = 0.28;
      a.head.rotation.y = Math.sin(tt * 0.8) * 0.12;
    } else if (o.sit === 'work') {
      a.arms.forEach((x, i) => (x.rotation.x = -1.25 + Math.sin(tt * 14 + i * 2) * 0.05));
      armL.rotation.z = 0.18;
      armR.rotation.z = -0.18;
      a.head.rotation.x = 0.12;
    } else {
      const q = Math.max(0, Math.sin(tt * 1.4));
      armR.rotation.x = -0.9 - 1.3 * Math.pow(q, 6);
      a.head.rotation.x = 0.15 * Math.pow(q, 6);
      armL.rotation.x = -0.3;
    }
  } else if (busy && a.state === 'brew') {
    const w = o.work;
    if (w === 'tamp') {
      armR.rotation.x = -1.3 + Math.abs(Math.sin(tt * 9)) * 0.35;
      armL.rotation.x = -1.0;
    } else if (w === 'pour') {
      armR.rotation.x = -1.15;
      armR.rotation.z = -0.2 + Math.sin(tt * 6) * 0.25;
      armL.rotation.x = -1.05;
      a.head.rotation.x = 0.15;
    } else if (w === 'pastry') {
      armL.rotation.x = -1.05;
      armR.rotation.x = -1.0 + Math.sin(tt * 8) * 0.2;
      a.head.rotation.x = 0.18;
    } else {
      armR.rotation.x = -1.25 + Math.sin(tt * 11) * 0.35;
      armL.rotation.x = -0.9;
    }
  } else if (busy && a.state === 'pos') {
    armR.rotation.x = -1.0;
    armL.rotation.x = -0.9 + Math.abs(Math.sin(tt * 12)) * 0.2;
    a.head.rotation.x = 0.18;
  } else if (busy && a.state === 'clean') {
    a.body.rotation.x = 0.22;
    armR.rotation.x = -1.15;
    armR.rotation.z = Math.sin(tt * 11) * 0.45;
    armL.rotation.x = -0.9;
  } else if (busy && a.state === 'order') {
    a.head.rotation.x = Math.sin(tt * 10) * 0.2;
    armR.rotation.x = -0.9 + Math.sin(tt * 10) * 0.15;
  } else if (a.state === 'play') {
    armR.rotation.x = -0.9 + Math.sin(tt * 9) * 0.3;
    armL.rotation.x = -1.1;
    a.body.position.y = Math.abs(Math.sin(tt * 4.5)) * 0.03;
    a.head.rotation.x = Math.sin(tt * 4.5) * 0.12;
  } else {
    a.body.position.y = Math.abs(Math.sin(tt * 2.2)) * 0.012;
    armL.rotation.z = -0.05;
    armR.rotation.z = 0.05;
    if (o.idle === 'watch') {
      if (tt % 5 < 1.2) {
        armL.rotation.x = -1.4;
        armL.rotation.z = -0.5;
        a.head.rotation.x = 0.3;
        a.head.rotation.y = 0.25;
      }
    } else if (o.idle === 'clipboard') {
      armL.rotation.x = -1.0;
      a.head.rotation.x = 0.22 + Math.sin(tt * 1.2) * 0.05;
    } else if (o.idle === 'clasp') {
      armL.rotation.x = -0.35;
      armR.rotation.x = -0.35;
      armL.rotation.z = -0.3;
      armR.rotation.z = 0.3;
    }
    if (o.handR && a.role) armR.rotation.x = -0.5;
    if (o.handR === 'takeaway' || a.cup) armR.rotation.x = -0.75;
    if (o.handL === 'clipboard' || o.handL === 'tray') armL.rotation.x = -1.0;
    if (o.handL === 'laptop') armL.rotation.x = -0.25;
  }
  a.shadow.visible = a.state !== 'sit';
  if (a.pop !== null) {
    const { popInRate, popInFrom } = WORLD.anim;
    a.pop = Math.min(1, a.pop + dt * popInRate);
    a.g.scale.setScalar(
      a.pop < 1
        ? (popInFrom + (1 - popInFrom) * a.pop) * (1 + Math.sin(a.pop * Math.PI) * 0.15)
        : 1,
    );
    if (a.pop >= 1) a.pop = null;
  }
  if (a.out !== null) {
    a.out -= dt * WORLD.anim.shrinkOutRate;
    a.g.scale.setScalar(Math.max(0.01, a.out));
    if (a.out <= 0) a.dead = true;
  }
}
