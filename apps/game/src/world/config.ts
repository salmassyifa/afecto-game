// Tuning values for the 3D world: palette, lights, camera, outline, timing. Final GDD §6 and §9.3.
// Geometry dimensions live in the procedural builders (assets/procedural); everything a designer
// or artist would nudge to change the look or the feel lives here.
import { PALETTE } from '@afecto/data';

const hex = (css: string): number => parseInt(css.slice(1), 16);

/** Brand colours as numbers (GDD §6.2), plus the prototype's extra scene colours. */
export const P = {
  cream: hex(PALETTE.cream),
  ivory: hex(PALETTE.ivory),
  /** The 3D outline ink, `#3E2723` (the UI ink is a different brown). */
  ink: hex(PALETTE.outline3d),
  terra: hex(PALETTE.terracotta),
  sage: hex(PALETTE.sage),
  gold: hex(PALETTE.gold),
  tan: 0xd9c09e,
  wood: 0x9a6141,
  dwood: 0x6b432d,
  slab: 0x7b4f35,
  lsage: 0x86b08c,
  glass: 0xcfe8ec,
} as const;

/** Warm light wood used for tables and chairs (GDD §6.2 "warm wood"). */
export const WOOD = hex(PALETTE.wood);

export const WORLD = {
  /** GDD §9.3: pixel ratio cap. */
  pixelRatioCap: 2,
  /** Depth of the staff strip between the front counter and the back wall (GDD §6.1). */
  backDepth: 1.0,
  /** GDD §6.3: outline thickness in world units, constant per axis. */
  outlineWidth: 0.04,
  /** Smallest extent used when sizing an outline, so flat parts do not explode. */
  minOutlineExtent: 0.004,
  /**
   * GDD §6.3: the 3-step toon ramp (shadow, midtone, highlight). Linear values: the prototype's
   * 0, 48, 92 were applied in display space on r128; these give the same steps with colour
   * management on (lit = (ambient + sun × step)^2.2 of the prototype's).
   */
  toonRamp: [0, 80, 168],
  /** GDD §6.3: rim light on upward-facing edges. */
  rim: { power: 2.6, from: -0.05, to: 0.7, colour: [1.0, 0.93, 0.8], strength: 0.32 },
  /**
   * Since r155 light intensities are physical: the Lambert term divides by PI, so intensities are
   * scaled by PI to keep "1 = full albedo" as in the GDD. Ambient is linear: the prototype's 0.72
   * in display space is 0.72^2.2 ≈ 0.485 with colour management on. Sun stays 0.78.
   */
  lights: {
    intensityScale: Math.PI,
    ambient: { color: 0xfff6ea, intensity: 0.485 },
    sun: { color: 0xfffdf8, intensity: 0.78, shadowMapSize: 1024, bias: -0.0008, radius: 3 },
  },
  camera: {
    /** GDD §6.1: true isometric. */
    azimuthDeg: 45,
    elevationDeg: (Math.atan(1 / Math.SQRT2) * 180) / Math.PI,
    distance: 30 * Math.sqrt(3),
    near: 0.1,
    far: 200,
    /** Point the camera looks at, before the back-strip offset is added to z. */
    target: { x: -0.15, y: 0.85, z: -0.15 },
    /** View size needed per tile, plus fixed margins (world units). */
    needWidth: { perTile: 1.42, margin: 1.4, perBack: 0.71 },
    needHeight: { perTile: 0.82, margin: 2.7, perBack: 0.41 },
    /** Smallest share of the screen height left for the shop under the HUD. */
    minFreeShare: 0.45,
    /** Largest share of the screen height the HUD may take. */
    maxHudShare: 0.45,
    hudPaddingPx: 10,
    fallbackHudPx: 100,
  },
  /** Taps further than this from the press point are drags, not taps (px). */
  tapSlopPx: 10,
  /** Physics-free timing, seconds. */
  maxFrameDt: 0.05,
  anim: {
    guestSpeed: 1.7,
    busserSpeed: 2.2,
    /** Walk speed multiplier while a Floor Manager is on the team (prototype world value). */
    managerWalkMul: 1.3,
    popInRate: 5,
    popInFrom: 0.6,
    shrinkOutRate: 4,
    furniturePopRate: 4,
    furniturePopFrom: 0.7,
    busserCleanS: 1.2,
    cashierPosS: 1,
    /** Seconds a bubble of each kind stays up. */
    enjoyingS: 2.6,
    thanksS: 1.4,
    problemS: 1.8,
    /** Bubble offsets above the head (world units). */
    bubbleHeadY: 1.62,
    tagHeadY: 1.6,
    cupTagY: 1.05,
    enjoyingLift: -0.3,
    queueLift: 0.42,
  },
  patienceRing: { circumference: 103.7, green: 0.6, gold: 0.3 },
  /** Stage musicians stand on the stage platform. */
  musicianY: 0.22,
  /** The queue forms nearest this x, and guests stand slightly behind the cell centre. */
  queueCentreX: 0.3,
  queueOffsetZ: -0.12,
  doorExitZ: 0.4,
  doorEnterZ: 0.25,
  /** Surface height of the floor tiles. */
  floorY: 0.06,
  /** City: cars along the front road wrap at this x. */
  carWrapX: 20,
  citySeedBase: 97,
} as const;

/** Tint of the cell highlight and the "blocked" outline. */
export const HIGHLIGHT_OPACITY = 0.35;

/**
 * Character mesh detail (width x height segments of the sphere parts) and which small parts keep
 * an ink outline. Lowered from the prototype's (head 16x12, hands 8x6, eyes 8x6, ears and blush 6x5,
 * hair cap 12x7, beard 14x8) to fit the 60,000 triangle budget at the Flagship (GDD §9.3).
 */
export const CHARACTER_DETAIL = {
  head: { w: 12, h: 8 },
  hairCap: { w: 10, h: 5 },
  fringe: { w: 8, h: 4 },
  bun: { w: 8, h: 6 },
  puff: { w: 10, h: 6 },
  beard: { w: 10, h: 6 },
  hand: { w: 6, h: 4, outline: false },
  ear: { w: 5, h: 3 },
  eye: { w: 6, h: 4 },
  blush: { w: 5, h: 3 },
} as const;
