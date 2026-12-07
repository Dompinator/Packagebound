import React, { useRef } from 'react';
import { Lock, PackagePlus, Unlock, Wrench } from 'lucide-react';
import {
  DEFAULT_PACKAGE_PRICE,
  MUTATIONS,
  PACKAGE_CATALOG,
  calculatePackageMultiplier,
  calculatePackageValue,
  formatMoney,
} from '../constants/gameData';
import { CargoPackage } from '../types/game';
import { PackageSpritePreview } from './PackageSpritePreview';

interface CargoDockProps {
  cargo: CargoPackage[];
  capacity: number;
  cash: number;
  nextRollAtByPkg?: Record<string, number>;
  nowTick?: number;
  onToggleLock: (pkgId: string) => void;
  onOpenStore: () => void;
  onRoadsideJob: () => void;
}

export const CargoDock: React.FC<CargoDockProps> = ({
  cargo,
  capacity,
  cash,
  nextRollAtByPkg,
  nowTick = 0,
  onToggleLock,
  onOpenStore,
  onRoadsideJob,
}) => {
  const visibleCargo = cargo.slice(0, capacity);
  const emptySlots = Math.max(0, capacity - visibleCargo.length);
  const needsRescue = cash < DEFAULT_PACKAGE_PRICE && visibleCargo.length === 0;
  const lastCardTapRef = useRef<{ pkgId: string; atMs: number } | null>(null);

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>, pkgId: string) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const now = performance.now();
    const prev = lastCardTapRef.current;
    if (prev && prev.pkgId === pkgId && now - prev.atMs <= 380) {
      lastCardTapRef.current = null;
      onToggleLock(pkgId);
    } else {
      lastCardTapRef.current = { pkgId, atMs: now };
    }
  };

  return (
    <section className="bg-[#161922] border-2 border-[#2D3342] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-3 text-xs">
          <h2 className="font-pixel text-xs text-[#F4F1EA]">
            Cargo ({visibleCargo.length}/{capacity})
          </h2>
          <span className="hidden sm:inline text-slate-500">·</span>
          <span className="text-[11px] text-slate-400">
            Drag boxes on truck · Double-tap or right-click to lock
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
          <span>Locked: {visibleCargo.filter((p) => p.locked).length}</span>
          {needsRescue && (
            <button
              type="button"
              onClick={onRoadsideJob}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              Odd Job (+$10)
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-[84px] md:max-h-[70px] overflow-y-auto pr-0.5">
        {visibleCargo.map((pkg) => {
          const val = calculatePackageValue(pkg);
          const mult = calculatePackageMultiplier(pkg.mutations);
          const pkgDef = PACKAGE_CATALOG[pkg.type] || PACKAGE_CATALOG.default;
          const rollAt = nextRollAtByPkg?.[pkg.id];
          const secLeft =
            rollAt && nowTick > 0
              ? Math.max(1, Math.min(60, Math.ceil((rollAt - nowTick) / 1000)))
              : null;

          return (
            <div
              key={pkg.id}
              onPointerUp={(e) => handleCardPointerUp(e, pkg.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                onToggleLock(pkg.id);
              }}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border transition-colors select-none ${
                pkg.locked
                  ? 'bg-[#1D1A14] border-amber-500/60'
                  : 'bg-[#1B1F29] border-[#2D3342] hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="bg-[#111318] border border-[#2D3342] p-1 flex items-center justify-center shrink-0">
                  <PackageSpritePreview pkg={pkg} size={28} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span
                      className="font-pixel truncate text-[11px]"
                      style={{ color: pkgDef.accentColor }}
                    >
                      {pkgDef.name.replace(' Package', '')}
                    </span>
                    <span className="font-mono-num font-bold text-emerald-400">
                      {formatMoney(val)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {pkg.mutations.length > 0
                      ? `${pkg.mutations.map((m) => MUTATIONS[m].name).join(' · ')} (${mult.toFixed(2)}x)`
                      : `${formatMoney(pkg.basePrice)} · ${pkgDef.mutationChanceMult}x luck`}
                    {secLeft !== null ? ` · ${secLeft}s` : ''}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleLock(pkg.id)}
                aria-label={pkg.locked ? 'Unlock package' : 'Lock package'}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pkg.locked
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 hover:bg-amber-500/30'
                    : 'bg-[#111318] border-[#2D3342] text-slate-300 hover:border-slate-400 hover:text-white'
                }`}
              >
                {pkg.locked ? (
                  <>
                    <Lock className="w-3 h-3" />
                    Locked
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" />
                    Lock
                  </>
                )}
              </button>
            </div>
          );
        })}

        {Array.from({ length: emptySlots }).map((_, i) => (
          <button
            key={`empty-${i}`}
            type="button"
            onClick={onOpenStore}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 border border-dashed border-[#2D3342] bg-[#12151D] hover:border-amber-500/60 hover:bg-[#161A24] text-slate-500 hover:text-amber-300 transition-colors min-h-[52px] cursor-pointer"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              Empty · Shop
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
