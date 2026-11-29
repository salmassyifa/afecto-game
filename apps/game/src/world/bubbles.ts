// Order bubbles with patience rings, mood pop-ups, "Tap to clear" labels and staff name tags.
// DOM elements projected over the canvas. Ported from the prototype's bubble code.
// Final GDD §6.6 (in-world indicators). Styles live in ui/styles.css (.bub and friends).
import type { Guest } from '@afecto/core';
import { INGREDIENTS, PALETTE, type IngredientId } from '@afecto/data';
import { WORLD } from './config';

interface Bubble {
  el: HTMLElement;
  /** Seconds left before the bubble drops itself; 0 means it stays. */
  ttl: number;
  lift: number;
  ring?: SVGElement | null;
}

const HEART = `<svg width="17" height="15" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5 15 2 12 2 7.5A5 5 0 0 1 12 5a5 5 0 0 1 10 2.5C22 12 19 15 12 21z" fill="${PALETTE.coral}" stroke="#3E2723" stroke-width="2"/></svg>`;
const STAR = `<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" fill="${PALETTE.gold}" stroke="#2C1E16" stroke-width="2"/></svg>`;

/** Layered cup icon for an order (one coloured band per ingredient). */
function cupIcon(recipe: readonly IngredientId[], w: number): string {
  const hh = Math.round(w * 1.15);
  const lh = (hh - 6) / 6;
  const bands = recipe
    .map(
      (k, i) =>
        `<rect x="3" y="${hh - 3 - (i + 1) * lh}" width="${w - 8}" height="${lh + 0.4}" fill="${INGREDIENTS[k].color}"/>`,
    )
    .join('');
  return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" aria-hidden="true"><rect x="2" y="2" width="${w - 6}" height="${hh - 4}" rx="3" fill="#fff"/>${bands}<rect x="2" y="2" width="${w - 6}" height="${hh - 4}" rx="3" fill="none" stroke="#2C1E16" stroke-width="2"/></svg>`;
}

/** Positions an element at a screen point, centred above it. */
export function placeAt(el: HTMLElement, x: number, y: number): void {
  el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
}

export interface BubbleHandlers {
  /** A guest's order bubble was tapped. */
  onGuest: (id: number) => void;
  /** A "Tap to clear" label was tapped. */
  onClear: (cell: number) => void;
}

