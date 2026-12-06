export type WeatherType = 'rainy' | 'sunny' | 'snowy' | 'thunder' | 'galactic';

export type MutationId =
  | 'soggy'
  | 'wet'
  | 'dried'
  | 'sundried'
  | 'cold'
  | 'snowed'
  | 'struck'
  | 'voided'
  | 'starstruck';

export type PackageType = 'default' | 'rare' | 'golden' | 'void';

export type VehicleId = 'rusty_pickup' | 'better_pickup' | 'semi_truck';

export type SkinRarity =
  | 'Starter'
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Legendary';

export type SkinId =
  | 'rusty'
  | 'metal'
  | 'steel'
  | 'grass'
  | 'rock'
  | 'bubble_gum'
  | 'cobalt'
  | 'hypnotic'
  | 'titanium'
  | 'burning'
  | 'platinum';

export interface SkinDefinition {
  id: SkinId;
  name: string;
  rarity: SkinRarity;
  weight: number;
  cabColor: string;
  bedColor: string;
  highlightColor: string;
  shadeColor: string;
  detailColor: string;
  rarityColor: string;
  description: string;
}

export interface PackageCatalogItem {
  id: PackageType;
  name: string;
  price: number;
  mutationChanceMult: number;
  stockOddsLabel: string;
  alwaysInStock: boolean;
  accentColor: string;
  description: string;
}

export interface VehicleDefinition {
  id: VehicleId;
  name: string;
  price: number;
  capacity: number;
  fallDenominator: number;
  speedMultiplier: number;
  houseDelayMinMs: number;
  houseDelayMaxMs: number;
  description: string;
}

export interface CargoPackage {
  id: string;
  type: PackageType;
  basePrice: number;
  locked: boolean;
  mutations: MutationId[];
}

export interface GlobalWeatherState {
  currentWeather: WeatherType;
  startedAtMs: number;
  durationMs: number;
  cycleId: number;
  updatedBy: string;
  isSynced: boolean;
}

export interface GlobalShopStock {
  rare: number;
  golden: number;
  void: number;
}

export interface GlobalShopState {
  startedAtMs: number;
  durationMs: number;
  cycleId: number;
  stock: GlobalShopStock;
  isSynced: boolean;
}

export interface PlayerSaveDoc {
  ownerId: string;
  cash: number;
  vehicleId: VehicleId;
  ownedVehicles: VehicleId[];
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  packagesDelivered: number;
  totalEarned: number;
  cargo: CargoPackage[];
  updatedAt: unknown;
}

export interface MutationDefinition {
  id: MutationId;
  name: string;
  weather: WeatherType;
  multiplier: number;
  denominator: number;
  badgeColor: string;
  description: string;
}

export interface MutationCutsceneEvent {
  id: string;
  packageId: string;
  mutation: 'struck' | 'voided' | 'starstruck';
}

export interface GameLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'good' | 'warn';
}
