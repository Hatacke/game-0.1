import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Crosshair,
  Flame,
  Gauge,
  Orbit,
  Play,
  Shield,
  Sparkles,
  Target,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import {
  DailyRiftModifierDef,
  getDailyRiftForDate,
  getLocalDateKey,
  getPrimaryModifierDef,
  getTacticalModifierDef,
  getTimeUntilMidnightLabel,
  resolveDailyRiftStreakStatus,
} from '../config/dailyRift';
import { getSkillById, getWeaponById } from '../data/campaign';
import { buildDailyRiftMissionConfig } from '../utils/dailyRiftScaling';
import {
  DailyRiftPrimaryId,
  DailyRiftTacticalId,
  MissionConfig,
  PlayerProgress,
} from '../types/game';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

interface DailyRiftBriefingModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onLaunchDailyRift: (mission: MissionConfig) => void;
  adminMode?: boolean;
  adminPrimaryOverride?: DailyRiftPrimaryId | null;
  adminTacticalOverride?: DailyRiftTacticalId | null;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

function renderModifierIcon(icon: string, className = 'h-4 w-4') {
  switch (icon) {
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'gauge':
      return <Gauge className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'zapoff':
      return <ZapOff className={className} />;
    case 'orbit':
      return <Orbit className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

function formatDateRu(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export const DailyRiftBriefingModal: React.FC<DailyRiftBriefingModalProps> = ({
  progress,
  onClose,
  onLaunchDailyRift,
  adminMode = false,
  adminPrimaryOverride = null,
  adminTacticalOverride = null,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
}) => {
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);
  const dateKey = getLocalDateKey(nowDate);
  const countdown = getTimeUntilMidnightLabel(nowDate);

  const selection = useMemo(() => getDailyRiftForDate(dateKey), [dateKey]);
  const { mission, data } = useMemo(
    () =>
      buildDailyRiftMissionConfig(
        progress,
        dateKey,
        adminMode && (adminPrimaryOverride || adminTacticalOverride)
          ? {
              primaryId: adminPrimaryOverride,
              tacticalId: adminTacticalOverride,
            }
          : undefined
      ),
    [progress, dateKey, adminMode, adminPrimaryOverride, adminTacticalOverride]
  );
  const streakStatus = useMemo(
    () => resolveDailyRiftStreakStatus(progress.dailyRift, dateKey),
    [progress.dailyRift, dateKey]
  );

  const weapon = getWeaponById(progress.selectedWeapon);
  const equippedSkills = (progress.equippedSkills || []).slice(0, 3).map((id) => getSkillById(id));
  const isExtreme = data.difficultyTier === 'extreme';

  const renderModifierCard = (
    mod: DailyRiftModifierDef,
    roleLabel: string
  ) => {
    const isAnomaly = mod.tone === 'anomaly';
    return (
      <div
        key={mod.id}
        className={`rounded-xl border p-3 ${
          isAnomaly
            ? 'border-purple-500/40 bg-purple-950/20'
            : 'border-rose-500/35 bg-rose-950/18'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-slate-950/85"
              style={{
                borderColor: `${mod.accent}66`,
                color: mod.accent,
              }}
            >
              {renderModifierIcon(mod.icon, 'h-4 w-4')}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {roleLabel}
              </div>
              <div className="font-display text-sm font-bold text-slate-100 leading-tight">
                {mod.name}
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
              isAnomaly
                ? 'border-purple-400/45 bg-purple-500/15 text-purple-200'
                : 'border-rose-400/45 bg-rose-500/15 text-rose-200'
            }`}
          >
            {isAnomaly ? 'Аномалия' : 'Условие'}
          </span>
        </div>

        <div className="mt-2.5 space-y-1.5 text-[11.5px] leading-snug">
          <div className="rounded-lg border border-rose-500/25 bg-rose-950/25 px-2.5 py-1.5 text-rose-100">
            <span className="font-semibold text-rose-300">Вызов: </span>
            {mod.challengeText}
          </div>
          {mod.bonusText ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/22 px-2.5 py-1.5 text-emerald-100">
              <span className="font-semibold text-emerald-300">Тактический плюс: </span>
              {mod.bonusText}
            </div>
          ) : mod.tipText ? (
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/65 px-2.5 py-1 text-[11px] text-slate-300">
              <span className="font-semibold text-sky-300">Совет: </span>
              {mod.tipText}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-[430px] flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0B1221] shadow-2xl">
        {/* Top Accent Header */}
        <div
          className="relative border-b border-slate-800/90 px-4 py-3.5"
          style={{
            backgroundImage: isExtreme
              ? 'linear-gradient(135deg, rgba(244,63,94,0.22) 0%, rgba(139,92,246,0.18) 52%, rgba(11,18,33,0.95) 100%)'
              : 'linear-gradient(135deg, rgba(245,158,11,0.18) 0%, rgba(56,189,248,0.14) 52%, rgba(11,18,33,0.95) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Zap className="h-3.5 w-3.5" />
                  РАЗЛОМ ДНЯ
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono-num text-slate-300">{formatDateRu(dateKey)}</span>
                <span
                  className={`rounded border px-1.5 py-px text-[10px] font-bold ${
                    isExtreme
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-amber-400/55 bg-amber-500/18 text-amber-200'
                  }`}
                >
                  {isExtreme ? 'Экстремальный · +15%' : 'Сложный'}
                </span>
              </div>
              <h2 className="font-display mt-1 text-base font-bold text-slate-50 leading-snug">
                {selection.title}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 font-mono-num text-[11px] text-slate-400">
                <Clock className="h-3 w-3 text-cyan-300" />
                <span>Обновление в 00:00 — осталось {countdown}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              aria-label="Закрыть брифинг Разлома дня"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto custom-scroll p-4">
          {/* Individual Calibration Strip */}
          <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/20 px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <span>
                Калибровка под ваш отряд: мощь{' '}
                <strong className="font-mono-num text-white">
                  {data.scaling.squadPower.toLocaleString('ru-RU')}
                </strong>{' '}
                • баланс врагов адаптирован
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
              <span>
                Акт {data.scaling.actIndex} · {mission.laneCount === 4 ? '4 линии' : '3 линии'} ·{' '}
                {data.primaryId === 'commander_hunt'
                  ? '3 Мини-босса по очереди'
                  : `${mission.waves.length} адаптивных ${mission.waves.length >= 2 && mission.waves.length <= 4 ? 'волны' : 'волн'}`}
              </span>
              <span className="text-emerald-300 font-medium">
                {streakStatus.completedToday
                  ? 'Пройдено сегодня · Новое в 00:00'
                  : 'Вход бесплатный · попытки ∞'}
              </span>
            </div>
          </div>

          {/* Active Daily Modifiers */}
          <div className="space-y-2.5">
            {renderModifierCard(getPrimaryModifierDef(data.primaryId), 'Основное правило дня')}
            {renderModifierCard(getTacticalModifierDef(data.tacticalId), 'Тактический модификатор')}
          </div>

          {/* Guaranteed Rewards + Streak */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                Гарантированная награда за победу
              </span>
              {streakStatus.completedToday ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Получено сегодня
                </span>
              ) : (
                <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                  Серия при победе: {streakStatus.streakOnWinToday} дн.
                </span>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-lg border border-sky-400/35 bg-sky-950/30 px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-sky-300">
                  <ResourceIcon type="diamonds" size={14} />+{data.rewards.diamonds}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-300">Алмазы</div>
              </div>
              <div className="rounded-lg border border-cyan-400/30 bg-cyan-950/25 px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-cyan-300">
                  <ResourceIcon type="crystals" size={14} />+{data.rewards.crystals}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-300">Кристаллы</div>
              </div>
              <div className="rounded-lg border border-rose-400/30 bg-rose-950/25 px-2 py-2 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-rose-300">
                  <ResourceIcon type="swarmCores" size={14} />+{data.rewards.swarmCores}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-300">Ядра Роя</div>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-slate-400">
              <span className="inline-flex flex-wrap items-center gap-1">
                <span>
                  Бонус серии:{' '}
                  <strong className="text-emerald-300">
                    +{data.rewards.streakResourceBonusPct}% ресурсов
                  </strong>
                </span>
                {data.rewards.streakDiamondBonus > 0 && (
                  <strong className="inline-flex items-center gap-0.5 text-sky-300 tabular-nums">
                    <span>· +{data.rewards.streakDiamondBonus}</span>
                    <ResourceIcon type="diamonds" size={11} />
                  </strong>
                )}
              </span>
              <span className="font-mono-num text-slate-500">
                Всего пройдено: {streakStatus.totalCompleted}
              </span>
            </div>

            {streakStatus.completedToday && (
              <p className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-2.5 py-1.5 text-[10.5px] text-emerald-200">
                Награда за {formatDateRu(dateKey)} уже начислена. Новый Разлом дня откроется в 00:00.
              </p>
            )}
          </div>

          {/* Current Loadout Preview */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/75 px-3 py-2 text-[11px] text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Ваше снаряжение:</span>
              <span
                className="font-semibold"
                style={{ color: weapon.projectileColor }}
              >
                {weapon.name}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-400">
              <span>Навыки:</span>
              {equippedSkills.map((sk, i) => (
                <span key={sk.id} className="text-slate-200">
                  {sk.name}
                  {i < equippedSkills.length - 1 ? ' ·' : ''}
                </span>
              ))}
            </div>
          </div>
          {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
            <AdminPreBattleBuilder
              mode="daily_rift"
              progress={progress}
              build={adminBattleBuild}
              onChange={onChangeAdminBattleBuild}
              onApplyToProfile={onApplyAdminBattleBuildToProfile}
            />
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-slate-800/90 bg-slate-950/90 px-4 py-3">
          {streakStatus.completedToday && !adminMode ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 transition-transform active:scale-[0.98]"
            >
              На карту
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onClose();
                }}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onLaunchDailyRift(mission);
                }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] ${
                  isExtreme
                    ? 'bg-gradient-to-r from-rose-400 via-amber-300 to-amber-400 hover:brightness-105'
                    : 'bg-gradient-to-r from-amber-300 to-teal-300 hover:brightness-105'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Войти в Разлом</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
