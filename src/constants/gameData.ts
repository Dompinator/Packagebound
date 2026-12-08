import {
  CargoPackage,
  GlobalShopStock,
  MutationDefinition,
  MutationId,
  PackageCatalogItem,
  PackageType,
  SkinDefinition,
  SkinId,
  SkinRarity,
  VehicleDefinition,
  VehicleId,
  WeatherRarityTier,
  WeatherType,
} from '../types/game';

export const ADMIN_EMAIL = 'codompic@gmail.com';
export const GOLDEN_HOUSE_CHANCE = 0.1; // 1/10 chance for a 2X Cash Golden House

export const DEFAULT_PACKAGE_PRICE = 10;
export const STARTING_CASH = 20;
export const COMMON_CHEST_PRICE = 25;
export const DUPLICATE_SKIN_REFUND = 10;
export const SHOP_RESTOCK_MS = 300000; // 5 minutes global restock

export const PACKAGE_ORDER: PackageType[] = [
  'default',
  'rare',
  'golden',
  'void',
  'eclipsed',
];

export const PACKAGE_CATALOG: Record<PackageType, PackageCatalogItem> = {
  default: {
    id: 'default',
    name: 'Default Package',
    price: 10,
    mutationChanceMult: 1,
    stockOddsLabel: 'Always in stock',
    alwaysInStock: true,
    accentColor: '#c99762',
    description: 'Standard cardboard parcel with baseline weather mutation odds.',
  },
  rare: {
    id: 'rare',
    name: 'Rare Package',
    price: 25,
    mutationChanceMult: 1.25,
    stockOddsLabel: '1/2 restock chance',
    alwaysInStock: false,
    accentColor: '#3b82f6',
    description: 'Faint blue-rimmed parcel with 1.25x mutation chance.',
  },
  golden: {
    id: 'golden',
    name: 'Golden Package',
    price: 250,
    mutationChanceMult: 2,
    stockOddsLabel: '1/6 restock chance',
    alwaysInStock: false,
    accentColor: '#f59e0b',
    description: 'Bullion-grade crate with 2x mutation chance every second.',
  },
  void: {
    id: 'void',
    name: 'Void Package',
    price: 900,
    mutationChanceMult: 9,
    stockOddsLabel: '1/10 restock chance',
    alwaysInStock: false,
    accentColor: '#a855f7',
    description: 'Cosmic anomaly parcel with a massive 9x mutation chance.',
  },
  eclipsed: {
    id: 'eclipsed',
    name: 'Eclipsed Package',
    price: 1200,
    mutationChanceMult: 16,
    stockOddsLabel: 'Eclipsed Weather Exclusive',
    alwaysInStock: true,
    accentColor: '#f97316',
    description: 'Black-and-orange totality crate only sold during Eclipsed Weather — insane 16x mutation rate.',
  },
};

const MAX_PACKAGE_STOCK = 10;

function rollSequentialStock(chance: number, max = MAX_PACKAGE_STOCK): number {
  let stock = 0;
  for (let i = 0; i < max; i++) {
    if (Math.random() < chance) {
      stock += 1;
    } else {
      break;
    }
  }
  return stock;
}

export function rollGlobalShopStock(): GlobalShopStock {
  return {
    rare: rollSequentialStock(1 / 2),
    golden: rollSequentialStock(1 / 6),
    void: rollSequentialStock(1 / 10),
  };
}

export const VEHICLE_ORDER: VehicleId[] = [
  'rusty_pickup',
  'better_pickup',
  'semi_truck',
  'supercar',
  'super_semi_truck',
];

