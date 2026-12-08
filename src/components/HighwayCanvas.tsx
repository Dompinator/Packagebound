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
  lastCutsceneEvents: MutationCutsceneEvent[];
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
  startedAtMs: number;
  durationMs: number;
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
  startX: number;
  startY: number;
  startedAtMs: number;
  activated: boolean;
  dangledX: number;
  dangledY: number;
  angle: number;
  angVel: number;
}

function getTruckX(vehicleId: VehicleId, canvasW: number): number {
  const cx = Math.round(canvasW / 2);
  if (vehicleId === 'super_semi_truck') return cx - 92;
  if (vehicleId === 'semi_truck') return cx - 82;
  if (vehicleId === 'supercar') return cx - 61;
  if (vehicleId === 'better_pickup') return cx - 56;
  return cx - 51;
}

function drawPersistentVoidRift(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  tick: number,
  openScale = 1
) {
  if (openScale <= 0.02) return;
  const s = Math.max(0.05, openScale);
  const pulse = Math.sin(tick * 0.08) * 1.5;
  const halfH = Math.round((24 + pulse * 0.6) * s);
  const halfW = Math.round((11 + pulse * 0.5) * s);

  ctx.save();

  // Ambient purple & cyan dimensional halo
  const haloGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, Math.max(8, Math.round(36 * s)));
  haloGrad.addColorStop(0, 'rgba(232, 121, 249, 0.42)');
  haloGrad.addColorStop(0.55, 'rgba(139, 92, 246, 0.22)');
  haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(rx, ry, Math.max(8, Math.round(36 * s)), 0, Math.PI * 2);
  ctx.fill();

  // Jagged Void Rift silhouette (tall jagged dimensional tear)
  const drawRiftPath = (expandX: number, expandY: number) => {
    const w = halfW + expandX;
    const h = halfH + expandY;
    ctx.beginPath();
    ctx.moveTo(rx, ry - h);
    ctx.lineTo(rx + Math.round(w * 0.45), ry - Math.round(h * 0.52));
    ctx.lineTo(rx + Math.round(w * 0.25), ry - Math.round(h * 0.25));
    ctx.lineTo(rx + w, ry);
    ctx.lineTo(rx + Math.round(w * 0.35), ry + Math.round(h * 0.32));
    ctx.lineTo(rx + Math.round(w * 0.55), ry + Math.round(h * 0.62));
    ctx.lineTo(rx, ry + h);
    ctx.lineTo(rx - Math.round(w * 0.5), ry + Math.round(h * 0.58));
    ctx.lineTo(rx - Math.round(w * 0.28), ry + Math.round(h * 0.24));
    ctx.lineTo(rx - w, ry - Math.round(h * 0.05));
    ctx.lineTo(rx - Math.round(w * 0.36), ry - Math.round(h * 0.42));
    ctx.lineTo(rx - Math.round(w * 0.48), ry - Math.round(h * 0.7));
    ctx.closePath();
  };

  // Outer cyan crackle border
  drawRiftPath(3, 3);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner neon magenta glow border
  drawRiftPath(1, 1);
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pitch-black void interior
  drawRiftPath(0, 0);
  ctx.fillStyle = '#030008';
  ctx.fill();

  // Inner abyssal stars visible inside the torn reality
  if (s > 0.45) {
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(rx - 2, ry - Math.round(halfH * 0.35), 1, 1);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(rx + 2, ry + Math.round(halfH * 0.25), 1, 1);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(rx, ry - 1, 1, 2);
  }

  // Crackling plasma tendrils from rift tips
  const flicker = (tick >> 2) % 3;
  ctx.strokeStyle = flicker === 0 ? '#38bdf8' : '#f0abfc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx - halfW, ry);
  ctx.lineTo(rx - halfW - 6 - flicker * 2, ry - 4 + flicker * 2);
  ctx.moveTo(rx + halfW, ry);
  ctx.lineTo(rx + halfW + 6 + flicker * 2, ry + 3 - flicker * 2);
  ctx.moveTo(rx, ry - halfH);
  ctx.lineTo(rx + (flicker - 1) * 4, ry - halfH - 5);
  ctx.stroke();

  // Orbiting void shards drawn toward the rift
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + tick * 0.03;
    const dist = (14 + ((i * 5 + Math.floor(tick * 0.4)) % 14)) * s;
    const sx = Math.round(rx + Math.cos(ang) * dist * 1.15);
    const sy = Math.round(ry + Math.sin(ang) * dist * 0.72);
    ctx.fillStyle = i % 2 === 0 ? '#e879f9' : '#38bdf8';
    ctx.fillRect(sx, sy, 2, 1);
  }

  ctx.restore();
}

