import type { AnimationClip, Object3D, Scene } from 'three';

/**
 * One interface per asset (RFC §7.1) so a procedural builder and an authored .glb
 * can be swapped without touching world/.
 */
export interface BuiltAsset {
  root: Object3D;
  /** Named attachment points: seats, cup spots, hands, bubble anchor. */
  anchors: Record<string, Object3D>;
  animations: AnimationClip[];
}

export interface AssetBuilder<Opts = Record<string, unknown>> {
  build(scene: Scene, opts: Opts): BuiltAsset | Promise<BuiltAsset>;
}

/** Clip names every authored character must ship (RFC §7.2). */
export const CHARACTER_CLIPS = [
  'Idle',
  'Walk',
  'Run',
  'Use_POS',
  'Clean_Table',
  'Brew_Junior',
  'Brew_Senior',
  'Prep_Pastry',
  'Sit_Idle',
  'Sit_Drink',
  'Sit_Work',
] as const;
