import React, { useEffect, useRef } from 'react';
import { SkinId, VehicleId } from '../types/game';
import {
  drawBetterPickup,
  drawRustyTruck,
  drawSemiTruckPreview,
  drawSuperCar,
  drawSuperSemiTruckPreview,
} from '../utils/pixelSprites';

interface TruckSkinPreviewProps {
  skinId: SkinId;
  vehicle?: VehicleId | 'pickup' | 'semi';
  width?: number;
  height?: number;
  animate?: boolean;
}

export const TruckSkinPreview: React.FC<TruckSkinPreviewProps> = ({
  skinId,
  vehicle = 'rusty_pickup',
  width = 128,
  height = 54,
  animate = true,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const skinRef = useRef<SkinId>(skinId);
  const vehicleRef = useRef<string>(vehicle);

  skinRef.current = skinId;
  vehicleRef.current = vehicle;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const render = () => {
      if (animate) tick += 1;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 128, 54);
      const v = vehicleRef.current;
      if (v === 'super_semi_truck') {
        drawSuperSemiTruckPreview(ctx, 6, 22, tick, skinRef.current);
      } else if (v === 'supercar') {
        drawSuperCar(ctx, 4, 20, tick, false, skinRef.current);
      } else if (v === 'semi' || v === 'semi_truck') {
        drawSemiTruckPreview(ctx, 14, 21, tick, skinRef.current);
      } else if (v === 'better_pickup') {
        drawBetterPickup(ctx, 9, 20, tick, false, skinRef.current);
      } else {
        drawRustyTruck(ctx, 14, 20, tick, false, skinRef.current);
      }
      if (animate) {
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [animate]);

  return (
    <canvas
      ref={ref}
      width={128}
      height={54}
      style={{ width, height }}
      className="pixelated shrink-0"
    />
  );
};