export const VEHICLES: Record<VehicleId, VehicleDefinition> = {
  rusty_pickup: {
    id: 'rusty_pickup',
    name: 'Rusty Pickup',
    price: 0,
    capacity: 3,
    fallDenominator: 10,
    speedMultiplier: 1.0,
    houseDelayMinMs: 90000,
    houseDelayMaxMs: 150000,
    description: 'Slow starter pickup holding 3 packages with a 1/10 drop risk per minute.',
  },
  better_pickup: {
    id: 'better_pickup',
    name: 'Better Pickup',
    price: 60,
    capacity: 6,
    fallDenominator: 25,
    speedMultiplier: 1.45,
    houseDelayMinMs: 75000,
    houseDelayMaxMs: 120000,
    description: 'Upgraded suspension, faster cruising, 6 cargo slots, and 1/25 drop risk.',
  },
  semi_truck: {
    id: 'semi_truck',
    name: 'SEMI-Truck',
    price: 160,
    capacity: 12,
    fallDenominator: 60,
    speedMultiplier: 2.0,
    houseDelayMinMs: 60000,
    houseDelayMaxMs: 95000,
    description: 'Heavy 18-wheeler hauling 12 packages at fast highway speed with 1/60 drop risk.',
  },
  supercar: {
    id: 'supercar',
    name: 'SuperCar',
    price: 4800,
    capacity: 6,
    fallDenominator: 45,
    speedMultiplier: 4.0,
    houseDelayMinMs: 22500,
    houseDelayMaxMs: 37500,
    description: 'Twin-turbo hypercar carrying 6 packages that reaches roadside houses 4x faster.',
  },
  super_semi_truck: {
    id: 'super_semi_truck',
    name: 'SuperSEMI-Truck',
    price: 6000,
    capacity: 24,
    fallDenominator: 60,
    speedMultiplier: 1.0,
    houseDelayMinMs: 90000,
    houseDelayMaxMs: 150000,
    description: 'Colossal multi-axle mega-rig hauling 24 packages at normal house speed with 1/60 drop risk.',
  },
};

export const RARITY_COLORS: Record<SkinRarity, string> = {
  Starter: '#94a3b8',
  Common: '#9ca3af',
  Uncommon: '#4ade80',
  Rare: '#3b82f6',
  Epic: '#c084fc',
  Legendary: '#f59e0b',
};

