import React, { useEffect, useRef } from 'react';
import { CargoPackage } from '../types/game';
import { drawPixelPackage } from '../utils/pixelSprites';

interface PackageSpritePreviewProps {
  pkg: CargoPackage;
  size?: number;
}

export const PackageSpritePreview: React.FC<PackageSpritePreviewProps> = ({
  pkg,
  size = 44,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const draw = () => {
      tick += 1;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 24, 22);
      drawPixelPackage(ctx, pkg, 4, 6, tick, false);
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [pkg]);

  return (
    <canvas
      ref={ref}
      width={24}
      height={22}
      style={{ width: size, height: Math.round((size * 22) / 24) }}
      className="pixelated shrink-0"
    />
  );
};
