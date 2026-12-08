import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  Car,
  CloudLightning,
  CloudRain,
  LogIn,
  LogOut,
  Moon,
  Package,
  Shield,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { CargoDock } from './components/CargoDock';
import { HighwayCanvas } from './components/HighwayCanvas';
import { PackageStoreModal } from './components/PackageStoreModal';
import { VehiclesModal } from './components/VehiclesModal';
import {
  ADMIN_EMAIL,
  COMMON_CHEST_PRICE,
  DEFAULT_PACKAGE_PRICE,
  DUPLICATE_SKIN_REFUND,
  GOLDEN_HOUSE_CHANCE,
  MUTATIONS,
  MUTATION_ROLL_INTERVAL_MS,
  PACKAGE_CATALOG,
  SHOP_RESTOCK_MS,
  SKINS,
  STARTING_CASH,
  VEHICLES,
  WEATHER_META,
  WEATHER_MUTATIONS,
  WEATHER_TIERS,
  calculatePackageValue,
  formatMoney,
  formatOfflineDuration,
  getGlobalWeatherAt,
  getRandomHouseDelayMs,
  perSecondChanceFromMinute,
  rollGlobalShopStock,
  rollWeatherMutationsForPackage,
  simulateOfflineCargoMutations,
} from './constants/gameData';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './firebase';
import {
  CargoPackage,
  GameLogEntry,
  GlobalShopState,
  GlobalShopStock,
  GlobalWeatherState,
  HouseType,
  MutationCutsceneEvent,
  PackageType,
  PlayerSaveDoc,
  SkinId,
  VehicleId,
  WeatherOpeningCutsceneEvent,
  WeatherType,
} from './types/game';
import { soundEngine } from './utils/sound';

const GLOBAL_STATE_COLLECTION = 'globalState';
const WEATHER_DOC_ID = 'weather';
const SHOP_DOC_ID = 'shop';
const STARRED_STORAGE_KEY = 'packagebound_starred_packages';

type LimitedPackageType = 'rare' | 'golden' | 'void';

interface StockAlertPopup {
  id: string;
  cycleId: number;
  items: {
    type: LimitedPackageType;
    name: string;
    stock: number;
    accentColor: string;
  }[];
}