export const SKINS: Record<SkinId, SkinDefinition> = {
  rusty: {
    id: 'rusty',
    name: 'Rusty',
    rarity: 'Starter',
    weight: 0,
    cabColor: '#b45309',
    bedColor: '#9a3412',
    highlightColor: '#d97706',
    shadeColor: '#7c2d12',
    detailColor: '#5c2414',
    rarityColor: RARITY_COLORS.Starter,
    description: 'Free weathered factory paint with honest highway rust.',
  },
  metal: {
    id: 'metal',
    name: 'Metal',
    rarity: 'Common',
    weight: 26,
    cabColor: '#94a3b8',
    bedColor: '#64748b',
    highlightColor: '#cbd5e1',
    shadeColor: '#475569',
    detailColor: '#334155',
    rarityColor: RARITY_COLORS.Common,
    description: 'Brushed bare sheet metal with riveted body panels.',
  },
  steel: {
    id: 'steel',
    name: 'Steel',
    rarity: 'Common',
    weight: 24,
    cabColor: '#71717a',
    bedColor: '#52525b',
    highlightColor: '#a1a1aa',
    shadeColor: '#3f3f46',
    detailColor: '#27272a',
    rarityColor: RARITY_COLORS.Common,
    description: 'Heavy gunmetal alloy forged for rough interstates.',
  },
  grass: {
    id: 'grass',
    name: 'Grass',
    rarity: 'Uncommon',
    weight: 13,
    cabColor: '#22c55e',
    bedColor: '#16a34a',
    highlightColor: '#4ade80',
    shadeColor: '#15803d',
    detailColor: '#14532d',
    rarityColor: RARITY_COLORS.Uncommon,
    description: 'Fresh turf-green coat trimmed with wild meadow blades.',
  },
  rock: {
    id: 'rock',
    name: 'Rock',
    rarity: 'Uncommon',
    weight: 13,
    cabColor: '#78716c',
    bedColor: '#57534e',
    highlightColor: '#a8a29e',
    shadeColor: '#44403c',
    detailColor: '#292524',
    rarityColor: RARITY_COLORS.Uncommon,
    description: 'Granite stone texture speckled with mineral grit.',
  },
  bubble_gum: {
    id: 'bubble_gum',
    name: 'Bubble gum',
    rarity: 'Rare',
    weight: 7,
    cabColor: '#f472b6',
    bedColor: '#ec4899',
    highlightColor: '#fbcfe8',
    shadeColor: '#be185d',
    detailColor: '#9d174d',
    rarityColor: RARITY_COLORS.Rare,
    description: 'Glossy candy-pink enamel that pops in any storm.',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    rarity: 'Rare',
    weight: 7,
    cabColor: '#2563eb',
    bedColor: '#1d4ed8',
    highlightColor: '#60a5fa',
    shadeColor: '#1e40af',
    detailColor: '#1e3a8a',
    rarityColor: RARITY_COLORS.Rare,
    description: 'Deep electric sapphire finish with bright cobalt rails.',
  },
  hypnotic: {
    id: 'hypnotic',
    name: 'Hypnotic',
    rarity: 'Epic',
    weight: 3.75,
    cabColor: '#7c3aed',
    bedColor: '#6d28d9',
    highlightColor: '#2dd4bf',
    shadeColor: '#4c1d95',
    detailColor: '#a855f7',
    rarityColor: RARITY_COLORS.Epic,
    description: 'Shifting psychedelic pulse stripes across the chassis.',
  },
  titanium: {
    id: 'titanium',
    name: 'Titanium',
    rarity: 'Epic',
    weight: 3.75,
    cabColor: '#cbd5e1',
    bedColor: '#94a3b8',
    highlightColor: '#f8fafc',
    shadeColor: '#64748b',
    detailColor: '#e2e8f0',
    rarityColor: RARITY_COLORS.Epic,
    description: 'Aerospace-grade mirror finish with a sweeping glint.',
  },
  burning: {
    id: 'burning',
    name: 'Burning',
    rarity: 'Legendary',
    weight: 1.25,
    cabColor: '#ea580c',
    bedColor: '#9a3412',
    highlightColor: '#facc15',
    shadeColor: '#431407',
    detailColor: '#f97316',
    rarityColor: RARITY_COLORS.Legendary,
    description: 'Blazing molten armor shedding live pixel embers.',
  },
  platinum: {
    id: 'platinum',
    name: 'Platinum',
    rarity: 'Legendary',
    weight: 1.25,
    cabColor: '#f1f5f9',
    bedColor: '#cbd5e1',
    highlightColor: '#ffffff',
    shadeColor: '#94a3b8',
    detailColor: '#fde047',
    rarityColor: RARITY_COLORS.Legendary,
    description: 'Ultra-rare mirror platinum trimmed with gold sparkles.',
  },
};

export const ALL_SKIN_IDS: SkinId[] = [
  'rusty',
  'metal',
  'steel',
  'grass',
  'rock',
  'bubble_gum',
  'cobalt',
  'hypnotic',
  'titanium',
  'burning',
  'platinum',
];

export const COMMON_CHEST_SKIN_IDS: SkinId[] = ALL_SKIN_IDS.filter(
  (id) => SKINS[id].weight > 0
);

export function rollCommonChestSkin(): SkinId {
  const totalWeight = COMMON_CHEST_SKIN_IDS.reduce(
    (sum, id) => sum + SKINS[id].weight,
    0
  );
  let r = Math.random() * totalWeight;
  for (const id of COMMON_CHEST_SKIN_IDS) {
    r -= SKINS[id].weight;
    if (r <= 0) return id;
  }
  return 'metal';
}

export const WEATHER_TIERS: Record<
  WeatherRarityTier,
  {
    label: WeatherRarityTier;
    tagline: string;
    colorHex: string;
  }
