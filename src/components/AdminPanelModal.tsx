import React, { useState } from 'react';
import {
  CloudLightning,
  CloudRain,
  Moon,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  MUTATIONS,
  WEATHER_META,
  WEATHER_MUTATIONS,
  WEATHER_ORDER,
  WEATHER_TIERS,
} from '../constants/gameData';
import { GlobalWeatherState, WeatherType } from '../types/game';

interface AdminPanelModalProps {
  open: boolean;
  currentWeather: GlobalWeatherState;
  remainingOverrideMs: number | null;
  busy: boolean;
  onClose: () => void;
  onSetWeather: (weather: WeatherType, durationMs: number) => void;
  onClearOverride: () => void;
}

const DURATIONS = [
  { label: '30 sec', ms: 30000 },
  { label: '1 min', ms: 60000 },
  { label: '2 min', ms: 120000 },
  { label: '3 min', ms: 180000 },
  { label: '5 min', ms: 300000 },
  { label: '10 min', ms: 600000 },
  { label: '30 min', ms: 1800000 },
  { label: 'Until Off', ms: 0 },
];

function formatDurationLeft(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  open,
  currentWeather,
  remainingOverrideMs,
  busy,
  onClose,
  onSetWeather,
  onClearOverride,
}) => {
  const [durationMs, setDurationMs] = useState<number>(120000);

  if (!open) return null;

  const activeMeta = WEATHER_META[currentWeather.currentWeather];
  const activeTier = WEATHER_TIERS[activeMeta.tier];
  const overrideStatusText = currentWeather.isAdminOverride
    ? currentWeather.durationMs === 0
      ? 'Global Admin Override (Until You Switch Back)'
      : `Global Override (${remainingOverrideMs !== null ? `${formatDurationLeft(remainingOverrideMs)} left` : 'Active'})`
    : 'Normal Weather Rates (Auto Schedule)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#161922] border-2 border-rose-500/60 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#262B38] shrink-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-rose-400" />
            <div>
              <h2 id="admin-panel-title" className="font-pixel text-base text-rose-300">
                Admin Panel
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Global Weather:{' '}
                <span className="font-semibold text-white">{activeMeta.label}</span>
                {' · '}
                <span style={{ color: activeTier.colorHex }} className="font-semibold">
                  {activeTier.label}
                </span>
                {' · '}
                <span className={currentWeather.isAdminOverride ? 'text-rose-300 font-medium' : 'text-emerald-300'}>
                  {overrideStatusText}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close admin panel"
            className="p-2 text-slate-400 hover:text-white disabled:opacity-40 border border-[#2D3342] hover:border-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#1B1F29] overflow-y-auto space-y-4">
          <div className="flex flex-col gap-3 p-3 bg-[#141720] border border-[#2D3342]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-300 font-semibold">
                Global Weather Period:
              </span>
              {currentWeather.isAdminOverride && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClearOverride}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/70 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Back to Normal Weather Rates
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DURATIONS.map((d) => (
                <button
                  key={d.ms}
                  type="button"
                  disabled={busy}
                  onClick={() => setDurationMs(d.ms)}
                  className={`px-2.5 py-1 text-xs font-mono-num border transition-colors cursor-pointer ${
                    durationMs === d.ms
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200 font-bold'
                      : 'bg-[#111318] border-[#2D3342] text-slate-400 hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {WEATHER_ORDER.map((wType) => {
              const meta = WEATHER_META[wType];
              const tierDef = WEATHER_TIERS[meta.tier];
              const muts = WEATHER_MUTATIONS[wType];
              const isActive = currentWeather.currentWeather === wType;

              const Icon =
                wType === 'thunder'
                  ? CloudLightning
                  : wType === 'galactic'
                  ? Sparkles
                  : wType === 'eclipsed'
                  ? Sun
                  : wType === 'night'
                  ? Moon
                  : wType === 'rainy'
                  ? CloudRain
                  : wType === 'snowy'
                  ? Snowflake
                  : Sun;

              return (
                <button
                  key={wType}
                  type="button"
                  disabled={busy}
                  onClick={() => onSetWeather(wType, durationMs)}
                  className={`text-left p-3.5 border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    isActive
                      ? 'bg-[#1f1924] border-amber-400'
                      : 'bg-[#141720] border-[#2D3342] hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 shrink-0" style={{ color: meta.accentHex }} />
                      <span className="font-pixel text-sm text-[#F4F1EA]">
                        {meta.label}
                      </span>
                    </div>
                    <span
                      className="text-[11px] font-bold px-1.5 py-0.5 border"
                      style={{
                        color: tierDef.colorHex,
                        borderColor: tierDef.colorHex,
                        backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      }}
                    >
                      {tierDef.label}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-snug">
                    {tierDef.tagline} · {meta.shortDesc}
                  </p>

                  <div className="text-[11px] font-mono-num text-emerald-300">
                    {muts
                      .map((mId) => {
                        const m = MUTATIONS[mId];
                        return `${m.name} ${m.multiplier}x (1/${m.denominator})`;
                      })
                      .join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
