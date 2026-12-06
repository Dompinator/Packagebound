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
  MutationCutsceneEvent,
  SkinId,
  VehicleId,
  WeatherType,
} from '../types/game';
import { drawPixelPackage, drawVehicle } from '../utils/pixelSprites';

const DEFAULT_INTERNAL_W = 320;
const INTERNAL_H = 160;

interface HighwayCanvasProps {
  weather: WeatherType;
  vehicleId: VehicleId;
  equippedSkin: SkinId;
  cargo: CargoPackage[];
  houseIncomingProgress: number | null;
  lastDeliveredEvent: {
    id: string;
    payout: number;
    packageId: string;
    mutationsCount: number;
  } | null;
  lastMutationEvent: {
    id: string;
    label: string;
  } | null;
  lastCutsceneEvent: MutationCutsceneEvent | null;
  lastFallEvent: {
    id: string;
  } | null;
  onToggleLock: (pkgId: string) => void;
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
  mutation: 'struck' | 'voided' | 'starstruck';
  progress: number;
  durationFrames: number;
}

interface PackageHitbox {
  pkg: CargoPackage;
  x: number;
  y: number;
  w: number;
  h: number;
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
          : weather === 'galactic'
          ? -0.35 - Math.random() * 0.4
          : -0.2,
      vy:
        weather === 'thunder'
          ? 5.8 + Math.random() * 2
          : weather === 'rainy'
          ? 4.8 + Math.random() * 1.5
          : weather === 'snowy'
          ? 0.65 + Math.random() * 0.6
          : weather === 'galactic'
          ? (Math.random() - 0.5) * 0.25
          : 0,
      size:
        weather === 'snowy' || weather === 'galactic'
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
  lastDeliveredEvent,
  lastMutationEvent,
  lastCutsceneEvent,
  lastFallEvent,
  onToggleLock,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const internalWRef = useRef<number>(DEFAULT_INTERNAL_W);
  const hitboxesRef = useRef<PackageHitbox[]>([]);
  const [hoveredPkgId, setHoveredPkgId] = useState<string | null>(null);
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
  const hoveredPkgIdRef = useRef<string | null>(hoveredPkgId);

  weatherRef.current = weather;
  vehicleRef.current = vehicleId;
  skinRef.current = equippedSkin;
  cargoRef.current = cargo;
  houseProgressRef.current = houseIncomingProgress;
  hoveredPkgIdRef.current = hoveredPkgId;

