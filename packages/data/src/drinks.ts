// Ported from prototype/index.html (const DRINKS). Final GDD §4.2.
import type { IngredientId } from './ingredients';

export interface Drink {
  name: string;
  /** Ordered recipe: the player must add these ingredients in this order. */
  recipe: readonly IngredientId[];
  unlockLevel: number;
  /** Base price in coins before tips and comfort bonus. */
  price: number;
}

export const DRINKS: readonly Drink[] = [
  { name: 'Espresso', recipe: ['shot'], unlockLevel: 1, price: 30 },
  { name: 'Americano', recipe: ['shot', 'water'], unlockLevel: 1, price: 35 },
  { name: 'Latte', recipe: ['shot', 'milk', 'foam'], unlockLevel: 2, price: 45 },
  { name: 'Iced Coffee', recipe: ['ice', 'shot', 'water'], unlockLevel: 5, price: 40 },
  { name: 'Cortado', recipe: ['shot', 'milk'], unlockLevel: 7, price: 40 },
  { name: 'Cappuccino', recipe: ['shot', 'foam', 'foam'], unlockLevel: 8, price: 45 },
  { name: 'Mocha', recipe: ['shot', 'choc', 'milk', 'foam'], unlockLevel: 12, price: 55 },
  { name: 'Flat White', recipe: ['shot', 'shot', 'milk'], unlockLevel: 14, price: 50 },
  {
    name: 'Afecto House Special',
    recipe: ['shot', 'shot', 'caramel', 'milk', 'foam'],
    unlockLevel: 18,
    price: 70,
  },
  {
    name: 'Iced Caramel Latte',
    recipe: ['ice', 'shot', 'caramel', 'milk'],
    unlockLevel: 22,
    price: 60,
  },
  { name: 'Honey Latte', recipe: ['shot', 'honey', 'milk', 'foam'], unlockLevel: 25, price: 60 },
];
