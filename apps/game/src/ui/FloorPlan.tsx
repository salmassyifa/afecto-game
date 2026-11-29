import { analyzeLayout, doorIndex, type GameState, type Seat } from '@afecto/core';
import type { ItemId } from '@afecto/data';

const CELL = 40;
const INK = '#2C1E16';

/** One furniture glyph in a 40x40 cell, from the prototype's glyph(). */
function Glyph({ kind, x, y }: { kind: ItemId; x: number; y: number }) {
  const s = { stroke: INK, 'stroke-width': 2 };
  switch (kind) {
    case 'table':
      return (
        <>
          <circle cx={x + 20} cy={y + 20} r="10" fill="#FFFDF9" {...s} />
          <rect x={x + 3} y={y + 14} width="6" height="12" rx="2" fill="#C85A32" />
          <rect x={x + 31} y={y + 14} width="6" height="12" rx="2" fill="#C85A32" />
        </>
      );
    case 'stool':
      return <circle cx={x + 20} cy={y + 20} r="8" fill="#5D8A66" {...s} />;
    case 'lamp':
      return <circle cx={x + 20} cy={y + 20} r="10" fill="#E6B85C" {...s} />;
    case 'art':
      return (
        <>
          <rect x={x + 8} y={y + 10} width="24" height="20" fill="#FFFDF9" {...s} />
          <rect x={x + 12} y={y + 14} width="8" height="8" fill="#C85A32" />
        </>
      );
    case 'plant':
      return <circle cx={x + 20} cy={y + 20} r="11" fill="#5D8A66" {...s} />;
    case 'sofa':
      return <rect x={x + 4} y={y + 10} width="32" height="20" rx="5" fill="#5D8A66" {...s} />;
    case 'pastry':
      return (
        <>
          <rect x={x + 5} y={y + 10} width="30" height="20" rx="4" fill="#FFFDF9" {...s} />
          <circle cx={x + 20} cy={y + 20} r="4" fill="#E6B85C" />
        </>
      );
    case 'communal':
      return <rect x={x + 5} y={y + 11} width="30" height="18" rx="3" fill="#FFFDF9" {...s} />;
    case 'patio':
      return <circle cx={x + 20} cy={y + 20} r="15" fill="#C85A32" {...s} />;
    case 'stage':
      return <rect x={x + 3} y={y + 3} width="34" height="34" rx="5" fill="#6B432D" {...s} />;
  }
}

/** Where a seat's marker sits inside its cell. */
function seatPos(kind: ItemId, x: number, y: number, slot: number): [number, number] {
  if (kind === 'stool') return [x + 20, y + 20];
  if (kind === 'communal')
    return [
      [x + 12, y + 7],
      [x + 28, y + 7],
      [x + 12, y + 33],
      [x + 28, y + 33],
    ][slot] as [number, number];
  if (kind === 'sofa') return [x + 12 + slot * 16, y + 22];
  return [
    [x + 6, y + 20],
    [x + 34, y + 20],
  ][slot] as [number, number];
}

export interface FloorPlanProps {
  state: GameState;
  /** `edit` greens the free walkable cells, like the 3D build mode. */
  mode?: 'live' | 'edit';
  seats?: readonly Seat[];
  /** Tap on a cell below the counter row, same handler as the 3D tile taps. */
  onCell?: (cell: number, mode: 'live' | 'build') => void;
}

/**
 * 2D floor plan, the no-WebGL fallback (Final GDD §9.1). Ported from the prototype's planSVG.
 */
export function FloorPlan({ state, mode = 'live', seats = [], onCell }: FloorPlanProps) {
  const { n, cells } = state.grid;
  const size = n * CELL;
  const layout = analyzeLayout(state.grid, state.golden);
  const door = doorIndex(n);
  const tiles = [];
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    let fill = (r + c) % 2 ? '#E9D7BC' : '#FBF3E6';
    if (mode === 'edit' && r > 0 && !cells[i] && layout.reach.has(i)) fill = '#D3E6D2';
    tiles.push(<rect key={i} x={c * CELL} y={r * CELL} width={CELL} height={CELL} fill={fill} />);
  }
  return (
    <div class="plan2d">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        role="img"
        aria-label={`Floor plan, ${n} by ${n}`}
      >
        {tiles}
        <rect x="0" y="0" width={size} height={CELL} fill="#9A6141" />
        <rect
          x="2"
          y="22"
          width={size - 4}
          height="14"
          rx="3"
          fill="#FFFDF9"
          stroke={INK}
          stroke-width="2"
        />
        <rect x={(door % n) * CELL + 4} y={size - 7} width={CELL - 8} height="7" fill="#C85A32" />
        {cells.map((kind, i) =>
          kind ? (
            <g key={i} opacity={layout.blocked.includes(i) ? 0.4 : 1}>
              <Glyph kind={kind} x={(i % n) * CELL} y={Math.floor(i / n) * CELL} />
            </g>
          ) : null,
        )}
        {seats.map((t) => {
          const kind = cells[t.cell];
          if (!kind || t.state === 'free') return null;
          const [px, py] = seatPos(
            kind,
            (t.cell % n) * CELL,
            Math.floor(t.cell / n) * CELL,
            t.slot,
          );
          return t.state === 'occupied' ? (
            <circle
              key={`${t.cell}:${t.slot}`}
              cx={px}
              cy={py}
              r="6"
              fill="#E6B85C"
              stroke={INK}
              stroke-width="1.5"
            />
          ) : (
            <circle
              key={`${t.cell}:${t.slot}`}
              cx={px}
              cy={py}
              r="5"
              fill="#fff"
              stroke="#6B432D"
              stroke-width="2"
            />
          );
        })}
        {onCell &&
          Array.from({ length: n * n - n }, (_, k) => k + n).map((i) => (
            <rect
              key={i}
              x={(i % n) * CELL}
              y={Math.floor(i / n) * CELL}
              width={CELL}
              height={CELL}
              fill="transparent"
              style="cursor:pointer"
              onClick={() => onCell(i, mode === 'edit' ? 'build' : 'live')}
            />
          ))}
      </svg>
    </div>
  );
}
