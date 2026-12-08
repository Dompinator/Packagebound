import { SKINS } from '../constants/gameData';
import { CargoPackage, MutationId, SkinId, VehicleId } from '../types/game';

/**
 * Draws a crisp 16x13 pixel-art parcel at (x, y) on a 2D canvas context.
 * Supports package tiers (default, rare, golden, void) and all stacked mutations.
 */
export function drawPixelPackage(
  ctx: CanvasRenderingContext2D,
  pkg: CargoPackage,
  x: number,
  y: number,
  tick: number,
  hovered = false
) {
  const muts = new Set<MutationId>(pkg.mutations);
  const px = Math.round(x);
  const py = Math.round(y);
  const w = 16;
  const h = 13;

  // Base palette by package tier (rare shares default cardboard look)
  let fill = '#c99762';
  let shade = '#9f7041';
  let highlight = '#e0b785';
  let tape = '#e7d7b8';

  if (pkg.type === 'golden') {
    fill = '#eab308';
    shade = '#a16207';
    highlight = '#fef08a';
    tape = '#ffffff';
  } else if (pkg.type === 'void') {
    fill = '#3b0764';
    shade = '#1e0536';
    highlight = '#a855f7';
    tape = '#e879f9';
  } else if (pkg.type === 'eclipsed') {
    fill = '#09090b';
    shade = '#431407';
    highlight = '#fb923c';
    tape = '#f97316';
  }

  // Surface mutation shifts (applied on cardboard default & rare packages)
  const isCardboard = pkg.type === 'default' || pkg.type === 'rare';
  if (muts.has('soggy') && isCardboard) {
    fill = '#7d6852';
    shade = '#544333';
    highlight = '#968068';
    tape = '#8b99a3';
  }
  if (muts.has('dried') && isCardboard) {
    fill = '#ddc192';
    shade = '#b99967';
    highlight = '#f3dfb9';
    tape = '#f7ebd2';
  }
  if (muts.has('sundried') && isCardboard) {
    fill = '#d97f3e';
    shade = '#a85520';
    highlight = '#f3a65e';
    tape = '#fde09e';
  }
  if (muts.has('dark') && isCardboard) {
    fill = '#2e294e';
    shade = '#181430';
    highlight = '#544d8a';
    tape = '#818cf8';
  }
  if (muts.has('cold')) {
    highlight = '#bce3f7';
  }

  // Outer aura / outline
  if (pkg.type === 'eclipsed') {
    ctx.fillStyle = (tick >> 3) % 2 === 0 ? 'rgba(249, 115, 22, 0.42)' : 'rgba(251, 146, 60, 0.28)';
    ctx.fillRect(px - 2, py - 2, w + 4, h + 4);
  } else if (pkg.type === 'rare' && (hovered || muts.has('voided') || muts.has('eclipsed') || pkg.locked)) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(px - 2, py - 2, w + 4, h + 4);
  }

  if (hovered) {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else if (muts.has('eclipsed')) {
    ctx.fillStyle = (tick >> 2) % 2 === 0 ? '#fb7185' : '#fbbf24';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else if (muts.has('voided')) {
    ctx.fillStyle = (tick >> 3) % 2 === 0 ? '#c084fc' : '#7e22ce';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else if (pkg.locked) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else if (pkg.type === 'eclipsed') {
    ctx.fillStyle = (tick >> 3) % 2 === 0 ? '#f97316' : '#ea580c';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else if (pkg.type === 'rare') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  } else {
    ctx.fillStyle = '#141118';
    ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  }

  // Box body
  if (pkg.type === 'eclipsed') {
    // Crisp black-to-orange diagonal pixel gradient
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const diag = dx + dy;
        let col = '#09090b';
        if (diag >= 22) col = '#fb923c';
        else if (diag >= 18) col = '#f97316';
        else if (diag >= 14) col = '#ea580c';
        else if (diag >= 10) col = '#9a3412';
        else if (diag >= 6) col = '#431407';
        else if (diag >= 3) col = '#18100c';
        ctx.fillStyle = col;
        ctx.fillRect(px + dx, py + dy, 1, 1);
      }
    }
    // Top subtle orange rim & bottom-right shadow edge
    ctx.fillStyle = 'rgba(251, 146, 60, 0.5)';
    ctx.fillRect(px, py, w, 1);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.45)';
    ctx.fillRect(px, py + h - 2, w, 2);
  } else {
    ctx.fillStyle = fill;
    ctx.fillRect(px, py, w, h);

    ctx.fillStyle = highlight;
    ctx.fillRect(px, py, w, 2);
    ctx.fillStyle = shade;
    ctx.fillRect(px, py + h - 3, w, 3);
    ctx.fillRect(px + w - 3, py, 3, h);
  }

  // Tape & label
  if (pkg.type === 'eclipsed') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(px + 6, py, 4, 4);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(px + 7, py + 1, 2, 2);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(px + 2, py + 5, 5, 3);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(px + 3, py + 6, 3, 1);
  } else {
    ctx.fillStyle = tape;
    ctx.fillRect(px + 6, py, 4, 4);
    ctx.fillRect(px + 2, py + 5, 5, 3);
    ctx.fillStyle = pkg.type === 'void' ? '#38bdf8' : '#475569';
    ctx.fillRect(px + 3, py + 6, 3, 1);
  }

  // Tier sparkle accents
  if (pkg.type === 'golden') {
    const g = (tick >> 3) % 4;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + 2 + g * 3, py + 1, 1, 1);
  } else if (pkg.type === 'void') {
    ctx.fillStyle = (tick >> 2) % 2 === 0 ? '#f0abfc' : '#38bdf8';
    ctx.fillRect(px + 9, py + 6, 2, 2);
  } else if (pkg.type === 'eclipsed') {
    const eg = (tick >> 2) % 4;
    ctx.fillStyle = eg % 2 === 0 ? '#fed7aa' : '#ffffff';
    ctx.fillRect(px + 10 + (eg % 2) * 3, py + 8 + Math.floor(eg / 2) * 2, 2, 2);
  }

  if (muts.has('dried')) {
    ctx.fillStyle = '#7c5d36';
    ctx.fillRect(px + 1, py + 3, 2, 1);
    ctx.fillRect(px + 2, py + 4, 1, 2);
    ctx.fillRect(px + 11, py + 7, 2, 1);
  }

  if (muts.has('sundried')) {
    const shimmerY = py - 2 - ((tick >> 3) % 3);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(px + 3, shimmerY, 1, 1);
    ctx.fillRect(px + 11, shimmerY - 1, 1, 1);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px + 7, shimmerY - 2, 1, 1);
  }

  if (muts.has('soggy')) {
    const dropOffset = (tick >> 4) % 2;
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(px + 2, py + h - 1 + dropOffset, 1, 2);
    ctx.fillRect(px + 11, py + h - 2 + dropOffset, 1, 2);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(px + 6, py + h - 1, 2, 1);
  }

  if (muts.has('wet')) {
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(px + 1, py + 1, 4, 1);
    ctx.fillRect(px + 11, py + 2, 3, 1);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(px + 2, py + 1, 1, 1);
    ctx.fillRect(px + 12, py + 2, 1, 1);
  }

  if (muts.has('cold')) {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(px, py, 2, 1);
    ctx.fillRect(px + w - 2, py, 2, 1);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(px + 1, py + h, 1, 2);
    ctx.fillRect(px + 8, py + h, 1, 2);
    ctx.fillRect(px + 14, py + h, 1, 1);
  }

  if (muts.has('snowed')) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px, py - 2, w, 3);
    ctx.fillRect(px + 1, py - 3, w - 2, 1);
    ctx.fillRect(px + 2, py + 1, 3, 1);
    ctx.fillRect(px + 10, py + 1, 4, 1);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px + 5, py + 1, 5, 1);
  }

  // Struck: electric cyan sparks & lightning mark
  if (muts.has('struck')) {
    const spark = (tick >> 2) % 3;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(px + 10, py + 3, 3, 1);
    ctx.fillRect(px + 11, py + 4, 2, 1);
    ctx.fillRect(px + 10, py + 5, 3, 1);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(px + 1 + spark * 5, py - 2, 1, 1);
    ctx.fillRect(px + w, py + 4 + spark, 1, 1);
  }

  // Voided: orbiting purple cosmic shards
  if (muts.has('voided')) {
    const orb = (tick >> 3) % 4;
    ctx.fillStyle = '#e879f9';
    if (orb === 0) ctx.fillRect(px - 2, py + 2, 2, 2);
    if (orb === 1) ctx.fillRect(px + 7, py - 3, 2, 2);
    if (orb === 2) ctx.fillRect(px + w, py + 8, 2, 2);
    if (orb === 3) ctx.fillRect(px + 4, py + h + 1, 2, 2);
  }

  // Starstruck: golden celestial star glints
  if (muts.has('starstruck')) {
    const tw = (tick >> 3) % 2;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px + 12, py - 3 + tw, 1, 3);
    ctx.fillRect(px + 11, py - 2 + tw, 3, 1);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(px + 2, py - 2, 1, 1);
  }

  // Dark: indigo shadow wisps
  if (muts.has('dark')) {
    const shift = (tick >> 3) % 3;
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(px + 1, py + 2 + shift, 2, 1);
    ctx.fillRect(px + w - 3, py + 7 - shift, 2, 1);
    ctx.fillStyle = '#c7d2fe';
    ctx.fillRect(px + 7, py - 2, 2, 1);
  }

  // Eclipsed: mini solar corona ring & crimson-gold embers
  if (muts.has('eclipsed')) {
    const f = (tick >> 2) % 4;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(px + 6, py + 4, 4, 4);
    ctx.fillStyle = '#09020a';
    ctx.fillRect(px + 7, py + 5, 2, 2);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(px + f * 4, py - 3, 2, 2);
    ctx.fillRect(px + w - 2 - f * 3, py + h, 2, 2);
  }

  // Locked padlock badge
  if (pkg.locked) {
    const lx = px + w - 5;
    const ly = py - 3;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(lx - 1, ly - 1, 7, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(lx + 1, ly, 3, 1);
    ctx.fillRect(lx + 1, ly + 1, 1, 2);
    ctx.fillRect(lx + 3, ly + 1, 1, 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(lx, ly + 3, 5, 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lx + 1, ly + 4, 1, 1);
  }
}

function drawSkinOverlayEffects(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bodyWidth: number,
  tick: number,
  skinId: SkinId
) {
  const skin = SKINS[skinId] || SKINS.rusty;

  if (skinId === 'hypnotic') {
    const shift = (tick >> 2) % 12;
    ctx.fillStyle = '#2dd4bf';
    for (let sx = x + 4; sx < x + bodyWidth - 6; sx += 12) {
      const px = sx + (shift % 12);
      if (px < x + bodyWidth - 6) ctx.fillRect(px, y + 6, 3, 8);
    }
  } else if (skinId === 'titanium') {
    const glint = (tick >> 2) % (bodyWidth + 12);
    ctx.fillStyle = '#ffffff';
    if (glint < bodyWidth - 4) ctx.fillRect(x + 4 + glint, y + 5, 3, 10);
  } else if (skinId === 'burning') {
    const f = (tick >> 2) % 3;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 8, y + 8 + (f % 2), 6, 4);
    ctx.fillRect(x + Math.round(bodyWidth * 0.45), y + 9, 8, 3);
    ctx.fillRect(x + bodyWidth - 28, y + 7 + (f % 2), 8, 5);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(x + bodyWidth - 24 - f * 2, y - 13 - f, 2, 2);
    ctx.fillRect(x + bodyWidth - 8 - f, y + 1 - f * 2, 2, 2);
  } else if (skinId === 'platinum') {
    const spark = (tick >> 3) % 4;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 12 + spark * 10, y + 7, 2, 2);
    ctx.fillRect(x + bodyWidth - 14 - spark * 5, y + 5, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + bodyWidth - 36, y + 10, 4, 1);
  } else if (skinId === 'grass') {
    ctx.fillStyle = '#86efac';
    ctx.fillRect(x + 7, y + 3, 1, 2);
    ctx.fillRect(x + 19, y + 3, 1, 2);
    ctx.fillRect(x + 38, y + 3, 1, 2);
    ctx.fillStyle = skin.detailColor;
    ctx.fillRect(x + 14, y + 9, 7, 3);
  } else {
    ctx.fillStyle = skin.detailColor;
    ctx.fillRect(x + 10, y + 8, 6, 3);
    ctx.fillRect(x + 33, y + 10, 8, 4);
    ctx.fillRect(x + bodyWidth - 34, y + 8, 7, 4);
    ctx.fillRect(x + bodyWidth - 12, y + 6, 5, 3);
  }
}

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty',
  vehicleId: VehicleId = 'rusty_pickup'
) {
  if (vehicleId === 'better_pickup') {
    drawBetterPickup(ctx, tx, ty, tick, headlightsOn, skinId);
    return;
  }
  if (vehicleId === 'semi_truck') {
    drawSemiTruck(ctx, tx, ty, tick, headlightsOn, skinId);
    return;
  }
  if (vehicleId === 'supercar') {
    drawSuperCar(ctx, tx, ty, tick, headlightsOn, skinId);
    return;
  }
  if (vehicleId === 'super_semi_truck') {
    drawSuperSemiTruck(ctx, tx, ty, tick, headlightsOn, skinId);
    return;
  }
  drawRustyTruck(ctx, tx, ty, tick, headlightsOn, skinId);
}