> = {
  Common: {
    label: 'Common',
    tagline: 'Are normal',
    colorHex: '#94a3b8',
  },
  Rare: {
    label: 'Rare',
    tagline: 'Happens sometimes',
    colorHex: '#38bdf8',
  },
  Legendary: {
    label: 'Legendary',
    tagline: 'Pretty rare',
    colorHex: '#c084fc',
  },
  Million: {
    label: 'Million',
    tagline: 'SUPER RARE',
    colorHex: '#fb7185',
  },
};

export const WEATHER_ORDER: WeatherType[] = [
  'sunny',
  'rainy',
  'snowy',
  'night',
  'thunder',
  'galactic',
  'eclipsed',
];

export const WEATHER_META: Record<
  WeatherType,
  {
    label: string;
    shortDesc: string;
    skyTop: string;
    skyBottom: string;
    horizon: string;
    accentHex: string;
    tier: WeatherRarityTier;
    rarityLabel: string;
  }
> = {
  rainy: {
    label: 'Rain',
    shortDesc: 'Storm clouds roll across the interstate.',
    skyTop: '#1b263b',
    skyBottom: '#3e5169',
    horizon: '#2d3b4e',
    accentHex: '#60a5fa',
    tier: 'Common',
    rarityLabel: 'Common',
  },
  sunny: {
    label: 'Sunny',
    shortDesc: 'Blazing highway heat bakes the flatbed.',
    skyTop: '#2c6eb8',
    skyBottom: '#89c4eb',
    horizon: '#e8b974',
    accentHex: '#f59e0b',
    tier: 'Common',
    rarityLabel: 'Common',
  },
  snowy: {
    label: 'Snowy',
    shortDesc: 'Freezing flurries dust the roadside pines.',
    skyTop: '#33465c',
    skyBottom: '#9db4c8',
    horizon: '#cad7e3',
    accentHex: '#bae6fd',
    tier: 'Common',
    rarityLabel: 'Common',
  },
  night: {
    label: 'Night',
    shortDesc: 'Midnight stars watch over the darkened highway.',
    skyTop: '#060913',
    skyBottom: '#141e33',
    horizon: '#0d1524',
    accentHex: '#818cf8',
    tier: 'Common',
    rarityLabel: 'Common',
  },
  thunder: {
    label: 'Lightning',
    shortDesc: 'Crackling lightning & heavy rain batter cargo.',
    skyTop: '#0d1324',
    skyBottom: '#2a2b4a',
    horizon: '#1b1d33',
    accentHex: '#38bdf8',
    tier: 'Rare',
    rarityLabel: 'Rare',
  },
  galactic: {
    label: 'Void',
    shortDesc: 'Cosmic rifts & shooting stars bend highway reality.',
    skyTop: '#050314',
    skyBottom: '#241142',
    horizon: '#140a29',
    accentHex: '#e879f9',
    tier: 'Legendary',
    rarityLabel: 'Legendary',
  },
  eclipsed: {
    label: 'Eclipsed',
    shortDesc: 'The moon swallows the sun in blinding crimson totality.',
    skyTop: '#0e020d',
    skyBottom: '#3b0b1e',
    horizon: '#240715',
    accentHex: '#fb7185',
    tier: 'Million',
    rarityLabel: 'Million',
  },
};

