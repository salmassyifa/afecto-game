// Toon materials, geometry cache and the inverted-hull outline helper. Final GDD §6.3.
// Ported from the prototype's M, MB, geo, mk and blob helpers.
import * as THREE from 'three';
import { P, WORLD } from './config';

/** Draws onto a canvas, e.g. for the sign, menu board and apron logo textures. */
export type CanvasDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * Shared materials and geometries for one renderer. The procedural asset builders take a kit so
 * they never create their own materials (one material per colour keeps draw calls and memory down).
 */
export class ToonKit {
  /** 3-step toon ramp: soft shadow, midtone, warm highlight. */
  readonly ramp: THREE.DataTexture;
  /** Outline ink for the inverted hull. */
  readonly ink = new THREE.MeshBasicMaterial({ color: P.ink, side: THREE.BackSide });
  /** Outline shown on furniture that no walking path reaches. */
  readonly blockedInk = new THREE.MeshBasicMaterial({ color: P.terra, side: THREE.BackSide });

  private readonly toons = new Map<string, THREE.MeshToonMaterial>();
  private readonly basics = new Map<number, THREE.MeshBasicMaterial>();
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private aoMaterial: THREE.MeshBasicMaterial | null = null;
  private logoMaterial: THREE.MeshBasicMaterial | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const data = new Uint8Array(WORLD.toonRamp.flatMap((v) => [v, v, v, 255]));
    this.ramp = new THREE.DataTexture(data, WORLD.toonRamp.length, 1, THREE.RGBAFormat);
    this.ramp.minFilter = this.ramp.magFilter = THREE.NearestFilter;
    this.ramp.generateMipmaps = false;
    this.ramp.needsUpdate = true;
  }

  /**
   * Adds the rim light to a toon shader. In three r154+ the chunk is `opaque_fragment`
   * (it was `output_fragment` in the r128 prototype), RFC §4.1.
   */
  private readonly addRim = (shader: { fragmentShader: string }): void => {
    const { power, from, to, colour, strength } = WORLD.rim;
    const f = (v: number): string => v.toFixed(3);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), ${f(power)}) * smoothstep(${f(from)}, ${f(to)}, normal.y);