/**
 * Starter Rusty Pickup (102px wide, holds 3 packages).
 */
export function drawRustyTruck(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 2, y + 25, 98, 4);

  if (headlightsOn) {
    drawHeadlightBeam(ctx, x + 101, y + 14);
  }

  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 4, y + 17, 6, 3);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(x, y + 16, 100, 6);

  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 1, y + 4, 58, 13);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 1, y + 4, 58, 2);
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 2, y + 12, 56, 4);

  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 59, y - 10, 28, 27);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 87, y + 3, 14, 14);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 87, y + 3, 13, 2);
  ctx.fillRect(x + 61, y - 11, 24, 2);

  drawSkinOverlayEffects(ctx, x, y, 100, tick, skinId);

  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 1, y + 6, 2, 10);
  ctx.fillRect(x + 20, y + 7, 1, 7);
  ctx.fillRect(x + 40, y + 7, 1, 7);
  ctx.fillRect(x + 61, y + 2, 1, 14);
  ctx.fillRect(x + 84, y + 2, 1, 14);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x + 65, y + 5, 4, 2);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 63, y - 7, 21, 9);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 64, y - 6, 18, 7);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(x + 66, y - 5, 4, 2);
  ctx.fillRect(x + 76, y - 5, 3, 4);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 71, y - 4, 4, 5);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 71, y - 5, 5, 2);

  ctx.fillStyle = '#64748b';
  ctx.fillRect(x + 99, y + 5, 3, 9);
  ctx.fillStyle = headlightsOn ? '#fef08a' : '#fde047';
  ctx.fillRect(x + 99, y + 11, 3, 3);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 2, y + 16, 4, 4);
  ctx.fillRect(x + 99, y + 16, 5, 4);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y + 12, 2, 3);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 11, y + 16, 18, 7);
  ctx.fillRect(x + 72, y + 16, 18, 7);
  drawPixelWheel(ctx, x + 20, y + 21, tick);
  drawPixelWheel(ctx, x + 81, y + 21, tick);
}

