// Ported from prototype/index.html (const TIERS). Final GDD §4.3.

export interface ShopTier {
  name: string;
  unlockLevel: number;
  /** Grid size: the shop floor is gridSize × gridSize tiles. */
  gridSize: number;
  maxStaff: number;
  /** Expansion fee in coins. */
  fee: number;
  unlocks: string;
}

export const TIERS: readonly ShopTier[] = [
  {
    name: 'Kiosk',
    unlockLevel: 1,
    gridSize: 4,
    maxStaff: 1,
    fee: 0,
    unlocks: 'Basic espresso, 2 tables',
  },
  {
    name: 'Corner Café',
    unlockLevel: 5,
    gridSize: 6,
    maxStaff: 3,
    fee: 500,
    unlocks: 'Cashier, Busser, Iced Coffee, plants, a street window',
  },
  {
    name: 'Neighborhood Bistro',
    unlockLevel: 10,
    gridSize: 8,
    maxStaff: 5,
    fee: 2000,
    unlocks: 'Baristas, pastry display, sofas',
  },
  {
    name: 'Afecto Flagship',
    unlockLevel: 20,
    gridSize: 12,
    maxStaff: 8,
    fee: 6000,
    unlocks: 'Floor Manager, outdoor patio, live music stage',
  },
];