export const MUTATIONS: Record<MutationId, MutationDefinition> = {
  soggy: {
    id: 'soggy',
    name: 'Soggy',
    weather: 'rainy',
    multiplier: 1.1,
    denominator: 3,
    badgeColor: '#3b82f6',
    description: 'Waterlogged cardboard soaked by steady downpours.',
  },
  wet: {
    id: 'wet',
    name: 'Wet',
    weather: 'rainy',
    multiplier: 1.2,
    denominator: 5,
    badgeColor: '#06b6d4',
    description: 'Glistening rain-slicked parcel with shiny droplets.',
  },
  dried: {
    id: 'dried',
    name: 'Dried',
    weather: 'sunny',
    multiplier: 1.1,
    denominator: 4,
    badgeColor: '#eab308',
    description: 'Sun-bleached tape and crisp dry-baked corners.',
  },
  sundried: {
    id: 'sundried',
    name: 'Sundried',
    weather: 'sunny',
    multiplier: 1.2,
    denominator: 6,
    badgeColor: '#f97316',
    description: 'Toasted golden crust shimmering with highway heat.',
  },
  cold: {
    id: 'cold',
    name: 'Cold',
    weather: 'snowy',
    multiplier: 1.1,
    denominator: 3,
    badgeColor: '#7dd3fc',
    description: 'Chilled parcel rimmed with tiny frost icicles.',
  },
  snowed: {
    id: 'snowed',
    name: 'Snowed',
    weather: 'snowy',
    multiplier: 1.3,
    denominator: 6,
    badgeColor: '#e0f2fe',
    description: 'Capped in fresh powder snow for top collector value.',
  },
  dark: {
    id: 'dark',
    name: 'Dark',
    weather: 'night',
    multiplier: 1.3,
    denominator: 3,
    badgeColor: '#818cf8',
    description: 'Shadow-infused midnight cargo pulsing with deep indigo.',
  },
  struck: {
    id: 'struck',
    name: 'Struck',
    weather: 'thunder',
    multiplier: 2.8,
    denominator: 3,
    badgeColor: '#38bdf8',
    description: 'Lightning-charged parcel humming with blue arcs.',
  },
  voided: {
    id: 'voided',
    name: 'Voided',
    weather: 'galactic',
    multiplier: 6.0,
    denominator: 16,
    badgeColor: '#c084fc',
    description: 'Touched by a cosmic singularity with warped purple aura.',
  },
  starstruck: {
    id: 'starstruck',
    name: 'Starstruck',
    weather: 'galactic',
    multiplier: 2.9,
    denominator: 4,
    badgeColor: '#fde047',
    description: 'Blessed by a falling star with radiant celestial dust.',
  },
  eclipsed: {
    id: 'eclipsed',
    name: 'Eclipsed',
    weather: 'eclipsed',
    multiplier: 6.2,
    denominator: 4,
    badgeColor: '#fb7185',
    description: 'Crowned by solar totality with burning crimson-gold fire.',
  },
};

export const WEATHER_MUTATIONS: Record<WeatherType, MutationId[]> = {
  rainy: ['soggy', 'wet'],
  sunny: ['dried', 'sundried'],
  snowy: ['cold', 'snowed'],
  night: ['dark'],
  thunder: ['struck', 'soggy', 'wet'],
  galactic: ['voided', 'starstruck'],
  eclipsed: ['eclipsed'],
};

export function calculatePackageMultiplier(mutations: MutationId[]): number {
  return mutations.reduce((acc, id) => {
    const def = MUTATIONS[id];
    return def ? acc * def.multiplier : acc;
  }, 1);
}

