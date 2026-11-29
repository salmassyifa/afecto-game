import * as THREE from 'three';
import {
  analyzeLayout,
  cellToWorld,
  createRng,
  doorIndex,
  neighbours,
  type Guest,
  type GuestOutReason,
  type GameState,
  type Layout,
  type Seat,
} from '@afecto/core';
import type { ItemId } from '@afecto/data';
import type { BuiltAsset } from '../assets/types';
import { buildCart } from '../assets/procedural/props';
import { furnitureBuilder } from '../assets/procedural/furniture';
import { cityBuilder } from '../assets/procedural/city';
import {
  animate,
  createActor,
  holdCup,
  sitProp,
  type Actor,
  type ActorState,
  type SeatSpot,
} from './actors';
import {
  CREW_SLOT,
  crewRoles,
  CUSTOMERS,
  HAIR,
  JUNIOR_SPACING,
  MUSICIAN,
  ROLE_NAMES,
  SKIN,
  STAFF_OUTFITS,
  type CrewRole,
} from './archetypes';
import { Bubbles, placeAt } from './bubbles';
import { fitCamera } from './cameraFit';
import { HIGHLIGHT_OPACITY, P, WORLD } from './config';
import { ToonKit } from './materials';
import { bfs, queueSpot } from './pathing';
import { buildRoom, paintFloor, type FloorMode } from './room';

/** Options for {@link World.create}. */
export interface WorldOptions {
  /** Test builds only: keep the drawing buffer so the canvas can be read back (RFC §9.3). */
  testBuild?: boolean;
  /** Height in px the HUD covers at the top, so the shop is fitted below it (GDD §6.1). */
  hudHeight?: () => number;
}

interface Furn {
  g: THREE.Group;
  kind: ItemId;
  seats: SeatSpot[];
  /** Pop-in progress after placing, or null. */
  pop: number | null;
}

type Tap = (cell: number, mode: FloorMode) => void;

/**
 * Three.js scene of the shop. Keeps the prototype's small world API (rebuild, guestIn, guestSeat,
 * guestOut, standUp, cup, act, busser, select) so rules and rendering stay separate (RFC §2, §4.1).
 * Final GDD §6 (look) and §9.3 (budgets: pixel ratio capped at 2, rendering stops when hidden,
 * under 60,000 triangles for the largest shop).
 */
