import React, { useState } from 'react';
import {
  Coins,
  FastForward,
  Flame,
  Gauge,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  AdminCombatRuntimeState,
  AdminDamageMult,
  AdminTimeScale,
} from '../state/adminSandbox';
import { AdminFloatingButton } from './AdminFloatingButton';

export interface AdminCombatActions {
  onToggleGodMode: (next: boolean) => void;
  onSetDamageMult: (mult: AdminDamageMult) => void;
  onSetTimeScale: (scale: AdminTimeScale) => void;
  onFullCharge?: () => void;
  onAddGold?: (amount: number) => void;
  onSkipWave?: () => void;
  onKillAllEnemies?: () => void;
  onSpawnBoss?: () => void;
  onInstantWin: () => void;
  onInstantLose: () => void;
  onPauseChange?: (paused: boolean) => void;
}

interface AdminCombatMiniPanelProps {
  modeLabel: string;
  runtime: AdminCombatRuntimeState;
  actions: AdminCombatActions;
  fabTop?: number;
  fabRight?: number;
}

const SPEED_LIST: AdminTimeScale[] = [0.5, 1, 2, 4];

/**
 * Компактная боевая мини-панель Режима Админа поверх экрана боя
 * (Кампания, Оборона базы, Полигон Реакции, Рейд, Бездна, Разлом дня).
 */
export const AdminCombatMiniPanel: React.FC<AdminCombatMiniPanelProps> = ({
  modeLabel,
  runtime,
  actions,
  fabTop = 134,
  fabRight = 8,
}) => {
  const [open, setOpen] = useState(false);

  const handleOpen = () => {
    setOpen(true);
    actions.onPauseChange?.(true);
  };

  const handleClose = () => {
    setOpen(false);
    actions.onPauseChange?.(false);
  };

  const runAction = (fn?: () => void, autoClose = false) => {
    soundEngine.uiClick();
    fn?.();
    if (autoClose) {
      handleClose();
    }
  };

  return (
    <>
      {!open && (
        <AdminFloatingButton
          compact
          onClick={handleOpen}
          initialTop={fabTop}
          initialRight={fabRight}
        />
      )}

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs"
          onClick={handleClose}
        >
          <div
            className="w-full max-w-[356px] rounded-2xl border border-fuchsia-400/55 bg-[#0C1020]/95 p-3.5 text-left shadow-[0_16px_44px_rgba(15,23,42,0.92)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-fuchsia-500/25 pb-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-fuchsia-200">
                  <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                  <span>Админ в бою</span>
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {modeLabel} · бой на паузе
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Закрыть админ-меню боя"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-[11px]">
              {/* God Mode */}
              <button
                type="button"
                onClick={() => runAction(() => actions.onToggleGodMode(!runtime.godMode))}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-bold transition-colors ${
                  runtime.godMode
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/90 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Бессмертие</span>
                </span>
                <span className="font-mono-num text-[11px]">
                  {runtime.godMode ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>

              {/* Урон ×1 / ×10 / Ваншот */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  <span>Множитель урона</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { mult: 1 as AdminDamageMult, label: '×1 Норма' },
                      { mult: 10 as AdminDamageMult, label: '×10 Урон' },
                      { mult: 999999 as AdminDamageMult, label: 'Ваншот' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.mult}
                      type="button"
                      onClick={() => runAction(() => actions.onSetDamageMult(opt.mult))}
                      className={`rounded-lg border py-1.5 font-mono-num text-[11px] font-bold transition-colors ${
                        runtime.damageMult === opt.mult
                          ? 'border-orange-400 bg-orange-500/25 text-orange-100'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Скорость боя ×0.5 / ×1 / ×2 / ×4 */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <Gauge className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Скорость боя</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SPEED_LIST.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => runAction(() => actions.onSetTimeScale(sp))}
                      className={`rounded-lg border py-1.5 font-mono-num text-[11px] font-bold transition-colors ${
                        runtime.timeScale === sp
                          ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      ×{sp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Быстрые боевые действия */}
              <div className="grid grid-cols-2 gap-1.5">
                {actions.onFullCharge && (
                  <button
                    type="button"
                    onClick={() => runAction(actions.onFullCharge, true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-500/20 px-2 py-2 font-bold text-violet-100 active:scale-95"
                  >
                    <Zap className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                    <span>Полный заряд</span>
                  </button>
                )}
                {actions.onAddGold && (
                  <button
                    type="button"
                    onClick={() => runAction(() => actions.onAddGold?.(5000), true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2 py-2 font-bold text-amber-100 active:scale-95"
                  >
                    <Coins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>+5 000 золота</span>
                  </button>
                )}
                {actions.onKillAllEnemies && (
                  <button
                    type="button"
                    onClick={() => runAction(actions.onKillAllEnemies, true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/18 px-2 py-2 font-bold text-rose-100 active:scale-95"
                  >
                    <Swords className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                    <span>Убить всех</span>
                  </button>
                )}
                {actions.onSkipWave && (
                  <button
                    type="button"
                    onClick={() => runAction(actions.onSkipWave, true)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/18 px-2 py-2 font-bold text-sky-100 active:scale-95"
                  >
                    <FastForward className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>Пропуск волны</span>
                  </button>
                )}
                {actions.onSpawnBoss && (
                  <button
                    type="button"
                    onClick={() => runAction(actions.onSpawnBoss, true)}
                    className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-2 font-bold text-fuchsia-100 active:scale-95"
                  >
                    <Skull className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                    <span>Вызвать Босса сейчас</span>
                  </button>
                )}
              </div>

              {/* Мгновенная победа / поражение */}
              <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => runAction(actions.onInstantWin, true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 active:scale-95"
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  <span>Победа</span>
                </button>
                <button
                  type="button"
                  onClick={() => runAction(actions.onInstantLose, true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/60 bg-rose-950/60 py-2.5 text-xs font-extrabold text-rose-200 active:scale-95"
                >
                  <Skull className="h-3.5 w-3.5 shrink-0" />
                  <span>Поражение</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