export function calculatePackageValue(pkg: CargoPackage): number {
  let value = pkg.basePrice;
  for (const id of pkg.mutations) {
    const def = MUTATIONS[id];
    if (def) {
      value *= def.multiplier;
    }
  }
  return Math.round(value * 100) / 100;
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export const MUTATION_ROLL_INTERVAL_MS = 60000;

export function perSecondChanceFromProbability(
  perMinuteProbability: number,
  dtSeconds = 1
): number {
  const clamped = Math.min(1, Math.max(0, perMinuteProbability));
  if (clamped >= 1) return 1;
  return 1 - Math.pow(1 - clamped, dtSeconds / 60);
}

export function perSecondChanceFromMinute(
  denominator: number,
  dtSeconds = 1
): number {
  return perSecondChanceFromProbability(1 / denominator, dtSeconds);
}

export function rollWeatherMutationsForPackage(
  pkg: CargoPackage,
  weather: WeatherType,
  dtSeconds = 60
): MutationId[] {
  const candidates = WEATHER_MUTATIONS[weather];
  const pkgDef = PACKAGE_CATALOG[pkg.type] || PACKAGE_CATALOG.default;
  const added: MutationId[] = [];
  for (const mutId of candidates) {
    if (pkg.mutations.includes(mutId)) continue;
    const def = MUTATIONS[mutId];
    const effectivePerMinute = Math.min(1, (1 / def.denominator) * pkgDef.mutationChanceMult);
    const chance =
      dtSeconds >= 59.5 && dtSeconds <= 60.5
        ? effectivePerMinute
        : perSecondChanceFromProbability(effectivePerMinute, dtSeconds);
    if (Math.random() < chance) {
      added.push(mutId);
    }
  }
  return added;
}

export function getRandomWeatherDurationMs(): number {
  return Math.floor(60000 + Math.random() * 120000);
}

const WEATHER_WEIGHTS: { type: WeatherType; weight: number }[] = [
  { type: 'sunny', weight: 22 },     // Common
  { type: 'rainy', weight: 22 },     // Common
  { type: 'snowy', weight: 22 },     // Common
  { type: 'night', weight: 22 },     // Common
  { type: 'thunder', weight: 10 },   // Rare
  { type: 'galactic', weight: 1.98 }, // Legendary
  { type: 'eclipsed', weight: 0.02 }, // Million (SUPER RARE)
];

export function pickNextWeather(current?: WeatherType, randVal = Math.random()): WeatherType {
  // Common (Sunny/Rain/Snowy/Night), Rare (Lightning), Legendary (Void), Million (Eclipsed)
  const pool = current ? WEATHER_WEIGHTS.filter((w) => w.type !== current) : WEATHER_WEIGHTS;
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let r = randVal * total;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return item.type;
  }
  return 'sunny';
}

const HOUR_MS = 3600000;
const MIN_WEATHER_MS = 60000;
const MAX_WEATHER_MS = 180000;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GlobalWeatherBlock {
  weather: WeatherType;
  startedAtMs: number;
  durationMs: number;
}

function buildHourWeatherSchedule(
  hourIndex: number,
  checkPrevBoundary = true
): GlobalWeatherBlock[] {
  let prevWeather: WeatherType | undefined;
  if (checkPrevBoundary) {
    const prevBlocks = buildHourWeatherSchedule(hourIndex - 1, false);
    prevWeather = prevBlocks[prevBlocks.length - 1]?.weather;
  }

  const rng = mulberry32(Math.imul(hourIndex, 2654435761) ^ 0x9e3779b9);
  const blocks: GlobalWeatherBlock[] = [];
  let cursor = hourIndex * HOUR_MS;
  let remaining = HOUR_MS;

  while (remaining > 0) {
    let dur: number;
    if (remaining <= MAX_WEATHER_MS) {
      dur = remaining;
    } else if (remaining <= MAX_WEATHER_MS * 2) {
      const minFirst = Math.max(MIN_WEATHER_MS, remaining - MAX_WEATHER_MS);
      const maxFirst = Math.min(MAX_WEATHER_MS, remaining - MIN_WEATHER_MS);
      dur = minFirst + Math.floor(rng() * (maxFirst - minFirst + 1));
    } else {
      dur = MIN_WEATHER_MS + Math.floor(rng() * (MAX_WEATHER_MS - MIN_WEATHER_MS + 1));
    }

    const weather = pickNextWeather(prevWeather, rng());
    blocks.push({ weather, startedAtMs: cursor, durationMs: dur });
    prevWeather = weather;
    cursor += dur;
    remaining -= dur;
  }

  return blocks;
}

