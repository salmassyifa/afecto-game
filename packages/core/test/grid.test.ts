import { describe, expect, it } from 'vitest';
import { cellToWorld, createGrid, doorIndex, freshState } from '../src';

describe('grid', () => {
  it('centres the grid on the origin', () => {
    expect(cellToWorld(0, 4)).toEqual({ x: -1.5, z: -1.5 });
    expect(cellToWorld(15, 4)).toEqual({ x: 1.5, z: 1.5 });
  });

  it('puts the door in the middle of the street row', () => {
    expect(doorIndex(4)).toBe(14);
    expect(doorIndex(12)).toBe(11 * 12 + 6);
  });

  it('creates an empty grid', () => {
    expect(createGrid(6).cells).toHaveLength(36);
  });

  it('fresh save matches the prototype starting shop', () => {
    const s = freshState(new Date(2026, 10, 28));
    expect(s.coins).toBe(150);
    expect(s.weekId).toBe('2026-11-23');
    expect(s.grid.cells.filter(Boolean).sort()).toEqual(['plant', 'stool', 'table']);
  });
});
