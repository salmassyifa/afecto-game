// Isometric orthographic camera, auto-fitted with room for the HUD. Final GDD §6.1.
import * as THREE from 'three';
import { WORLD } from './config';

/**
 * Places the camera on the true-isometric axis and sizes the view to hold an n x n shop with
 * the HUD's height left free at the top. Ported from the prototype's fit().
 */
export function fitCamera(
  camera: THREE.OrthographicCamera,
  w: number,
  h: number,
  hudPx: number,
  n: number,
): void {
  const c = WORLD.camera;
  const back = WORLD.backDepth;
  const hud = Math.min(h * c.maxHudShare, hudPx + c.hudPaddingPx);
  const aspect = w / h;
  const needW = n * c.needWidth.perTile + c.needWidth.margin + back * c.needWidth.perBack;
  const needH = n * c.needHeight.perTile + c.needHeight.margin + back * c.needHeight.perBack;
  const free = Math.max(c.minFreeShare, 1 - hud / h);
  const viewH = Math.max(needH, needW / aspect) / free;
  const offset = ((hud / h) * viewH) / 2;
  camera.left = (-viewH * aspect) / 2;
  camera.right = (viewH * aspect) / 2;
  camera.top = viewH / 2 + offset;
  camera.bottom = -viewH / 2 + offset;
  const az = THREE.MathUtils.degToRad(c.azimuthDeg);
  const el = THREE.MathUtils.degToRad(c.elevationDeg);
  const target = new THREE.Vector3(c.target.x, c.target.y, c.target.z - back / 2);
  camera.position.set(
    target.x + c.distance * Math.cos(el) * Math.sin(az),
    target.y + c.distance * Math.sin(el),
    target.z + c.distance * Math.cos(el) * Math.cos(az),
  );
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}