/**
 * Better Pickup ($60, 112px wide, holds 6 packages 3x2).
 */
export function drawBetterPickup(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 2, y + 25, 108, 4);

  if (headlightsOn) {
    drawHeadlightBeam(ctx, x + 111, y + 14);
  }

  // Dual chrome exhaust & heavy frame
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 5, y + 17, 6, 3);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(x, y + 16, 110, 6);

  // Reinforced flatbed + side rack bar
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 1, y + 3, 60, 14);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 1, y + 3, 60, 2);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 2, y - 5, 2, 8);
  ctx.fillRect(x + 58, y - 5, 2, 8);
  ctx.fillRect(x + 2, y - 5, 58, 1);

  // Crew cab & bull-bar hood
  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 61, y - 12, 34, 29);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 95, y + 2, 16, 15);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 95, y + 2, 15, 2);
  ctx.fillRect(x + 63, y - 13, 30, 2);

  // Roof lightbar
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 70, y - 15, 14, 2);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(x + 72, y - 15, 3, 1);
  ctx.fillRect(x + 79, y - 15, 3, 1);

  drawSkinOverlayEffects(ctx, x, y, 110, tick, skinId);

  // Tinted twin windows
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 65, y - 9, 27, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 66, y - 8, 10, 8);
  ctx.fillRect(x + 78, y - 8, 13, 8);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(x + 80, y - 7, 4, 2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 84, y - 5, 4, 5);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 84, y - 6, 5, 2);

  // Grille, bull bar, headlight
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x + 110, y + 4, 3, 12);
  ctx.fillStyle = headlightsOn ? '#fef08a' : '#fde047';
  ctx.fillRect(x + 109, y + 10, 3, 3);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y + 11, 2, 3);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 12, y + 16, 18, 7);
  ctx.fillRect(x + 80, y + 16, 18, 7);
  drawPixelWheel(ctx, x + 21, y + 21, tick);
  drawPixelWheel(ctx, x + 89, y + 21, tick);
}

