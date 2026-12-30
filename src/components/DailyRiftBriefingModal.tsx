import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bomb,
  CheckCircle2,
  Clock,
  Crosshair,
  Crown,
  Flame,
  Gauge,
  Ghost,
  Heart,
  Orbit,
  Play,
  Shield,
  Skull,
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
    case 'crown':
      return <Crown className={className} />;
    case 'biohazard':
      return <Skull className={className} />;
    case 'bomb':
      return <Bomb className={className} />;
    case 'ghost':
      return <Ghost className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'clock':
      return <Clock className={className} />;
    default:
      return <Sparkles className={className} />;
  }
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
  const streakDaysMod3 = streakStatus.streakOnWinToday % 3;
  const streakProgressLabel =
    data.rewards.streakDiamondBonus >= 3
      ? 'Макс. бонус серии (+3)'
      : `${streakDaysMod3 === 0 ? 3 : streakDaysMod3}/3 дн. до +1 алм.`;

  const renderModifierCard = (mod: DailyRiftModifierDef, roleLabel: string) => {
    const isAnomaly = mod.tone === 'anomaly';
    return (
      <div
        key={mod.id}
        className={`rounded-xl border p-2.5 ${
          isAnomaly
            ? 'border-purple-500/40 bg-purple-950/20'
            : 'border-rose-500/35 bg-rose-950/18'
        }`}
      >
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
            <div className="text-[11px] font-semibold text-slate-400">{roleLabel}</div>
            <div className="font-display text-sm font-bold text-slate-100 leading-tight">
              {mod.name}
            </div>
          </div>
        </div>

        <div className="mt-2 space-y-1.5 text-xs leading-snug">
          <div className="rounded-lg border border-rose-500/25 bg-rose-950/25 px-2.5 py-1.5 text-rose-100">
            {mod.challengeText}
          </div>
          {mod.bonusText ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/22 px-2.5 py-1.5 text-emerald-100">
              <span className="font-semibold text-emerald-300">Плюс: </span>
              {mod.bonusText}
            </div>
          ) : mod.tipText ? (
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/65 px-2.5 py-1.5 text-[11px] text-slate-300">
              <span className="font-semibold text-sky-300">Совет: </span>
              {mod.tipText}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C1A]/85 p-3 backdrop-blur-xs">
      <div className="obs-chrome-nav flex max-h-[92vh] w-full max-w-[430px] flex-col overflow-hidden rounded-2xl border border-[#E2EEFF]/20 shadow-2xl">
        {/* Top Accent Header */}
        <div
          className="relative border-b border-[#E2EEFF]/14 px-3.5 py-3"
          style={{
            backgroundImage: isExtreme
              ? 'linear-gradient(135deg, rgba(244,63,94,0.22) 0%, rgba(139,92,246,0.18) 52%, rgba(15,25,48,0.92) 100%)'
              : 'linear-gradient(135deg, rgba(247,215,116,0.18) 0%, rgba(56,189,248,0.14) 52%, rgba(15,25,48,0.92) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[#F7D774]">
                  <Zap className="h-3.5 w-3.5" />
                  РАЗЛОМ ДНЯ
                </span>
                <span
                  className={`rounded border px-1.5 py-px text-[11px] font-bold ${
                    isExtreme
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-[#F7D774]/55 bg-[#F7D774]/18 text-[#FCEAA8]'
                  }`}
                >
                  {isExtreme ? 'Экстремальный · +15%' : 'Сложный'}
                </span>
              </div>
              <h2 className="font-display mt-1 text-base font-bold text-[#F4F8FF] leading-snug">
                {data.title}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 font-mono-num text-[11px] text-[#CBD9F2] whitespace-nowrap">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                <span>Сброс через {countdown}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              aria-label="Закрыть брифинг Разлома дня"
              className="obs-btn-secondary !min-h-[40px] flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-2.5 overflow-y-auto custom-scroll p-3.5">
          {/* Guaranteed Rewards + Streak ABOVE the fold (right below header!) */}
          <div className="obs-card rounded-xl p-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-slate-100">Награда за победу</span>
              {streakStatus.completedToday ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Получено сегодня
                </span>
              ) : (
                <span className="font-mono-num font-semibold text-amber-300 whitespace-nowrap">
                  Серия {streakStatus.streakOnWinToday} дн. · {streakProgressLabel}
                </span>
              )}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5 tabular-nums">
              <div className="rounded-lg border border-sky-400/35 bg-sky-950/30 px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-sky-300">
                  <ResourceIcon type="diamonds" size={14} />+{data.rewards.diamonds}
                </div>
                <div className="text-[11px] text-slate-300">Алмазы</div>
              </div>
              <div className="rounded-lg border border-cyan-400/30 bg-cyan-950/25 px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-cyan-300">
                  <ResourceIcon type="crystals" size={14} />+{data.rewards.crystals}
                </div>
                <div className="text-[11px] text-slate-300">Кристаллы</div>
              </div>
              <div className="rounded-lg border border-rose-400/30 bg-rose-950/25 px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 font-mono-num text-sm font-bold text-rose-300">
                  <ResourceIcon type="swarmCores" size={14} />+{data.rewards.swarmCores}
                </div>
                <div className="text-[11px] text-slate-300">Ядра Роя</div>
              </div>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                Бонус серии: <strong className="text-emerald-300">+{data.rewards.streakResourceBonusPct}%</strong>
                {data.rewards.streakDiamondBonus > 0 && (
                  <strong className="ml-1 inline-flex items-center gap-0.5 text-sky-300 tabular-nums">
                    · +{data.rewards.streakDiamondBonus}
                    <ResourceIcon type="diamonds" size={11} />
                  </strong>
                )}
              </span>
              <span className="font-mono-num text-slate-400 whitespace-nowrap">
                Под мощь {data.scaling.squadPower.toLocaleString('ru-RU')} · {mission.laneCount}л ·{' '}
                {data.primaryId === 'commander_hunt' ? '3 босса' : `${mission.waves.length} волн`}
              </span>
            </div>
          </div>

          {/* Active Daily Modifiers */}
          <div className="space-y-2">
            {renderModifierCard(getPrimaryModifierDef(data.primaryId), 'Основное правило дня')}
            {renderModifierCard(getTacticalModifierDef(data.tacticalId), 'Тактический модификатор')}
          </div>

          {/* Current Loadout Preview */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/75 px-3 py-2 text-[11px] text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Ваше снаряжение:</span>
              <span className="font-semibold" style={{ color: weapon.projectileColor }}>
                {weapon.name}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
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
        <div
          className="border-t border-[#E2EEFF]/14 bg-[#0A1328]/90 px-4 pt-3"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          {streakStatus.completedToday && !adminMode ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              className="obs-btn-secondary w-full rounded-xl py-3 text-sm font-semibold"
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
                className="obs-btn-secondary rounded-xl px-4 py-3 text-xs font-semibold"
              >
                Назад
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onLaunchDailyRift(mission);
                }}
                className="obs-btn-gold flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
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
