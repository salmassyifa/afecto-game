import * as THREE from 'three';
import { cellToWorld, type GameState } from '@afecto/core';
import { PALETTE, TIERS } from '@afecto/data';

/**
 * Three.js scene. Keeps the prototype's small API (rebuild, guestIn, guestSeat, guestOut,
 * standUp, cup, act, busser, select) so rules and rendering stay separate (RFC §2).
 *
 * Starter version: orthographic isometric camera and the floor grid. Port the prototype's
 * toon materials, outlines, characters, furniture and city here (RFC §10 step 2).
 *
 * Note for the port: the rim-light shader hook used the `output_fragment` chunk, which is
 * `opaque_fragment` since three r154 (RFC §4.1).
 */
export class World {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly shop = new THREE.Group();
  private readonly resizeObserver: ResizeObserver;
  private running = false;
  private frame = 0;
  private gridN = 4;

  private constructor(
    private readonly host: HTMLElement,
    renderer: THREE.WebGLRenderer,
  ) {
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    this.scene.background = new THREE.Color(PALETTE.cream);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c09e, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(6, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun, this.shop);

    this.camera.position.set(10, 10, 10);
    this.camera.lookAt(0, 0, 0);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  /** Returns null when WebGL is unavailable, so the caller can show the 2D fallback. */
  static create(host: HTMLElement): World | null {
    try {
      return new World(host, new THREE.WebGLRenderer({ antialias: true }));
    } catch {
      return null;
    }
  }

  rebuild(state: GameState): void {
    this.shop.clear();
    const n = TIERS[state.tier]?.gridSize ?? state.grid.n;
    const tileGeo = new THREE.BoxGeometry(0.98, 0.1, 0.98);
    const light = new THREE.MeshLambertMaterial({ color: PALETTE.cream });
    const dark = new THREE.MeshLambertMaterial({ color: PALETTE.tile });
    for (let i = 0; i < n * n; i++) {
      const { x, z } = cellToWorld(i, n);
      const tile = new THREE.Mesh(tileGeo, (i + Math.floor(i / n)) % 2 ? dark : light);
      tile.position.set(x, -0.05, z);
      tile.receiveShadow = true;
      this.shop.add(tile);
    }
    this.gridN = n;
    this.fit(n);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(loop);
    };
    loop();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private fit(n: number): void {
    const size = n * 0.9 + 2;
    const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight);
    this.camera.left = (-size * aspect) / 2;
    this.camera.right = (size * aspect) / 2;
    this.camera.top = size / 2;
    this.camera.bottom = -size / 2;
    this.camera.updateProjectionMatrix();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    this.renderer.setSize(w, h, false);
    this.fit(this.gridN);
  }
}