/**
 * SEMI-Truck ($160, 166px wide, open-rail flatbed trailer holding 12 packages 6x2).
 */
export function drawSemiTruck(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 2, y + 25, 160, 4);

  if (headlightsOn) {
    drawHeadlightBeam(ctx, x + 165, y + 14);
  }

  // Trailer chassis + kingpin hitch
  ctx.fillStyle = '#18181b';
  ctx.fillRect(x, y + 15, 114, 5);
  ctx.fillRect(x + 112, y + 13, 10, 4);

  // Open flatbed cargo trailer deck (spans x+1..x+112)
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 1, y + 7, 111, 9);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 1, y + 7, 111, 2);
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 1, y + 13, 111, 3);

  // Steel trailer side stakes
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 1, y - 6, 2, 14);
  ctx.fillRect(x + 56, y - 4, 2, 12);
  ctx.fillRect(x + 110, y - 6, 2, 14);
  ctx.fillRect(x + 1, y - 6, 111, 1);

  // Heavy tractor cab (sleeper + engine hood)
  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 116, y - 14, 34, 32);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 150, y + 1, 14, 17);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 118, y - 15, 30, 2);
  ctx.fillRect(x + 150, y + 1, 13, 2);

  // Chrome vertical exhaust stack
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 113, y - 20, 3, 28);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x + 114, y - 20, 1, 26);

  drawSkinOverlayEffects(ctx, x, y + 2, 162, tick, skinId);

  // Windshield & sleeper window
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 129, y - 10, 19, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 130, y - 9, 17, 8);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(x + 132, y - 8, 5, 2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 138, y - 6, 4, 5);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 138, y - 7, 5, 2);

  // Chrome grille, bumper, headlight, taillight
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x + 163, y + 3, 3, 13);
  ctx.fillStyle = headlightsOn ? '#fef08a' : '#fde047';
  ctx.fillRect(x + 162, y + 11, 3, 3);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y + 10, 2, 3);

  // Dual trailer axles + tractor axles
  drawPixelWheel(ctx, x + 16, y + 21, tick);
  drawPixelWheel(ctx, x + 32, y + 21, tick);
  drawPixelWheel(ctx, x + 126, y + 21, tick);
  drawPixelWheel(ctx, x + 152, y + 21, tick);
}

