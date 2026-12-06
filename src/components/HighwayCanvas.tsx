import React, { useEffect, useRef, useState } from 'react';
import {
  MUTATIONS,
  PACKAGE_CATALOG,
  VEHICLES,
  WEATHER_META,
  calculatePackageValue,
  formatMoney,
} from '../constants/gameData';
import {
  CargoPackage,
  HouseType,
  MutationCutsceneEvent,
  SkinId,
  VehicleId,
  WeatherOpeningCutsceneEvent,
  WeatherType,
} from '../types/game';
import { drawPixelPackage, drawVehicle } from '../utils/pixelSprites';
import { soundEngine } from '../utils/sound';

const DEFAULT_INTERNAL_W = 320;
const INTERNAL_H = 160;

interface HighwayCanvasProps {
  weather: WeatherType;
  vehicleId: VehicleId;
  equippedSkin: SkinId;
  cargo: CargoPackage[];
  houseIncomingProgress: number | null;
  houseType: HouseType;
  lastDeliveredEvent: {
    id: string;
    payout: number;
    packageId: string;
    mutationsCount: number;
    isGoldenHouse?: boolean;
  } | null;
  lastMutationEvent: {
    id: string;
    label: string;
  } | null;
  lastCutsceneEvent: MutationCutsceneEvent | null;
  weatherOpeningCutscene: WeatherOpeningCutsceneEvent | null;
  lastFallEvent: {
    id: string;
  } | null;
  onToggleLock: (pkgId: string) => void;
  onReorderCargo: (fromIndex: number, toIndex: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

interface FloatingBanner {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FlyingParcel {
  pkg: CargoPackage;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
}

interface ActiveCutscene {
  id: string;
  packageId: string;
  mutation: 'struck' | 'voided' | 'starstruck' | 'eclipsed';
  progress: number;
  durationFrames: number;
}

interface ActiveWeatherOpening {
  id: string;
  weather: 'galactic' | 'eclipsed';
  progress: number;
  durationFrames: number;
}

interface PackageHitbox {
  pkg: CargoPackage;
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DragState {
  pkgId: string;
  originIdx: number;
  targetIdx: number;
  pointerX: number;
  pointerY: number;
  prevPointerX: number;
  dangledX: number;
  dangledY: number;
  angle: number;
  angVel: number;
}

function getTruckX(vehicleId: VehicleId, canvasW: number): number {
  const cx = Math.round(canvasW / 2);
  if (vehicleId === 'semi_truck') return cx - 82;
  if (vehicleId === 'better_pickup') return cx - 56;
  return cx - 51;
}

function getPackageSlotCoord(
  vehicleId: VehicleId,
  truckX: number,
  truckY: number,
  idx: number
): { px: number; py: number } {
  if (vehicleId === 'semi_truck') {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    return {
      px: truckX + 4 + col * 18,
      py: truckY - 6 - row * 14,
    };
  }
  if (vehicleId === 'better_pickup') {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    return {
      px: truckX + 4 + col * 18,
      py: truckY - 10 - row * 14,
    };
  }
  return {
    px: truckX + 4 + idx * 18,
    py: truckY - 9,
  };
}

function createWeatherParticles(weather: WeatherType, canvasW = DEFAULT_INTERNAL_W): Particle[] {
  const particles: Particle[] = [];
  const scale = Math.max(1, canvasW / DEFAULT_INTERNAL_W);
  const baseCount =
    weather === 'rainy'
      ? 75
      : weather === 'thunder'
      ? 105
      : weather === 'snowy'
      ? 55
      : weather === 'galactic'
      ? 35
      : weather === 'eclipsed'
      ? 46
      : weather === 'night'
      ? 18
      : 10;
  const count = Math.round(baseCount * scale);
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * canvasW,
      y: Math.random() * INTERNAL_H,
      vx:
        weather === 'thunder'
          ? -3.6
          : weather === 'rainy'
          ? -2.8
          : weather === 'snowy'
          ? -0.8 - Math.random() * 0.6
          : weather === 'eclipsed'
          ? -0.55 - Math.random() * 0.5
          : weather === 'galactic' || weather === 'night'
          ? -0.35 - Math.random() * 0.4
          : -0.2,
      vy:
        weather === 'thunder'
          ? 5.8 + Math.random() * 2
          : weather === 'rainy'
          ? 4.8 + Math.random() * 1.5
          : weather === 'snowy'
          ? 0.65 + Math.random() * 0.6
          : weather === 'eclipsed'
          ? -0.45 - Math.random() * 0.55
          : weather === 'galactic' || weather === 'night'
          ? (Math.random() - 0.5) * 0.25
          : 0,
      size:
        weather === 'snowy' || weather === 'galactic' || weather === 'eclipsed'
          ? Math.random() > 0.65
            ? 2
            : 1
          : 1,
      life: Math.random() * 100,
    });
  }
  return particles;
}

export const HighwayCanvas: React.FC<HighwayCanvasProps> = ({
  weather,
  vehicleId,
  equippedSkin,
  cargo,
  houseIncomingProgress,
  houseType,
  lastDeliveredEvent,
  lastMutationEvent,
  lastCutsceneEvent,
  weatherOpeningCutscene,
  lastFallEvent,
  onToggleLock,
  onReorderCargo,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const internalWRef = useRef<number>(DEFAULT_INTERNAL_W);
  const hitboxesRef = useRef<PackageHitbox[]>([]);
  const [hoveredPkgId, setHoveredPkgId] = useState<string | null>(null);
  const [isDraggingPkg, setIsDraggingPkg] = useState(false);
  const [tooltipPos, setTooltipPos] = useState<{
    x: number;
    y: number;
    containerW: number;
  } | null>(null);

  const weatherRef = useRef<WeatherType>(weather);
  const vehicleRef = useRef<VehicleId>(vehicleId);
  const skinRef = useRef<SkinId>(equippedSkin);
  const cargoRef = useRef<CargoPackage[]>(cargo);
  const houseProgressRef = useRef<number | null>(houseIncomingProgress);
  const houseTypeRef = useRef<HouseType>(houseType);
  const hoveredPkgIdRef = useRef<string | null>(hoveredPkgId);
  const onReorderCargoRef = useRef(onReorderCargo);

  weatherRef.current = weather;
  vehicleRef.current = vehicleId;
  skinRef.current = equippedSkin;
  cargoRef.current = cargo;
  houseProgressRef.current = houseIncomingProgress;
  houseTypeRef.current = houseType;
  hoveredPkgIdRef.current = hoveredPkgId;
  onReorderCargoRef.current = onReorderCargo;

  const bannersRef = useRef<FloatingBanner[]>([]);
  const flyingParcelsRef = useRef<FlyingParcel[]>([]);
  const cutscenesRef = useRef<ActiveCutscene[]>([]);
  const weatherOpeningRef = useRef<ActiveWeatherOpening | null>(null);
  const exhaustRef = useRef<Particle[]>([]);
  const weatherParticlesRef = useRef<Particle[]>(createWeatherParticles(weather));
  const dragRef = useRef<DragState | null>(null);
  const pkgVisualPosRef = useRef<Map<string, { rx: number; ry: number }>>(new Map());
  const truckCoordRef = useRef<{ x: number; y: number }>({ x: 100, y: 104 });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateResolution = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nextW = Math.max(220, Math.round((rect.width / rect.height) * INTERNAL_H));
      if (nextW !== internalWRef.current) {
        internalWRef.current = nextW;
        canvas.width = nextW;
        canvas.height = INTERNAL_H;
        weatherParticlesRef.current = createWeatherParticles(weatherRef.current, nextW);
      }
    };

    updateResolution();
    const ro = new ResizeObserver(updateResolution);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    weatherParticlesRef.current = createWeatherParticles(weather, internalWRef.current);
  }, [weather]);

  useEffect(() => {
    if (!lastDeliveredEvent) return;
    const cx = Math.round(internalWRef.current / 2);
    bannersRef.current.push({
      id: lastDeliveredEvent.id,
      text: lastDeliveredEvent.isGoldenHouse
        ? `+${formatMoney(lastDeliveredEvent.payout)} (2X GOLD!)`
        : `+${formatMoney(lastDeliveredEvent.payout)}`,
      x: lastDeliveredEvent.isGoldenHouse ? cx - 34 : cx + 2,
      y: 66,
      color: lastDeliveredEvent.isGoldenHouse ? '#fde047' : '#34d399',
      life: 0,
      maxLife: 105,
    });
    flyingParcelsRef.current.push({
      pkg: {
        id: lastDeliveredEvent.packageId,
        type: 'default',
        basePrice: 10,
        locked: false,
        mutations: [],
      },
      startX: cx - 8,
      startY: 96,
      targetX: cx + 15,
      targetY: 78,
      progress: 0,
    });
  }, [lastDeliveredEvent]);

  const hasIncomingHouse = houseIncomingProgress !== null;
  useEffect(() => {
    if (hasIncomingHouse && houseType === 'golden') {
      const cx = Math.round(internalWRef.current / 2);
      bannersRef.current.push({
        id: `golden-ahead-${Date.now()}`,
        text: 'GOLDEN HOUSE! 2X CASH!',
        x: cx - 56,
        y: 52,
        color: '#fde047',
        life: 0,
        maxLife: 120,
      });
    }
  }, [hasIncomingHouse, houseType]);

  useEffect(() => {
    if (!lastMutationEvent) return;
    const cx = Math.round(internalWRef.current / 2);
    bannersRef.current.push({
      id: lastMutationEvent.id,
      text: lastMutationEvent.label,
      x: cx - 42,
      y: 68,
      color: '#fbbf24',
      life: 0,
      maxLife: 105,
    });
  }, [lastMutationEvent]);

  useEffect(() => {
    if (!lastCutsceneEvent) return;
    const durationFrames =
      lastCutsceneEvent.mutation === 'struck'
        ? 48
        : lastCutsceneEvent.mutation === 'starstruck'
        ? 76
        : lastCutsceneEvent.mutation === 'eclipsed'
        ? 98
        : 88;
    cutscenesRef.current.push({
      id: lastCutsceneEvent.id,
      packageId: lastCutsceneEvent.packageId,
      mutation: lastCutsceneEvent.mutation,
      progress: 0,
      durationFrames,
    });
  }, [lastCutsceneEvent]);

  useEffect(() => {
    if (!weatherOpeningCutscene) return;
    weatherOpeningRef.current = {
      id: weatherOpeningCutscene.id,
      weather: weatherOpeningCutscene.weather,
      progress: 0,
      durationFrames: weatherOpeningCutscene.weather === 'eclipsed' ? 260 : 220,
    };
  }, [weatherOpeningCutscene]);

  useEffect(() => {
    if (!lastFallEvent) return;
    const cx = Math.round(internalWRef.current / 2);
    bannersRef.current.push({
      id: lastFallEvent.id,
      text: 'PKG FELL OFF!',
      x: cx - 54,
      y: 76,
      color: '#f87171',
      life: 0,
      maxLife: 105,
    });
  }, [lastFallEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;
    let distance = 0;

    const render = () => {
      tick += 1;
      const curWeather = weatherRef.current;
      const curVehicle = vehicleRef.current;
      const curCargo = cargoRef.current;
      const curHouseProgress = houseProgressRef.current;
      const curHoveredId = hoveredPkgIdRef.current;
      const speedMult = VEHICLES[curVehicle]?.speedMultiplier || 1;
      distance += speedMult;

      const viewW = internalWRef.current;

      // Camera shake during weather opening cutscenes
      let shakeX = 0;
      let shakeY = 0;
      const activeOpening = weatherOpeningRef.current;
      if (activeOpening) {
        const ot = activeOpening.progress / activeOpening.durationFrames;
        if (activeOpening.weather === 'eclipsed') {
          if (ot >= 0.36 && ot <= 0.62) {
            const amp = ot >= 0.42 && ot <= 0.54 ? 3 : 1.5;
            shakeX = Math.round((Math.random() - 0.5) * 2 * amp);
            shakeY = Math.round((Math.random() - 0.5) * 2 * amp);
          }
        } else if (activeOpening.weather === 'galactic') {
          if (ot >= 0.25 && ot <= 0.68) {
            shakeX = Math.round((Math.random() - 0.5) * 3);
            shakeY = Math.round((Math.random() - 0.5) * 3);
          }
        }
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);
      ctx.imageSmoothingEnabled = false;
      const meta = WEATHER_META[curWeather];

      // 1. Sky gradient (0..98)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 98);
      skyGrad.addColorStop(0, meta.skyTop);
      skyGrad.addColorStop(1, meta.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-4, -4, viewW + 8, 102);

      // Ambient Thunder flash
      if (curWeather === 'thunder' && tick % 210 > 205) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
        ctx.fillRect(0, 0, viewW, 98);
      }

      // Night starfield & crescent moon
      if (curWeather === 'night') {
        const starCount = Math.round((28 * viewW) / DEFAULT_INTERNAL_W);
        for (let s = 0; s < starCount; s++) {
          const sx = (s * 53 + 17) % viewW;
          const sy = (s * 23 + 5) % 82;
          const blink = ((tick >> 5) + s) % 6 === 0;
          ctx.fillStyle = blink ? '#c7d2fe' : '#f8fafc';
          ctx.fillRect(sx, sy, 1, 1);
        }
        const moonX = viewW - 58;
        ctx.fillStyle = 'rgba(199, 210, 254, 0.16)';
        ctx.fillRect(moonX - 3, 10, 22, 22);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(moonX, 13, 16, 16);
        ctx.fillStyle = meta.skyTop;
        ctx.fillRect(moonX + 5, 11, 13, 14);
      }

      // Galactic (Void) starfield, nebula & rift glow
      if (curWeather === 'galactic') {
        const starCount = Math.round((34 * viewW) / DEFAULT_INTERNAL_W);
        for (let s = 0; s < starCount; s++) {
          const sx = (s * 47 + 13) % viewW;
          const sy = (s * 29 + 7) % 86;
          const blink = ((tick >> 4) + s) % 5 === 0;
          ctx.fillStyle = blink ? '#f0abfc' : s % 3 === 0 ? '#fde047' : '#e2e8f0';
          ctx.fillRect(sx, sy, 1, 1);
        }
        ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
        ctx.fillRect(Math.round(viewW * 0.1), 18, 96, 22);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.fillRect(Math.round(viewW * 0.6), 26, 86, 18);
      }

      // Eclipsed sky: stars + persistent blazing Total Solar Eclipse
      if (curWeather === 'eclipsed') {
        const starCount = Math.round((24 * viewW) / DEFAULT_INTERNAL_W);
        for (let s = 0; s < starCount; s++) {
          const sx = (s * 41 + 9) % viewW;
          const sy = (s * 31 + 6) % 78;
          ctx.fillStyle = s % 2 === 0 ? '#fda4af' : '#fde68a';
          ctx.fillRect(sx, sy, 1, 1);
        }
        const ex = Math.round(viewW * 0.5);
        const ey = 32;
        const pulse = (tick >> 3) % 2;
        ctx.fillStyle = 'rgba(251, 113, 133, 0.22)';
        ctx.beginPath();
        ctx.arc(ex, ey, 22 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.beginPath();
        ctx.arc(ex, ey, 15 + pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(ex, ey, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070208';
        ctx.beginPath();
        ctx.arc(ex, ey, 11, 0, Math.PI * 2);
        ctx.fill();
        // Diamond ring sparkle
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex + 9, ey - 8, 3, 3);
      }

      // Sun
      if (curWeather === 'sunny') {
        const sunX = viewW - 64;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(sunX, 12, 26, 26);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sunX + 3, 15, 20, 20);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sunX + 6, 18, 14, 14);
      }

      // Clouds
      if (curWeather !== 'galactic' && curWeather !== 'night' && curWeather !== 'eclipsed') {
        const baseClouds = curWeather === 'sunny' ? 3 : 5;
        const cloudCount = Math.max(baseClouds, Math.round((baseClouds * viewW) / DEFAULT_INTERNAL_W));
        for (let i = 0; i < cloudCount; i++) {
          const span = viewW + 70;
          const rawCx =
            i * 86 -
            distance * (curWeather === 'rainy' || curWeather === 'thunder' ? 0.28 : 0.12);
          const cx = (((rawCx % span) + span) % span) - 42;
          const cy = 12 + (i % 3) * 12;
          ctx.fillStyle =
            curWeather === 'thunder'
              ? '#1e293b'
              : curWeather === 'rainy'
              ? '#475569'
              : curWeather === 'snowy'
              ? '#cbd5e1'
              : '#ffffff';
          ctx.fillRect(Math.round(cx), cy, 28, 6);
          ctx.fillRect(Math.round(cx) + 5, cy - 4, 16, 5);
        }
      }

      // 2. Distant mountains
      const mtnOffset = (distance * 0.25) % 120;
      ctx.fillStyle =
        curWeather === 'sunny'
          ? '#7c5d58'
          : curWeather === 'snowy'
          ? '#64748b'
          : curWeather === 'night'
          ? '#1e293b'
          : curWeather === 'eclipsed'
          ? '#2e0c1b'
          : curWeather === 'galactic'
          ? '#1e1038'
          : '#334155';
      for (let mx = -120; mx < viewW + 120; mx += 60) {
        const bx = Math.round(mx - mtnOffset);
        ctx.beginPath();
        ctx.moveTo(bx, 90);
        ctx.lineTo(bx + 22, 58);
        ctx.lineTo(bx + 42, 70);
        ctx.lineTo(bx + 60, 90);
        ctx.closePath();
        ctx.fill();
        if (curWeather === 'snowy') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(bx + 19, 58, 6, 5);
          ctx.fillStyle = '#64748b';
        }
      }

      // 3. Hills, trees & power poles
      ctx.fillStyle =
        curWeather === 'snowy'
          ? '#cbd5e1'
          : curWeather === 'night'
          ? '#12221b'
          : curWeather === 'eclipsed'
          ? '#26111c'
          : curWeather === 'galactic'
          ? '#1a1130'
          : curWeather === 'rainy' || curWeather === 'thunder'
          ? '#1e3a2f'
          : '#2d5a34';
      ctx.fillRect(0, 86, viewW, 14);

      const treeOffset = (distance * 1.1) % 72;
      for (let tx = -72; tx < viewW + 72; tx += 36) {
        const rx = Math.round(tx - treeOffset);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(rx + 5, 82, 2, 7);
        ctx.fillStyle =
          curWeather === 'snowy'
            ? '#335c4e'
            : curWeather === 'night'
            ? '#0f3320'
            : curWeather === 'eclipsed'
            ? '#3d1527'
            : curWeather === 'galactic'
            ? '#311b59'
            : curWeather === 'rainy' || curWeather === 'thunder'
            ? '#14532d'
            : '#166534';
        ctx.fillRect(rx + 1, 76, 10, 6);
        ctx.fillRect(rx + 2, 71, 8, 5);
        ctx.fillRect(rx + 4, 67, 4, 4);
        if (curWeather === 'snowy') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(rx + 3, 67, 6, 2);
          ctx.fillRect(rx + 2, 74, 8, 2);
        }
      }

      const poleOffset = (distance * 1.5) % 120;
      ctx.fillStyle = '#3f2e21';
      for (let px = -120; px < viewW + 120; px += 120) {
        const rpx = Math.round(px - poleOffset);
        ctx.fillRect(rpx, 58, 2, 34);
        ctx.fillRect(rpx - 3, 61, 8, 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(rpx, 62, 120, 1);
        ctx.fillStyle = '#3f2e21';
      }

      // 4. Roadside House (Normal or 1/10 Golden House with 2X Cash)
      if (curHouseProgress !== null) {
        const hx = Math.round((viewW + 20) - curHouseProgress * (viewW + 110));
        const hy = 52;
        const isGolden = houseTypeRef.current === 'golden';

        ctx.fillStyle = isGolden
          ? '#ca8a04'
          : curWeather === 'snowy'
          ? '#e2e8f0'
          : '#3f6212';
        ctx.fillRect(hx - 10, hy + 38, 82, 8);

        // Chimney & smoke
        ctx.fillStyle = isGolden ? '#a16207' : '#7f1d1d';
        ctx.fillRect(hx + 40, hy - 3, 8, 16);
        const smokeY = hy - 7 - ((tick >> 4) % 7);
        ctx.fillStyle = isGolden ? 'rgba(254, 240, 138, 0.85)' : 'rgba(226, 232, 240, 0.72)';
        ctx.fillRect(hx + 42, smokeY, 4, 3);
        ctx.fillRect(hx + 40, smokeY - 5, 3, 2);

        // House walls
        ctx.fillStyle = isGolden ? '#facc15' : '#f5e6c8';
        ctx.fillRect(hx, hy + 12, 58, 28);
        ctx.fillStyle = isGolden ? '#eab308' : '#d6c3a1';
        ctx.fillRect(hx + 46, hy + 12, 12, 28);

        if (isGolden) {
          // Gold wall shimmer trim
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(hx, hy + 12, 46, 2);
        }

        // Roof
        ctx.fillStyle = isGolden
          ? '#b45309'
          : curWeather === 'snowy'
          ? '#f8fafc'
          : '#991b1b';
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy + 14);
        ctx.lineTo(hx + 29, hy - 5);
        ctx.lineTo(hx + 63, hy + 14);
        ctx.closePath();
        ctx.fill();

        if (isGolden) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Door & lit windows
        ctx.fillStyle = isGolden ? '#713f12' : '#78350f';
        ctx.fillRect(hx + 23, hy + 22, 11, 18);
        ctx.fillStyle = isGolden ? '#ffffff' : '#fde047';
        ctx.fillRect(hx + 7, hy + 19, 10, 9);
        ctx.fillRect(hx + 39, hy + 19, 10, 9);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(hx + 11, hy + 19, 2, 9);
        ctx.fillRect(hx + 7, hy + 23, 10, 1);

        // Mailbox
        ctx.fillStyle = isGolden ? '#fde047' : '#475569';
        ctx.fillRect(hx - 8, hy + 30, 2, 10);
        ctx.fillStyle = isGolden ? '#fef08a' : '#dc2626';
        ctx.fillRect(hx - 11, hy + 27, 7, 4);

        // Golden House 2X sign & floating sparkles
        if (isGolden) {
          const sp = (tick >> 3) % 4;
          ctx.fillStyle = '#09090b';
          ctx.fillRect(hx + 20, hy + 1, 18, 9);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 7px monospace';
          ctx.fillText('2X$', hx + 22, hy + 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(hx - 4 + sp * 16, hy + 4, 2, 2);
          ctx.fillRect(hx + 52 - sp * 10, hy + 16, 2, 2);
        }
      }

      // 5. Guardrail & Highway Asphalt
      ctx.fillStyle = curWeather === 'snowy' ? '#cbd5e1' : '#78716c';
      ctx.fillRect(0, 96, viewW, 6);

      const railOffset = (distance * 2.4) % 24;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 93, viewW, 2);
      ctx.fillStyle = '#475569';
      for (let gx = -24; gx < viewW + 24; gx += 24) {
        ctx.fillRect(Math.round(gx - railOffset), 92, 2, 7);
      }

      ctx.fillStyle =
        curWeather === 'rainy' || curWeather === 'thunder'
          ? '#1e2430'
          : curWeather === 'night'
          ? '#181c28'
          : curWeather === 'eclipsed'
          ? '#221420'
          : curWeather === 'galactic'
          ? '#1b1729'
          : '#262933';
      ctx.fillRect(0, 102, viewW, 48);

      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 104, viewW, 2);

      const stripeOffset = (distance * 3.2) % 36;
      ctx.fillStyle = '#f8fafc';
      for (let sx = -36; sx < viewW + 36; sx += 36) {
        ctx.fillRect(Math.round(sx - stripeOffset), 125, 16, 2);
      }

      ctx.fillStyle = curWeather === 'snowy' ? '#94a3b8' : '#3f3b36';
      ctx.fillRect(0, 148, viewW, 12);

      // 6. Centered Vehicle + Exhaust
      const truckX = getTruckX(curVehicle, viewW);
      const bounceFreq = curVehicle === 'semi_truck' ? 0.18 : 0.28;
      const bounce = Math.sin(tick * bounceFreq) > 0.76 ? -1 : 0;
      const truckY = 104 + bounce;
      truckCoordRef.current = { x: truckX, y: truckY };

      if (tick % 9 === 0) {
        exhaustRef.current.push({
          x: curVehicle === 'semi_truck' ? truckX + 112 : truckX - 5,
          y: curVehicle === 'semi_truck' ? truckY - 21 : truckY + 17,
          vx: -1.1 - Math.random() * 0.4,
          vy: -0.25 - Math.random() * 0.25,
          size: 3,
          life: 0,
        });
      }
      exhaustRef.current = exhaustRef.current.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;
        const alpha = Math.max(0, 0.55 - p.life * 0.025);
        ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
        const s = p.size + Math.floor(p.life / 9);
        ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
        return p.life < 22;
      });

      const headlightsOn = curWeather !== 'sunny';
      drawVehicle(
        ctx,
        truckX,
        truckY,
        Math.floor(distance * 0.65),
        headlightsOn,
        skinRef.current,
        curVehicle
      );

      // Draw cargo packages with smooth slot transitions & dangling drag physics
      const maxSlots = VEHICLES[curVehicle]?.capacity || 3;
      const visibleCargo = curCargo.slice(0, maxSlots);
      const visibleIds = new Set(visibleCargo.map((p) => p.id));
      for (const existingId of Array.from(pkgVisualPosRef.current.keys())) {
        if (!visibleIds.has(existingId)) {
          pkgVisualPosRef.current.delete(existingId);
        }
      }

      const pkgCoordMap = new Map<string, { px: number; py: number }>();
      const nextHitboxes: PackageHitbox[] = [];

      let activeDrag = dragRef.current;
      if (activeDrag) {
        const liveOrigIdx = visibleCargo.findIndex((p) => p.id === activeDrag!.pkgId);
        if (liveOrigIdx < 0) {
          dragRef.current = null;
          activeDrag = null;
          setIsDraggingPkg(false);
        } else {
          activeDrag.originIdx = liveOrigIdx;
          // Find nearest occupied slot on truck bed to pointer
          let bestIdx = liveOrigIdx;
          let bestDist = Infinity;
          for (let i = 0; i < visibleCargo.length; i++) {
            const { px, py } = getPackageSlotCoord(curVehicle, truckX, truckY, i);
            const dx = activeDrag.pointerX - (px + 8);
            const dy = activeDrag.pointerY - (py + 6);
            const d2 = dx * dx + dy * dy;
            if (d2 < bestDist) {
              bestDist = d2;
              bestIdx = i;
            }
          }
          activeDrag.targetIdx = bestIdx;

          // Draw subtle glowing drop slot target on the flatbed
          const dropCoord = getPackageSlotCoord(curVehicle, truckX, truckY, bestIdx);
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.strokeRect(
            Math.round(dropCoord.px) - 1,
            Math.round(dropCoord.py) - 1,
            18,
            15
          );
          ctx.restore();
        }
      }

      // Draw all non-dragged packages smoothly sliding into their live preview slots
      visibleCargo.forEach((pkg, idx) => {
        if (activeDrag && pkg.id === activeDrag.pkgId) return;

        let visualIdx = idx;
        if (activeDrag) {
          if (activeDrag.targetIdx > activeDrag.originIdx) {
            if (idx > activeDrag.originIdx && idx <= activeDrag.targetIdx) {
              visualIdx = idx - 1;
            }
          } else if (activeDrag.targetIdx < activeDrag.originIdx) {
            if (idx >= activeDrag.targetIdx && idx < activeDrag.originIdx) {
              visualIdx = idx + 1;
            }
          }
        }

        const goalCoord = getPackageSlotCoord(curVehicle, truckX, truckY, visualIdx);
        const goalRx = goalCoord.px - truckX;
        const goalRy = goalCoord.py - truckY;

        let vis = pkgVisualPosRef.current.get(pkg.id);
        if (!vis) {
          vis = { rx: goalRx, ry: goalRy };
          pkgVisualPosRef.current.set(pkg.id, vis);
        } else {
          vis.rx += (goalRx - vis.rx) * 0.25;
          vis.ry += (goalRy - vis.ry) * 0.25;
          if (Math.abs(goalRx - vis.rx) < 0.15) vis.rx = goalRx;
          if (Math.abs(goalRy - vis.ry) < 0.15) vis.ry = goalRy;
        }

        const drawPx = truckX + vis.rx;
        const drawPy = truckY + vis.ry;
        const isHovered = !activeDrag && curHoveredId === pkg.id;
        drawPixelPackage(ctx, pkg, drawPx, drawPy, tick, isHovered);
        pkgCoordMap.set(pkg.id, { px: drawPx, py: drawPy });
        nextHitboxes.push({ pkg, idx, x: drawPx, y: drawPy - 3, w: 17, h: 17 });
      });

      // Draw actively dragged package last, dangling smoothly from cursor with pendulum physics
      if (activeDrag) {
        const draggedPkg = visibleCargo[activeDrag.originIdx];
        if (draggedPkg) {
          const deltaCursorX = activeDrag.pointerX - activeDrag.prevPointerX;
          activeDrag.prevPointerX = activeDrag.pointerX;

          const stiffness = 0.085;
          const damping = 0.84;
          const windSway = Math.sin(tick * 0.09) * 0.012;
          const angularAccel =
            -stiffness * activeDrag.angle - deltaCursorX * 0.042 + windSway;
          activeDrag.angVel = (activeDrag.angVel + angularAccel) * damping;
          activeDrag.angle = Math.max(
            -0.68,
            Math.min(0.68, activeDrag.angle + activeDrag.angVel)
          );

          const targetGripX = activeDrag.pointerX;
          const targetGripY = activeDrag.pointerY + 1;
          activeDrag.dangledX += (targetGripX - activeDrag.dangledX) * 0.38;
          activeDrag.dangledY += (targetGripY - activeDrag.dangledY) * 0.38;

          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(
            Math.round(activeDrag.dangledX - 7),
            Math.round(activeDrag.dangledY + 13),
            14,
            2
          );
          ctx.translate(activeDrag.dangledX, activeDrag.dangledY);
          ctx.rotate(activeDrag.angle);
          ctx.scale(1.08, 1.08);
          drawPixelPackage(ctx, draggedPkg, -8, -2, tick, true);
          ctx.restore();

          pkgCoordMap.set(draggedPkg.id, {
            px: activeDrag.dangledX - 8,
            py: activeDrag.dangledY - 2,
          });
        }
      }

      hitboxesRef.current = nextHitboxes;

      // 8. Flying delivered parcel arc
      flyingParcelsRef.current = flyingParcelsRef.current.filter((fp) => {
        fp.progress += 0.032;
        const t = Math.min(1, fp.progress);
        const cx = fp.startX + (fp.targetX - fp.startX) * t;
        const arcY = Math.sin(t * Math.PI) * -28;
        const cy = fp.startY + (fp.targetY - fp.startY) * t + arcY;
        drawPixelPackage(ctx, fp.pkg, cx, cy, tick, false);
        return fp.progress < 1;
      });

      // 9. Weather particles overlay
      for (const p of weatherParticlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x += viewW;
        if (p.x > viewW) p.x -= viewW;
        if (p.y > INTERNAL_H) {
          p.y = -4;
          p.x = Math.random() * viewW;
        } else if (p.y < -4) {
          p.y = INTERNAL_H;
        }
        if (curWeather === 'rainy' || curWeather === 'thunder') {
          ctx.fillStyle =
            curWeather === 'thunder'
              ? 'rgba(125, 211, 252, 0.78)'
              : 'rgba(147, 197, 253, 0.72)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 5);
        } else if (curWeather === 'snowy') {
          ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        } else if (curWeather === 'galactic') {
          ctx.fillStyle = 'rgba(232, 121, 249, 0.65)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        } else if (curWeather === 'eclipsed') {
          ctx.fillStyle = p.size > 1 ? 'rgba(251, 113, 133, 0.8)' : 'rgba(251, 191, 36, 0.72)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        } else if (curWeather === 'night') {
          ctx.fillStyle = 'rgba(165, 180, 252, 0.42)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        } else {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }

      // 10. Special Mutation Cutscenes (Struck lightning, Voided cosmic portal, Starstruck shooting star, Eclipsed beam)
      cutscenesRef.current = cutscenesRef.current.filter((cs) => {
        cs.progress += 1;
        const t = cs.progress / cs.durationFrames;
        const target = pkgCoordMap.get(cs.packageId) || {
          px: truckX + 20,
          py: truckY - 8,
        };
        const cx = target.px + 8;
        const cy = target.py + 6;

        if (cs.mutation === 'struck') {
          const alpha = t < 0.35 ? 1 : Math.max(0, 1 - (t - 0.35) / 0.65);
          ctx.save();
          ctx.globalAlpha = alpha;
          if (t < 0.22) {
            ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
            ctx.fillRect(0, 0, viewW, INTERNAL_H);
          }
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx - 18, 0);
          ctx.lineTo(cx + 6, Math.round(cy * 0.35));
          ctx.lineTo(cx - 8, Math.round(cy * 0.68));
          ctx.lineTo(cx, cy);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();

          for (let s = 0; s < 6; s++) {
            const ang = (s / 6) * Math.PI * 2 + t * 5;
            const dist = t * 18;
            ctx.fillStyle = s % 2 === 0 ? '#7dd3fc' : '#ffffff';
            ctx.fillRect(
              Math.round(cx + Math.cos(ang) * dist),
              Math.round(cy + Math.sin(ang) * dist),
              2,
              2
            );
          }
          ctx.restore();
        } else if (cs.mutation === 'starstruck') {
          const impactT = 0.55;
          if (t < impactT) {
            const st = t / impactT;
            const startX = viewW - 12;
            const startY = 8;
            const sx = startX + (cx - startX) * st;
            const sy = startY + (cy - startY) * st;

            ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx + 18, sy - 10);
            ctx.lineTo(sx, sy);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 5, 5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(Math.round(sx) + 5, Math.round(sy) - 4, 2, 2);
          } else {
            const bt = (t - impactT) / (1 - impactT);
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - bt);
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * Math.PI * 2;
              const r = 4 + bt * 24;
              ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#38bdf8';
              ctx.fillRect(
                Math.round(cx + Math.cos(ang) * r),
                Math.round(cy + Math.sin(ang) * r),
                2,
                2
              );
            }
            ctx.restore();
          }
        } else if (cs.mutation === 'voided') {
          const pulse = Math.sin(t * Math.PI);
          const radius = Math.round(8 + pulse * 18);
          ctx.save();
          ctx.fillStyle = 'rgba(15, 5, 36, 0.42)';
          ctx.fillRect(0, 0, viewW, INTERNAL_H);

          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#090214';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(3, Math.round(radius * 0.55)), 0, Math.PI * 2);
          ctx.fill();

          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 + t * 8;
            const r = (1 - t) * 28 + 3;
            ctx.fillStyle = k % 2 === 0 ? '#e879f9' : '#38bdf8';
            ctx.fillRect(
              Math.round(cx + Math.cos(ang) * r),
              Math.round(cy + Math.sin(ang) * r),
              2,
              2
            );
          }
          ctx.restore();
        } else if (cs.mutation === 'eclipsed') {
          const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
          const beamW = Math.max(2, Math.round(Math.sin(t * Math.PI) * 14));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = 'rgba(251, 113, 133, 0.35)';
          ctx.fillRect(cx - beamW, 0, beamW * 2, cy);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.fillRect(cx - Math.max(1, Math.floor(beamW / 2)), 0, Math.max(2, beamW), cy);

          // Mini eclipse seal over the crate
          const ringR = Math.round(6 + Math.sin(t * Math.PI) * 14);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#070208';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, Math.round(ringR * 0.55)), 0, Math.PI * 2);
          ctx.fill();

          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2 + t * 6;
            const dist = 6 + t * 22;
            ctx.fillStyle = k % 2 === 0 ? '#fb7185' : '#fef08a';
            ctx.fillRect(
              Math.round(cx + Math.cos(ang) * dist),
              Math.round(cy + Math.sin(ang) * dist),
              2,
              2
            );
          }
          ctx.restore();
        }

        return cs.progress < cs.durationFrames;
      });

      // 11. EPIC Weather Opening Cutscenes (Eclipsed Moon Totality & Void Rift)
      if (weatherOpeningRef.current) {
        const woc = weatherOpeningRef.current;
        woc.progress += 1;
        const t = Math.min(1, woc.progress / woc.durationFrames);
        const centerX = Math.round(viewW / 2);

        if (woc.weather === 'eclipsed') {
          const sunX = centerX;
          const sunY = 36;
          const sunR = 17;

          // Fade-out at end
          const masterAlpha = t > 0.88 ? Math.max(0, (1 - t) / 0.12) : 1;
          ctx.save();
          ctx.globalAlpha = masterAlpha;

          // Darkening sky veil that deepens sharply as moon approaches totality
          const darkness =
            t < 0.44
              ? 0.2 + (t / 0.44) * 0.55
              : t < 0.85
              ? 0.72
              : 0.72 * ((1 - t) / 0.15);
          ctx.fillStyle = `rgba(10, 2, 12, ${darkness.toFixed(2)})`;
          ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);

          // Blazing Sun behind the moon
          ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR + 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR - 5, 0, Math.PI * 2);
          ctx.fill();

          // Moon slides from right sky straight over the Sun (t: 0..0.44)
          const alignT = Math.min(1, t / 0.44);
          const easedAlign = 1 - Math.pow(1 - alignT, 2.2);
          const moonStartX = viewW + 26;
          const moonX = moonStartX + (sunX - moonStartX) * easedAlign;
          const moonY = 20 + (sunY - 20) * easedAlign;

          ctx.fillStyle = '#070209';
          ctx.beginPath();
          ctx.arc(moonX, moonY, sunR - 1, 0, Math.PI * 2);
          ctx.fill();
          // Faint lunar rim craters while approaching
          if (alignT < 0.98) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(Math.round(moonX - 6), Math.round(moonY - 4), 4, 3);
            ctx.fillRect(Math.round(moonX + 3), Math.round(moonY + 4), 3, 3);
          }

          // Totality Diamond-Ring Flash & Expanding Shockwaves (t >= 0.44)
          if (t >= 0.44) {
            const postT = (t - 0.44) / 0.56;

            // Blinding initial flash
            if (postT < 0.24) {
              const flashAlpha = (1 - postT / 0.24) * 0.85;
              ctx.fillStyle = `rgba(255, 248, 220, ${flashAlpha.toFixed(2)})`;
              ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);
            }

            // Fiery crimson & gold corona around totality
            const coronaPulse = Math.sin(postT * 20) * 2;
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sunX, sunY, sunR + 4 + coronaPulse, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sunX, sunY, sunR + 1, 0, Math.PI * 2);
            ctx.stroke();

            // Diamond ring flare
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sunX + 11, sunY - 12, 4, 4);

            // Expanding twin shockwave rings
            const waveR1 = postT * (viewW * 0.72);
            ctx.strokeStyle = `rgba(251, 113, 133, ${Math.max(0, 1 - postT * 1.15).toFixed(2)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sunX, sunY, waveR1, 0, Math.PI * 2);
            ctx.stroke();

            if (postT > 0.08) {
              const waveR2 = (postT - 0.08) * (viewW * 0.65);
              ctx.strokeStyle = `rgba(251, 191, 36, ${Math.max(0, 1 - postT * 1.25).toFixed(2)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(sunX, sunY, waveR2, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Vertical crimson solar pillars
            for (let b = -3; b <= 3; b++) {
              const bx = sunX + b * 44;
              const bw = Math.max(1, Math.round((1 - postT) * 5));
              ctx.fillStyle = b % 2 === 0 ? 'rgba(251, 113, 133, 0.25)' : 'rgba(251, 191, 36, 0.2)';
              ctx.fillRect(bx - Math.floor(bw / 2), 0, bw, INTERNAL_H);
            }

            // Swirling eclipse embers across screen
            for (let e = 0; e < 22; e++) {
              const ex = ((e * 37 + Math.round(postT * 140)) % viewW);
              const ey = (INTERNAL_H - ((e * 19 + Math.round(postT * 180)) % INTERNAL_H));
              ctx.fillStyle = e % 2 === 0 ? '#fb7185' : '#fde047';
              ctx.fillRect(ex, ey, 2, 2);
            }

            // Pixel Title Banner
            ctx.fillStyle = 'rgba(7, 2, 10, 0.82)';
            ctx.fillRect(centerX - 88, 62, 176, 26);
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 1;
            ctx.strokeRect(centerX - 88, 62, 176, 26);

            ctx.textAlign = 'center';
            ctx.font = 'bold 9px monospace';
            ctx.fillStyle = '#fde047';
            ctx.fillText('TOTAL SOLAR ECLIPSE', centerX, 74);
            ctx.font = 'bold 7px monospace';
            ctx.fillStyle = '#fda4af';
            ctx.fillText('MILLION TIER · 6.2X MUTATION', centerX, 84);
            ctx.textAlign = 'left';
          } else {
            // Approaching subtitle
            ctx.fillStyle = 'rgba(7, 2, 10, 0.72)';
            ctx.fillRect(centerX - 78, 65, 156, 16);
            ctx.textAlign = 'center';
            ctx.font = 'bold 7px monospace';
            ctx.fillStyle = '#fca5a5';
            ctx.fillText('THE MOON APPROACHES...', centerX, 76);
            ctx.textAlign = 'left';
          }

          ctx.restore();
        } else if (woc.weather === 'galactic') {
          // VOID OPENING CUTSCENE
          const rx = centerX;
          const ry = 40;
          const masterAlpha = t > 0.86 ? Math.max(0, (1 - t) / 0.14) : 1;
          ctx.save();
          ctx.globalAlpha = masterAlpha;

          ctx.fillStyle = `rgba(9, 2, 22, ${(0.55 * Math.sin(t * Math.PI)).toFixed(2)})`;
          ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);

          // Jagged void crack in space-time (0 -> 0.42)
          if (t < 0.48) {
            const tearH = Math.round((t / 0.48) * 44);
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(rx, ry - tearH);
            ctx.lineTo(rx - 6, ry - Math.round(tearH * 0.4));
            ctx.lineTo(rx + 7, ry + Math.round(tearH * 0.25));
            ctx.lineTo(rx, ry + tearH);
            ctx.stroke();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Expanding Void Singularity + Accretion Rings (0.3 -> 1.0)
          if (t >= 0.28) {
            const vt = (t - 0.28) / 0.72;
            const coreR = Math.round(4 + Math.sin(Math.min(1, vt * 1.4) * Math.PI * 0.5) * 16);

            // Shockwave ring
            if (vt > 0.18) {
              const swR = (vt - 0.18) * (viewW * 0.68);
              ctx.strokeStyle = `rgba(192, 132, 252, ${Math.max(0, 1 - vt).toFixed(2)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(rx, ry, swR, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Outer purple-cyan ring
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(rx, ry, coreR + 5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(rx, ry, coreR + 9, 0, Math.PI * 2);
            ctx.stroke();

            // Event horizon black core
            ctx.fillStyle = '#05010c';
            ctx.beginPath();
            ctx.arc(rx, ry, coreR, 0, Math.PI * 2);
            ctx.fill();

            // Inward swirling cosmic shards
            for (let s = 0; s < 14; s++) {
              const ang = (s / 14) * Math.PI * 2 + vt * 10;
              const dist = Math.max(4, (1 - (vt % 0.5) * 2) * 58);
              ctx.fillStyle = s % 2 === 0 ? '#e879f9' : '#38bdf8';
              ctx.fillRect(
                Math.round(rx + Math.cos(ang) * dist),
                Math.round(ry + Math.sin(ang) * dist),
                2,
                2
              );
            }

            // Title Card
            if (vt > 0.14) {
              ctx.fillStyle = 'rgba(8, 2, 20, 0.84)';
              ctx.fillRect(centerX - 84, 68, 168, 26);
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 1;
              ctx.strokeRect(centerX - 84, 68, 168, 26);

              ctx.textAlign = 'center';
              ctx.font = 'bold 9px monospace';
              ctx.fillStyle = '#e879f9';
              ctx.fillText('VOID RIFT OPENED', centerX, 80);
              ctx.font = 'bold 7px monospace';
              ctx.fillStyle = '#7dd3fc';
              ctx.fillText('LEGENDARY · 6.0X VOIDED', centerX, 90);
              ctx.textAlign = 'left';
            }
          }

          ctx.restore();
        }

        if (woc.progress >= woc.durationFrames) {
          weatherOpeningRef.current = null;
        }
      }

      // 12. Floating pixel text banners
      bannersRef.current = bannersRef.current.filter((b) => {
        b.life += 1;
        b.y -= 0.25;
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 8px monospace';
        ctx.fillStyle = '#09090b';
        ctx.fillText(b.text, Math.round(b.x) + 1, Math.round(b.y) + 1);
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, Math.round(b.x), Math.round(b.y));
        ctx.restore();
        return b.life < b.maxLife;
      });

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const clientToInternal = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      cx: ((clientX - rect.left) / rect.width) * internalWRef.current,
      cy: ((clientY - rect.top) / rect.height) * INTERNAL_H,
      screenX: clientX - rect.left,
      screenY: clientY - rect.top,
      containerW: rect.width,
    };
  };

  const findHoveredPackage = (clientX: number, clientY: number) => {
    const pos = clientToInternal(clientX, clientY);
    if (!pos) return null;
    for (let i = hitboxesRef.current.length - 1; i >= 0; i--) {
      const box = hitboxesRef.current[i];
      if (
        pos.cx >= box.x &&
        pos.cx <= box.x + box.w &&
        pos.cy >= box.y &&
        pos.cy <= box.y + box.h
      ) {
        return {
          pkg: box.pkg,
          idx: box.idx,
          box,
          ...pos,
        };
      }
    }
    return null;
  };

  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const pos = clientToInternal(e.clientX, e.clientY);
      if (!pos) return;
      drag.pointerX = pos.cx;
      drag.pointerY = pos.cy;
    };

    const handleWindowPointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const truck = truckCoordRef.current;
      pkgVisualPosRef.current.set(drag.pkgId, {
        rx: drag.dangledX - 8 - truck.x,
        ry: drag.dangledY - 2 - truck.y,
      });

      const fromIdx = drag.originIdx;
      const toIdx = drag.targetIdx;
      dragRef.current = null;
      setIsDraggingPkg(false);

      if (fromIdx !== toIdx) {
        onReorderCargoRef.current(fromIdx, toIdx);
      }
      soundEngine.playDrop();
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const hit = findHoveredPackage(e.clientX, e.clientY);
    if (!hit) return;

    dragRef.current = {
      pkgId: hit.pkg.id,
      originIdx: hit.idx,
      targetIdx: hit.idx,
      pointerX: hit.cx,
      pointerY: hit.cy,
      prevPointerX: hit.cx,
      dangledX: hit.box.x + 8,
      dangledY: hit.box.y + 5,
      angle: 0,
      angVel: 0,
    };
    setIsDraggingPkg(true);
    setHoveredPkgId(null);
    setTooltipPos(null);
    soundEngine.playPickup();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current) return;
    const hit = findHoveredPackage(e.clientX, e.clientY);
    if (hit) {
      setHoveredPkgId(hit.pkg.id);
      setTooltipPos({
        x: hit.screenX,
        y: hit.screenY,
        containerW: hit.containerW,
      });
    } else {
      setHoveredPkgId(null);
      setTooltipPos(null);
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (dragRef.current) return;
    const hit = findHoveredPackage(e.clientX, e.clientY);
    if (hit) {
      onToggleLock(hit.pkg.id);
      bannersRef.current.push({
        id: `lock-${Date.now()}`,
        text: hit.pkg.locked ? 'UNLOCKED' : 'LOCKED',
        x: Math.round(internalWRef.current / 2) - 22,
        y: 80,
        color: hit.pkg.locked ? '#94a3b8' : '#fbbf24',
        life: 0,
        maxLife: 65,
      });
    }
  };

  const hoveredPkg = !isDraggingPkg
    ? cargo.find((p) => p.id === hoveredPkgId) || null
    : null;
  const hoveredCatalog = hoveredPkg
    ? PACKAGE_CATALOG[hoveredPkg.type] || PACKAGE_CATALOG.default
    : null;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center bg-[#0d1017] overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        width={DEFAULT_INTERNAL_W}
        height={INTERNAL_H}
        onPointerDown={handlePointerDown}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setHoveredPkgId(null);
          setTooltipPos(null);
        }}
        onContextMenu={handleContextMenu}
        className={`w-full h-full block pixelated touch-none ${
          isDraggingPkg
            ? 'cursor-grabbing'
            : hoveredPkg
            ? 'cursor-grab'
            : 'cursor-default'
        }`}
      />

      {hoveredPkg && hoveredCatalog && tooltipPos && (
        <div
          className="pointer-events-none absolute z-20 bg-[#141821]/95 border-2 border-amber-400/80 px-3 py-2 text-xs shadow-lg max-w-[240px]"
          style={{
            left: Math.min(tooltipPos.x + 12, Math.max(8, tooltipPos.containerW - 250)),
            top: Math.max(8, tooltipPos.y - 78),
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-1">
            <span className="font-pixel text-amber-300">{hoveredCatalog.name}</span>
            <span className="font-mono-num font-bold text-emerald-400">
              {formatMoney(calculatePackageValue(hoveredPkg))}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 mb-1">
            {hoveredPkg.mutations.length > 0
              ? hoveredPkg.mutations.map((m) => MUTATIONS[m].name).join(' · ')
              : `${hoveredCatalog.mutationChanceMult}x mutation luck · No mutations yet`}
          </div>
          <div className="text-[11px] font-medium text-amber-200/90">
            {hoveredPkg.locked
              ? 'Locked · Hold Left-click to Drag · Right-click Unlock'
              : 'Hold Left-click to Drag · Right-click Lock'}
          </div>
        </div>
      )}
    </div>
  );
};
