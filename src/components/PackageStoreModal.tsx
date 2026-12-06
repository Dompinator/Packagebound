import React from 'react';
import { Clock, Package, X } from 'lucide-react';
import {
  PACKAGE_CATALOG,
  PACKAGE_ORDER,
  formatMoney,
} from '../constants/gameData';
import { CargoPackage, GlobalShopState, PackageType } from '../types/game';
import { PackageSpritePreview } from './PackageSpritePreview';

interface PackageStoreModalProps {
  open: boolean;
  cash: number;
  cargoCount: number;
  cargoCapacity: number;
  shopState: GlobalShopState;
  restockRemainingMs: number;
  buyingType: PackageType | null;
  onClose: () => void;
  onBuyPackage: (type: PackageType) => void;
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const PackageStoreModal: React.FC<PackageStoreModalProps> = ({
  open,
  cash,
  cargoCount,
  cargoCapacity,
  shopState,
  restockRemainingMs,
  buyingType,
  onClose,
  onBuyPackage,
}) => {
  if (!open) return null;

  const hasSpace = cargoCount < cargoCapacity;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pkg-store-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#161922] border-2 border-[#363E52] shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#262B38] shrink-0">
          <div className="flex items-center gap-3">
            <Package className="w-4 h-4 text-amber-400" />
            <div>
              <h2 id="pkg-store-title" className="font-pixel text-base text-amber-400">
                Global Package Shop
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Cash:{' '}
                <span className="font-mono-num text-emerald-400 font-semibold">
                  {formatMoney(cash)}
                </span>
                {' · '}
                Cargo:{' '}
                <span className="font-mono-num text-slate-200">
                  {cargoCount}/{cargoCapacity}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-mono-num text-slate-300 bg-[#111318] border border-[#2D3342] px-2.5 py-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Restock {formatTimer(restockRemainingMs)}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close package store"
              className="p-2 text-slate-400 hover:text-white border border-[#2D3342] hover:border-slate-400 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 bg-[#1B1F29] overflow-y-auto space-y-3">
          <p className="text-xs text-slate-400">
            Rare, Golden, and Void crates share global stock across all drivers and restock every 5 minutes.
          </p>

          {PACKAGE_ORDER.map((type) => {
            const item = PACKAGE_CATALOG[type];
            const previewPkg: CargoPackage = {
              id: `preview-${type}`,
              type,
              basePrice: item.price,
              locked: false,
              mutations: [],
            };

            const stockCount =
              type === 'default'
                ? null
                : shopState.stock[type as 'rare' | 'golden' | 'void'];
            const inStock = item.alwaysInStock || (stockCount !== null && stockCount > 0);
            const canAfford = cash >= item.price;
            const isBusy = buyingType === type;
            const canBuy = hasSpace && inStock && canAfford && buyingType === null;

            return (
              <div
                key={type}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 border transition-colors ${
                  inStock
                    ? 'bg-[#141720] border-[#2D3342]'
                    : 'bg-[#12151C] border-[#232836] opacity-70'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="bg-[#0f1218] border border-[#2D3342] p-2 flex items-center justify-center shrink-0">
                    <PackageSpritePreview pkg={previewPkg} size={46} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3
                        className="font-pixel text-sm"
                        style={{ color: item.accentColor }}
                      >
                        {item.name}
                      </h3>
                      <span className="font-mono-num text-xs font-bold text-emerald-400">
                        {formatMoney(item.price)}
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        · {item.mutationChanceMult}x mutation rate
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                    <p className="text-[11px] font-mono-num mt-1">
                      {item.alwaysInStock ? (
                        <span className="text-slate-400">Always in stock</span>
                      ) : stockCount && stockCount > 0 ? (
                        <span className="text-amber-300">
                          Global Stock: {stockCount} left ({item.stockOddsLabel})
                        </span>
                      ) : (
                        <span className="text-rose-400">
                          Out of Stock globally ({item.stockOddsLabel})
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyPackage(type)}
                  className={`px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    canBuy
                      ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                      : 'bg-[#262B38] text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isBusy
                    ? 'Buying...'
                    : !hasSpace
                    ? `${cargoCapacity}/${cargoCapacity} Max Packages`
                    : !inStock
                    ? 'Out of Stock'
                    : !canAfford
                    ? `Need ${formatMoney(item.price)}`
                    : `Buy (${formatMoney(item.price)})`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
