import React, { useEffect, useRef, useState } from 'react';
import { Car, Check, Lock, PackageOpen, Sparkles, X } from 'lucide-react';
import {
  ALL_SKIN_IDS,
  COMMON_CHEST_PRICE,
  COMMON_CHEST_SKIN_IDS,
  DUPLICATE_SKIN_REFUND,
  SKINS,
  VEHICLES,
  VEHICLE_ORDER,
  formatMoney,
  rollCommonChestSkin,
} from '../constants/gameData';
import { SkinId, VehicleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { TruckSkinPreview } from './TruckSkinPreview';

interface VehiclesModalProps {
  open: boolean;
  cash: number;
  vehicleId: VehicleId;
  ownedVehicles: VehicleId[];
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  onClose: () => void;
  onBuyVehicle: (vId: VehicleId) => void;
  onEquipVehicle: (vId: VehicleId) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onOpenChestResult: (wonSkin: SkinId, isDuplicate: boolean) => void;
  onDeductChestCost: () => boolean;
}

const REEL_CARD_W = 112;
const REEL_GAP = 8;
const REEL_STEP = REEL_CARD_W + REEL_GAP;
const REEL_TOTAL_ITEMS = 56;
const WIN_INDEX = 46;

export const VehiclesModal: React.FC<VehiclesModalProps> = ({
  open,
  cash,
  vehicleId,
  ownedVehicles,
  equippedSkin,
  unlockedSkins,
  onClose,
  onBuyVehicle,
  onEquipVehicle,
  onEquipSkin,
  onOpenChestResult,
  onDeductChestCost,
}) => {
  const [tab, setTab] = useState<'vehicles' | 'skins' | 'chests'>('vehicles');

  const [spinning, setSpinning] = useState(false);
  const [reelItems, setReelItems] = useState<SkinId[]>([]);
  const [reelOffsetPx, setReelOffsetPx] = useState(0);
  const [revealed, setRevealed] = useState<{
    skinId: SkinId;
    isDuplicate: boolean;
  } | null>(null);
  const [flashColor, setFlashColor] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const spinRafRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  if (!open) return null;

  const canAffordChest = cash >= COMMON_CHEST_PRICE && !spinning;

  const startChestSpin = () => {
    if (!canAffordChest) return;
    if (!onDeductChestCost()) return;

    const winner = rollCommonChestSkin();
    const isDuplicate = unlockedSkins.includes(winner);

    const strip: SkinId[] = [];
    for (let i = 0; i < REEL_TOTAL_ITEMS; i++) {
      if (i === WIN_INDEX) {
        strip.push(winner);
      } else {
        strip.push(rollCommonChestSkin());
      }
    }

    setReelItems(strip);
    setRevealed(null);
    setFlashColor(null);
    setSpinning(true);
    setReelOffsetPx(0);

    const jitter = Math.round((Math.random() - 0.5) * 32);
    const winCardCenterX = WIN_INDEX * REEL_STEP + REEL_CARD_W / 2 + jitter;

    const durationMs = 5000;
    const startTime = performance.now();
    let lastTickSlot = -1;

    const animate = (now: number) => {
      const liveWidth = viewportRef.current?.clientWidth || 680;
      const liveCenterX = liveWidth / 2;
      const targetOffset = winCardCenterX - liveCenterX;

      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 4.3);
      const currentOffset = targetOffset * eased;

      setReelOffsetPx(currentOffset);

      const pointerWorldX = currentOffset + liveCenterX;
      const currentSlot = Math.floor(pointerWorldX / REEL_STEP);
      if (currentSlot !== lastTickSlot) {
        lastTickSlot = currentSlot;
        soundEngine.playRouletteTick(1 - t);
      }

      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        const skinDef = SKINS[winner];
        setFlashColor(skinDef.rarityColor);
        setRevealed({ skinId: winner, isDuplicate });
        soundEngine.playChestReveal(skinDef.rarity);
        onOpenChestResult(winner, isDuplicate);
      }
    };

    spinRafRef.current = requestAnimationFrame(animate);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicles-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#161922] border-2 border-[#363E52] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#262B38] shrink-0">
          <div className="flex items-center gap-2.5">
            <Car className="w-4 h-4 text-amber-400" />
            <div>
              <h2 id="vehicles-modal-title" className="font-pixel text-base text-amber-400">
                Garage &amp; Chest Store
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Cash:{' '}
                <span className="font-mono-num text-emerald-400 font-semibold">
                  {formatMoney(cash)}
                </span>
                {' · '}
                Active:{' '}
                <span className="text-slate-200 font-semibold">
                  {VEHICLES[vehicleId].name}
                </span>
                {' · '}
                Skin:{' '}
                <span
                  className="font-semibold"
                  style={{ color: SKINS[equippedSkin].rarityColor }}
                >
                  {SKINS[equippedSkin].name}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            aria-label="Close garage"
            className="p-2 text-slate-400 hover:text-white disabled:opacity-40 border border-[#2D3342] hover:border-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-[#262B38] shrink-0">
          <button
            type="button"
            disabled={spinning}
            onClick={() => setTab('vehicles')}
            className={`px-4 py-2 text-xs font-semibold border-t-2 border-x-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'vehicles'
                ? 'bg-[#1B1F29] border-[#363E52] text-amber-400 -mb-[1px] pb-[9px]'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Vehicles ({ownedVehicles.length}/{VEHICLE_ORDER.length})
          </button>
          <button
            type="button"
            disabled={spinning}
            onClick={() => setTab('skins')}
            className={`px-4 py-2 text-xs font-semibold border-t-2 border-x-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'skins'
                ? 'bg-[#1B1F29] border-[#363E52] text-amber-400 -mb-[1px] pb-[9px]'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Skins ({unlockedSkins.length}/{ALL_SKIN_IDS.length})
          </button>
          <button
            type="button"
            disabled={spinning}
            onClick={() => setTab('chests')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-t-2 border-x-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'chests'
                ? 'bg-[#1B1F29] border-[#363E52] text-amber-400 -mb-[1px] pb-[9px]'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <PackageOpen className="w-3.5 h-3.5" />
            Chest Store
          </button>
        </div>

        {/* Content */}
        <div className="p-5 bg-[#1B1F29] overflow-y-auto flex-1">
          {tab === 'vehicles' && (
            <div className="space-y-3">
              {VEHICLE_ORDER.map((vId) => {
                const v = VEHICLES[vId];
                const isOwned = ownedVehicles.includes(vId);
                const isEquipped = vehicleId === vId;
                const canAfford = cash >= v.price;

                return (
                  <div
                    key={vId}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#141720] border ${
                      isEquipped ? 'border-amber-500/70' : 'border-[#2D3342]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="bg-[#0f1218] border border-[#2D3342] px-2.5 py-2 flex items-center justify-center shrink-0">
                        <TruckSkinPreview skinId={equippedSkin} vehicle={vId} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3 className="font-pixel text-sm text-[#F4F1EA]">
                            {v.name}
                          </h3>
                          {v.price > 0 && !isOwned && (
                            <span className="font-mono-num text-xs font-bold text-emerald-400">
                              {formatMoney(v.price)}
                            </span>
                          )}
                          {isEquipped && (
                            <span className="text-[11px] font-mono-num text-amber-300">
                              Equipped
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                          {v.description}
                        </p>
                        <p className="text-[11px] font-mono-num text-slate-400 mt-1">
                          Capacity: {v.capacity} Packages · House Rate:{' '}
                          {v.id === 'supercar'
                            ? '4x Faster'
                            : v.houseDelayMinMs === 90000
                            ? 'Normal'
                            : `${v.speedMultiplier}x`}{' '}
                          · Drop Risk: 1/{v.fallDenominator}/min
                        </p>
                      </div>
                    </div>

                    {isEquipped ? (
                      <button
                        type="button"
                        onClick={() => setTab('skins')}
                        className="px-3.5 py-2 bg-[#222735] hover:bg-[#2B3244] border border-[#363E52] text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Customize Skin
                      </button>
                    ) : isOwned ? (
                      <button
                        type="button"
                        onClick={() => onEquipVehicle(vId)}
                        className="px-4 py-2 bg-[#262B38] hover:bg-amber-500 hover:text-stone-950 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Drive This
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyVehicle(vId)}
                        className={`px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                            : 'bg-[#262B38] text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? `Buy (${formatMoney(v.price)})` : `Need ${formatMoney(v.price)}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'skins' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>All vehicles share the same universal skins. Rusty is free; unlock others in the Chest Store.</span>
                <button
                  type="button"
                  onClick={() => setTab('chests')}
                  className="text-amber-400 hover:text-amber-300 font-semibold whitespace-nowrap ml-3 cursor-pointer"
                >
                  Get Chests →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {ALL_SKIN_IDS.map((id) => {
                  const def = SKINS[id];
                  const isUnlocked = unlockedSkins.includes(id);
                  const isEquipped = equippedSkin === id;

                  return (
                    <div
                      key={id}
                      className={`p-3 border transition-colors flex flex-col justify-between gap-2.5 ${
                        isEquipped
                          ? 'bg-[#1D1B14] border-amber-400'
                          : isUnlocked
                          ? 'bg-[#141720] border-[#2D3342] hover:border-slate-500'
                          : 'bg-[#12151C] border-[#232836] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel text-xs text-[#F4F1EA]">
                          {def.name}
                        </span>
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: def.rarityColor }}
                        >
                          {def.rarity}
                        </span>
                      </div>

                      <div className="bg-[#0d1016] border border-[#262B38] py-2 flex items-center justify-center">
                        <TruckSkinPreview
                          skinId={id}
                          vehicle={vehicleId}
                          width={116}
                          height={48}
                          animate={isUnlocked}
                        />
                      </div>

                      <p className="text-[11px] text-slate-400 leading-snug">
                        {def.description}
                      </p>

                      {isEquipped ? (
                        <div className="inline-flex items-center justify-center gap-1.5 py-1.5 bg-amber-500/20 border border-amber-400 text-amber-300 text-xs font-semibold">
                          <Check className="w-3.5 h-3.5" />
                          Equipped
                        </div>
                      ) : isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => onEquipSkin(id)}
                          className="py-1.5 bg-[#262B38] hover:bg-amber-500 hover:text-stone-950 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Equip Skin
                        </button>
                      ) : (
                        <div className="inline-flex items-center justify-center gap-1.5 py-1.5 bg-[#181B24] border border-[#262B38] text-slate-500 text-xs">
                          <Lock className="w-3 h-3" />
                          Chest Drop
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'chests' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#141720] border border-[#2D3342]">
                <div>
                  <div className="flex items-center gap-2.5">
                    <PackageOpen className="w-4 h-4 text-amber-400" />
                    <h3 className="font-pixel text-sm text-[#F4F1EA]">
                      Common Chest
                    </h3>
                    <span className="font-mono-num text-xs font-bold text-emerald-400">
                      {formatMoney(COMMON_CHEST_PRICE)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Roll for universal vehicle skins from Common up to Legendary. Duplicates refund {formatMoney(DUPLICATE_SKIN_REFUND)}.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAffordChest}
                  onClick={startChestSpin}
                  className={`px-5 py-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    canAffordChest
                      ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                      : 'bg-[#262B38] text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {spinning
                    ? 'Opening...'
                    : cash < COMMON_CHEST_PRICE
                    ? `Need ${formatMoney(COMMON_CHEST_PRICE)}`
                    : `Open Chest (${formatMoney(COMMON_CHEST_PRICE)})`}
                </button>
              </div>

              {(spinning || reelItems.length > 0) && (
                <div
                  className="relative bg-[#0c0e14] border-2 p-3 overflow-hidden"
                  style={{ borderColor: flashColor || '#363E52' }}
                >
                  <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] bg-amber-400 z-20 shadow-[0_0_10px_rgba(245,158,11,0.9)]" />
                  <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-amber-400 z-20" />
                  <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-b-[9px] border-l-transparent border-r-transparent border-b-amber-400 z-20" />

                  <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#0c0e14] to-transparent z-10" />
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#0c0e14] to-transparent z-10" />

                  <div ref={viewportRef} className="overflow-hidden w-full py-2">
                    <div
                      className="flex items-stretch will-change-transform"
                      style={{
                        gap: `${REEL_GAP}px`,
                        transform: `translate3d(${-reelOffsetPx}px, 0, 0)`,
                      }}
                    >
                      {reelItems.map((skinId, idx) => {
                        const def = SKINS[skinId];
                        const isWinnerCard = !spinning && idx === WIN_INDEX && revealed;
                        return (
                          <div
                            key={`${skinId}-${idx}`}
                            style={{
                              width: `${REEL_CARD_W}px`,
                              borderBottomColor: def.rarityColor,
                            }}
                            className={`shrink-0 bg-[#161922] border border-[#2D3342] border-b-4 p-2 flex flex-col items-center justify-between ${
                              isWinnerCard ? 'ring-2 ring-amber-400 bg-[#1e222e]' : ''
                            }`}
                          >
                            <span
                              className="text-[10px] font-semibold"
                              style={{ color: def.rarityColor }}
                            >
                              {def.rarity}
                            </span>
                            <TruckSkinPreview
                              skinId={skinId}
                              vehicle={vehicleId}
                              width={96}
                              height={40}
                              animate={false}
                            />
                            <span className="font-pixel text-[11px] text-[#F4F1EA] truncate max-w-full">
                              {def.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {revealed && !spinning && (
                <div
                  className="p-4 bg-[#141720] border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{ borderColor: SKINS[revealed.skinId].rarityColor }}
                >
                  <div className="flex items-center gap-4">
                    <div className="bg-[#0d1016] border border-[#2D3342] p-2">
                      <TruckSkinPreview
                        skinId={revealed.skinId}
                        vehicle={vehicleId}
                        width={116}
                        height={48}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <Sparkles
                          className="w-4 h-4"
                          style={{ color: SKINS[revealed.skinId].rarityColor }}
                        />
                        <span style={{ color: SKINS[revealed.skinId].rarityColor }}>
                          {SKINS[revealed.skinId].rarity} Skin
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-emerald-400">
                          {revealed.isDuplicate
                            ? `Duplicate (+${formatMoney(DUPLICATE_SKIN_REFUND)} Refund)`
                            : 'New Unlock!'}
                        </span>
                      </div>
                      <h4 className="font-pixel text-base text-[#F4F1EA] mt-0.5">
                        {SKINS[revealed.skinId].name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {SKINS[revealed.skinId].description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {equippedSkin !== revealed.skinId && (
                      <button
                        type="button"
                        onClick={() => onEquipSkin(revealed.skinId)}
                        className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Equip Now
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canAffordChest}
                      onClick={startChestSpin}
                      className="px-3.5 py-2 bg-[#262B38] hover:bg-[#32394A] disabled:opacity-40 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Open Again
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-pixel text-xs text-slate-300 mb-2">
                  Common Chest Contents
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {COMMON_CHEST_SKIN_IDS.map((id) => {
                    const def = SKINS[id];
                    const owned = unlockedSkins.includes(id);
                    return (
                      <div
                        key={id}
                        className="p-2 bg-[#141720] border border-[#262B38] text-xs"
                        style={{ borderTopWidth: '2px', borderTopColor: def.rarityColor }}
                      >
                        <div className="font-semibold text-slate-100 truncate">
                          {def.name}
                        </div>
                        <div
                          className="text-[10px] font-medium"
                          style={{ color: def.rarityColor }}
                        >
                          {def.rarity} · {def.weight}%
                        </div>
                        {owned && (
                          <div className="text-[10px] text-emerald-400 mt-0.5">
                            Owned
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