/** The overlay layer. */
export class Bubbles {
  readonly el: HTMLDivElement;
  private readonly bubs = new Map<number, Bubble>();
  private readonly tags = new Map<number, HTMLElement>();
  private readonly onClick = (e: Event): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.bub');
    if (!b || b.classList.contains('mood')) return;
    if (b.dataset['g'] !== undefined) this.handlers.onGuest(Number(b.dataset['g']));
    else if (b.dataset['cell'] !== undefined) this.handlers.onClear(Number(b.dataset['cell']));
  };

  constructor(
    host: HTMLElement,
    private readonly handlers: BubbleHandlers,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'bubs';
    this.el.addEventListener('click', this.onClick);
    host.appendChild(this.el);
  }

  private show(id: number, html: string, cls: string, ttl: number, lift: number): HTMLElement {
    this.drop(id);
    const d = document.createElement('div');
    d.className = 'bub ' + cls;
    d.innerHTML = html;
    d.dataset['g'] = String(id);
    this.el.appendChild(d);
    this.bubs.set(id, { el: d, ttl, lift });
    return d;
  }

  /** Order bubble: patience ring around the cup icon, drink name, archetype or VIP label. */
  order(guest: Guest, label: string, selected: boolean): void {
    const r = 16.5;
    const html = `<span class="ring"><svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}" fill="#FFFDF9" stroke="#EFE6D8" stroke-width="4.5"/><circle class="pr" cx="20" cy="20" r="${r}" fill="none" stroke="${PALETTE.sage}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${WORLD.patienceRing.circumference}" stroke-dashoffset="0" transform="rotate(-90 20 20)"/></svg>${cupIcon(guest.drink.recipe, 17)}</span><span><b>${guest.drink.name}</b><small>${guest.vip ? `${guest.vip} · pays double` : label}</small></span>`;
    const e = this.show(
      guest.id,
      html,
      (guest.vip ? 'vip ' : '') + (selected ? 'sel' : ''),
      0,
      (guest.id % 2) * WORLD.anim.queueLift,
    );
    this.bubs.get(guest.id)!.ring = e.querySelector('.pr');
  }

  /** Satisfaction pop-up (coral heart) such as "Enjoying" or "Thanks!". */
  heart(id: number, text: string, ttl: number, lift = 0): void {
    this.show(id, `${HEART} ${text}`, 'mood heart', ttl, lift);
  }

  /** Problem pop-up such as "Too slow!". */
  problem(id: number, text: string, ttl: number): void {
    this.show(id, text, 'mood bad', ttl, 0);
  }

  drop(id: number): void {
    this.bubs.get(id)?.el.remove();
    this.bubs.delete(id);
  }

  /** Marks the selected order with the terracotta border. */
  select(id: number | null): void {
    this.bubs.forEach((b, k) => b.el.classList.toggle('sel', k === id));
  }

  /** Staff name tag, turned gold while the person works (class `busy`). */
  crewTag(text: string, isOwner: boolean): HTMLElement {
    const d = document.createElement('div');
    d.className = 'bub crewt' + (isOwner ? ' me' : '');
    d.textContent = text;
    this.el.appendChild(d);
    return d;
  }

  /** Shows or hides the "Tap to clear" label for a cell. */
  setClearTag(cell: number, on: boolean): void {
    const has = this.tags.has(cell);
    if (on && !has) {
      const d = document.createElement('div');
      d.className = 'bub clr';
      d.dataset['cell'] = String(cell);
      d.innerHTML = `${STAR} Tap to clear`;
      this.el.appendChild(d);
      this.tags.set(cell, d);
    } else if (!on && has) {
      this.tags.get(cell)!.remove();
      this.tags.delete(cell);
    }
  }

  /** Moves every bubble over its guest, counts down timed ones and updates the patience rings. */
  update(
    dt: number,
    guestAnchor: (id: number) => { x: number; y: number } | null,
    cupAnchor: (cell: number) => { x: number; y: number } | null,
    patience: (id: number) => number | null,
  ): void {
    const { circumference, green, gold } = WORLD.patienceRing;
    for (const [id, b] of this.bubs) {
      const p = guestAnchor(id);
      if (!p) {
        this.drop(id);
        continue;
      }
      if (b.ttl) {
        b.ttl -= dt;
        if (b.ttl <= 0) {
          this.drop(id);
          continue;
        }
      }
      placeAt(b.el, p.x, p.y);
      if (b.ring) {
        const f = patience(id);
        if (f !== null) {
          b.ring.setAttribute('stroke-dashoffset', (circumference * (1 - f)).toFixed(1));
          b.ring.setAttribute(
            'stroke',
            f > green ? PALETTE.sage : f > gold ? PALETTE.gold : PALETTE.terracotta,
          );
        }
      }
    }
    for (const [cell, el] of this.tags) {
      const p = cupAnchor(cell);
      if (!p) {
        el.remove();
        this.tags.delete(cell);
        continue;
      }
      placeAt(el, p.x, p.y);
    }
  }

  /** The world-space lift of a bubble above the head (used by the caller to build its anchor). */
  lift(id: number): number {
    return this.bubs.get(id)?.lift ?? 0;
  }

  /** Removes every bubble and tag. */
  clear(): void {
    this.bubs.forEach((b) => b.el.remove());
    this.bubs.clear();
    this.tags.forEach((t) => t.remove());
    this.tags.clear();
  }

  dispose(): void {
    this.el.removeEventListener('click', this.onClick);
    this.el.remove();
  }
}
