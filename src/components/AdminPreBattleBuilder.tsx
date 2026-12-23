import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Sliders, Wrench } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { META_UPGRADES, SKILLS_CATALOG, WEAPONS } from '../data/campaign';
import { BASE_DEFENSE_ULTS } from '../data/baseDefenseUlts';
import { isDiamondWeaponId } from '../data/diamondWeaponUpgrades';
import { GARRISON_MAX_LEVEL, TECH_PROTOCOLS } from '../data/resourceSinks';
import {
  AdminBattleBuildConfig,
  AdminMetaPresetId,
  AdminTimeScale,
  getMetaPresetValues,
} from '../state/adminSandbox';
import { BaseDefenseUltId, PlayerProgress, SkillId, WeaponId } from '../types/game';

export type AdminPreBattleMode =
  | 'campaign'
  | 'base_defense'
  | 'reflex'
  | 'endless'
  | 'deep_raid'
  | 'daily_rift';

interface AdminPreBattleBuilderProps {
  mode: AdminPreBattleMode;
  progress?: PlayerProgress;
  build: AdminBattleBuildConfig;
  onChange: (next: AdminBattleBuildConfig) => void;
  onApplyToProfile?: (build: AdminBattleBuildConfig) => void;
}

const PRESET_BUTTONS: Array<{ id: AdminMetaPresetId; label: string }> = [
  { id: 'reset', label: 'Ур.0' },
  { id: 'act1', label: 'Акт 1' },
  { id: 'act4', label: 'Акт 4' },
  { id: 'act7', label: 'Акт 7' },
  { id: 'max', label: 'МАКС' },
];

const SPEED_OPTIONS: AdminTimeScale[] = [0.5, 1, 2, 4];

/**
 * Сворачиваемый предбоевой конструктор билда «🛠 Админ-настройка боя».
 * Позволяет переопределять характеристики, оружие, 3 навыка (Ур. 1–5), Ульту Обороны,
 * стартовое золото, скорость и Бессмертие либо только на этот бой (Override),
 * либо с записью в профиль.
 */