function loadStarredPackages(): PackageType[] {
  try {
    const raw = localStorage.getItem(STARRED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is PackageType => t === 'rare' || t === 'golden' || t === 'void'
    );
  } catch {
    return [];
  }
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [saveLoaded, setSaveLoaded] = useState(false);

  // Global Weather & Global 5-Minute Shop State
  const [globalWeather, setGlobalWeather] = useState<GlobalWeatherState>(() => {
    const initial = getGlobalWeatherAt(Date.now());
    return {
      ...initial,
      updatedBy: 'server-schedule',
      isSynced: true,
    };
  });

  const [globalShop, setGlobalShop] = useState<GlobalShopState>({
    startedAtMs: Date.now(),
    durationMs: SHOP_RESTOCK_MS,
    cycleId: 1,
    stock: { rare: 0, golden: 0, void: 0 },
    isSynced: false,
  });

  // Player Gameplay State
  const [cash, setCash] = useState<number>(STARTING_CASH);
  const [vehicleId, setVehicleId] = useState<VehicleId>('rusty_pickup');
  const [ownedVehicles, setOwnedVehicles] = useState<VehicleId[]>(['rusty_pickup']);
  const [cargo, setCargo] = useState<CargoPackage[]>([]);
  const [equippedSkin, setEquippedSkin] = useState<SkinId>('rusty');
  const [unlockedSkins, setUnlockedSkins] = useState<SkinId[]>(['rusty']);
  const [packagesDelivered, setPackagesDelivered] = useState<number>(0);
  const [totalEarned, setTotalEarned] = useState<number>(0);

  // UI & Event State
  const [packageStoreOpen, setPackageStoreOpen] = useState(false);
  const [vehiclesModalOpen, setVehiclesModalOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [buyingType, setBuyingType] = useState<PackageType | null>(null);
  const [muted, setMuted] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [starredPackages, setStarredPackages] = useState<PackageType[]>(loadStarredPackages);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [stockPopup, setStockPopup] = useState<StockAlertPopup | null>(null);
  const [latestLog, setLatestLog] = useState<GameLogEntry>({
    id: 'init-log',
    text: 'Chugging down the highway. Open the Package icon for global stock or Car icon for upgrades & chests.',
    tone: 'info',
  });

  // House & Continuous Mutation Refs
  const [houseProgress, setHouseProgress] = useState<number | null>(null);
  const [houseType, setHouseType] = useState<HouseType>('normal');
  const lastRollAtRef = useRef<number>(Date.now());
  const nextHouseAtRef = useRef<number>(Date.now() + getRandomHouseDelayMs('rusty_pickup'));
  const houseProgressRef = useRef<number | null>(null);
  const houseTypeRef = useRef<HouseType>('normal');
  const houseDeliveredRef = useRef(false);

  // Canvas Event Triggers
  const [lastDeliveredEvent, setLastDeliveredEvent] = useState<{
    id: string;
    payout: number;
    packageId: string;
    mutationsCount: number;
    isGoldenHouse?: boolean;
  } | null>(null);
  const [lastMutationEvent, setLastMutationEvent] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [lastCutsceneEvents, setLastCutsceneEvents] =
    useState<MutationCutsceneEvent[]>([]);
  const [weatherOpeningCutscene, setWeatherOpeningCutscene] =
    useState<WeatherOpeningCutsceneEvent | null>(null);
  const [lastFallEvent, setLastFallEvent] = useState<{ id: string } | null>(null);

  // Live Refs
  const cashRef = useRef(cash);
  cashRef.current = cash;
  const vehicleIdRef = useRef(vehicleId);
  vehicleIdRef.current = vehicleId;
  const cargoRef = useRef(cargo);
  cargoRef.current = cargo;
  const pkgNextRollAtRef = useRef<Map<string, number>>(new Map());
  const [nextRollAtByPkg, setNextRollAtByPkg] = useState<Record<string, number>>({});
  const weatherOverrideRef = useRef<GlobalWeatherState | null>(null);
  const serverOffsetMsRef = useRef<number>(0);
  serverOffsetMsRef.current = serverOffsetMs;
  const saveLoadedRef = useRef<boolean>(false);
  saveLoadedRef.current = saveLoaded;
  const lastWeatherKeyRef = useRef<string | null>(null);
  const lastActiveHeartbeatSaveRef = useRef<number>(Date.now());
  const restockingShopRef = useRef(false);
  const starredPackagesRef = useRef<PackageType[]>(starredPackages);
  starredPackagesRef.current = starredPackages;
  const prevShopSyncRef = useRef<{
    isSynced: boolean;
    cycleId: number;
    stock: GlobalShopStock;
  }>({
    isSynced: false,
    cycleId: 0,
    stock: { rare: 0, golden: 0, void: 0 },
  });
  const lastAlertedCycleRef = useRef<Partial<Record<LimitedPackageType, number>>>({});

  const pushLog = useCallback((text: string, tone: GameLogEntry['tone'] = 'info') => {
    setLatestLog({ id: `${Date.now()}-${Math.random()}`, text, tone });
  }, []);

  const triggerStarredStockAlerts = useCallback(
    (types: LimitedPackageType[], stock: GlobalShopStock, cycleId: number) => {
      const items = types.map((type) => ({
        type,
        name: PACKAGE_CATALOG[type].name,
        stock: stock[type],
        accentColor: PACKAGE_CATALOG[type].accentColor,
      }));
      const summary = items.map((i) => `${i.name} (${i.stock} left)`).join(', ');

      // In-game popup + in-game log + chime
      setStockPopup({
        id: `stock-alert-${cycleId}-${Date.now()}`,
        cycleId,
        items,
      });
      pushLog(`Starred Stock Alert: ${summary} is now in stock!`, 'good');
      soundEngine.playChestReveal('Rare');

      // Computer (browser/OS) desktop notification
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          const desktopNotif = new Notification('Packagebound — In Stock!', {
            body: `${summary} available in the Global Package Shop!`,
            tag: `packagebound-stock-${cycleId}`,
          });
          desktopNotif.onclick = () => {
            window.focus();
            setPackageStoreOpen(true);
            setStockPopup(null);
            desktopNotif.close();
          };
        } catch {
          // Ignore browser restrictions on Notification constructor
        }
      }
    },
    [pushLog]
  );

  // Auto-dismiss in-game stock popup after 14s
  useEffect(() => {
    if (!stockPopup) return;
    const t = window.setTimeout(() => setStockPopup(null), 14000);
    return () => window.clearTimeout(t);
  }, [stockPopup]);

  // Boot connection probe & auth observer
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSaveLoaded(false);
        setPackageStoreOpen(false);
        setVehiclesModalOpen(false);
        setAdminPanelOpen(false);
      }
    });
    return unsub;
  }, []);

  // Load player save on sign-in
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    const playerRef = doc(db, 'players', user.uid);

    const loadOrInitPlayer = async () => {
      try {
        const snap = await getDoc(playerRef);
        if (cancelled) return;

        if (snap.exists()) {
          const data = snap.data() as Partial<PlayerSaveDoc>;
          const loadedOwnedVehicles: VehicleId[] = Array.isArray(data.ownedVehicles)
            ? (data.ownedVehicles.filter((v) => v in VEHICLES) as VehicleId[])
            : [];
          if (!loadedOwnedVehicles.includes('rusty_pickup')) {
            loadedOwnedVehicles.unshift('rusty_pickup');
          }
          const loadedVehicle: VehicleId =
            data.vehicleId && data.vehicleId in VEHICLES && loadedOwnedVehicles.includes(data.vehicleId)
              ? data.vehicleId
              : 'rusty_pickup';

          const cap = VEHICLES[loadedVehicle].capacity;
          const loadedCash = typeof data.cash === 'number' ? Math.round(data.cash * 100) / 100 : STARTING_CASH;
          const loadedCargo = Array.isArray(data.cargo) ? data.cargo.slice(0, cap) : [];
          const savedUnlocked = Array.isArray(data.unlockedSkins)
            ? (data.unlockedSkins.filter((s) => s in SKINS) as SkinId[])
            : [];
          if (!savedUnlocked.includes('rusty')) savedUnlocked.unshift('rusty');
          const savedEquipped =
            data.equippedSkin && data.equippedSkin in SKINS && savedUnlocked.includes(data.equippedSkin)
              ? data.equippedSkin
              : 'rusty';
          const loadedDelivered = typeof data.packagesDelivered === 'number' ? data.packagesDelivered : 0;
          const loadedEarned = typeof data.totalEarned === 'number' ? Math.round(data.totalEarned * 100) / 100 : 0;
          const prevUpdatedAtMs =
            data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : null;

          setOwnedVehicles(loadedOwnedVehicles);
          setVehicleId(loadedVehicle);
          setCash(loadedCash);
          setCargo(loadedCargo);
          setUnlockedSkins(savedUnlocked);
          setEquippedSkin(savedEquipped);
          setPackagesDelivered(loadedDelivered);
          setTotalEarned(loadedEarned);

          // Touch updatedAt with fresh serverTimestamp so serverOffsetMs reflects true live clock offset, never stale session age
          const refreshedPayload: PlayerSaveDoc = {
            ownerId: user.uid,
            cash: loadedCash,
            vehicleId: loadedVehicle,
            ownedVehicles: loadedOwnedVehicles,
            equippedSkin: savedEquipped,
            unlockedSkins: savedUnlocked,
            packagesDelivered: loadedDelivered,
            totalEarned: loadedEarned,
            cargo: loadedCargo,
            updatedAt: serverTimestamp(),
          };
          const tBefore = Date.now();
          await setDoc(playerRef, refreshedPayload);
          const tAfter = Date.now();
          const fresh = await getDoc(playerRef);
          const freshData = fresh.data() as PlayerSaveDoc | undefined;
          let nowServerMs = Date.now();
          if (!cancelled && freshData?.updatedAt instanceof Timestamp) {
            nowServerMs = freshData.updatedAt.toMillis();
            const clientMid = Math.round((tBefore + tAfter) / 2);
            setServerOffsetMs(nowServerMs - clientMid);
          }

          // Offline mutation catch-up along the real shared global weather timeline (never drops packages offline)
          const offlineMs = prevUpdatedAtMs ? Math.max(0, nowServerMs - prevUpdatedAtMs) : 0;
          if (!cancelled && prevUpdatedAtMs && offlineMs >= 10000 && loadedCargo.length > 0) {
            const offlineResult = simulateOfflineCargoMutations(
              loadedCargo,
              prevUpdatedAtMs,
              nowServerMs
            );

            if (!cancelled && offlineResult.gainedCount > 0) {
              setCargo(offlineResult.updatedCargo);
              await setDoc(playerRef, {
                ...refreshedPayload,
                cargo: offlineResult.updatedCargo,
                updatedAt: serverTimestamp(),
              });
              soundEngine.playMutation();
              pushLog(
                `While offline (${formatOfflineDuration(offlineMs)}), cargo stacked: ${offlineResult.gainedLabels.join(', ')}!`,
                'good'
              );
            } else if (!cancelled) {
              pushLog(
                `Back after ${formatOfflineDuration(offlineMs)} offline — all ${loadedCargo.length} packages safe on board.`,
                'info'
              );
            }
          }
        } else {
          const initialPayload: PlayerSaveDoc = {
            ownerId: user.uid,
            cash: STARTING_CASH,
            vehicleId: 'rusty_pickup',
            ownedVehicles: ['rusty_pickup'],
            equippedSkin: 'rusty',
            unlockedSkins: ['rusty'],
            packagesDelivered: 0,
            totalEarned: 0,
            cargo: [],
            updatedAt: serverTimestamp(),
          };
          const tBefore = Date.now();
          await setDoc(playerRef, initialPayload);
          const tAfter = Date.now();
          const fresh = await getDoc(playerRef);
          const freshData = fresh.data() as PlayerSaveDoc | undefined;
          if (!cancelled && freshData?.updatedAt instanceof Timestamp) {
            const clientMid = Math.round((tBefore + tAfter) / 2);
            setServerOffsetMs(freshData.updatedAt.toMillis() - clientMid);
          }
        }
        if (!cancelled) {
          setSaveLoaded(true);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `players/${user.uid}`);
      }
    };

    loadOrInitPlayer();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Debounced player save persistence
  useEffect(() => {
    if (!authReady || !user || !saveLoaded) return;
    const timer = window.setTimeout(async () => {
      try {
        const playerRef = doc(db, 'players', user.uid);
        const cap = VEHICLES[vehicleId]?.capacity || 3;
        await setDoc(playerRef, {
          ownerId: user.uid,
          cash: Math.round(cash * 100) / 100,
          vehicleId,
          ownedVehicles,
          equippedSkin,
          unlockedSkins,
          packagesDelivered,
          totalEarned: Math.round(totalEarned * 100) / 100,
          cargo: cargo.slice(0, cap),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    authReady,
    user,
    saveLoaded,
    cash,
    vehicleId,
    ownedVehicles,
    equippedSkin,
    unlockedSkins,
    cargo,
    packagesDelivered,
    totalEarned,
  ]);

  // Helper to apply weather transitions & trigger Void / Eclipsed opening cutscenes
  const applyEffectiveWeather = useCallback(
    (next: GlobalWeatherState, allowCutscene: boolean) => {
      const nextKey = `${next.isAdminOverride ? 'admin' : 'sched'}-${next.cycleId}-${next.currentWeather}`;
      const prevKey = lastWeatherKeyRef.current;
      if (prevKey === nextKey) return;
      lastWeatherKeyRef.current = nextKey;

      setGlobalWeather(next);

      if (prevKey !== null && allowCutscene) {
        const meta = WEATHER_META[next.currentWeather];
        pushLog(
          next.currentWeather === 'eclipsed'
            ? `Global weather shifted to ${meta.label} (${meta.tier})! Eclipsed Package ($1,200 · 16x) unlocked in Shop!`
            : `Global weather shifted to ${meta.label} (${meta.tier})!`,
          next.currentWeather === 'eclipsed' ||
            next.currentWeather === 'galactic' ||
            next.currentWeather === 'thunder'
            ? 'good'
            : 'info'
        );

        if (next.currentWeather === 'eclipsed') {
          soundEngine.playEclipseOpening();
          setWeatherOpeningCutscene({
            id: `woc-${Date.now()}`,
            weather: 'eclipsed',
          });
        } else if (next.currentWeather === 'galactic') {
          soundEngine.playVoidOpening();
          setWeatherOpeningCutscene({
            id: `woc-${Date.now()}`,
            weather: 'galactic',
          });
        }
      }
    },
    [pushLog]
  );

  // Resolve current global weather (Admin Override takes precedence: durationMs === 0 means until cleared, > 0 until elapsed)
  const computeEffectiveWeather = useCallback(
    (estimatedNow: number): GlobalWeatherState => {
      const ov = weatherOverrideRef.current;
      if (ov && (ov.durationMs === 0 || estimatedNow < ov.startedAtMs + ov.durationMs)) {
        return ov;
      }
      const scheduled = getGlobalWeatherAt(estimatedNow);
      return {
        ...scheduled,
        updatedBy: 'server-schedule',
        isSynced: true,
        isAdminOverride: false,
      };
    },
    []
  );

  // Sync global weather immediately when server clock offset calibrates
  useEffect(() => {
    const next = computeEffectiveWeather(Date.now() + serverOffsetMs);
    applyEffectiveWeather(next, false);
  }, [serverOffsetMs, computeEffectiveWeather, applyEffectiveWeather]);

  // Listen for live Admin Global Weather overrides (/globalState/weather)
  useEffect(() => {
    if (!authReady || !user) return;
    const weatherDocRef = doc(db, GLOBAL_STATE_COLLECTION, WEATHER_DOC_ID);
    const unsub = onSnapshot(
      weatherDocRef,
      (snap) => {
        const estimatedNow = Date.now() + serverOffsetMsRef.current;
        if (!snap.exists()) {
          weatherOverrideRef.current = null;
          applyEffectiveWeather(
            computeEffectiveWeather(estimatedNow),
            saveLoadedRef.current
          );
          return;
        }
        const data = snap.data();
        const wType = data.currentWeather as WeatherType;
        if (!(wType in WEATHER_META)) {
          weatherOverrideRef.current = null;
          return;
        }
        const startedTs = data.startedAt as Timestamp | null;
        const startedAtMs = startedTs ? startedTs.toMillis() : estimatedNow;
        const durationMs = typeof data.durationMs === 'number' ? data.durationMs : 120000;
        const cycleId = typeof data.cycleId === 'number' ? data.cycleId : 1;
        const ovState: GlobalWeatherState = {
          currentWeather: wType,
          startedAtMs,
          durationMs,
          cycleId,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : 'admin',
          isSynced: true,
          isAdminOverride: true,
        };
        weatherOverrideRef.current = ovState;
        applyEffectiveWeather(computeEffectiveWeather(estimatedNow), true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `${GLOBAL_STATE_COLLECTION}/${WEATHER_DOC_ID}`);
      }
    );
    return unsub;
  }, [authReady, user, computeEffectiveWeather, applyEffectiveWeather]);

  // Atomically initialize or restock global 5-minute shop
  const restockGlobalShopIfNeeded = useCallback(
    async (uid: string) => {
      if (restockingShopRef.current) return;
      restockingShopRef.current = true;
      const shopRefDoc = doc(db, GLOBAL_STATE_COLLECTION, SHOP_DOC_ID);
      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(shopRefDoc);
          const estimatedNow = Date.now() + serverOffsetMs;

          if (!snap.exists()) {
            tx.set(shopRefDoc, {
              startedAt: serverTimestamp(),
              durationMs: SHOP_RESTOCK_MS,
              cycleId: 1,
              stock: rollGlobalShopStock(),
              updatedBy: uid,
            });
            return;
          }

          const data = snap.data();
          const startedAtTs = data.startedAt as Timestamp | undefined;
          const startedMs = startedAtTs ? startedAtTs.toMillis() : 0;
          const durationMs = SHOP_RESTOCK_MS;

          if (startedMs > 0 && estimatedNow >= startedMs + durationMs) {
            tx.update(shopRefDoc, {
              startedAt: serverTimestamp(),
              durationMs: SHOP_RESTOCK_MS,
              cycleId: (typeof data.cycleId === 'number' ? data.cycleId : 1) + 1,
              stock: rollGlobalShopStock(),
              updatedBy: uid,
            });
          }
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
          handleFirestoreError(error, OperationType.WRITE, `${GLOBAL_STATE_COLLECTION}/${SHOP_DOC_ID}`);
        }
      } finally {
        restockingShopRef.current = false;
      }
    },
    [serverOffsetMs]
  );

  // Global 5-Minute Shop live onSnapshot listener
  useEffect(() => {
    if (!authReady || !user) return;
    const shopDocRef = doc(db, GLOBAL_STATE_COLLECTION, SHOP_DOC_ID);
    const unsubscribe = onSnapshot(
      shopDocRef,
      (snap) => {
        if (!snap.exists()) {
          restockGlobalShopIfNeeded(user.uid);
          return;
        }
        const data = snap.data();
        const startedTs = data.startedAt as Timestamp | null;
        const startedAtMs = startedTs ? startedTs.toMillis() : Date.now() + serverOffsetMs;
        const durationMs = SHOP_RESTOCK_MS;
        const cycleId = typeof data.cycleId === 'number' ? data.cycleId : 1;
        const stockRaw = (data.stock || {}) as Partial<GlobalShopStock>;
        const stock: GlobalShopStock = {
          rare: typeof stockRaw.rare === 'number' ? stockRaw.rare : 0,
          golden: typeof stockRaw.golden === 'number' ? stockRaw.golden : 0,
          void: typeof stockRaw.void === 'number' ? stockRaw.void : 0,
        };

        const prevSync = prevShopSyncRef.current;
        const isRestock = prevSync.isSynced && prevSync.cycleId !== cycleId;
        const isInitialSync = !prevSync.isSynced;
        prevShopSyncRef.current = { isSynced: true, cycleId, stock };

        if (isRestock) {
          const highlights: string[] = [];
          if (stock.rare > 0) highlights.push(`${stock.rare} Rare`);
          if (stock.golden > 0) highlights.push(`${stock.golden} Golden`);
          if (stock.void > 0) highlights.push(`${stock.void} VOID`);
          pushLog(
            highlights.length > 0
              ? `Global Shop restocked: ${highlights.join(', ')}!`
              : 'Global Shop restocked (Default packages available).',
            highlights.length > 0 ? 'good' : 'info'
          );
        }

        // Trigger in-game popup + computer notification for any starred items now in stock
        const starred = starredPackagesRef.current.filter(
          (t): t is LimitedPackageType => t === 'rare' || t === 'golden' || t === 'void'
        );
        if (starred.length > 0 && (isInitialSync || isRestock)) {
          const alertTypes = starred.filter(
            (type) => stock[type] > 0 && lastAlertedCycleRef.current[type] !== cycleId
          );
          if (alertTypes.length > 0) {
            alertTypes.forEach((type) => {
              lastAlertedCycleRef.current[type] = cycleId;
            });
            triggerStarredStockAlerts(alertTypes, stock, cycleId);
          }
        }

        setGlobalShop({
          startedAtMs,
          durationMs,
          cycleId,
          stock,
          isSynced: true,
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `${GLOBAL_STATE_COLLECTION}/${SHOP_DOC_ID}`);
      }
    );
    return unsubscribe;
  }, [authReady, user, serverOffsetMs, restockGlobalShopIfNeeded, pushLog, triggerStarredStockAlerts]);

  // Sync independent 1-minute mutation roll timers with current packages on board
  useEffect(() => {
    const now = Date.now();
    const map = pkgNextRollAtRef.current;
    const currentIds = new Set(cargo.map((p) => p.id));
    let changed = false;

    for (const existingId of Array.from(map.keys())) {
      if (!currentIds.has(existingId)) {
        map.delete(existingId);
        changed = true;
      }
    }
    for (const pkg of cargo) {
      if (!map.has(pkg.id)) {
        map.set(pkg.id, now + MUTATION_ROLL_INTERVAL_MS);
        changed = true;
      }
    }

    if (changed) {
      setNextRollAtByPkg(Object.fromEntries(map.entries()));
    }
  }, [cargo]);

  // Game Heartbeat
  useEffect(() => {
    if (!authReady || !user || !saveLoaded) return;

    lastRollAtRef.current = Date.now();
    nextHouseAtRef.current = Date.now() + getRandomHouseDelayMs(vehicleIdRef.current);

    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);

      const estimatedNow = now + serverOffsetMs;
      const effectiveWeather = computeEffectiveWeather(estimatedNow);
      applyEffectiveWeather(effectiveWeather, true);

      if (
        globalShop.isSynced &&
        estimatedNow >= globalShop.startedAtMs + SHOP_RESTOCK_MS + 250
      ) {
        restockGlobalShopIfNeeded(user.uid);
      }

      // Per-package independent 1-minute mutation timers & bump checks
      const elapsedMs = now - lastRollAtRef.current;
      if (elapsedMs >= 1000) {
        lastRollAtRef.current = now;

        const activeCargo = cargoRef.current;
        const currentW = effectiveWeather.currentWeather;

        if (activeCargo.length > 0) {
          if (elapsedMs >= 15000) {
            const offlineResult = simulateOfflineCargoMutations(
              activeCargo,
              estimatedNow - elapsedMs,
              estimatedNow
            );
            // Reset each package's next 1-minute roll deadline cleanly after catch-up
            for (const pkg of activeCargo) {
              pkgNextRollAtRef.current.set(pkg.id, now + MUTATION_ROLL_INTERVAL_MS);
            }
            setNextRollAtByPkg(Object.fromEntries(pkgNextRollAtRef.current.entries()));

            if (offlineResult.gainedCount > 0) {
              setCargo(offlineResult.updatedCargo);
              soundEngine.playMutation();
              setLastMutationEvent({
                id: `mut-${now}`,
                label: `${offlineResult.gainedLabels.join(', ').toUpperCase()}!`,
              });
              pushLog(
                `While away (${formatOfflineDuration(elapsedMs)}), cargo stacked: ${offlineResult.gainedLabels.join(', ')}!`,
                'good'
              );
            }
          } else {
            const dtSeconds = Math.min(5, elapsedMs / 1000);
            let anyMutated = false;
            let timersUpdated = false;
            const newlyMutatedLabels: string[] = [];
            const triggeredCutscenes: MutationCutsceneEvent[] = [];

            let updatedCargo = activeCargo.map((pkg) => {
              let nextRollAt = pkgNextRollAtRef.current.get(pkg.id);
              if (nextRollAt === undefined) {
                nextRollAt = now + MUTATION_ROLL_INTERVAL_MS;
                pkgNextRollAtRef.current.set(pkg.id, nextRollAt);
                timersUpdated = true;
              }
              if (now < nextRollAt) return pkg;

              // Package reached its own 1-minute mark: advance timer & roll full 1-minute odds independently
              while (now >= nextRollAt) {
                nextRollAt += MUTATION_ROLL_INTERVAL_MS;
              }
              pkgNextRollAtRef.current.set(pkg.id, nextRollAt);
              timersUpdated = true;

              const newMuts = rollWeatherMutationsForPackage(pkg, currentW, 60);
              if (newMuts.length > 0) {
                anyMutated = true;
                newMuts.forEach((m) => {
                  newlyMutatedLabels.push(MUTATIONS[m].name);
                  if (m === 'struck' || m === 'voided' || m === 'starstruck' || m === 'eclipsed') {
                    triggeredCutscenes.push({
                      id: `cs-${now}-${pkg.id}-${m}`,
                      packageId: pkg.id,
                      mutation: m,
                    });
                  }
                });
                return {
                  ...pkg,
                  mutations: [...pkg.mutations, ...newMuts],
                };
              }
              return pkg;
            });

            if (timersUpdated) {
              setNextRollAtByPkg(Object.fromEntries(pkgNextRollAtRef.current.entries()));
            }

            if (triggeredCutscenes.length > 0) {
              setLastCutsceneEvents(triggeredCutscenes);
              const lead = triggeredCutscenes[triggeredCutscenes.length - 1];
              if (lead.mutation === 'struck') soundEngine.playThunderStrike();
              else if (lead.mutation === 'voided') soundEngine.playVoidCutscene();
              else if (lead.mutation === 'starstruck') soundEngine.playStarstruckCutscene();
              else if (lead.mutation === 'eclipsed') soundEngine.playEclipsedMutation();
            } else if (anyMutated) {
              soundEngine.playMutation();
            }

            if (anyMutated) {
              const uniqueLabels = Array.from(new Set(newlyMutatedLabels));
              const mutText =
                newlyMutatedLabels.length > uniqueLabels.length
                  ? `${uniqueLabels.join(', ')} (${newlyMutatedLabels.length}x)`
                  : uniqueLabels.join(', ');
              setLastMutationEvent({
                id: `mut-${now}`,
                label: `${mutText.toUpperCase()}!`,
              });
              pushLog(`Cargo stacked mutation: ${mutText}!`, 'good');
            }

            // Vehicle bump drop risk (active online driving only; disabled under $10 so player cannot lose)
            const fallDenom = VEHICLES[vehicleIdRef.current]?.fallDenominator || 10;
            const fallChance = perSecondChanceFromMinute(fallDenom, dtSeconds);
            if (
              cashRef.current >= DEFAULT_PACKAGE_PRICE &&
              updatedCargo.length > 0 &&
              Math.random() < fallChance
            ) {
              const dropIdx = Math.floor(Math.random() * updatedCargo.length);
              const dropped = updatedCargo[dropIdx];
              updatedCargo = updatedCargo.filter((_, i) => i !== dropIdx);
              soundEngine.playFallOff();
              setLastFallEvent({ id: `fall-${now}` });
              pushLog(
                `A bump shook a package (${formatMoney(calculatePackageValue(dropped))}) off your truck!`,
                'warn'
              );
            }

            if (anyMutated || updatedCargo.length !== activeCargo.length) {
              setCargo(updatedCargo);
            }
          }
        }
      }

      // Periodically touch updatedAt while actively playing with cargo so closing tab measures exact offline gap
      if (cargoRef.current.length > 0 && now - lastActiveHeartbeatSaveRef.current >= 60000) {
        lastActiveHeartbeatSaveRef.current = now;
        const cap = VEHICLES[vehicleIdRef.current]?.capacity || 3;
        setDoc(doc(db, 'players', user.uid), {
          ownerId: user.uid,
          cash: Math.round(cashRef.current * 100) / 100,
          vehicleId: vehicleIdRef.current,
          ownedVehicles,
          equippedSkin,
          unlockedSkins,
          packagesDelivered,
          totalEarned: Math.round(totalEarned * 100) / 100,
          cargo: cargoRef.current.slice(0, cap),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      // Random House arrival (1/10 Golden House for 2X Cash)
      if (now >= nextHouseAtRef.current) {
        nextHouseAtRef.current = now + getRandomHouseDelayMs(vehicleIdRef.current);
        const nextHouseType: HouseType = Math.random() < GOLDEN_HOUSE_CHANCE ? 'golden' : 'normal';
        houseTypeRef.current = nextHouseType;
        setHouseType(nextHouseType);
        if (nextHouseType === 'golden') {
          pushLog('Golden House spotted ahead — next delivery pays 2X Cash!', 'good');
        }
        houseDeliveredRef.current = false;
        houseProgressRef.current = 0;
        setHouseProgress(0);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [
    authReady,
    user,
    saveLoaded,
    serverOffsetMs,
    globalShop.isSynced,
    globalShop.startedAtMs,
    globalShop.durationMs,
    ownedVehicles,
    equippedSkin,
    unlockedSkins,
    packagesDelivered,
    totalEarned,
    computeEffectiveWeather,
    applyEffectiveWeather,
    restockGlobalShopIfNeeded,
    pushLog,
  ]);

  // Smooth 60fps house pass animation & delivery trigger
  const houseActive = houseProgress !== null;
  useEffect(() => {
    if (!houseActive) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (t: number) => {
      const dt = Math.min(0.05, (t - lastTime) / 1000);
      lastTime = t;

      const cur = houseProgressRef.current;
      if (cur === null) return;
      const speedMult = VEHICLES[vehicleIdRef.current]?.speedMultiplier || 1;
      const next = cur + dt * 0.095 * speedMult;

      if (next >= 0.44 && !houseDeliveredRef.current) {
        houseDeliveredRef.current = true;
        const isGoldenHouse = houseTypeRef.current === 'golden';
        const unlocked = cargoRef.current.filter((p) => !p.locked);
        if (unlocked.length > 0) {
          const chosen = unlocked[Math.floor(Math.random() * unlocked.length)];
          const baseVal = calculatePackageValue(chosen);
          const payout = Math.round(baseVal * (isGoldenHouse ? 2 : 1) * 100) / 100;
          setCargo((c) => c.filter((p) => p.id !== chosen.id));
          setCash((prevCash) => Math.round((prevCash + payout) * 100) / 100);
          setPackagesDelivered((d) => d + 1);
          setTotalEarned((e) => Math.round((e + payout) * 100) / 100);
          if (isGoldenHouse) {
            soundEngine.playGoldenDelivery();
          } else {
            soundEngine.playDelivery();
          }
          setLastDeliveredEvent({
            id: `deliv-${Date.now()}`,
            payout,
            packageId: chosen.id,
            mutationsCount: chosen.mutations.length,
            isGoldenHouse,
          });
          const mutText =
            chosen.mutations.length > 0
              ? ` (${chosen.mutations.map((m) => MUTATIONS[m].name).join(' + ')})`
              : '';
          pushLog(
            isGoldenHouse
              ? `Golden House 2X! Delivered ${PACKAGE_CATALOG[chosen.type].name}${mutText} for +${formatMoney(payout)}!`
              : `Delivered ${PACKAGE_CATALOG[chosen.type].name}${mutText} for +${formatMoney(payout)}.`,
            'good'
          );
        } else if (cargoRef.current.length > 0) {
          pushLog('Passed a house, but all cargo is locked.', 'info');
        } else {
          pushLog(
            isGoldenHouse
              ? 'Passed a Golden House (2X Cash) with an empty truck bed!'
              : 'Passed a roadside house with an empty truck bed.',
            'info'
          );
        }
      }

      if (next >= 1) {
        houseProgressRef.current = null;
        setHouseProgress(null);
        return;
      }

      houseProgressRef.current = next;
      setHouseProgress(next);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [houseActive, pushLog]);

  // Handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign in failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const handleBuyPackage = async (type: PackageType) => {
    if (!user || buyingType !== null) return;
    const item = PACKAGE_CATALOG[type];
    const cap = VEHICLES[vehicleId]?.capacity || 3;
    if (cash < item.price || cargo.length >= cap) return;

    if (type === 'default' || type === 'eclipsed') {
      if (type === 'eclipsed' && globalWeather.currentWeather !== 'eclipsed') {
        pushLog('Eclipsed Package is only available during Eclipsed Weather!', 'warn');
        return;
      }
      const newPkg: CargoPackage = {
        id: `pkg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        basePrice: item.price,
        locked: false,
        mutations: [],
      };
      setCash((c) => Math.round((c - item.price) * 100) / 100);
      setCargo((prev) => [...prev, newPkg]);
      if (type === 'eclipsed') {
        soundEngine.playEclipsedMutation();
        pushLog(`Bought ${item.name} (${formatMoney(item.price)}) — 16x mutation power!`, 'good');
      } else {
        soundEngine.playBuy();
        pushLog(`Bought ${item.name} (${formatMoney(item.price)}).`, 'info');
      }
      return;
    }

    // Limited global stock: atomic Firestore transaction on /globalState/shop
    setBuyingType(type);
    const shopRefDoc = doc(db, GLOBAL_STATE_COLLECTION, SHOP_DOC_ID);
    try {
      const bought = await runTransaction(db, async (tx) => {
        const snap = await tx.get(shopRefDoc);
        if (!snap.exists()) return false;
        const data = snap.data();
        const stock = (data.stock || {}) as GlobalShopStock;
        const key = type as 'rare' | 'golden' | 'void';
        const available = typeof stock[key] === 'number' ? stock[key] : 0;
        if (available <= 0) return false;

        tx.update(shopRefDoc, {
          stock: {
            rare: key === 'rare' ? stock.rare - 1 : stock.rare,
            golden: key === 'golden' ? stock.golden - 1 : stock.golden,
            void: key === 'void' ? stock.void - 1 : stock.void,
          },
          updatedBy: user.uid,
        });
        return true;
      });

      if (!bought) {
        pushLog(`${item.name} just sold out globally!`, 'warn');
        return;
      }

      const newPkg: CargoPackage = {
        id: `pkg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        basePrice: item.price,
        locked: false,
        mutations: [],
      };
      setCash((c) => Math.round((c - item.price) * 100) / 100);
      setCargo((prev) => [...prev, newPkg]);
      soundEngine.playBuy();
      pushLog(`Bought ${item.name} (${formatMoney(item.price)}) from global stock!`, 'good');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
        handleFirestoreError(error, OperationType.WRITE, `${GLOBAL_STATE_COLLECTION}/${SHOP_DOC_ID}`);
      }
      pushLog(`Could not claim ${item.name} right now.`, 'warn');
    } finally {
      setBuyingType(null);
    }
  };

  const handleBuyVehicle = (vId: VehicleId) => {
    const v = VEHICLES[vId];
    if (!v || ownedVehicles.includes(vId) || cash < v.price) return;
    setCash((c) => Math.round((c - v.price) * 100) / 100);
    setOwnedVehicles((prev) => [...prev, vId]);
    setVehicleId(vId);
    nextHouseAtRef.current = Math.min(
      nextHouseAtRef.current,
      Date.now() + getRandomHouseDelayMs(vId)
    );
    soundEngine.playChestReveal('Rare');
    pushLog(`Purchased and equipped ${v.name} (Capacity: ${v.capacity})!`, 'good');
  };

  const handleEquipVehicle = (vId: VehicleId) => {
    if (!ownedVehicles.includes(vId)) return;
    const cap = VEHICLES[vId].capacity;
    if (cargo.length > cap) {
      pushLog(`Deliver or clear cargo down to ${cap} boxes before switching to ${VEHICLES[vId].name}.`, 'warn');
      return;
    }
    setVehicleId(vId);
    nextHouseAtRef.current = Math.min(
      nextHouseAtRef.current,
      Date.now() + getRandomHouseDelayMs(vId)
    );
    soundEngine.playLock(true);
    pushLog(`Switched vehicle to ${VEHICLES[vId].name}.`, 'info');
  };

  const handleToggleLock = useCallback((pkgId: string) => {
    setCargo((prev) =>
      prev.map((pkg) => {
        if (pkg.id !== pkgId) return pkg;
        const nextLocked = !pkg.locked;
        soundEngine.playLock(nextLocked);
        return { ...pkg, locked: nextLocked };
      })
    );
  }, []);

  const handleReorderCargo = useCallback((fromIndex: number, toIndex: number) => {
    setCargo((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleRoadsideJob = () => {
    if (cash >= DEFAULT_PACKAGE_PRICE || cargo.length > 0) return;
    setCash((c) => Math.round((c + 10) * 100) / 100);
    soundEngine.playBuy();
    pushLog('Completed a quick roadside tow job for +$10.00.', 'good');
  };

  const handleDeductChestCost = () => {
    if (cashRef.current < COMMON_CHEST_PRICE) return false;
    setCash((c) => Math.round((c - COMMON_CHEST_PRICE) * 100) / 100);
    return true;
  };

  const handleOpenChestResult = useCallback(
    (wonSkin: SkinId, isDuplicate: boolean) => {
      const def = SKINS[wonSkin];
      if (isDuplicate) {
        setCash((c) => Math.round((c + DUPLICATE_SKIN_REFUND) * 100) / 100);
        pushLog(
          `Chest rolled duplicate ${def.name} (${def.rarity}) — refunded +${formatMoney(DUPLICATE_SKIN_REFUND)}.`,
          'info'
        );
      } else {
        setUnlockedSkins((prev) => (prev.includes(wonSkin) ? prev : [...prev, wonSkin]));
        pushLog(`Unlocked ${def.rarity} "${def.name}" vehicle skin!`, 'good');
      }
    },
    [pushLog]
  );

  const handleEquipSkin = useCallback(
    (skinId: SkinId) => {
      if (!unlockedSkins.includes(skinId)) return;
      setEquippedSkin(skinId);
      soundEngine.playLock(true);
      pushLog(`Equipped ${SKINS[skinId].name} skin on your vehicle.`, 'info');
    },
    [unlockedSkins, pushLog]
  );

  const toggleMute = () => {
    soundEngine.muted = !muted;
    setMuted(!muted);
  };

  const handleToggleStar = useCallback(
    (type: PackageType) => {
      if (type !== 'rare' && type !== 'golden' && type !== 'void') return;
      const wasStarred = starredPackagesRef.current.includes(type);
      const nextStarred = wasStarred
        ? starredPackagesRef.current.filter((t) => t !== type)
        : [...starredPackagesRef.current, type];

      setStarredPackages(nextStarred);
      try {
        localStorage.setItem(STARRED_STORAGE_KEY, JSON.stringify(nextStarred));
      } catch {
        // Ignore storage errors
      }

      const itemName = PACKAGE_CATALOG[type].name;
      if (!wasStarred) {
        soundEngine.playLock(true);
        pushLog(`Stock alert armed for ${itemName}!`, 'info');
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'default'
        ) {
          Notification.requestPermission()
            .then((perm) => setNotifPermission(perm))
            .catch(() => {});
        }
      } else {
        soundEngine.playLock(false);
        pushLog(`Removed stock alert for ${itemName}.`, 'info');
      }
    },
    [pushLog]
  );

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  const handleAdminSetWeather = async (nextWeather: WeatherType, durationMs: number) => {
    if (!user || !isAdmin || adminBusy) return;
    setAdminBusy(true);
    const weatherDocRef = doc(db, GLOBAL_STATE_COLLECTION, WEATHER_DOC_ID);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(weatherDocRef);
        if (!snap.exists()) {
          tx.set(weatherDocRef, {
            currentWeather: nextWeather,
            startedAt: serverTimestamp(),
            durationMs,
            cycleId: 1,
            updatedBy: user.uid,
          });
        } else {
          const prevCycle = typeof snap.data().cycleId === 'number' ? snap.data().cycleId : 1;
          tx.update(weatherDocRef, {
            currentWeather: nextWeather,
            startedAt: serverTimestamp(),
            durationMs,
            cycleId: prevCycle + 1,
            updatedBy: user.uid,
          });
        }
      });
      setAdminPanelOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${GLOBAL_STATE_COLLECTION}/${WEATHER_DOC_ID}`);
      pushLog('Admin weather override failed. Check permissions.', 'warn');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminClearOverride = async () => {
    if (!user || !isAdmin || adminBusy) return;
    setAdminBusy(true);
    try {
      await deleteDoc(doc(db, GLOBAL_STATE_COLLECTION, WEATHER_DOC_ID));
      setAdminPanelOpen(false);
      pushLog('Admin override cleared — back to normal weather rates.', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${GLOBAL_STATE_COLLECTION}/${WEATHER_DOC_ID}`);
    } finally {
      setAdminBusy(false);
    }
  };

  const hasStarredInStock = starredPackages.some((t) =>
    t === 'rare' || t === 'golden' || t === 'void' ? globalShop.stock[t] > 0 : false
  );

  const remainingOverrideMs = useMemo(() => {
    if (!globalWeather.isAdminOverride || globalWeather.durationMs === 0) return null;
    const refNow = nowTick + serverOffsetMs;
    return Math.max(0, globalWeather.startedAtMs + globalWeather.durationMs - refNow);
  }, [nowTick, serverOffsetMs, globalWeather]);

  const weatherMeta = WEATHER_META[globalWeather.currentWeather];
  const weatherTier = WEATHER_TIERS[weatherMeta.tier];
  const restockRemainingMs = useMemo(() => {
    const refNow = nowTick + serverOffsetMs;
    return Math.min(
      SHOP_RESTOCK_MS,
      Math.max(0, globalShop.startedAtMs + SHOP_RESTOCK_MS - refNow)
    );
  }, [nowTick, serverOffsetMs, globalShop]);

  const currentVehicle = VEHICLES[vehicleId];
  const cargoProtected = cash < DEFAULT_PACKAGE_PRICE;

  const WeatherIcon =
    globalWeather.currentWeather === 'thunder'
      ? CloudLightning
      : globalWeather.currentWeather === 'galactic'
      ? Sparkles
      : globalWeather.currentWeather === 'night'
      ? Moon
      : globalWeather.currentWeather === 'rainy'
      ? CloudRain
      : globalWeather.currentWeather === 'snowy'
      ? Snowflake
      : Sun;

  if (!authReady || !user) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-[#111318] text-[#F4F1EA] relative flex items-center justify-center p-4">
        <div className="absolute inset-0 opacity-40 pointer-events-none">
          <HighwayCanvas
            weather="sunny"
            vehicleId="rusty_pickup"
            equippedSkin="rusty"
            cargo={[]}
            houseIncomingProgress={null}
            houseType="normal"
            lastDeliveredEvent={null}
            lastMutationEvent={null}
            lastCutsceneEvents={[]}
            weatherOpeningCutscene={null}
            lastFallEvent={null}
            onToggleLock={() => {}}
            onReorderCargo={() => {}}
          />
        </div>
        <div className="relative z-10 max-w-md w-full bg-[#161922]/95 border-2 border-[#363E52] p-6 shadow-2xl">
          <h1 className="font-pixel text-2xl text-amber-400 mb-2">
            Packagebound
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed mb-4">
            Haul rare crates across dynamic global storms, trigger lightning and galactic cutscenes, and upgrade up to a 12-slot SEMI-Truck.
          </p>
          <div className="text-xs text-slate-400 border-t border-b border-[#262B38] py-3 mb-5">
            Sign in with Google to sync Global Weather, the 5-minute Global Package Shop, and your saved trucks and skins.
          </div>

          {authError && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-700/60 px-3 py-2 mb-4">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={!authReady || authBusy}
            onClick={handleSignIn}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-[#262B38] disabled:text-slate-500 text-stone-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {!authReady ? 'Connecting...' : authBusy ? 'Signing In...' : 'Sign in with Google to Play'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen md:h-screen w-full md:overflow-hidden bg-[#111318] text-[#F4F1EA] flex flex-col">
      {/* Top Bar Contract: 3 Zones */}
      <header className="border-b-2 border-[#262B38] bg-[#161922] px-4 py-2 shrink-0">
        <div className="w-full flex items-center justify-between gap-6">
          <span className="font-pixel text-base text-amber-400 tracking-tight whitespace-nowrap shrink-0">
            Packagebound
          </span>

          <div className="hidden md:flex items-center gap-4 text-xs text-slate-300 whitespace-nowrap shrink-0">
            <div className="flex items-center gap-1.5">
              <WeatherIcon className="w-4 h-4" style={{ color: weatherMeta.accentHex }} />
              <span className="font-semibold text-white">{weatherMeta.label}</span>
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 border"
                style={{
                  color: weatherTier.colorHex,
                  borderColor: weatherTier.colorHex,
                }}
                title={`${weatherTier.label}: ${weatherTier.tagline}`}
              >
                {weatherTier.label}
              </span>
            </div>

            <span aria-hidden="true" className="text-slate-700">|</span>

            <div className="font-mono-num">
              <span className="text-slate-400 mr-1.5">Cash</span>
              <span className="text-emerald-400 font-bold text-sm">{formatMoney(cash)}</span>
            </div>

            <span aria-hidden="true" className="text-slate-700">|</span>

            <div className="font-mono-num">
              <span className="text-slate-400 mr-1.5">Delivered</span>
              <span className="text-slate-100 font-semibold">{packagesDelivered}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminPanelOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-rose-500/70 bg-rose-950/50 hover:bg-rose-900/60 text-xs font-semibold text-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-rose-400" />
                Admin Panel
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="p-2 border border-[#2D3342] bg-[#1B1F29] hover:border-slate-400 text-slate-300 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title={`Signed in as ${user.displayName || user.email}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#2D3342] bg-[#1B1F29] hover:border-slate-400 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>

            {/* Icon-only Package Store Button */}
            <button
              type="button"
              onClick={() => {
                setPackageStoreOpen(true);
                setStockPopup(null);
              }}
              aria-label="Global Package Shop"
              title="Global Package Shop"
              className="relative p-2 bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors shrink-0 cursor-pointer"
            >
              <Package className="w-4 h-4" />
              {hasStarredInStock && (
                <span
                  aria-label="Starred package in stock"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border border-[#161922]"
                />
              )}
            </button>

            {/* Car Button to the right of Package Button */}
            <button
              type="button"
              onClick={() => setVehiclesModalOpen(true)}
              aria-label="Vehicles, Skins & Chest Store"
              title="Vehicles, Skins & Chest Store"
              className="p-2 border border-[#363E52] bg-[#1B1F29] hover:border-amber-400 text-amber-400 transition-colors shrink-0 cursor-pointer"
            >
              <Car className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Non-scrolling Main Viewport */}
      <main className="flex-1 min-h-0 w-full flex flex-col">
        <div className="flex-1 min-h-[260px] w-full">
          <HighwayCanvas
            weather={globalWeather.currentWeather}
            vehicleId={vehicleId}
            equippedSkin={equippedSkin}
            cargo={cargo}
            houseIncomingProgress={houseProgress}
            houseType={houseType}
            lastDeliveredEvent={lastDeliveredEvent}
            lastMutationEvent={lastMutationEvent}
            lastCutsceneEvents={lastCutsceneEvents}
            weatherOpeningCutscene={weatherOpeningCutscene}
            lastFallEvent={lastFallEvent}
            onToggleLock={handleToggleLock}
            onReorderCargo={handleReorderCargo}
          />
        </div>

        {/* Compact Bottom Workbench */}
        <div className="shrink-0 w-full px-3 py-2.5 bg-[#111318] border-t-2 border-[#262B38] grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-8">
            <CargoDock
              cargo={cargo}
              capacity={currentVehicle.capacity}
              cash={cash}
              nextRollAtByPkg={nextRollAtByPkg}
              nowTick={nowTick}
              onToggleLock={handleToggleLock}
              onOpenStore={() => setPackageStoreOpen(true)}
              onRoadsideJob={handleRoadsideJob}
            />
          </div>

          <div className="lg:col-span-4 bg-[#161922] border-2 border-[#2D3342] p-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <WeatherIcon className="w-3.5 h-3.5" style={{ color: weatherMeta.accentHex }} />
                  <span className="font-pixel text-xs text-[#F4F1EA]">
                    {weatherMeta.label} Odds
                  </span>
                  <span
                    className="text-[10px] font-bold"
                    style={{ color: weatherTier.colorHex }}
                  >
                    ({weatherTier.label})
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono-num text-[11px] text-slate-400">
                  {globalWeather.isAdminOverride && (
                    <span className="text-rose-300 font-semibold">
                      {remainingOverrideMs !== null
                        ? `Event ${formatCountdown(remainingOverrideMs)}`
                        : 'Event Active'}
                    </span>
                  )}
                  <span>Shop: {formatCountdown(restockRemainingMs)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-slate-300 mb-2">
                {WEATHER_MUTATIONS[globalWeather.currentWeather].map((mutId, idx) => {
                  const def = MUTATIONS[mutId];
                  return (
                    <React.Fragment key={mutId}>
                      {idx > 0 && <span className="text-slate-600">·</span>}
                      <span>
                        {def.name} {def.multiplier}x (1/{def.denominator})
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#262B38] pt-2 flex items-center justify-between gap-2 text-[11px]">
              <span
                className={`truncate ${
                  latestLog.tone === 'good'
                    ? 'text-emerald-300'
                    : latestLog.tone === 'warn'
                    ? 'text-rose-300'
                    : 'text-slate-300'
                }`}
              >
                {latestLog.text}
              </span>
              <span className="font-mono-num text-slate-400 whitespace-nowrap shrink-0">
                {cargoProtected ? 'Safe (<$10)' : `Earned ${formatMoney(totalEarned)}`}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* In-Game Starred Stock Alert Popup */}
      {stockPopup && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] bg-[#161922] border-2 border-amber-400 shadow-2xl p-3.5"
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
              <span className="font-pixel text-xs text-amber-300">
                Starred Stock Alert!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStockPopup(null)}
              aria-label="Dismiss stock popup"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1 mb-3">
            {stockPopup.items.map((item) => (
              <div
                key={item.type}
                className="flex items-center justify-between text-xs bg-[#111318] border border-[#2D3342] px-2.5 py-1.5"
              >
                <span className="font-pixel" style={{ color: item.accentColor }}>
                  {item.name}
                </span>
                <span className="font-mono-num text-emerald-400 font-bold">
                  {item.stock} in stock
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setPackageStoreOpen(true);
              setStockPopup(null);
            }}
            className="w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
          >
            Open Package Shop
          </button>
        </div>
      )}

      {/* Global 5-Minute Package Shop Modal */}
      <PackageStoreModal
        open={packageStoreOpen}
        cash={cash}
        cargoCount={cargo.length}
        cargoCapacity={currentVehicle.capacity}
        currentWeather={globalWeather.currentWeather}
        shopState={globalShop}
        restockRemainingMs={restockRemainingMs}
        buyingType={buyingType}
        starredPackages={starredPackages}
        notifPermission={notifPermission}
        onToggleStar={handleToggleStar}
        onClose={() => setPackageStoreOpen(false)}
        onBuyPackage={handleBuyPackage}
      />

      {/* Vehicles, Skins & Chest Store Modal */}
      <VehiclesModal
        open={vehiclesModalOpen}
        cash={cash}
        vehicleId={vehicleId}
        ownedVehicles={ownedVehicles}
        equippedSkin={equippedSkin}
        unlockedSkins={unlockedSkins}
        onClose={() => setVehiclesModalOpen(false)}
        onBuyVehicle={handleBuyVehicle}
        onEquipVehicle={handleEquipVehicle}
        onEquipSkin={handleEquipSkin}
        onDeductChestCost={handleDeductChestCost}
        onOpenChestResult={handleOpenChestResult}
      />

      {/* Admin Panel Modal (codompic@gmail.com only) */}
      {isAdmin && (
        <AdminPanelModal
          open={adminPanelOpen}
          currentWeather={globalWeather}
          remainingOverrideMs={remainingOverrideMs}
          busy={adminBusy}
          onClose={() => setAdminPanelOpen(false)}
          onSetWeather={handleAdminSetWeather}
          onClearOverride={handleAdminClearOverride}
        />
      )}
    </div>
  );
}