/**
 * Compact preview for modal cards.
 */
export function drawSemiTruckPreview(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x, y - 4, 62, 21);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x, y - 4, 62, 2);
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x, y + 14, 62, 3);

  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 65, y - 8, 24, 25);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 89, y + 3, 12, 14);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 72, y - 5, 14, 7);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 63, y - 14, 2, 16);

  drawPixelWheel(ctx, x + 12, y + 20, tick);
  drawPixelWheel(ctx, x + 28, y + 20, tick);
  drawPixelWheel(ctx, x + 76, y + 20, tick);
  drawPixelWheel(ctx, x + 94, y + 20, tick);
}

/**
 * SuperCar ($4,800, 122px wide, holds 6 packages 3x2, reaches houses 4x faster).
 */
export function drawSuperCar(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  // Low aerodynamic ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x + 2, y + 25, 118, 4);

  if (headlightsOn) {
    drawHeadlightBeam(ctx, x + 121, y + 16);
  }

  // Carbon rear diffuser & twin titanium exhausts
  ctx.fillStyle = '#09090b';
  ctx.fillRect(x, y + 17, 118, 4);
  ctx.fillStyle = '#38bdf8';
  if ((tick >> 1) % 3 === 0) {
    ctx.fillRect(x - 6, y + 16, 4, 2);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x - 3, y + 16, 4, 3);

  // Rear carbon GT spoiler wing
  ctx.fillStyle = '#18181b';
  ctx.fillRect(x + 3, y + 1, 2, 7);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - 2, y - 1, 12, 3);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x - 2, y - 1, 12, 1);

  // Rear cargo bay deck (spans x+3..x+58 for 3x2 crates)
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 2, y + 6, 56, 12);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 2, y + 6, 56, 2);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 3, y + 4, 54, 2);

  // Mid-rear engine intake louver & aero haunch
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 48, y + 8, 12, 7);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 51, y + 9, 6, 5);

  // Sleek sloped teardrop cockpit & front wedge nose
  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 58, y - 4, 28, 22);
  ctx.fillRect(x + 62, y - 7, 18, 4);
  // Sloped front hood & sharp aero nose
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 86, y + 4, 22, 14);
  ctx.fillRect(x + 108, y + 8, 10, 10);
  ctx.fillRect(x + 116, y + 12, 5, 6);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 63, y - 8, 16, 2);
  ctx.fillRect(x + 86, y + 4, 21, 2);
  ctx.fillRect(x + 108, y + 8, 9, 2);

  // Carbon front aero splitter
  ctx.fillStyle = '#18181b';
  ctx.fillRect(x + 109, y + 18, 14, 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 114, y + 17, 6, 1);

  drawSkinOverlayEffects(ctx, x + 2, y + 3, 114, tick, skinId);

  // Sleek tinted hypercar canopy glass
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 64, y - 5, 22, 8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 65, y - 4, 19, 6);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(x + 68, y - 3, 6, 2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 74, y - 2, 4, 4);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(x + 74, y - 3, 5, 1);

  // LED laser headlights & red tail strip
  ctx.fillStyle = headlightsOn ? '#e0f2fe' : '#fef08a';
  ctx.fillRect(x + 115, y + 13, 5, 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 112, y + 12, 4, 1);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y + 9, 3, 3);
  ctx.fillStyle = '#fca5a5';
  ctx.fillRect(x, y + 10, 1, 1);

  // Sport wheels with low-profile rims
  ctx.fillStyle = '#09090b';
  ctx.fillRect(x + 14, y + 16, 18, 7);
  ctx.fillRect(x + 88, y + 16, 18, 7);
  drawPixelWheel(ctx, x + 23, y + 21, tick);
  drawPixelWheel(ctx, x + 97, y + 21, tick);
}