export function getGlobalWeatherAt(serverNowMs: number): {
  currentWeather: WeatherType;
  startedAtMs: number;
  durationMs: number;
  cycleId: number;
} {
  const hourIndex = Math.floor(serverNowMs / HOUR_MS);
  const blocks = buildHourWeatherSchedule(hourIndex);
  for (const b of blocks) {
    if (serverNowMs >= b.startedAtMs && serverNowMs < b.startedAtMs + b.durationMs) {
      return {
        currentWeather: b.weather,
        startedAtMs: b.startedAtMs,
        durationMs: b.durationMs,
        cycleId: Math.floor(b.startedAtMs / 1000),
      };
    }
  }
  const fallback = blocks[blocks.length - 1];
  return {
    currentWeather: fallback.weather,
    startedAtMs: fallback.startedAtMs,
    durationMs: fallback.durationMs,
    cycleId: Math.floor(fallback.startedAtMs / 1000),
  };
}

export function getGlobalWeatherSegments(
  fromMs: number,
  toMs: number
): { weather: WeatherType; durationMs: number }[] {
  if (toMs <= fromMs) return [];
  const startMs = Math.max(fromMs, toMs - MAX_OFFLINE_SIM_MS);
  const startHour = Math.floor(startMs / HOUR_MS);
  const endHour = Math.floor(toMs / HOUR_MS);
  const segments: { weather: WeatherType; durationMs: number }[] = [];

  for (let h = startHour; h <= endHour; h++) {
    const blocks = buildHourWeatherSchedule(h);
    for (const b of blocks) {
      const overlapStart = Math.max(startMs, b.startedAtMs);
      const overlapEnd = Math.min(toMs, b.startedAtMs + b.durationMs);
      if (overlapEnd > overlapStart) {
        segments.push({
          weather: b.weather,
          durationMs: overlapEnd - overlapStart,
        });
      }
    }
  }

  return segments;
}

export function getRandomHouseDelayMs(vehicleId: VehicleId = 'rusty_pickup'): number {
  const v = VEHICLES[vehicleId] || VEHICLES.rusty_pickup;
  return Math.floor(
    v.houseDelayMinMs + Math.random() * (v.houseDelayMaxMs - v.houseDelayMinMs)
  );
}

const MAX_OFFLINE_SIM_MS = 24 * 60 * 60 * 1000;

export function formatOfflineDuration(ms: number): string {
  const totalSec = Math.max(1, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  if (totalMin < 60) return `${totalMin}m`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function simulateOfflineCargoMutations(
  cargo: CargoPackage[],
  fromMs: number,
  toMs: number
): {
  updatedCargo: CargoPackage[];
  gainedCount: number;
  gainedLabels: string[];
} {
  const offlineMs = Math.max(0, toMs - fromMs);
  if (cargo.length === 0 || offlineMs < 10000) {
    return { updatedCargo: cargo, gainedCount: 0, gainedLabels: [] };
  }

  const workingCargo = cargo.map((pkg) => ({
    ...pkg,
    mutations: [...pkg.mutations],
  }));

  const gainedLabelsSet = new Set<string>();
  let gainedCount = 0;

  const segments = getGlobalWeatherSegments(fromMs, toMs);
  for (const seg of segments) {
    if (seg.durationMs < 1000) continue;
    const fullMinutes = Math.floor(seg.durationMs / MUTATION_ROLL_INTERVAL_MS);
    const remSec = (seg.durationMs % MUTATION_ROLL_INTERVAL_MS) / 1000;

    for (const pkg of workingCargo) {
      for (let m = 0; m < fullMinutes; m++) {
        const added = rollWeatherMutationsForPackage(pkg, seg.weather, 60);
        if (added.length > 0) {
          pkg.mutations.push(...added);
          gainedCount += added.length;
          added.forEach((mut) => gainedLabelsSet.add(MUTATIONS[mut].name));
        }
      }
      if (remSec >= 1) {
        const addedRem = rollWeatherMutationsForPackage(pkg, seg.weather, remSec);
        if (addedRem.length > 0) {
          pkg.mutations.push(...addedRem);
          gainedCount += addedRem.length;
          addedRem.forEach((mut) => gainedLabelsSet.add(MUTATIONS[mut].name));
        }
      }
    }
  }

  return {
    updatedCargo: workingCargo,
    gainedCount,
    gainedLabels: Array.from(gainedLabelsSet),
  };
}