outgoingLight += vec3(${colour.map(f).join(', ')}) * rimF * ${f(strength)};
#include <opaque_fragment>`,
    );
  };

  /** Toon material with the ramp and rim light, cached per colour and opacity. */
  readonly M = (hex: number, opacity?: number): THREE.MeshToonMaterial => {
    const key = `${hex}|${opacity ?? 1}`;
    let m = this.toons.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial({
        color: hex,
        gradientMap: this.ramp,
        ...(opacity ? { transparent: true, opacity, depthWrite: false } : {}),
      });
      m.onBeforeCompile = this.addRim;
      this.toons.set(key, m);
    }
    return m;
  };

  /** Unlit material, for eyes, glints and glass-free details. */
  readonly MB = (hex: number): THREE.MeshBasicMaterial => {
    let m = this.basics.get(hex);
    if (!m) this.basics.set(hex, (m = new THREE.MeshBasicMaterial({ color: hex })));
    return m;
  };

  /** Cached geometry by key. */
  readonly geo = <G extends THREE.BufferGeometry>(key: string, make: () => G): G => {
    let g = this.geos.get(key);
    if (!g) this.geos.set(key, (g = make()));
    return g as G;
  };
  readonly B = (w: number, h: number, d: number): THREE.BoxGeometry =>
    this.geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
  readonly C = (a: number, b: number, h: number, s = 10): THREE.CylinderGeometry =>
    this.geo(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
  readonly Sp = (r: number, a = 12, b = 10): THREE.SphereGeometry =>
    this.geo(`s${r},${a},${b}`, () => new THREE.SphereGeometry(r, a, b));
  /** Upper half of a sphere (hair caps, beanies, domes). */
  readonly HS = (r: number): THREE.SphereGeometry =>
    this.geo(`hs${r}`, () => new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2));

  /**
   * Per-axis scale that grows a geometry by a constant outline width on every side (GDD §6.3),
   * and the offset that keeps the grown hull centred on the geometry's bounding box. Scaling
   * about the mesh origin would shift off-centre geometry (e.g. a half sphere) sideways.
   */
  private outlineHull(g: THREE.BufferGeometry): { scale: number[]; offset: number[] } {
    const cached = g.userData['outlineHull'] as { scale: number[]; offset: number[] } | undefined;
    if (cached) return cached;
    g.computeBoundingBox();
    const size = new THREE.Vector3();
    const centre = new THREE.Vector3();
    g.boundingBox!.getSize(size);
    g.boundingBox!.getCenter(centre);
    const scale = [size.x, size.y, size.z].map(
      (d) => (d + 2 * WORLD.outlineWidth) / Math.max(d, WORLD.minOutlineExtent),
    );
    const c = [centre.x, centre.y, centre.z];
    const hull = { scale, offset: c.map((v, i) => v * (1 - scale[i]!)) };
    g.userData['outlineHull'] = hull;
    return hull;
  }

  /** Mesh at a position, optionally with an inverted-hull ink outline child. */
  readonly mk = (
    g: THREE.BufferGeometry,
    mat: number | THREE.Material,
    x: number,
    y: number,
    z: number,
    outline = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(g, typeof mat === 'number' ? this.M(mat) : mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (outline) {
      const hull = new THREE.Mesh(g, this.ink);
      const { scale, offset } = this.outlineHull(g);
      hull.scale.fromArray(scale);
      hull.position.fromArray(offset);
      hull.castShadow = false;
      hull.userData['outline'] = true;
      m.add(hull);
    }
    return m;
  };

  /** Canvas texture, anisotropic. Owned by whoever adds it to the scene (see `userData.own`). */
  readonly canvasTex = (w: number, h: number, draw: CanvasDraw): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    draw(cv.getContext('2d')!, w, h);
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return tx;
  };

  /** Soft radial contact-shadow decal lying on the floor (GDD §6.3). */
  readonly blob = (size: number, y = 0.006): THREE.Mesh => {
    if (!this.aoMaterial) {
      const tx = this.canvasTex(64, 64, (x) => {
        const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(62,39,35,.55)');
        gr.addColorStop(0.6, 'rgba(62,39,35,.22)');
        gr.addColorStop(1, 'rgba(62,39,35,0)');
        x.fillStyle = gr;
        x.fillRect(0, 0, 64, 64);
      });
      this.aoMaterial = new THREE.MeshBasicMaterial({
        map: tx,
        transparent: true,
        depthWrite: false,
      });
    }
    const m = new THREE.Mesh(
      this.geo(`blob${size}`, () => new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)),
      this.aoMaterial,
    );
    m.position.y = y;
    m.renderOrder = 1;
    return m;
  };

  /** The "Afecto" apron logo, shared by every apron. */
  readonly logo = (): THREE.MeshBasicMaterial => {
    this.logoMaterial ??= new THREE.MeshBasicMaterial({
      map: this.canvasTex(160, 56, (x, w, h) => {
        x.clearRect(0, 0, w, h);
        x.fillStyle = '#FFFDF9';
        x.font = 'italic 700 38px Fredoka, sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('Afecto', w / 2, h / 2 + 2);
      }),
      transparent: true,
      depthWrite: false,
    });
    return this.logoMaterial;
  };

  /** Frees every material, texture and geometry the kit created. */
  dispose(): void {
    this.toons.forEach((m) => m.dispose());
    this.basics.forEach((m) => m.dispose());
    this.geos.forEach((g) => g.dispose());
    this.aoMaterial?.map?.dispose();
    this.aoMaterial?.dispose();
    this.logoMaterial?.map?.dispose();
    this.logoMaterial?.dispose();
    this.ink.dispose();
    this.blockedInk.dispose();
    this.ramp.dispose();
  }
}