/**
 * SuperSEMI-Truck ($6,000, 184px wide, holds 24 packages 8x3, normal house rate, 1/60 drop risk).
 */
export function drawSuperSemiTruck(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  headlightsOn: boolean,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  // Heavy road shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x + 2, y + 25, 180, 4);

  if (headlightsOn) {
    drawHeadlightBeam(ctx, x + 185, y + 14);
  }

  // Long heavy-duty steel trailer chassis + kingpin hitch
  ctx.fillStyle = '#09090b';
  ctx.fillRect(x, y + 15, 134, 6);
  ctx.fillRect(x + 131, y + 13, 12, 4);

  // Reinforced 131px mega-flatbed trailer deck (spans x+1..x+132 for 8x3 packages)
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 1, y + 7, 131, 9);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 1, y + 7, 131, 2);
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 1, y + 13, 131, 3);

  // High steel double-tier rack rails
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 1, y - 16, 2, 24);
  ctx.fillRect(x + 44, y - 12, 2, 20);
  ctx.fillRect(x + 88, y - 12, 2, 20);
  ctx.fillRect(x + 130, y - 16, 2, 24);
  ctx.fillRect(x + 1, y - 16, 131, 1);

  // Heavy armored mega-sleeper cab + twin-turbo nose
  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 136, y - 18, 34, 36);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 170, y - 1, 15, 19);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x + 138, y - 19, 30, 2);
  ctx.fillRect(x + 170, y - 1, 14, 2);

  // Roof aero fairing + amber clearance LEDs
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x + 142, y - 22, 22, 4);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x + 146, y - 21, 3, 2);
  ctx.fillRect(x + 153, y - 21, 3, 2);
  ctx.fillRect(x + 160, y - 21, 3, 2);

  // Twin chrome vertical exhaust stacks
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 131, y - 24, 2, 32);
  ctx.fillRect(x + 134, y - 24, 2, 32);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x + 131, y - 24, 1, 30);
  ctx.fillRect(x + 134, y - 24, 1, 30);

  drawSkinOverlayEffects(ctx, x, y + 2, 182, tick, skinId);

  // Armored twin windshield + sleeper side window
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 140, y - 13, 8, 9);
  ctx.fillRect(x + 150, y - 13, 18, 11);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 141, y - 12, 6, 7);
  ctx.fillRect(x + 151, y - 12, 16, 9);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(x + 153, y - 11, 5, 2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 159, y - 8, 4, 5);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 159, y - 9, 5, 2);

  // Chrome heavy grille, bull bar, quad headlights & taillights
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x + 183, y + 2, 3, 15);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x + 185, y + 8, 2, 10);
  ctx.fillStyle = headlightsOn ? '#fef08a' : '#fde047';
  ctx.fillRect(x + 183, y + 11, 3, 4);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y + 10, 2, 3);

  // Triple trailer axles + dual tractor axles (5 heavy wheel assemblies)
  drawPixelWheel(ctx, x + 14, y + 21, tick);
  drawPixelWheel(ctx, x + 30, y + 21, tick);
  drawPixelWheel(ctx, x + 46, y + 21, tick);
  drawPixelWheel(ctx, x + 146, y + 21, tick);
  drawPixelWheel(ctx, x + 173, y + 21, tick);
}

