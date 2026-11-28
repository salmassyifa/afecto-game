// Ported from prototype/index.html (const ING). Values must match the Final GDD §4.2.

export type IngredientId =
  'shot' | 'water' | 'milk' | 'foam' | 'ice' | 'choc' | 'caramel' | 'honey';

export interface Ingredient {
  id: IngredientId;
  name: string;
  /** Swatch colour used in the order panel and cup fill. */
  color: string;
  /** Player level at which the ingredient unlocks. */
  unlockLevel: number;
}

export const INGREDIENTS: Record<IngredientId, Ingredient> = {
  shot: { id: 'shot', name: 'Espresso', color: '#5a2e1a', unlockLevel: 1 },
  water: { id: 'water', name: 'Hot water', color: '#b0764a', unlockLevel: 1 },
  milk: { id: 'milk', name: 'Steamed milk', color: '#f1dcc0', unlockLevel: 1 },
  foam: { id: 'foam', name: 'Foam', color: '#fffaf2', unlockLevel: 2 },
  ice: { id: 'ice', name: 'Ice', color: '#cfe9f2', unlockLevel: 5 },
  choc: { id: 'choc', name: 'Chocolate', color: '#3b1d12', unlockLevel: 12 },
  caramel: { id: 'caramel', name: 'Caramel', color: '#d9902f', unlockLevel: 18 },
  honey: { id: 'honey', name: 'Honey', color: '#f0b82e', unlockLevel: 25 },
};
