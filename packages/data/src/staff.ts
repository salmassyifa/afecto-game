// Ported from prototype/index.html (const STAFF). Final GDD §4.5.

export type StaffId = 'cashier' | 'busser' | 'junior' | 'senior' | 'chef' | 'manager';

export interface StaffRole {
  id: StaffId;
  name: string;
  unlockLevel: number;
  /** Wage in coins per shift. */
  wage: number;
  max: number;
  description: string;
}

export const STAFF: readonly StaffRole[] = [
  {
    id: 'cashier',
    name: 'Cashier',
    unlockLevel: 5,
    wage: 15,
    max: 1,
    description: 'Takes orders, so customers wait longer: +15% patience.',
  },
  {
    id: 'busser',
    name: 'Cleaner / Busser',
    unlockLevel: 5,
    wage: 10,
    max: 1,
    description: 'Clears a dirty table every 2 seconds so new guests can sit.',
  },
  {
    id: 'junior',
    name: 'Junior Barista',
    unlockLevel: 10,
    wage: 25,
    max: 2,
    description: 'Brews an order every 9 seconds. Makes a mistake 12% of the time.',
  },
  {
    id: 'senior',
    name: 'Senior Barista',
    unlockLevel: 10,
    wage: 40,
    max: 1,
    description: 'Brews an order every 5 seconds. Only 2% mistakes.',
  },
  {
    id: 'chef',
    name: 'Pastry Chef',
    unlockLevel: 15,
    wage: 35,
    max: 1,
    description: 'Guests buy pastries before leaving. More with high comfort.',
  },
  {
    id: 'manager',
    name: 'Floor Manager',
    unlockLevel: 15,
    wage: 45,
    max: 1,
    description: 'All staff work 25% faster, and customers get +10% patience.',
  },
];

/** GDD §4.5: the hire fee is the role's wage times this many shifts. */
export const HIRE_FEE_SHIFTS = 12;

/** GDD §4.3: the staff cap counts the owner, who is always on duty. */
export const OWNER_STAFF_SLOTS = 1;