/**
 * Compact preview of SuperSEMI-Truck for modal cards (fits inside 128x54 canvas).
 */
export function drawSuperSemiTruckPreview(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tick: number,
  skinId: SkinId = 'rusty'
) {
  const x = Math.round(tx);
  const y = Math.round(ty);
  const skin = SKINS[skinId] || SKINS.rusty;

  // Double-tier mega trailer deck
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x, y - 7, 72, 24);
  ctx.fillStyle = skin.highlightColor;
  ctx.fillRect(x, y - 7, 72, 2);
  ctx.fillStyle = skin.shadeColor;
  ctx.fillRect(x, y + 14, 72, 3);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 2, y - 10, 68, 2);

  // Armored sleeper cab & hood
  ctx.fillStyle = skin.cabColor;
  ctx.fillRect(x + 75, y - 12, 28, 29);
  ctx.fillStyle = skin.bedColor;
  ctx.fillRect(x + 103, y + 1, 13, 16);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x + 82, y - 14, 14, 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 84, y - 8, 16, 7);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 72, y - 16, 2, 18);
  ctx.fillRect(x + 74, y - 16, 1, 18);

  drawPixelWheel(ctx, x + 11, y + 20, tick);
  drawPixelWheel(ctx, x + 26, y + 20, tick);
  drawPixelWheel(ctx, x + 41, y + 20, tick);
  drawPixelWheel(ctx, x + 88, y + 20, tick);
  drawPixelWheel(ctx, x + 107, y + 20, tick);
}

function drawHeadlightBeam(ctx: CanvasRenderingContext2D, bx: number, by: number) {
  const grad = ctx.createLinearGradient(bx, by, bx + 95, by + 10);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
  grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bx, by - 2);
  ctx.lineTo(bx + 95, by - 12);
  ctx.lineTo(bx + 95, by + 14);
  ctx.lineTo(bx, by + 5);
  ctx.closePath();
  ctx.fill();
}

function drawPixelWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tick: number
) {
  ctx.fillStyle = '#09090b';
  ctx.fillRect(cx - 5, cy - 7, 10, 14);
  ctx.fillRect(cx - 7, cy - 5, 14, 10);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(cx - 4, cy - 6, 8, 12);
  ctx.fillRect(cx - 6, cy - 4, 12, 8);

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(cx - 3, cy - 3, 6, 6);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - 1, cy - 1, 2, 2);

  const phase = (tick >> 1) % 4;
  ctx.fillStyle = '#e2e8f0';
  if (phase === 0) ctx.fillRect(cx - 2, cy - 2, 2, 1);
  if (phase === 1) ctx.fillRect(cx + 1, cy - 2, 1, 2);
  if (phase === 2) ctx.fillRect(cx, cy + 1, 2, 1);
  if (phase === 3) ctx.fillRect(cx - 2, cy, 1, 2);
}
