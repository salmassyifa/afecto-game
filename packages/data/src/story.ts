// Ported from prototype/index.html (const STORY). Final GDD §2.

export interface StoryChapter {
  /** Level at which the chapter card is shown. */
  level: number;
  title: string;
  text: string;
  goal: string;
}

export const STORY: readonly StoryChapter[] = [
  {
    level: 0,
    title: 'Prologue: The Humble Cart',
    text: 'You inherit a tiny, slightly rundown corner lot with a single vintage espresso machine and a big dream: to bring the warmth and community spirit of Afecto to the neighborhood. Armed with passion, a broom and a bag of Afecto’s house-blend beans, you are cashier, barista and cleaner all at once.',
    goal: 'Open for business and serve your first guests.',
  },
  {
    level: 1,
    title: 'Act I: The Solo Hustle',
    text: 'Word spreads about a new barista who puts genuine care into every cup. Regulars recognise your dedication, but doing everything alone is exhausting. To grow, reinvest your tips into better seating and, soon, your first helping hand.',
    goal: 'Reach level 5, expand to the Corner Café and hire a Cashier or Busser.',
  },
  {
    level: 6,
    title: 'Act II: Growing the Family',
    text: 'With a Cashier taking orders, you can focus on latte art and brewing speed. A local food blogger is coming. Impress them with fast service and a cozy room and Afecto becomes a local hotspot. Patio seating and specialists like Pastry Chefs follow.',
    goal: 'Serve the Food Blogger while their patience is green, then reach the Neighborhood Bistro.',
  },
  {
    level: 16,
    title: 'Act III: The Community Hub',
    text: 'Afecto is now the heart of the city. Musicians play in the corner, students study at the communal tables, and the smell of fresh roasting fills the street. You run a full team and compete with other Afecto Branch Owners to be named Flagship of the Week.',
    goal: 'Open the Afecto Flagship and finish a week at #1 on the leaderboard.',
  },
];

export const VIPS = ['Coffee Critic', 'Influencer', 'Food Blogger'] as const;
export type VipKind = (typeof VIPS)[number];

/** GDD §2: the shop name can be at most this many characters. */
export const SHOP_NAME_MAX_LENGTH = 24;