  const bannersRef = useRef<FloatingBanner[]>([]);
  const flyingParcelsRef = useRef<FlyingParcel[]>([]);
  const cutscenesRef = useRef<ActiveCutscene[]>([]);
  const exhaustRef = useRef<Particle[]>([]);
  const weatherParticlesRef = useRef<Particle[]>(createWeatherParticles(weather));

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
      text: `+${formatMoney(lastDeliveredEvent.payout)}`,
      x: cx + 2,
      y: 66,
      color: '#34d399',
      life: 0,
      maxLife: 95,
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
        : 88; // voided cosmic portal cutscene
    cutscenesRef.current.push({
      id: lastCutsceneEvent.id,
      packageId: lastCutsceneEvent.packageId,
      mutation: lastCutsceneEvent.mutation,
      progress: 0,
      durationFrames,
    });
  }, [lastCutsceneEvent]);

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

      ctx.imageSmoothingEnabled = false;
      const meta = WEATHER_META[curWeather];

      // 1. Sky gradient (0..98)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 98);
      skyGrad.addColorStop(0, meta.skyTop);
      skyGrad.addColorStop(1, meta.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewW, 98);

      // Ambient Thunder flash
      if (curWeather === 'thunder' && tick % 210 > 205) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
        ctx.fillRect(0, 0, viewW, 98);
      }

      // Galactic starfield & nebula glow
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
      if (curWeather !== 'galactic') {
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

      // 4. Roadside House
      if (curHouseProgress !== null) {
        const hx = Math.round((viewW + 20) - curHouseProgress * (viewW + 110));
        const hy = 52;

        ctx.fillStyle = curWeather === 'snowy' ? '#e2e8f0' : '#3f6212';
        ctx.fillRect(hx - 10, hy + 38, 82, 8);

        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(hx + 40, hy - 3, 8, 16);
        const smokeY = hy - 7 - ((tick >> 4) % 7);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.fillRect(hx + 42, smokeY, 4, 3);
        ctx.fillRect(hx + 40, smokeY - 5, 3, 2);

        ctx.fillStyle = '#f5e6c8';
        ctx.fillRect(hx, hy + 12, 58, 28);
        ctx.fillStyle = '#d6c3a1';
        ctx.fillRect(hx + 46, hy + 12, 12, 28);

        ctx.fillStyle = curWeather === 'snowy' ? '#f8fafc' : '#991b1b';
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy + 14);
        ctx.lineTo(hx + 29, hy - 5);
        ctx.lineTo(hx + 63, hy + 14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.fillRect(hx + 23, hy + 22, 11, 18);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(hx + 7, hy + 19, 10, 9);
        ctx.fillRect(hx + 39, hy + 19, 10, 9);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(hx + 11, hy + 19, 2, 9);
        ctx.fillRect(hx + 7, hy + 23, 10, 1);

        ctx.fillStyle = '#475569';
        ctx.fillRect(hx - 8, hy + 30, 2, 10);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(hx - 11, hy + 27, 7, 4);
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

      // Draw cargo packages & track coordinates for cutscenes
      const maxSlots = VEHICLES[curVehicle]?.capacity || 3;
      const pkgCoordMap = new Map<string, { px: number; py: number }>();
      const nextHitboxes: PackageHitbox[] = [];

      curCargo.slice(0, maxSlots).forEach((pkg, idx) => {
        const { px, py } = getPackageSlotCoord(curVehicle, truckX, truckY, idx);
        const isHovered = curHoveredId === pkg.id;
        drawPixelPackage(ctx, pkg, px, py, tick, isHovered);
        pkgCoordMap.set(pkg.id, { px, py });
        nextHitboxes.push({ pkg, x: px, y: py - 3, w: 17, h: 17 });
      });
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
        } else {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }

      // 10. Special Mutation Cutscenes (Struck lightning, Voided cosmic portal, Starstruck shooting star)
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
          // Lightning bolt strikes from top sky straight onto the package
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

          // Impact spark burst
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
          // Shooting star streaks diagonally from top-right sky onto the package
          const impactT = 0.55;
          if (t < impactT) {
            const st = t / impactT;
            const startX = viewW - 12;
            const startY = 8;
            const sx = startX + (cx - startX) * st;
            const sy = startY + (cy - startY) * st;

            // Golden-cyan tail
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
          // Cosmic singularity vortex expands over the package and collapses inward
          const pulse = Math.sin(t * Math.PI);
          const radius = Math.round(8 + pulse * 18);
          ctx.save();
          ctx.fillStyle = 'rgba(15, 5, 36, 0.42)';
          ctx.fillRect(0, 0, viewW, INTERNAL_H);

          // Outer purple ring
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();

          // Dark singularity core
          ctx.fillStyle = '#090214';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(3, Math.round(radius * 0.55)), 0, Math.PI * 2);
          ctx.fill();

          // Swirling cosmic shards pulled inward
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
        }

        return cs.progress < cs.durationFrames;
      });

      // 11. Floating pixel text banners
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

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const findHoveredPackage = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * internalWRef.current;
    const cy = ((e.clientY - rect.top) / rect.height) * INTERNAL_H;

    for (let i = hitboxesRef.current.length - 1; i >= 0; i--) {
      const box = hitboxesRef.current[i];
      if (cx >= box.x && cx <= box.x + box.w && cy >= box.y && cy <= box.y + box.h) {
        return {
          pkg: box.pkg,
          screenX: e.clientX - rect.left,
          screenY: e.clientY - rect.top,
          containerW: rect.width,
        };
      }
    }
    return null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHoveredPackage(e);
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
    const hit = findHoveredPackage(e);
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

  const hoveredPkg = cargo.find((p) => p.id === hoveredPkgId) || null;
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
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setHoveredPkgId(null);
          setTooltipPos(null);
        }}
        onContextMenu={handleContextMenu}
        className={`w-full h-full block pixelated ${
          hoveredPkg ? 'cursor-pointer' : 'cursor-default'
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
              ? 'Locked · Right-click to Unlock'
              : 'Unlocked · Right-click to Lock'}
          </div>
        </div>
      )}
    </div>
  );
};
