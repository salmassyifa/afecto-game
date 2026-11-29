// Shift tuning values, ported from prototype/index.html (startShift, spawn, tick, second,
// earnings, complete, wrong, endShift). Every number here is a GDD value; the section is noted.

export const SHIFT = {
  /** GDD §4.9: a shift lasts 60 s and runs in 100 ms ticks. */
  durationS: 60,
  tickS: 0.1,
  /** GDD §4.2: the cup holds up to 6 layers. */
  cupLayers: 6,

  /** GDD §4.6: queue, arrivals and patience. */
  queueMax: 4,
  firstArrivalS: 0.4,
  arrival: { baseS: 4.2, perStar: 0.55, minS: 1.2, jitter: 0.2 },
  patience: {
    baseS: 22,
    perLevel: 0.25,
    minS: 12,
    cashier: 1.15,
    manager: 1.1,
    noPath: 0.67,
    /** Drink complexity: × (complexityBase + complexityPerLayer × recipe length). */
    complexityBase: 0.85,
    complexityPerLayer: 0.08,
    vip: 0.85,
    bonusS: 2,
  },
  /** GDD §4.6: seated time = min(maxS, baseS + comfort / comfortDiv) + bonusS. */
  seated: { baseS: 5, comfortDiv: 12, maxS: 14, bonusS: 3 },

  /** GDD §4.7: earnings. */
  tip: { above: 0.6, min: 0.2, max: 0.5, golden: 1.1 },
  comfortBonus: { div: 150, max: 0.5 },
  vipMultiplier: 2,
  receiptMultiplier: 2,
  /** GDD §4.7: second sales when a seated guest leaves. */
  secondSale: {
    chef: { base: 0.2, comfortDiv: 200, max: 0.75, display: 1.3, price: 25 },
    noChef: { minComfort: 30, comfortDiv: 300, price: 20 },
  },

  /** GDD §4.8: satisfaction outcomes. Served while patience > lateBelow is green. */
  outcome: { green: 1, late: 0.5, lost: 0, lateBelow: 0.3, window: 20 },

  /** GDD §4.8: VIP boost changes, clamped to [min, max], decaying each shift. */
  boost: {
    min: -1,
    max: 1,
    wrong: 0.1,
    vipWrong: 0.35,
    vipLost: 0.25,
    vipLate: 0.25,
    vipGreen: 0.25,
    bloggerGreen: 0.5,
    /** Patience fraction above which a VIP counts as served green. */
    vipGreenAbove: 0.6,
    shiftDecay: 0.7,
  },
  /** GDD §4.8: VIPs appear from minStars with chance base + perStar × (stars − minStars). */
  vip: { minStars: 3, base: 0.06, perStar: 0.05 },
  /** GDD §4.8: reaching this level guarantees a Food Blogger visit. */
  bloggerLevel: 6,

  /** GDD §4.8: popularity = 1 + perTier × tier + min(comfortMax, comfort / comfortDiv) + satWeight × satisfaction + boost. */
  popularity: {
    base: 1,
    perTier: 0.4,
    comfortDiv: 60,
    comfortMax: 1.5,
    satWeight: 1.2,
    /** Satisfaction before any outcome is recorded. */
    neutralSat: 0.5,
    min: 1,
    max: 5,
  },
  /** GDD §4.6: drink choice weight is 1 + weightStep × index among unlocked drinks. */
  drinkWeightStep: 0.5,

  /** GDD §4.5: staff effects during a shift. */
  staff: {
    busserIntervalS: 2,
    managerSpeed: 1.25,
    /** Staff work slower when no path reaches the counter. */
    noPathSpeed: 0.6,
    junior: { intervalS: 9, mistake: 0.12 },
    senior: { intervalS: 5, mistake: 0.02 },
  },

  /** GDD §4.1: XP per served drink = base + perLayer × recipe length; staff serves earn staffShare of it. */
  xp: { base: 10, perLayer: 3, staffShare: 0.5 },

  /** GDD §5.3: the Golden Espresso Machine adds this much comfort. */
  goldenComfort: 15,
} as const;