export const AdminPreBattleBuilder: React.FC<AdminPreBattleBuilderProps> = ({
  mode,
  build,
  onChange,
  onApplyToProfile,
}) => {
  const [open, setOpen] = useState(false);
  const [showDetailedMeta, setShowDetailedMeta] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const isDiamondWep = isDiamondWeaponId(build.selectedWeapon);
  const isReflex = mode === 'reflex';
  const isBaseDefense = mode === 'base_defense';

  const patch = (partial: Partial<AdminBattleBuildConfig>) => {
    onChange({ ...build, enabled: true, ...partial });
  };

  const applyPreset = (presetId: AdminMetaPresetId) => {
    soundEngine.uiClick();
    const vals = getMetaPresetValues(presetId);
    onChange({
      ...build,
      enabled: true,
      metaUpgrades: vals.metaUpgrades,
      garrison: vals.garrison,
      techProtocols: vals.techProtocols,
    });
  };

  const updateSlotSkill = (slotIdx: 0 | 1 | 2, skillId: SkillId) => {
    const nextSlots: [SkillId, SkillId, SkillId] = [...build.equippedSkills] as [
      SkillId,
      SkillId,
      SkillId,
    ];
    nextSlots[slotIdx] = skillId;
    const nextLevels = { ...build.skillLevels };
    if (!nextLevels[skillId]) nextLevels[skillId] = 1;
    patch({ equippedSkills: nextSlots, skillLevels: nextLevels });
  };

  const updateSlotSkillLevel = (skillId: SkillId, level: number) => {
    const clamped = Math.max(1, Math.min(5, Math.floor(level)));
    patch({
      skillLevels: {
        ...build.skillLevels,
        [skillId]: clamped,
      },
    });
  };

  return (
    <div className="rounded-xl border border-fuchsia-400/45 bg-fuchsia-950/25 text-left">
      <button
        type="button"
        onClick={() => {
          soundEngine.uiClick();
          setOpen((v) => !v);
        }}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-bold text-fuchsia-200">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
          <span className="truncate">Админ-настройка боя (Билд)</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {build.enabled && (
            <span className="rounded bg-fuchsia-500/30 px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold text-fuchsia-100">
              {build.applyMode === 'override' ? 'Override' : 'Профиль'}
            </span>
          )}
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-fuchsia-300" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-fuchsia-300" />
          )}
        </span>
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-fuchsia-400/25 px-3 py-2.5 text-[11px]">
          {/* Включение и режим применения */}
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <input
                type="checkbox"
                checked={build.enabled}
                onChange={(e) => onChange({ ...build, enabled: e.target.checked })}
                className="h-4 w-4 accent-fuchsia-400"
              />
              <span>Использовать кастом-билд</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                patch({ applyMode: 'override' });
              }}
              className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
                build.applyMode === 'override'
                  ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                  : 'border-slate-700 bg-slate-900/70 text-slate-400'
              }`}
            >
              Только на этот бой
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                const next: AdminBattleBuildConfig = {
                  ...build,
                  enabled: true,
                  applyMode: 'profile',
                };
                onChange(next);
                if (onApplyToProfile) {
                  onApplyToProfile(next);
                  setAppliedNotice(true);
                  window.setTimeout(() => setAppliedNotice(false), 1800);
                }
              }}
              className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
                build.applyMode === 'profile'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                  : 'border-slate-700 bg-slate-900/70 text-slate-400'
              }`}
            >
              {appliedNotice ? 'Применено ✓' : 'Применить к профилю'}
            </button>
          </div>

          {/* 1. Прокачка персонажа (не актуальна для Полигона Реакции, но доступна для остальных) */}
          {!isReflex && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">Пресет мета-прокачки</span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setShowDetailedMeta((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-fuchsia-300"
                >
                  <Sliders className="h-3 w-3" />
                  <span>{showDetailedMeta ? 'Скрыть детали' : 'Точные уровни'}</span>
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {PRESET_BUTTONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="rounded-md border border-slate-700 bg-slate-900 py-1 font-mono-num text-[10px] font-bold text-slate-200 hover:border-fuchsia-400 active:scale-95"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {showDetailedMeta && (
                <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2">
                  {META_UPGRADES.map((u) => (
                    <div key={u.key} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10.5px] text-slate-300">{u.name}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="range"
                          min={0}
                          max={u.maxLevel}
                          value={build.metaUpgrades[u.key]}
                          onChange={(e) =>
                            patch({
                              metaUpgrades: {
                                ...build.metaUpgrades,
                                [u.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-20 accent-fuchsia-400"
                        />
                        <input
                          type="number"
                          min={0}
                          max={u.maxLevel}
                          value={build.metaUpgrades[u.key]}
                          onChange={(e) =>
                            patch({
                              metaUpgrades: {
                                ...build.metaUpgrades,
                                [u.key]: Math.max(0, Math.min(u.maxLevel, Number(e.target.value) || 0)),
                              },
                            })
                          }
                          className="w-11 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-mono-num text-[10.5px] text-white"
                        />
                      </div>
                    </div>
                  ))}

                  <div className="pt-1 text-[10px] font-bold text-cyan-300">Гарнизон (0–{GARRISON_MAX_LEVEL})</div>
                  {(
                    [
                      ['firepowerLevel', 'Огневая мощь'],
                      ['armorLevel', 'Укрепление брони'],
                      ['tacticalAiLevel', 'Тактический ИИ'],
                      ['nanoArmorLevel', 'Нано-броня'],
                    ] as const
                  ).map(([k, label]) => (
                    <div key={k} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10.5px] text-slate-300">{label}</span>
                      <input
                        type="number"
                        min={0}
                        max={GARRISON_MAX_LEVEL}
                        value={build.garrison[k]}
                        onChange={(e) =>
                          patch({
                            garrison: {
                              ...build.garrison,
                              [k]: Math.max(
                                0,
                                Math.min(GARRISON_MAX_LEVEL, Number(e.target.value) || 0)
                              ),
                            },
                          })
                        }
                        className="w-12 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-mono-num text-[10.5px] text-white"
                      />
                    </div>
                  ))}

                  <div className="pt-1 text-[10px] font-bold text-violet-300">Техно- и Нано-протоколы</div>
                  <div className="max-h-32 space-y-1 overflow-y-auto custom-scroll pr-1">
                    {TECH_PROTOCOLS.map((tp) => (
                      <div key={tp.id} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] text-slate-300">{tp.title}</span>
                        <input
                          type="number"
                          min={0}
                          max={tp.maxLevel}
                          value={build.techProtocols[tp.id] ?? 0}
                          onChange={(e) =>
                            patch({
                              techProtocols: {
                                ...build.techProtocols,
                                [tp.id]: Math.max(
                                  0,
                                  Math.min(tp.maxLevel, Number(e.target.value) || 0)
                                ),
                              },
                            })
                          }
                          className="w-11 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-mono-num text-[10px] text-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Оружие (все пушки игры + ур. 1–5 для алмазных) */}
          {!isReflex && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2">
              <div className="font-semibold text-slate-200">Оружие (все {WEAPONS.length} пушек)</div>
              <select
                value={build.selectedWeapon}
                onChange={(e) => patch({ selectedWeapon: e.target.value as WeaponId })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
              >
                {WEAPONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.unlockSource === 'diamond_shop' ? '💎 ' : w.isExotic ? '✦ ' : ''}
                    {w.name}
                  </option>
                ))}
              </select>

              {isDiamondWep && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10.5px] text-sky-300">Уровень алмазной пушки:</span>
                  <div className="flex gap-1">
                    {([1, 2, 3, 4, 5] as const).map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => patch({ diamondWeaponLevel: lv })}
                        className={`h-6 w-6 rounded font-mono-num text-[10.5px] font-bold ${
                          build.diamondWeaponLevel === lv
                            ? 'bg-sky-400 text-slate-950'
                            : 'border border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. 3 слота активных навыков + точный уровень 1–5 */}
          {!isReflex && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2">
              <div className="font-semibold text-slate-200">3 слота навыков и уровни (1–5)</div>
              {([0, 1, 2] as const).map((slotIdx) => {
                const sid = build.equippedSkills[slotIdx];
                const lv = Math.max(1, Math.min(5, build.skillLevels[sid] ?? 1));
                return (
                  <div key={slotIdx} className="flex items-center gap-1.5">
                    <span className="w-5 shrink-0 font-mono-num text-[10px] font-bold text-slate-400">
                      С{slotIdx + 1}
                    </span>
                    <select
                      value={sid}
                      onChange={(e) => updateSlotSkill(slotIdx, e.target.value as SkillId)}
                      className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10.5px] text-slate-100"
                    >
                      {SKILLS_CATALOG.map((sk) => (
                        <option key={sk.id} value={sk.id}>
                          [Т{sk.tier}] {sk.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex shrink-0 gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => updateSlotSkillLevel(sid, n)}
                          className={`h-6 w-5 rounded font-mono-num text-[10px] font-bold ${
                            lv === n
                              ? 'bg-teal-400 text-slate-950'
                              : 'border border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. Настройки Обороны базы: Ульта, Ур. Лаборатории Ульт (1–15), Ур. турелей */}
          {isBaseDefense && (
            <div className="space-y-1.5 rounded-lg border border-purple-500/35 bg-purple-950/20 p-2">
              <div className="font-semibold text-purple-200">Оборона базы: Ульта и турели</div>
              <select
                value={build.baseDefenseUltId}
                onChange={(e) => patch({ baseDefenseUltId: e.target.value as BaseDefenseUltId })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
              >
                {BASE_DEFENSE_ULTS.map((u, idx) => (
                  <option key={u.id} value={u.id}>
                    {idx + 1}. {u.name} (Сила {u.powerIndexPct}%)
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-300">Лаборатория Ульт (1–15):</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={1}
                    max={15}
                    value={build.ultLabLevel}
                    onChange={(e) => patch({ ultLabLevel: Number(e.target.value) })}
                    className="w-20 accent-purple-400"
                  />
                  <span className="w-7 text-right font-mono-num font-bold text-purple-200">
                    {build.ultLabLevel}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-300">Ур. турелей/героев (опц.):</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => patch({ turretLevelOverride: null })}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      build.turretLevelOverride === null
                        ? 'bg-teal-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    База
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    placeholder="1-15"
                    value={build.turretLevelOverride ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) {
                        patch({ turretLevelOverride: null });
                      } else {
                        patch({
                          turretLevelOverride: Math.max(1, Math.min(15, Number(raw) || 1)),
                        });
                      }
                    }}
                    className="w-12 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-mono-num text-[10.5px] text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5. Стартовые боевые опции: Золото, Скорость, Бессмертие */}
          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/75 p-2">
            <div className="font-semibold text-slate-200">Стартовые боевые опции</div>

            {!isReflex && !isBaseDefense && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-amber-200">Стартовое золото (+):</span>
                <div className="flex items-center gap-1">
                  {[0, 2000, 10000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch({ startingGold: val })}
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                        build.startingGold === val
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {val === 0 ? '0' : `+${val / 1000}K`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={999999}
                    value={build.startingGold}
                    onChange={(e) =>
                      patch({ startingGold: Math.max(0, Math.floor(Number(e.target.value) || 0)) })
                    }
                    className="w-14 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-center font-mono-num text-[10.5px] text-amber-200"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-slate-300">Скорость старта:</span>
              <div className="flex gap-1">
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => patch({ startingSpeed: sp })}
                    className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                      build.startingSpeed === sp
                        ? 'bg-cyan-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    ×{sp}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                patch({ startGodMode: !build.startGodMode });
              }}
              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                build.startGodMode
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Бессмертие (God Mode) со старта</span>
              </span>
              <span className="font-mono-num text-[10px] font-bold">
                {build.startGodMode ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
