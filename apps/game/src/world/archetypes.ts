// Who is in the shop and what they wear. Ported from the prototype's CUST, STAFFO, SKIN, HAIR and
// crewRoles. Final GDD §6.4 (archetype tables). Customers are assigned in rotation by guest id.
import type { StaffId } from '@afecto/data';
import type { CharacterOpts } from '../assets/procedural/character';

export type Outfit = Omit<CharacterOpts, 'skin' | 'hair'>;
export type CrewRole = 'founder' | StaffId;

export const SKIN = [0xf2cba6, 0xe0ac85, 0xc68e64, 0x9a6845, 0xf5d2b5];
export const HAIR = [0x3b2a20, 0x6b432d, 0x8e5a35, 0x2c1e16, 0xa86b3c];

/** Customer archetypes with the label shown on the order bubble. */
export const CUSTOMERS: readonly (Outfit & { label: string })[] = [
  {
    label: 'Student',
    top: { type: 'hoodie', col: 0x5d8a66 },
    pants: 0x4e6378,
    shoes: 0x4f7a5a,
    hairS: 'messy',
    back: true,
    handR: 'book',
    sit: 'read',
  },
  {
    label: 'Remote worker',
    top: { type: 'sweater', col: 0xe6b85c },
    pants: 0x4e6378,
    shoes: 0x3e2723,
    hairS: 'short',
    glasses: true,
    handL: 'laptop',
    sit: 'work',
  },
  {
    label: 'Coffee enthusiast',
    top: { type: 'stripe', col: 0xfffdf9, stripe: 0x6b432d },
    pants: 0x3b2f2f,
    shoes: 0xc85a32,
    hairS: 'long',
    hat: 'beanie',
    hatc: 0xc85a32,
    tote: true,
    handR: 'takeaway',
    sit: 'drink',
  },
  {
    label: 'Casual visitor',
    top: { type: 'jacket', col: 0x5b7c99, inner: 0xfffdf9 },
    pants: 0x6b7a4a,
    shoes: 0xfffdf9,
    hairS: 'side',
    idle: 'clasp',
    sit: 'drink',
  },
  {
    label: 'Businessperson',
    top: { type: 'blazer', col: 0x3f3a3a, inner: 0xfffdf9 },
    pants: 0x5a4535,
    shoes: 0x3e2723,
    hairS: 'side',
    handL: 'briefcase',
    watch: true,
    idle: 'watch',
    sit: 'drink',
  },
];

export const STAFF_OUTFITS: Record<CrewRole, Outfit> = {
  founder: {
    top: { type: 'tee', col: 0xf3ebdd },
    pants: 0x4e6378,
    hairS: 'long',
    apron: 0xc85a32,
    logo: true,
  },
  cashier: {
    top: { type: 'stripe', col: 0xfffdf9, stripe: 0x6b432d },
    pants: 0x5a4535,
    shoes: 0x4f7a5a,
    hairS: 'bun',
    apron: 0x5d8a66,
    logo: true,
    handR: 'pos',
    work: 'pos',
  },
  busser: {
    top: { type: 'tee', col: 0x3f3a3a },
    pants: 0x4e6378,
    hairS: 'short',
    hat: 'cap',
    hatc: 0x6b432d,
    apron: 0x6b4a35,
    tool: true,
    handR: 'spray',
    handL: 'towel',
    work: 'clean',
  },
  junior: {
    top: { type: 'tee', col: 0xf3ebdd },
    pants: 0x4e6378,
    shoes: 0xc85a32,
    hairS: 'messy',
    apron: 0xc69c6d,
    handR: 'tamper',
    work: 'tamp',
  },
  senior: {
    top: { type: 'shirt', col: 0x8a7a62 },
    rolled: true,
    pants: 0x4e6378,
    hairS: 'short',
    beard: true,
    apron: 0x4a2e22,
    logo: true,
    handR: 'pitcher',
    work: 'pour',
  },
  chef: {
    top: { type: 'chef', col: 0xfffdf9 },
    pants: 0x3b2f2f,
    shoes: 0xfffdf9,
    hairS: 'bun',
    hat: 'toque',
    handR: 'tongs',
    handL: 'tray',
    work: 'pastry',
  },
  manager: {
    top: { type: 'blazer', col: 0x2f2a2a, inner: 0xfffdf9 },
    pants: 0x5a4535,
    hairS: 'long',
    handL: 'clipboard',
    handR: 'tablet',
    idle: 'clipboard',
  },
};

/** Name tag text per role (GDD §6.4). */
export const ROLE_NAMES: Record<CrewRole, string> = {
  founder: 'You',
  cashier: 'Cashier',
  junior: 'Junior barista',
  senior: 'Senior barista',
  chef: 'Pastry chef',
  manager: 'Floor manager',
  busser: 'Busser',
};

/** Where each role stands along the work strip, 0 (left) to 1 (right). */
export const CREW_SLOT: Record<CrewRole, number> = {
  founder: 0.16,
  senior: 0.46,
  junior: 0.3,
  chef: 0.58,
  manager: 0.72,
  cashier: 0.88,
  busser: 0.95,
};
/** Extra x spacing between several junior baristas. */
export const JUNIOR_SPACING = 0.5;

/** The team on the floor: the owner first, then hires in a fixed order. */
export function crewRoles(staff: Partial<Record<StaffId, number>>): CrewRole[] {
  const r: CrewRole[] = ['founder'];
  if (staff.cashier) r.push('cashier');
  for (let j = 0; j < (staff.junior ?? 0); j++) r.push('junior');
  if (staff.senior) r.push('senior');
  if (staff.chef) r.push('chef');
  if (staff.manager) r.push('manager');
  if (staff.busser) r.push('busser');
  return r;
}

/** Outfit of the stage musician (GDD §4.4 live music stage). */
export const MUSICIAN: Outfit = {
  top: { type: 'shirt', col: 0xc85a32 },
  pants: 0x3b2f2f,
  hairS: 'side',
};
