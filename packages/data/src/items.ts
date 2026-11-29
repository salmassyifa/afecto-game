// Ported from prototype/index.html (const ITEMS). Final GDD §4.4.

export type ItemId =
  'table' | 'stool' | 'lamp' | 'art' | 'plant' | 'sofa' | 'pastry' | 'communal' | 'patio' | 'stage';

export interface Item {
  id: ItemId;
  name: string;
  cost: number;
  comfort: number;
  seats: number;
  /** Index into TIERS of the first tier that can place this item. */
  minTier: number;
  /** Extra effect text shown in the shop sheet. */
  effect?: string;
  swatch: string;
}

export const ITEMS: Record<ItemId, Item> = {
  table: {
    id: 'table',
    name: 'Small table',
    cost: 40,
    comfort: 2,
    seats: 2,
    minTier: 0,
    swatch: '#FFFDF9',
  },
  stool: {
    id: 'stool',
    name: 'Bar stool',
    cost: 20,
    comfort: 1,
    seats: 1,
    minTier: 0,
    swatch: '#5D8A66',
  },
  lamp: {
    id: 'lamp',
    name: 'Warm lamp',
    cost: 35,
    comfort: 3,
    seats: 0,
    minTier: 0,
    swatch: '#E6B85C',
  },
  art: {
    id: 'art',
    name: 'Wall art easel',
    cost: 60,
    comfort: 5,
    seats: 0,
    minTier: 0,
    swatch: '#C85A32',
  },
  plant: {
    id: 'plant',
    name: 'Monstera plant',
    cost: 30,
    comfort: 4,
    seats: 0,
    minTier: 1,
    swatch: '#5D8A66',
  },
  sofa: {
    id: 'sofa',
    name: 'Lounge sofa',
    cost: 120,
    comfort: 8,
    seats: 2,
    minTier: 2,
    swatch: '#5D8A66',
  },
  pastry: {
    id: 'pastry',
    name: 'Pastry display',
    cost: 150,
    comfort: 3,
    seats: 0,
    minTier: 2,
    effect: '+30% pastry sales',
    swatch: '#E6B85C',
  },
  communal: {
    id: 'communal',
    name: 'Communal table',
    cost: 160,
    comfort: 4,
    seats: 4,
    minTier: 3,
    swatch: '#FFFDF9',
  },
  patio: {
    id: 'patio',
    name: 'Patio table',
    cost: 100,
    comfort: 6,
    seats: 2,
    minTier: 3,
    swatch: '#C85A32',
  },
  stage: {
    id: 'stage',
    name: 'Live music stage',
    cost: 400,
    comfort: 20,
    seats: 0,
    minTier: 3,
    swatch: '#2C1E16',
  },
};

/** GDD §4.4: removing an item refunds this share of its cost, rounded down. */
export const REMOVE_REFUND = 0.5;