function getPackageSlotCoord(
  vehicleId: VehicleId,
  truckX: number,
  truckY: number,
  idx: number
): { px: number; py: number } {
  if (vehicleId === 'super_semi_truck') {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    return {
      px: truckX + 3 + col * 16,
      py: truckY - 6 - row * 13,
    };
  }
  if (vehicleId === 'semi_truck') {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    return {
      px: truckX + 4 + col * 18,
      py: truckY - 6 - row * 14,
    };
  }
  if (vehicleId === 'supercar') {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    return {
      px: truckX + 4 + col * 17,
      py: truckY - 8 - row * 14,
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
  lastCutsceneEvents,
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
  const lastTapRef = useRef<{ pkgId: string; atMs: number } | null>(null);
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
    if (!lastCutsceneEvents || lastCutsceneEvents.length === 0) return;
    for (const cs of lastCutsceneEvents) {
      const durationFrames =
        cs.mutation === 'struck'
          ? 48
          : cs.mutation === 'starstruck'
          ? 76
          : cs.mutation === 'eclipsed'
          ? 98
          : 88;
      cutscenesRef.current.push({
        id: cs.id,
        packageId: cs.packageId,
        mutation: cs.mutation,
        progress: 0,
        durationFrames,
      });
    }
  }, [lastCutsceneEvents]);

  useEffect(() => {
    if (!weatherOpeningCutscene) return;
    weatherOpeningRef.current = {
      id: weatherOpeningCutscene.id,
      weather: weatherOpeningCutscene.weather,
      startedAtMs: performance.now(),
      durationMs: weatherOpeningCutscene.weather === 'eclipsed' ? 15000 : 5200,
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
      const nowMs = performance.now();
      let shakeX = 0;
      let shakeY = 0;
      const activeOpening = weatherOpeningRef.current;
      if (activeOpening) {
        const ot = Math.min(1, Math.max(0, (nowMs - activeOpening.startedAtMs) / activeOpening.durationMs));
        if (activeOpening.weather === 'eclipsed') {
          if (ot >= 0.28 && ot < 0.47) {
            const ramp = (ot - 0.28) / 0.19;
            const amp = 0.6 + ramp * 2.2;
            shakeX = Math.round((Math.random() - 0.5) * 2 * amp);
            shakeY = Math.round((Math.random() - 0.5) * 2 * amp);
          } else if (ot >= 0.47 && ot <= 0.57) {
            const amp = 4.2;
            shakeX = Math.round((Math.random() - 0.5) * 2 * amp);
            shakeY = Math.round((Math.random() - 0.5) * 2 * amp);
          } else if (ot > 0.57 && ot <= 0.72) {
            const settle = 1 - (ot - 0.57) / 0.15;
            const amp = settle * 2.4;
            shakeX = Math.round((Math.random() - 0.5) * 2 * amp);
            shakeY = Math.round((Math.random() - 0.5) * 2 * amp);
          }
        } else if (activeOpening.weather === 'galactic') {
          if (ot >= 0.18 && ot <= 0.62) {
            const peak = ot >= 0.36 && ot <= 0.52 ? 3.5 : 1.8;
            shakeX = Math.round((Math.random() - 0.5) * 2 * peak);
            shakeY = Math.round((Math.random() - 0.5) * 2 * peak);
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

      // Galactic (Void) starfield, nebula & persistent open Void Rift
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

        // Keep Void Rift permanently open in the sky once the opening tear happens
        const isPlayingVoidOpening = activeOpening?.weather === 'galactic';
        if (!isPlayingVoidOpening) {
          drawPersistentVoidRift(ctx, Math.round(viewW * 0.5), 34, tick, 1);
        }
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
        if (activeOpening?.weather !== 'eclipsed') {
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
      const bounceFreq =
        curVehicle === 'semi_truck' || curVehicle === 'super_semi_truck'
          ? 0.18
          : curVehicle === 'supercar'
          ? 0.34
          : 0.28;
      const bounce = Math.sin(tick * bounceFreq) > 0.76 ? -1 : 0;
      const truckY = 104 + bounce;
      truckCoordRef.current = { x: truckX, y: truckY };

      if (tick % 9 === 0) {
        const exhaustX =
          curVehicle === 'super_semi_truck'
            ? truckX + 131
            : curVehicle === 'semi_truck'
            ? truckX + 112
            : truckX - 5;
        const exhaustY =
          curVehicle === 'super_semi_truck'
            ? truckY - 25
            : curVehicle === 'semi_truck'
            ? truckY - 21
            : truckY + 17;
        exhaustRef.current.push({
          x: exhaustX,
          y: exhaustY,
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

      if (dragRef.current && !dragRef.current.activated && nowMs - dragRef.current.startedAtMs >= 140) {
        dragRef.current.activated = true;
        setIsDraggingPkg(true);
        setHoveredPkgId(null);
        setTooltipPos(null);
        soundEngine.playPickup();
      }

      let activeDrag = dragRef.current?.activated ? dragRef.current : null;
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

      // 11. EPIC Weather Opening Cutscenes (Pure Visual — Zero Text)
      if (weatherOpeningRef.current) {
        const woc = weatherOpeningRef.current;
        const elapsedMs = nowMs - woc.startedAtMs;
        const t = Math.min(1, Math.max(0, elapsedMs / woc.durationMs));
        const centerX = Math.round(viewW / 2);

        if (woc.weather === 'eclipsed') {
          // 15-SECOND DRAMATIC TOTAL SOLAR ECLIPSE CUTSCENE (NO TEXT)
          const sunX = centerX;
          const sunY = 32;
          // Smoothly settle sun radius from cinematic 16px down to 13px persistent size near end
          const settleT = t > 0.85 ? (t - 0.85) / 0.15 : 0;
          const sunR = 16 - settleT * 3;
          const moonR = sunR - 1.5;

          const overlayFade = t > 0.86 ? Math.max(0, 1 - (t - 0.86) / 0.14) : 1;

          // Sky blackout & crimson vignette veil (fades cleanly into Eclipsed weather at end)
          const darkness =
            t < 0.18
              ? (t / 0.18) * 0.25
              : t < 0.47
              ? 0.25 + ((t - 0.18) / 0.29) * 0.57
              : t < 0.86
              ? 0.82
              : 0.82 * overlayFade;
          if (darkness > 0.01) {
            ctx.fillStyle = `rgba(8, 1, 10, ${darkness.toFixed(3)})`;
            ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);
          }

          // Emerging stars during approach & totality (fades cleanly with overlay)
          if (t > 0.18) {
            const starAlpha = Math.min(1, (t - 0.18) / 0.22) * overlayFade;
            ctx.save();
            ctx.globalAlpha = starAlpha;
            const starTotal = Math.round((38 * viewW) / DEFAULT_INTERNAL_W);
            for (let s = 0; s < starTotal; s++) {
              const sx = (s * 43 + 11) % viewW;
              const sy = (s * 27 + 5) % 88;
              const tw = ((tick >> 4) + s) % 4 === 0;
              ctx.fillStyle = tw ? '#ffffff' : s % 2 === 0 ? '#fda4af' : '#fde68a';
              ctx.fillRect(sx, sy, 1, 1);
            }
            ctx.restore();
          }

          // Horizon crimson aurora & lightning flickers as darkness deepens (0.28..0.86)
          if (t >= 0.28 && t <= 0.88) {
            const auraFade = overlayFade * Math.min(1, (t - 0.28) / 0.15);
            ctx.save();
            ctx.globalAlpha = auraFade;
            const horizGrad = ctx.createLinearGradient(0, 56, 0, 108);
            horizGrad.addColorStop(0, 'rgba(159, 18, 57, 0)');
            horizGrad.addColorStop(0.7, 'rgba(225, 29, 72, 0.28)');
            horizGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = horizGrad;
            ctx.fillRect(0, 56, viewW, 52);

            // Brief crimson-gold lightning bolts on the distant horizon before totality
            if (t < 0.47 && ((tick % 19 === 0) || (tick % 29 === 0))) {
              const boltX = ((tick * 73) % (viewW - 40)) + 20;
              ctx.strokeStyle = tick % 2 === 0 ? '#fda4af' : '#fde047';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(boltX, 16);
              ctx.lineTo(boltX - 5, 42);
              ctx.lineTo(boltX + 4, 58);
              ctx.lineTo(boltX - 3, 86);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Rotating golden solar rays radiating behind the Sun (fade smoothly near end)
          const rayIntensity = t < 0.47 ? 1 - (t / 0.47) * 0.45 : overlayFade * 0.7;
          if (rayIntensity > 0.02) {
            ctx.save();
            ctx.globalAlpha = rayIntensity * 0.38;
            ctx.translate(sunX, sunY);
            ctx.rotate(t * 2.2);
            for (let r = 0; r < 12; r++) {
              ctx.rotate((Math.PI * 2) / 12);
              ctx.fillStyle = r % 2 === 0 ? '#fde047' : '#fb7185';
              ctx.beginPath();
              ctx.moveTo(-2, 0);
              ctx.lineTo(2, 0);
              ctx.lineTo(6, 75 + Math.sin(t * 14 + r) * 8);
              ctx.lineTo(-6, 75 + Math.sin(t * 14 + r) * 8);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // Blazing Sun
          ctx.fillStyle = 'rgba(251, 113, 133, 0.26)';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR + 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(251, 191, 36, 0.48)';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR + 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sunX, sunY, Math.max(4, sunR - 5), 0, Math.PI * 2);
          ctx.fill();

          // Creeping huge dark Moon gliding slowly across from far right sky to totality at t = 0.47 (~7.05s)
          const alignT = Math.min(1, t / 0.47);
          const easedAlign = alignT < 0.5
            ? 2 * alignT * alignT
            : 1 - Math.pow(-2 * alignT + 2, 2) / 2;
          const moonStartX = viewW + 34;
          const moonX = moonStartX + (sunX - moonStartX) * easedAlign;
          const moonY = 14 + (sunY - 14) * easedAlign;

          // Subtle eerie lunar halo when moon enters frame
          if (alignT < 0.99) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
            ctx.beginPath();
            ctx.arc(moonX, moonY, moonR + 2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Dark cratered Moon silhouette
          ctx.fillStyle = '#070208';
          ctx.beginPath();
          ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
          ctx.fill();

          if (alignT < 0.97) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(Math.round(moonX - 6), Math.round(moonY - 5), 4, 3);
            ctx.fillRect(Math.round(moonX + 3), Math.round(moonY + 4), 4, 3);
            ctx.fillRect(Math.round(moonX - 2), Math.round(moonY + 6), 3, 2);
            ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
            ctx.beginPath();
            ctx.arc(moonX, moonY, moonR, -Math.PI * 0.6, Math.PI * 0.6);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          // Baily's Beads crescent sparkle just before totality (t: 0.41..0.47)
          if (t >= 0.41 && t < 0.47) {
            const beadInt = Math.sin(((t - 0.41) / 0.06) * Math.PI);
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * beadInt).toFixed(2)})`;
            ctx.fillRect(sunX - sunR + 1, sunY - 4, 3, 3);
            ctx.fillRect(sunX - sunR + 2, sunY + 3, 2, 2);
          }

          // TOTALITY IMPACT & AFTERMATH (t >= 0.47 -> 7.05s..15.0s)
          if (t >= 0.47) {
            const postT = (t - 0.47) / 0.53;

            // Blinding white-gold Totality flash (0.47..0.54)
            if (postT < 0.16) {
              const flashAlpha = Math.pow(1 - postT / 0.16, 1.5) * 0.92;
              ctx.fillStyle = `rgba(255, 248, 225, ${flashAlpha.toFixed(3)})`;
              ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);
            }

            // Fiery crimson & gold corona + solar prominences around totality
            const coronaPulse = Math.sin(postT * 34) * 2.2 * overlayFade;
            ctx.save();
            ctx.globalAlpha = 0.45 + 0.55 * overlayFade;

            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2 + overlayFade * 1.5;
            ctx.beginPath();
            ctx.arc(sunX, sunY, sunR + 3 + coronaPulse, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sunX, sunY, sunR + 0.5, 0, Math.PI * 2);
            ctx.stroke();

            // Animated crimson solar prominences erupting around the rim
            for (let p = 0; p < 6; p++) {
              const pang = (p / 6) * Math.PI * 2 + postT * 1.4;
              const pLen = 3 + Math.sin(postT * 24 + p * 2) * 3 * overlayFade;
              const px = Math.round(sunX + Math.cos(pang) * (sunR + pLen));
              const py = Math.round(sunY + Math.sin(pang) * (sunR + pLen));
              ctx.fillStyle = p % 2 === 0 ? '#fb7185' : '#fde047';
              ctx.fillRect(px - 1, py - 1, 2, 2);
            }

            // Diamond ring flare (matches persistent eclipse upper-right rim)
            const diamondSize = postT < 0.25 ? 5 : 3;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(
              sunX + Math.round(sunR * 0.68),
              sunY - Math.round(sunR * 0.62),
              diamondSize,
              diamondSize
            );
            ctx.restore();

            // Twin expanding shockwave rings across the sky & road
            if (postT < 0.68) {
              const w1 = (postT / 0.68) * (viewW * 0.82);
              ctx.strokeStyle = `rgba(251, 113, 133, ${Math.max(0, 1 - postT / 0.68).toFixed(2)})`;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(sunX, sunY, w1, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (postT > 0.06 && postT < 0.78) {
              const w2 = ((postT - 0.06) / 0.72) * (viewW * 0.75);
              ctx.strokeStyle = `rgba(251, 191, 36, ${Math.max(0, 1 - (postT - 0.06) / 0.72).toFixed(2)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(sunX, sunY, w2, 0, Math.PI * 2);
              ctx.stroke();
            }

            // 7 crimson & gold celestial light pillars (fade out smoothly toward end)
            if (overlayFade > 0.02) {
              ctx.save();
              ctx.globalAlpha = overlayFade;
              for (let b = -3; b <= 3; b++) {
                const bx = sunX + b * Math.round(viewW * 0.13);
                const shimmer = 0.6 + 0.4 * Math.sin(postT * 28 + b * 1.7);
                const bw = Math.max(1, Math.round((1 - postT * 0.65) * 6 * shimmer));
                ctx.fillStyle =
                  b % 2 === 0 ? 'rgba(251, 113, 133, 0.24)' : 'rgba(251, 191, 36, 0.2)';
                ctx.fillRect(bx - Math.floor(bw / 2), 0, bw, INTERNAL_H);
              }

              // Rising solar eclipse ember storm across entire viewport
              for (let e = 0; e < 32; e++) {
                const ex = (e * 37 + Math.round(postT * 240 + Math.sin(postT * 12 + e) * 10)) % viewW;
                const ey = INTERNAL_H - ((e * 19 + Math.round(postT * 320)) % INTERNAL_H);
                ctx.fillStyle = e % 3 === 0 ? '#ffffff' : e % 2 === 0 ? '#fb7185' : '#fde047';
                ctx.fillRect(ex, ey, 2, 2);
              }
              ctx.restore();
            }
          }
        } else if (woc.weather === 'galactic') {
          // DRAMATIC VOID RIFT OPENING CUTSCENE (RIFT TEARS OPEN & STAYS OPEN — NO TEXT)
          const rx = centerX;
          const ry = 34;
          const overlayFade = t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.18) : 1;

          ctx.save();

          // Darkening space-time veil during the rip (fades smoothly back to galactic night)
          const darkAlpha =
            t < 0.22
              ? (t / 0.22) * 0.62
              : t < 0.72
              ? 0.62
              : 0.62 * overlayFade;
          if (darkAlpha > 0.01) {
            ctx.fillStyle = `rgba(6, 1, 18, ${darkAlpha.toFixed(3)})`;
            ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);
          }

          // Phase 1 (0.00..0.32): Hairline dimensional fracture splits the sky vertically
          if (t < 0.44) {
            const crackProgress = Math.min(1, t / 0.28);
            const crackH = Math.round(6 + crackProgress * 30);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(rx, ry - crackH);
            ctx.lineTo(rx - 5, ry - Math.round(crackH * 0.42));
            ctx.lineTo(rx + 6, ry + Math.round(crackH * 0.22));
            ctx.lineTo(rx - 3, ry + Math.round(crackH * 0.65));
            ctx.lineTo(rx, ry + crackH);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Branching violet-cyan reality lightning cracks
            if (t > 0.14) {
              ctx.strokeStyle = t % 0.08 < 0.04 ? '#e879f9' : '#38bdf8';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(rx - 5, ry - Math.round(crackH * 0.4));
              ctx.lineTo(rx - 22 - Math.round(crackProgress * 26), ry - 18);
              ctx.moveTo(rx + 6, ry + Math.round(crackH * 0.2));
              ctx.lineTo(rx + 24 + Math.round(crackProgress * 28), ry + 14);
              ctx.stroke();
            }
          }

          // Phase 2 & 3 (0.28..1.00): Void Rift wrenches dramatically open & locks permanently in sky
          if (t >= 0.28) {
            const openT = Math.min(1, (t - 0.28) / 0.34);
            // Elastic overshoot recoil when snapping open
            const openScale =
              openT < 0.72
                ? (openT / 0.72) * 1.22
                : 1.22 - ((openT - 0.72) / 0.28) * 0.22;

            // Sharp purple-white flash when reality tears wide open
            if (t >= 0.36 && t <= 0.49) {
              const flash = Math.sin(((t - 0.36) / 0.13) * Math.PI) * 0.72;
              ctx.fillStyle = `rgba(240, 171, 252, ${flash.toFixed(2)})`;
              ctx.fillRect(-4, -4, viewW + 8, INTERNAL_H + 8);
            }

            // Twin expanding dimensional shockwave rings
            const waveT = (t - 0.28) / 0.72;
            if (waveT < 0.85) {
              const sw1 = (waveT / 0.85) * (viewW * 0.78);
              ctx.strokeStyle = `rgba(232, 121, 249, ${Math.max(0, 1 - waveT / 0.85).toFixed(2)})`;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(rx, ry, sw1, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (waveT > 0.1 && waveT < 0.95) {
              const sw2 = ((waveT - 0.1) / 0.85) * (viewW * 0.7);
              ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, 1 - (waveT - 0.1) / 0.85).toFixed(2)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(rx, ry, sw2, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Gravitational pull streaks rushing from edges toward the open rift
            if (overlayFade > 0.02) {
              ctx.save();
              ctx.globalAlpha = overlayFade;
              for (let s = 0; s < 18; s++) {
                const ang = (s / 18) * Math.PI * 2 + waveT * 2.2;
                const d = 14 + ((1 - ((waveT * 2.4 + s * 0.17) % 1)) * 78);
                ctx.fillStyle = s % 2 === 0 ? '#e879f9' : '#38bdf8';
                ctx.fillRect(
                  Math.round(rx + Math.cos(ang) * d),
                  Math.round(ry + Math.sin(ang) * d * 0.62),
                  2,
                  2
                );
              }
              ctx.restore();
            }

            // Render the persistent Void Rift itself at full opacity so it stays seamlessly when cutscene finishes!
            drawPersistentVoidRift(ctx, rx, ry, tick, openScale);
          }

          ctx.restore();
        }

        if (elapsedMs >= woc.durationMs) {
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
      if (!drag.activated) {
        const moved = Math.hypot(pos.cx - drag.startX, pos.cy - drag.startY);
        if (moved >= 3) {
          drag.activated = true;
          setIsDraggingPkg(true);
          setHoveredPkgId(null);
          setTooltipPos(null);
          soundEngine.playPickup();
        }
      }
    };

    const handleWindowPointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;

      if (!drag.activated) {
        // Quick tap without dragging -> check for double-tap / double-click to lock/unlock
        const now = performance.now();
        const prevTap = lastTapRef.current;
        if (prevTap && prevTap.pkgId === drag.pkgId && now - prevTap.atMs <= 380) {
          lastTapRef.current = null;
          const targetPkg = cargoRef.current.find((p) => p.id === drag.pkgId);
          onToggleLock(drag.pkgId);
          bannersRef.current.push({
            id: `lock-${Date.now()}`,
            text: targetPkg?.locked ? 'UNLOCKED' : 'LOCKED',
            x: Math.round(internalWRef.current / 2) - 22,
            y: 80,
            color: targetPkg?.locked ? '#94a3b8' : '#fbbf24',
            life: 0,
            maxLife: 65,
          });
        } else {
          lastTapRef.current = { pkgId: drag.pkgId, atMs: now };
        }
        return;
      }

      lastTapRef.current = null;
      const truck = truckCoordRef.current;
      pkgVisualPosRef.current.set(drag.pkgId, {
        rx: drag.dangledX - 8 - truck.x,
        ry: drag.dangledY - 2 - truck.y,
      });

      const fromIdx = drag.originIdx;
      const toIdx = drag.targetIdx;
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
  }, [onToggleLock]);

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
      startX: hit.cx,
      startY: hit.cy,
      startedAtMs: performance.now(),
      activated: false,
      dangledX: hit.box.x + 8,
      dangledY: hit.box.y + 5,
      angle: 0,
      angVel: 0,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.activated) return;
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
              ? 'Locked · Hold to Drag · Double-tap or Right-click Unlock'
              : 'Hold to Drag · Double-tap or Right-click Lock'}
          </div>
        </div>
      )}
    </div>
  );
};