export class World {
  /** Called when a tile or furniture piece is tapped; same contract as the prototype's `W.onCell`. */
  onCell: Tap | null = null;
  /** Called when a guest is tapped or their order bubble is tapped; the prototype's `W.onGuest`. */
  onGuest: ((id: number) => void) | null = null;
  /** Patience left for a guest as a share 0..1, for the bubble rings, or null when unknown. */
  patienceOf: ((id: number) => number | null) | null = null;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(
    -5,
    5,
    5,
    -5,
    WORLD.camera.near,
    WORLD.camera.far,
  );
  private readonly kit: ToonKit;
  private readonly bubbles: Bubbles;
  private readonly sun: THREE.DirectionalLight;
  private readonly layers = {
    city: new THREE.Group(),
    room: new THREE.Group(),
    furn: new THREE.Group(),
    crew: new THREE.Group(),
    guests: new THREE.Group(),
    fx: new THREE.Group(),
  };
  private readonly resizeObserver: ResizeObserver;
  private readonly ray = new THREE.Raycaster();
  private readonly floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WORLD.floorY);
  private readonly v3 = new THREE.Vector3();
  /** Seeded cosmetic randomness (animation phase), never gameplay. */
  private readonly cosmetic = createRng(20261129);

  private state: GameState | null = null;
  private layout: Layout | null = null;
  private n = 4;
  private mode: FloorMode = 'live';
  private isOpen = false;
  private floor: THREE.InstancedMesh | null = null;
  private highlight: THREE.Mesh | null = null;
  private furn = new Map<number, Furn>();
  private crew: Actor[] = [];
  private musicians: Actor[] = [];
  private guests = new Map<number, Actor>();
  private seatGuest = new Map<string, number>();
  private cups = new Map<string, THREE.Group>();
  private spots = new Map<number, number>();
  private cars: THREE.Object3D[] = [];
  private selId: number | null = null;
  private t = 0;
  private width = 1;
  private height = 1;
  private running = false;
  private frame = 0;
  private last = 0;
  private disposed = false;
  private pressAt: [number, number] | null = null;

  private constructor(
    private readonly host: HTMLElement,
    private readonly renderer: THREE.WebGLRenderer,
    private readonly opts: WorldOptions,
  ) {
    // Proper colour management (r152+ default): hex colours are sRGB, lighting is linear, output is
    // sRGB. Authored .glb files then load with correct colours. The ramp and ambient in WORLD are
    // the linear equivalents of the r128 prototype's look.
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(WORLD.pixelRatioCap, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.prepend(renderer.domElement);
    this.kit = new ToonKit(renderer);
    this.bubbles = new Bubbles(host, {
      onGuest: (id) => this.onGuest?.(id),
      onClear: (cell) => this.onCell?.(cell, 'live'),
    });

    const { lights } = WORLD;
    this.scene.background = new THREE.Color(P.cream);
    const root = new THREE.Group();
    this.scene.add(root);
    Object.values(this.layers).forEach((l) => root.add(l));
    this.scene.add(
      new THREE.AmbientLight(
        lights.ambient.color,
        lights.ambient.intensity * lights.intensityScale,
      ),
    );
    this.sun = new THREE.DirectionalLight(
      lights.sun.color,
      lights.sun.intensity * lights.intensityScale,
    );
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(lights.sun.shadowMapSize, lights.sun.shadowMapSize);
    this.sun.shadow.bias = lights.sun.bias;
    this.sun.shadow.radius = lights.sun.radius;
    this.scene.add(this.sun, this.sun.target);

    const el = renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointermove', this.onPointerMove);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    // The sign and menu textures use web fonts: redraw them once the fonts are in.
    void document.fonts?.ready.then(() => {
      if (!this.disposed && !this.isOpen && this.state) this.rebuild();
    });
  }

  /** Returns null when WebGL is unavailable, so the caller can show the 2D floor plan (GDD §9.1). */
  static create(host: HTMLElement, opts: WorldOptions = {}): World | null {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: !!opts.testBuild,
      });
      return new World(host, renderer, opts);
    } catch {
      return null;
    }
  }

  // ---------- helpers ----------

  private cx = (i: number): number => cellToWorld(i, this.n).x;
  private cz = (i: number): number => cellToWorld(i, this.n).z;
  private wp = (i: number): { x: number; z: number } => ({ x: this.cx(i), z: this.cz(i) });
  private cellAt(x: number, z: number): number {
    const c = Math.round(x + (this.n - 1) / 2);
    const r = Math.round(z + (this.n - 1) / 2);
    return r < 0 || c < 0 || r >= this.n || c >= this.n ? -1 : r * this.n + c;
  }
  private get walkMul(): number {
    return this.state?.staff.manager ? WORLD.anim.managerWalkMul : 1;
  }
  private seatKey = (seat: Seat): string => `${seat.cell}:${seat.slot}`;

  private pathTo(a: Actor, target: number, final?: { x: number; z: number }): void {
    const from = this.cellAt(a.g.position.x, a.g.position.z);
    const p = from >= 0 ? bfs(this.state!.grid, from, target) : null;
    a.path = (p ? p.slice(1) : [target]).map(this.wp);
    if (final) a.path.push(final);
  }

  private dispose3(group: THREE.Object3D): void {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (o.userData['merged']) mesh.geometry.dispose();
      if (o.userData['own']) {
        const m = mesh.material as THREE.MeshBasicMaterial;
        m.map?.dispose();
        m.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      }
    });
  }

  private clearLayer(layer: THREE.Group): void {
    this.dispose3(layer);
    layer.clear();
  }

  // ---------- world API (prototype) ----------

  /**
   * Rebuilds room, furniture, crew and city for a state. Pass the state the first time and
   * whenever it changes; without an argument the last one is rebuilt (the prototype's `rebuild()`).
   */
  rebuild(state?: GameState): void {
    if (state) this.state = state;
    const s = this.state;
    if (!s) return;
    const { layers } = this;
    [layers.room, layers.furn, layers.crew, layers.city].forEach((l) => this.clearLayer(l));
    this.crew.forEach((a) => a.tag?.remove());
    this.crew = [];
    this.musicians = [];
    this.furn.clear();
    this.n = s.grid.n;
    this.layout = analyzeLayout(s.grid, s.golden);

    const room = buildRoom(this.kit, s, this.layout, this.mode);
    this.floor = room.floor;
    layers.room.add(room.root);

    s.grid.cells.forEach((kind, i) => {
      if (!kind) return;
      const built = furnitureBuilder.build(this.scene, { kit: this.kit, kind }) as BuiltAsset;
      const g = built.root as THREE.Group;
      g.position.set(this.cx(i), WORLD.floorY, this.cz(i));
      g.userData['cell'] = i;
      const seats: SeatSpot[] = [];
      for (let k = 0; built.anchors[`seat${k}`]; k++) {
        const sa = built.anchors[`seat${k}`]!;
        const ca = built.anchors[`cup${k}`]!;
        seats.push({
          x: sa.position.x,
          z: sa.position.z,
          ry: sa.rotation.y,
          h: sa.userData['height'] as number,
          cup: [ca.position.x, ca.position.y, ca.position.z],
        });
      }
      layers.furn.add(g);
      this.furn.set(i, { g, kind, seats, pop: null });
    });
    this.markBlocked();
    this.buildCrew();
    this.setMusic(this.isOpen);

    const door = doorIndex(this.n);
    const city = cityBuilder.build(this.scene, {
      kit: this.kit,
      n: this.n,
      doorX: this.cx(door),
    }) as BuiltAsset;
    layers.city.add(city.root);
    this.cars = Object.values(city.anchors);

    this.resize();
    const n = this.n;
    this.sun.position.set(-n * 0.55, n * 1.2 + 7, n * 0.95);
    this.sun.target.position.set(0, 0, 0);
    const sc = this.sun.shadow.camera;
    sc.left = -n - 2;
    sc.right = n + 2;
    sc.top = n + 2;
    sc.bottom = -n - 2;
    sc.near = 1;
    sc.far = n * 4 + 30;
    sc.updateProjectionMatrix();
  }

  /** Switches between live play and build mode (build shows walkable cells in green). */
  setMode(mode: FloorMode): void {
    this.mode = mode;
    if (this.floor && this.state && this.layout)
      paintFloor(this.floor, this.state, this.layout, mode);
    if (mode !== 'build') this.showHighlight(-1);
  }

  /** The shop opens (musicians play) or closes. */
  open(on: boolean): void {
    this.isOpen = on;
    this.setMusic(on);
  }

  /** Clears guests, cups and bubbles between shifts. */
  reset(): void {
    this.bubbles.clear();
    this.guests.forEach((a) => this.layers.guests.remove(a.g));
    this.guests.clear();
    this.seatGuest.clear();
    this.spots.clear();
    this.cups.forEach((c) => this.layers.fx.remove(c));
    this.cups.clear();
  }

  /** A guest walks in from the door to the queue and shows an order bubble. */
  guestIn(c: Guest): void {
    const { label, ...outfit } = CUSTOMERS[c.id % CUSTOMERS.length]!;
    const a = createActor(
      this.kit,
      this.scene,
      {
        skin: SKIN[(c.id * 7) % SKIN.length]!,
        hair: HAIR[(c.id * 3) % HAIR.length]!,
        crown: !!c.vip,
        ...outfit,
      },
      this.cosmetic() * 6,
    );
    const d = doorIndex(this.n);
    a.g.position.set(this.cx(d), WORLD.floorY, this.cz(d) + WORLD.doorEnterZ);
    a.g.rotation.y = Math.PI;
    a.pop = 0;
    a.g.scale.setScalar(WORLD.anim.popInFrom);
    this.layers.guests.add(a.g);
    this.guests.set(c.id, a);
    const s = this.queueSpotFor(c.id);
    this.pathTo(a, s, { x: this.cx(s), z: this.cz(s) + WORLD.queueOffsetZ });
    a.onArrive = () => {
      a.g.rotation.y = Math.PI;
      const cashier = this.crew.find((x) => x.role === 'cashier');
      if (cashier) {
        cashier.state = 'pos';
        cashier.until = this.t + WORLD.anim.cashierPosS;
      }
    };
    this.bubbles.order(c, label, c.id === this.selId);
  }

  private queueSpotFor(id: number): number {
    const s = queueSpot(
      this.n,
      this.layout!.reach,
      [...this.spots.values()],
      this.cx,
      this.cz,
      WORLD.queueCentreX,
    );
    this.spots.set(id, s);
    return s;
  }

  /** The guest's order is taken: walk to the seat, sit with their cup and show "Enjoying". */
  guestSeat(c: Guest, seat: Seat): void {
    const a = this.guests.get(c.id);
    this.spots.delete(c.id);
    if (!a) return;
    this.bubbles.drop(c.id);
    const f = this.furn.get(seat.cell);
    const sd = f?.seats[seat.slot];
    if (!f || !sd) {
      this.guestOut(c.id, 'happy');
      return;
    }
    const wx = f.g.position.x + sd.x;
    const wz = f.g.position.z + sd.z;
    this.seatGuest.set(this.seatKey(seat), c.id);
    const adj = neighbours(seat.cell, this.n)
      .filter((j) => this.layout!.reach.has(j))
      .sort(
        (x, y) =>
          Math.hypot(this.cx(x) - wx, this.cz(x) - wz) -
          Math.hypot(this.cx(y) - wx, this.cz(y) - wz),
      )[0];
    if (adj !== undefined) this.pathTo(a, adj, { x: wx, z: wz });
    else a.path = [{ x: wx, z: wz }];
    holdCup(this.kit, a, true);
    a.onArrive = () => {
      a.state = 'sit';
      a.seat = sd;
      a.g.rotation.y = sd.ry;
      a.g.position.y = WORLD.floorY + sd.h - 0.42;
      sitProp(this.kit, a, true);
      this.bubbles.heart(c.id, 'Enjoying', WORLD.anim.enjoyingS, WORLD.anim.enjoyingLift);
    };
  }

  /** A guest leaves the queue or the shop, with a mood pop-up. */
  guestOut(id: number, mood: GuestOutReason): void {
    const a = this.guests.get(id);
    this.spots.delete(id);
    if (!a) return;
    a.state = 'idle';
    sitProp(this.kit, a, false);
    a.g.position.y = WORLD.floorY;
    holdCup(this.kit, a, mood === 'happy');
    if (mood === 'slow') this.bubbles.problem(id, 'Too slow!', WORLD.anim.problemS);
    else if (mood === 'wrong') this.bubbles.problem(id, 'Wrong order!', WORLD.anim.problemS);
    else if (mood === 'happy') this.bubbles.heart(id, 'Thanks!', WORLD.anim.thanksS);
    else this.bubbles.drop(id);
    const d = doorIndex(this.n);
    this.pathTo(a, d, { x: this.cx(d), z: this.cz(d) + WORLD.doorExitZ });
    a.onArrive = () => {
      a.out = 1;
    };
  }

  /** A seated guest stands up, leaves a used cup on the table and heads for the door. */
  standUp(seat: Seat): void {
    const key = this.seatKey(seat);
    const id = this.seatGuest.get(key);
    this.seatGuest.delete(key);
    this.cup(seat, true);
    if (id === undefined) return;
    const a = this.guests.get(id);
    if (!a) return;
    holdCup(this.kit, a, false);
    sitProp(this.kit, a, false);
    a.state = 'idle';
    a.g.position.y = WORLD.floorY;
    const d = doorIndex(this.n);
    const adj = neighbours(seat.cell, this.n).find((j) => this.layout!.reach.has(j));
    const p = adj !== undefined ? (bfs(this.state!.grid, adj, d) ?? [d]) : [d];
    a.path = p.map(this.wp);
    a.path.push({ x: this.cx(d), z: this.cz(d) + WORLD.doorExitZ });
    a.onArrive = () => {
      a.out = 1;
    };
  }

  /** Shows or removes the used cup at a seat, with its "Tap to clear" label. */
  cup(seat: Seat, on: boolean): void {
    const key = this.seatKey(seat);
    const old = this.cups.get(key);
    if (old) {
      this.layers.fx.remove(old);
      this.cups.delete(key);
      this.tagCup(seat.cell);
    }
    if (!on) return;
    const f = this.furn.get(seat.cell);
    const sd = f?.seats[seat.slot];
    if (!f || !sd) return;
    const { C, mk, MB } = this.kit;
    const c = new THREE.Group();
    c.add(mk(C(0.05, 0.038, 0.09, 8), P.ivory, 0, 0.045, 0, true));
    c.add(mk(C(0.075, 0.075, 0.012, 10), P.ivory, 0, 0.004, 0));
    c.add(mk(C(0.04, 0.04, 0.005, 8), MB(0x6b432d), 0, 0.088, 0));
    c.position.set(
      f.g.position.x + sd.cup[0],
      WORLD.floorY + sd.cup[1],
      f.g.position.z + sd.cup[2],
    );
    c.userData['cell'] = seat.cell;
    this.layers.fx.add(c);
    this.cups.set(key, c);
    this.tagCup(seat.cell);
  }

  private tagCup(cell: number): void {
    this.bubbles.setClearTag(
      cell,
      [...this.cups.values()].some((c) => c.userData['cell'] === cell),
    );
  }

  /** Sends the busser to wipe a dirty seat. Returns false when there is no busser or no way to the table. */
  busser(seat: Seat): boolean {
    const b = this.crew.find((x) => x.role === 'busser');
    if (!b) return false;
    const adj = neighbours(seat.cell, this.n)
      .filter((j) => this.layout!.reach.has(j))
      .sort(
        (x, y) =>
          Math.hypot(this.cx(x) - b.g.position.x, this.cz(x) - b.g.position.z) -
          Math.hypot(this.cx(y) - b.g.position.x, this.cz(y) - b.g.position.z),
      )[0];
    if (adj === undefined) return false;
    this.pathTo(b, adj);
    b.onArrive = () => {
      this.cup(seat, false);
      const fg = this.furn.get(seat.cell);
      if (fg)
        b.g.rotation.y = Math.atan2(
          fg.g.position.x - b.g.position.x,
          fg.g.position.z - b.g.position.z,
        );
      b.state = 'clean';
      b.until = this.t + WORLD.anim.busserCleanS;
      b.ret = this.t + WORLD.anim.busserCleanS;
    };
    return true;
  }

  /** Plays a work pose on a staff member (the owner when the role is not on the team). */
  act(role: CrewRole, state: ActorState, dur = 1): void {
    const a = this.crew.find((x) => x.role === role) ?? this.crew[0];
    if (!a) return;
    a.state = state;
    a.until = this.t + dur;
  }

  /** Marks the selected order bubble. */
  select(id: number | null): void {
    this.selId = id;
    this.bubbles.select(id);
  }

  /** Pops a furniture piece after it is placed. */
  flash(cell: number): void {
    const f = this.furn.get(cell);
    if (!f) return;
    f.g.scale.setScalar(WORLD.anim.furniturePopFrom);
    f.pop = 0;
  }

  /** Render statistics of the last frame, for the triangle and draw-call budgets (GDD §9.3). */
  info(): { triangles: number; calls: number; guests: number } {
    const r = this.renderer.info.render;
    return { triangles: r.triangles, calls: r.calls, guests: this.guests.size };
  }

  /** PNG data URL of the canvas. Only works in test builds (`preserveDrawingBuffer`), RFC §9.3. */
  screenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  // ---------- building parts ----------

  private markBlocked(): void {
    this.furn.forEach((f, i) => {
      const blocked = this.layout!.blocked.includes(i);
      f.g.traverse((o) => {
        if (o.userData['outline'])
          (o as THREE.Mesh).material = blocked ? this.kit.blockedInk : this.kit.ink;
      });
    });
  }

  private busHome(): number {
    const d = doorIndex(this.n);
    const c = [...this.layout!.reach]
      .filter((i) => i !== d && Math.floor(i / this.n) >= 2)
      .sort((x, y) => this.cx(y) + this.cz(y) * 0.1 - (this.cx(x) + this.cz(x) * 0.1));
    return c[0] ?? d;
  }

  private buildCrew(): void {
    const n = this.n;
    const h = n / 2;
    const z0 = -h - WORLD.backDepth * 0.42;
    const span = n - 1.3;
    let juniors = 0;
    crewRoles(this.state!.staff).forEach((role, j) => {
      const a = createActor(
        this.kit,
        this.scene,
        {
          skin: SKIN[(j * 3 + 1) % SKIN.length]!,
          hair: HAIR[(j * 2 + (role === 'chef' ? 3 : 0)) % HAIR.length]!,
          ...STAFF_OUTFITS[role],
        },
        this.cosmetic() * 6,
      );
      a.role = role;
      const x =
        -h + 0.65 + span * CREW_SLOT[role] + (role === 'junior' ? juniors++ * JUNIOR_SPACING : 0);
      a.g.position.set(Math.min(h - 0.45, x), 0, z0);
      if (role === 'busser') {
        a.home = this.busHome();
        a.g.position.set(this.cx(a.home), WORLD.floorY, this.cz(a.home));
        a.g.rotation.y = -Math.PI / 2;
        a.speed = WORLD.anim.busserSpeed;
        const cart = buildCart(this.kit);
        cart.position.set(this.cx(a.home) + 0.32, WORLD.floorY, this.cz(a.home) + 0.3);
        cart.rotation.y = Math.PI / 4;
        this.layers.crew.add(cart);
      }
      a.tag = this.bubbles.crewTag(ROLE_NAMES[role], role === 'founder');
      this.layers.crew.add(a.g);
      this.crew.push(a);
    });
  }

  private setMusic(on: boolean): void {
    this.musicians.forEach((m) => this.layers.crew.remove(m.g));
    this.musicians = [];
    if (!on) return;
    [...this.furn.values()]
      .filter((f) => f.kind === 'stage')
      .forEach((f, j) => {
        const a = createActor(
          this.kit,
          this.scene,
          { skin: SKIN[(j + 2) % SKIN.length]!, hair: HAIR[j % HAIR.length]!, ...MUSICIAN },
          this.cosmetic() * 6,
        );
        a.state = 'play';
        a.g.position.set(f.g.position.x - 0.05, WORLD.musicianY, f.g.position.z + 0.05);
        a.g.rotation.y = 0.6;
        a.arms[1]!.add(this.kit.mk(this.kit.B(0.1, 0.32, 0.05), P.gold, 0, -0.25, 0.12));
        this.layers.crew.add(a.g);
        this.musicians.push(a);
      });
  }

  // ---------- picking ----------

  private setRay(e: PointerEvent): void {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      ),
      this.camera,
    );
  }
  private pickCell(e: PointerEvent): number {
    this.setRay(e);
    const pt = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.floorPlane, pt) ? this.cellAt(pt.x, pt.z) : -1;
  }
  private pickGuest(e: PointerEvent): number | null {
    this.setRay(e);
    const hit = this.ray.intersectObjects(this.layers.guests.children, true)[0];
    if (!hit) return null;
    for (const [id, a] of this.guests) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o === a.g) return id;
    }
    return null;
  }
  private pickFurn(e: PointerEvent): number {
    this.setRay(e);
    const hit = this.ray.intersectObjects(
      [...this.layers.furn.children, ...this.layers.fx.children],
      true,
    )[0];
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && o.userData['cell'] === undefined) o = o.parent;
    return o ? (o.userData['cell'] as number) : -1;
  }
  private showHighlight(i: number): void {
    this.highlight ??= new THREE.Mesh(
      this.kit.B(0.98, 0.02, 0.98),
      new THREE.MeshBasicMaterial({
        color: P.terra,
        transparent: true,
        opacity: HIGHLIGHT_OPACITY,
      }),
    );
    if (!this.highlight.parent) this.scene.add(this.highlight);
    this.highlight.visible = i >= this.n;
    if (i >= this.n) this.highlight.position.set(this.cx(i), 0.075, this.cz(i));
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.pressAt = [e.clientX, e.clientY];
  };
  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'build' || e.pointerType === 'touch') return;
    this.showHighlight(this.pickCell(e));
  };
  /** A tap (press and release close together) picks a guest, a piece of furniture or a tile. */
  private readonly onPointerUp = (e: PointerEvent): void => {
    const p = this.pressAt;
    if (!p || Math.hypot(e.clientX - p[0], e.clientY - p[1]) > WORLD.tapSlopPx) return;
    this.pressAt = null;
    if (this.mode === 'build') {
      let i = this.pickFurn(e);
      if (i < 0) i = this.pickCell(e);
      if (i >= 0) {
        this.showHighlight(i);
        this.onCell?.(i, 'build');
      }
      return;
    }
    const g = this.pickGuest(e);
    if (g !== null && this.onGuest) {
      this.onGuest(g);
      return;
    }
    let i = this.pickFurn(e);
    if (i < 0) i = this.pickCell(e);
    if (i >= 0) this.onCell?.(i, 'live');
  };

  // ---------- loop ----------

  /** Starts rendering. The caller stops it while the tab is hidden (GDD §9.3). */
  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number): void => {
      if (!this.running) return;
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(WORLD.maxFrameDt, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.placeOverlays(dt);
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Stops rendering (tab hidden, or before dispose). */
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private update(dt: number): void {
    this.t += dt;
    const t = this.t;
    this.cars.forEach((c) => {
      const x = c.position.x + (c.userData['dir'] as number) * (c.userData['speed'] as number) * dt;
      c.position.x =
        x > WORLD.carWrapX ? -WORLD.carWrapX : x < -WORLD.carWrapX ? WORLD.carWrapX : x;
    });
    this.crew.forEach((a) => {
      animate(a, t, dt, this.walkMul);
      if (a.ret && t > a.ret && !a.path.length && a.home !== undefined) {
        a.ret = null;
        this.pathTo(a, a.home);
        a.onArrive = () => {
          a.g.rotation.y = -Math.PI / 2;
        };
      }
    });
    this.musicians.forEach((a) => animate(a, t, dt, this.walkMul));
    for (const [id, a] of this.guests) {
      animate(a, t, dt, this.walkMul);
      if (a.dead) {
        this.layers.guests.remove(a.g);
        this.guests.delete(id);
      }
    }
    this.furn.forEach((f) => {
      if (f.pop === null) return;
      f.pop = Math.min(1, f.pop + dt * WORLD.anim.furniturePopRate);
      const from = WORLD.anim.furniturePopFrom;
      f.g.scale.setScalar(from + (1 - from) * f.pop + Math.sin(f.pop * Math.PI) * 0.12);
      if (f.pop >= 1) {
        f.g.scale.setScalar(1);
        f.pop = null;
      }
    });
  }

  private project(x: number, y: number, z: number): { x: number; y: number } {
    this.v3.set(x, y, z).project(this.camera);
    return { x: ((this.v3.x + 1) / 2) * this.width, y: ((1 - this.v3.y) / 2) * this.height };
  }

  private placeOverlays(dt: number): void {
    this.bubbles.update(
      dt,
      (id) => {
        const a = this.guests.get(id);
        return !a || a.dead
          ? null
          : this.project(
              a.g.position.x,
              a.g.position.y + WORLD.anim.bubbleHeadY + this.bubbles.lift(id),
              a.g.position.z,
            );
      },
      (cell) => {
        const f = this.furn.get(cell);
        return f ? this.project(f.g.position.x, WORLD.anim.cupTagY, f.g.position.z) : null;
      },
      (id) => this.patienceOf?.(id) ?? null,
    );
    this.crew.forEach((a) => {
      if (!a.tag) return;
      const p = this.project(a.g.position.x, a.g.position.y + WORLD.anim.tagHeadY, a.g.position.z);
      placeAt(a.tag, p.x, p.y);
      a.tag.classList.toggle(
        'busy',
        ((a.state === 'brew' || a.state === 'order') && this.t < a.until) || a.path.length > 0,
      );
    });
  }

  private resize(): void {
    this.width = this.host.clientWidth || 1;
    this.height = this.host.clientHeight || 1;
    this.renderer.setSize(this.width, this.height, false);
    const hud = this.opts.hudHeight?.() ?? WORLD.camera.fallbackHudPx;
    fitCamera(this.camera, this.width, this.height, hud, this.n);
  }

  /** Stops the loop and frees the renderer, textures, overlay and listeners. */
  dispose(): void {
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointermove', this.onPointerMove);
    Object.values(this.layers).forEach((l) => this.dispose3(l));
    this.bubbles.dispose();
    this.kit.dispose();
    this.renderer.dispose();
    el.remove();
  }
}
