import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  Navigation,
  Radar,
  Shield,
  Sparkles,
  Swords,
  Target,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { HERO_SYNERGIES, getGridStructureById } from '../data/baseGridConfig';
import { BD_CELL } from '../game/BaseDefenseEngine';
import { drawCitadelHeroUnit } from '../render/baseBuildingsRenderer';
import { BaseGridItem, GridStructureId, PlayerProgress } from '../types/game';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';

type HeroKind = 'titan' | 'valkyrie' | 'nova';
type HeroFilter = 'all' | HeroKind;
type LevelMode = 'current' | 1 | 5 | 10;
type SpecOverride = 'auto' | 'none' | 'a' | 'b';

interface RadiusRingDef {
  id: string;
  label: string;
  cells: number;
  px: number;
  color: string;
  dashed?: boolean;
  note: string;
}

interface BehaviorStep {
  title: string;
  detail: string;
}

interface HeroCodexSpec {
  kind: HeroKind;
  structureId: GridStructureId;
  hitboxPx: number;
  moveSpeedPx: number;
  critChanceBase: number;
  critMult: number;
  projectileSpeedPx?: number;
  splashCells?: number;
  splashPx?: number;
  behaviorSteps: BehaviorStep[];
}

const HERO_CODEX_SPECS: HeroCodexSpec[] = [
  {
    kind: 'titan',
    structureId: 'hero_post_titan',
    hitboxPx: 10.5,
    moveSpeedPx: 54,
    critChanceBase: 0.14,
    critMult: 1.55,
    splashCells: Number((22 / BD_CELL).toFixed(2)),
    splashPx: 22,
    behaviorSteps: [
      {
        title: '1. Умный авто-ИИ и движение',
        detail:
          'Высший приоритет — ручной приказ игрока (скорость 54 пикс/с). Без приказа и фокуса Титан сам выдвигается навстречу тяжёлым угрозам (Джаггернауты, Сапёры, Боссы) в радиусе 7.3 кл. (175 px) и перехватывает их на подходе.',
      },
      {
        title: '2. Выбор цели для атаки',
        detail:
          'Сначала бьёт фокус-цель (если она в радиусе 2.3 кл. + радиус врага + 4 px). Иначе выбирает ближайшего врага в зоне атаки и задевает соседей в радиусе 22 px на 45% урона.',
      },
      {
        title: '3. Перехват агро (Таунт 3.08 кл.)',
        detail:
          'Живой Титан притягивает врагов в радиусе 74 px (3.08 кл.): они сходят с маршрута к Командному Центру и идут к Титану. В ближнем бою враги получают приоритет -50 px в пользу Титана, прикрывая турели и союзников.',
      },
      {
        title: '4. Перки уровней и возвращение в строй',
        detail:
          'На Ур.3 (+15% ОЗ/щита), Ур.6 (отражение 20% урона) и Ур.10 (-20% КД навыка и замедление на 25%) Титан раскрывает полную стойкость. При 0 ОЗ восстанавливается на Посту за 15.0 с.',
      },
    ],
  },
  {
    kind: 'valkyrie',
    structureId: 'hero_post_valkyrie',
    hitboxPx: 9.5,
    moveSpeedPx: 62,
    critChanceBase: 0.24,
    critMult: 1.75,
    projectileSpeedPx: 440,
    behaviorSteps: [
      {
        title: '1. Авто-кайт и позиционирование',
        detail:
          'Самый быстрый герой (62 пикс/с = 2.58 кл/с). Без ручного приказа Валькирия автоматически отступает от подошедшего ближе 2.3 кл. (55 px) врага, сохраняя безопасную дистанцию снайпера.',
      },
      {
        title: '2. Охота на элиту (формула скоринга)',
        detail:
          'При отсутствии фокус-цели оценивает всех врагов в 7.2 кл. по формуле: Бонус_элиты + ОЗ + Щит − 0.15 × дистанция. Босс получает +5000, Джаггернаут +2400, поэтому Валькирия всегда вырезает опаснейшие цели первыми.',
      },
      {
        title: '3. Прицельный залп и пробитие (Ур.6+)',
        detail:
          'Мгновенно выпускает 3 бронебойных луча по 1.55× урона (на Ур.6 выстрелы пробивают до 2 целей насквозь, а на Ур.10 добавляется шанс 25% критического крио-взрыва).',
      },
      {
        title: '4. Потеря и возвращение в строй',
        detail:
          'При 0 ОЗ выбывает на 15.0 с и возвращается к Штабу Снайпера со 100% ОЗ. Держите её за Энергостенами и рядом с Новой/Титаном для синергий.',
      },
    ],
  },
  {
    kind: 'nova',
    structureId: 'hero_post_nova',
    hitboxPx: 9.8,
    moveSpeedPx: 58,
    critChanceBase: 0.12,
    critMult: 1.5,
    splashCells: Number((34 / BD_CELL).toFixed(2)),
    splashPx: 34,
    behaviorSteps: [
      {
        title: '1. Авто-сопровождение и поддержка',
        detail:
          'Передвигается со скоростью 58 пикс/с (2.42 кл/с). В авто-режиме сама перелетает к самой повреждённой турели/зданию или раненому Титану (<85% ОЗ), чтобы держать их в ауре ремонта 3.0 кл. (72 px).',
      },
      {
        title: '2. Стазис-импульсы по площади',
        detail:
          'Бьёт фокус-цель или ближайшего врага в 4.5 кл. Взрыв радиусом 34 px (1.42 кл.) наносит 100% урона всем задетым врагам и замедляет их скорость на 50% на 2.0 с (2.8 с со спец. A «Крио-матрица»).',
      },
      {
        title: '3. Пассивный ремонт и Поле восстановления',
        detail:
          'Вне навыка каждые 1.25 с чинит 1 повреждённое здание в 3.0 кл. (на Ур.3 ремонт и аура ускоряются, на Ур.6 в Поле снимается стазис-перегрузка, на Ур.10 аура ускоряет турели на +45%).',
      },
      {
        title: '4. Потеря и возвращение в строй',
        detail:
          'При 0 ОЗ восстанавливается на Доке Техноманта за 15.0 с со 100% ОЗ.',
      },
    ],
  },
];

const HeroUnitCanvasPreview: React.FC<{
  kind: HeroKind;
  accent: string;
  size?: number;
}> = ({ kind, accent, size = 56 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Subtle tactical grid reticle inside preview box
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(size / 2, 5);
      ctx.lineTo(size / 2, size - 5);
      ctx.moveTo(5, size / 2);
      ctx.lineTo(size - 5, size / 2);
      ctx.stroke();

      ctx.strokeStyle = `${accent}44`;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
      ctx.stroke();

      drawCitadelHeroUnit(ctx, {
        kind,
        x: size / 2,
        y: size / 2 + 2,
        r: kind === 'titan' ? 11.5 : 10.5,
        angle: -Math.PI / 2 + Math.sin(t * 1.4) * 0.35,
        time: t,
        shieldHp: kind === 'titan' ? 1 : 0,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [kind, accent, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-xl border border-slate-800 bg-[#080D1A]"
    />
  );
};

const HeroRadiusDiagramSvg: React.FC<{
  accent: string;
  rings: RadiusRingDef[];
}> = ({ accent, rings }) => {
  const maxCells = Math.max(4, ...rings.map((r) => r.cells));
  const vb = 160;
  const center = vb / 2;
  const maxR = 64;
  const pxPerCell = maxR / maxCells;

  // Sort outermost first so inner concentric rings stay sharp on top
  const sorted = [...rings].sort((a, b) => b.cells - a.cells);
  const gridStepCells = maxCells > 6 ? 2 : 1;

  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-800/90 bg-[#080D1A] p-2.5">
      <svg viewBox={`0 0 ${vb} ${vb}`} className="h-[146px] w-[146px] shrink-0">
        {/* Background cell grid */}
        {Array.from({ length: Math.floor(maxCells / gridStepCells) * 2 + 1 }).map((_, idx) => {
          const offset = (idx - Math.floor(maxCells / gridStepCells)) * gridStepCells * pxPerCell;
          const pos = center + offset;
          if (pos < 8 || pos > vb - 8) return null;
          return (
            <g key={idx}>
              <line x1={8} y1={pos} x2={vb - 8} y2={pos} stroke="#1E293B" strokeWidth="0.6" />
              <line x1={pos} y1={8} x2={pos} y2={vb - 8} stroke="#1E293B" strokeWidth="0.6" />
            </g>
          );
        })}

        {/* Concentric range rings */}
        {sorted.map((ring) => {
          const r = Math.max(4, ring.cells * pxPerCell);
          return (
            <g key={ring.id}>
              <circle
                cx={center}
                cy={center}
                r={r}
                fill={ring.color}
                fillOpacity={0.07}
                stroke={ring.color}
                strokeWidth="1.35"
                strokeDasharray={ring.dashed ? '4 3' : undefined}
              />
            </g>
          );
        })}

        {/* Axis line + labels */}
        <line
          x1={center}
          y1={center}
          x2={center + maxR + 4}
          y2={center}
          stroke="#475569"
          strokeWidth="0.8"
          strokeDasharray="2 2"
        />

        {/* Hero core at center */}
        <circle cx={center} cy={center} r={4.5} fill={accent} stroke="#080D1A" strokeWidth="1.2" />
      </svg>
      <div className="mt-1 font-mono-num text-[10px] text-slate-500">
        Масштаб схемы: 1 кл. = {BD_CELL} px
      </div>
    </div>
  );
};

interface TacticalCodexViewProps {
  progress: PlayerProgress;
}

export const TacticalCodexView: React.FC<TacticalCodexViewProps> = ({ progress }) => {
  const [heroFilter, setHeroFilter] = useState<HeroFilter>('all');
  const [levelMode, setLevelMode] = useState<LevelMode>('current');
  const [specOverride, setSpecOverride] = useState<SpecOverride>('auto');
  const [overdriveOn, setOverdriveOn] = useState(false);

  const builtPostsByDefId = useMemo(() => {
    const map = new Map<GridStructureId, BaseGridItem>();
    for (const item of progress.base?.gridItems || []) {
      if (
        item.defId === 'hero_post_titan' ||
        item.defId === 'hero_post_valkyrie' ||
        item.defId === 'hero_post_nova'
      ) {
        const prev = map.get(item.defId);
        if (!prev || item.level > prev.level) {
          map.set(item.defId, item);
        }
      }
    }
    return map;
  }, [progress.base?.gridItems]);

  const bastionLv = progress.metaUpgrades?.bastionHp || 0;
  const attackLv = progress.metaUpgrades?.attack || 0;
  const bastionMult = 1 + bastionLv * 0.05;
  const attackMult = 1 + attackLv * 0.06;

  const computedHeroes = useMemo(() => {
    return HERO_CODEX_SPECS.map((spec) => {
      const def = getGridStructureById(spec.structureId);
      const info = def.heroInfo!;
      const builtItem = builtPostsByDefId.get(spec.structureId) || null;
      const effectiveLevel =
        levelMode === 'current' ? Math.max(1, builtItem?.level || 1) : levelMode;
      const effectiveSpec: 'a' | 'b' | undefined =
        specOverride === 'auto'
          ? effectiveLevel >= 5
            ? builtItem?.specId
            : undefined
          : specOverride === 'none'
            ? undefined
            : specOverride;

      const applyMeta = levelMode === 'current';
      const hpMetaFactor = applyMeta ? bastionMult : 1;
      const atkMetaFactor = applyMeta ? attackMult : 1;

      const rawHp =
        (info.hpBase + (effectiveLevel - 1) * info.hpPerLevel) * hpMetaFactor;
      const maxHp = Math.round(
        spec.kind === 'titan' && effectiveSpec === 'a' ? rawHp * 1.45 : rawHp
      );

      const dmgScale = 1 + (effectiveLevel - 1) * 0.25;
      const baseDamage = Math.round(info.attackDamage * dmgScale * atkMetaFactor);

      const baseRate =
        info.attackRate * (spec.kind === 'valkyrie' && effectiveSpec === 'b' ? 1.2 : 1.0);
      const effectiveRate = baseRate * (overdriveOn ? 1.45 : 1.0);

      const critChance =
        spec.critChanceBase +
        (spec.kind === 'valkyrie' && effectiveSpec === 'b' ? 0.15 : 0);
      const avgCritMult = 1 + critChance * (spec.critMult - 1);
      const avgDps = Math.round(baseDamage * effectiveRate * avgCritMult);

      // Skill calculations matching BaseDefenseEngine.ts exact formulas
      let skillDetails: {
        name: string;
        cooldownSec: number;
        metrics: { label: string; value: string }[];
      };

      const rings: RadiusRingDef[] = [
        {
          id: 'attack',
          label: 'Дальность атаки',
          cells: info.attackRange,
          px: Math.round(info.attackRange * BD_CELL),
          color: def.accent,
          note:
            spec.kind === 'titan'
              ? 'Ближний плазменный удар'
              : spec.kind === 'valkyrie'
                ? 'Дальнобойный рельсовый выстрел'
                : 'Замедляющий стазис-разряд',
        },
      ];

      if (spec.kind === 'titan') {
        const shield = Math.round(
          (300 + effectiveLevel * 80) * (effectiveSpec === 'a' ? 1.45 : 1)
        );
        const shockRadiusPx =
          effectiveSpec === 'b' ? Math.round(68 * 1.35) : 68;
        const shockDmg = Math.round(
          (95 + effectiveLevel * 28) * (effectiveSpec === 'b' ? 1.35 : 1)
        );

        rings.push(
          {
            id: 'cleave',
            label: 'Сплеш основной атаки',
            cells: Number((22 / BD_CELL).toFixed(2)),
            px: 22,
            color: '#FDE047',
            note: '45% урона соседним врагам вокруг цели',
          },
          {
            id: 'taunt',
            label: 'Аура перехвата (Таунт)',
            cells: Number((74 / BD_CELL).toFixed(2)),
            px: 74,
            color: '#38BDF8',
            dashed: true,
            note: 'Отвлекает врагов от Цитадели на Титана',
          },
          {
            id: 'skill',
            label: 'Радиус «Ударной волны»',
            cells: Number((shockRadiusPx / BD_CELL).toFixed(2)),
            px: shockRadiusPx,
            color: '#FB923C',
            note: 'Мгновенное оглушение (2.2с / 1.2с босс)',
          }
        );

        skillDetails = {
          name: info.skillName,
          cooldownSec: info.skillCooldown,
          metrics: [
            { label: 'Энергощит', value: `${shield} ед.` },
            { label: 'Урон волны', value: `${shockDmg} ед.` },
            { label: 'Оглушение', value: '2.2с (1.2с босс)' },
          ],
        };
      } else if (spec.kind === 'valkyrie') {
        const searchPx = Math.round(Math.max(info.attackRange * BD_CELL * 1.35, 220));
        const salvoShotDmg = Math.round(baseDamage * 1.55);
        const salvoBossDmg = Math.round(
          salvoShotDmg * (effectiveSpec === 'a' ? 1.4 : 1.0)
        );

        rings.push({
          id: 'salvo_search',
          label: 'Поиск «Прицельного залпа»',
          cells: Number((searchPx / BD_CELL).toFixed(2)),
          px: searchPx,
          color: '#38BDF8',
          dashed: true,
          note: 'Иначе выбирает цель по всей карте',
        });

        skillDetails = {
          name: info.skillName,
          cooldownSec: info.skillCooldown,
          metrics: [
            { label: 'Залп (3 луча)', value: `3 × ${salvoShotDmg}` },
            {
              label: 'По Боссу/Джаг.',
              value:
                effectiveSpec === 'a'
                  ? `3 × ${salvoBossDmg} (+40%)`
                  : `3 × ${salvoShotDmg}`,
            },
            { label: 'Сброс без целей', value: 'КД → 0с' },
          ],
        };
      } else {
        const healMult = (effectiveSpec === 'b' ? 1.45 : 1.0) * 0.95;
        const passiveRepair = Math.round((16 + effectiveLevel * 5) * healMult);
        const activeBuildingTick = Math.round((14 + effectiveLevel * 5) * healMult * 0.5);
        const activeHeroTotal = Math.round((18 + effectiveLevel * 6) * healMult * 0.5) * 8;
        const slowSec = effectiveSpec === 'a' ? 2.8 : 2.0;

        rings.push(
          {
            id: 'stasis_splash',
            label: 'Сплеш «Стазис-импульса»',
            cells: Number((34 / BD_CELL).toFixed(2)),
            px: 34,
            color: '#60A5FA',
            note: `-50% скорости врагам на ${slowSec.toFixed(1)}с`,
          },
          {
            id: 'aura',
            label: 'Аура ремонта и Поля',
            cells: Number((72 / BD_CELL).toFixed(2)),
            px: 72,
            color: '#34D399',
            dashed: true,
            note: 'Пассивный ремонт + Поле + разгон турелей +30%',
          }
        );

        skillDetails = {
          name: info.skillName,
          cooldownSec: info.skillCooldown,
          metrics: [
            { label: 'Пассив (1.25с)', value: `+${passiveRepair} ОЗ зданию` },
            { label: 'Поле (4с, здания)', value: `8×(+1.9% ОЗ + ${activeBuildingTick})` },
            { label: 'Поле (герои/турели)', value: `+${activeHeroTotal} ОЗ · +30% темп` },
          ],
        };
      }

      return {
        spec,
        def,
        info,
        builtItem,
        effectiveLevel,
        effectiveSpec,
        applyMeta,
        maxHp,
        baseDamage,
        effectiveRate,
        critChance,
        avgDps,
        rings,
        skillDetails,
      };
    });
  }, [
    builtPostsByDefId,
    levelMode,
    specOverride,
    overdriveOn,
    bastionMult,
    attackMult,
  ]);

  const visibleHeroes = computedHeroes.filter(
    (h) => heroFilter === 'all' || h.spec.kind === heroFilter
  );

  return (
    <div className="space-y-4">
      {/* Codex Header */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Тактический справочник
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Характеристики, радиусы атак и алгоритмы ИИ героев в режиме «Оборона Цитадели»
            </p>
          </div>
          <span className="shrink-0 font-mono-num text-[10.5px] font-semibold text-teal-300">
            1 кл. = {BD_CELL} px
          </span>
        </div>

        {/* Hero Filter Switcher */}
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
          {[
            { id: 'all' as HeroFilter, label: 'Все (3)' },
            { id: 'titan' as HeroFilter, label: 'Титан' },
            { id: 'valkyrie' as HeroFilter, label: 'Валькирия' },
            { id: 'nova' as HeroFilter, label: 'Нова' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setHeroFilter(tab.id);
              }}
              className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                heroFilter === tab.id
                  ? 'bg-slate-800 text-teal-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Level & Specialization Simulation Controls */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <div className="flex items-center gap-1">
            <span className="mr-1 text-[10.5px] text-slate-400">Уровень:</span>
            {(
              [
                { id: 'current', label: 'База' },
                { id: 1, label: '1' },
                { id: 5, label: '5' },
                { id: 10, label: '10' },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setLevelMode(opt.id);
                }}
                className={`rounded-md border px-2 py-1 font-mono-num text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  levelMode === opt.id
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-300'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="mr-0.5 text-[10.5px] text-slate-400">Спец:</span>
            {(
              [
                { id: 'auto', label: 'Авто' },
                { id: 'none', label: 'Нет' },
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setSpecOverride(opt.id);
                }}
                className={`rounded-md border px-2 py-1 font-mono-num text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  specOverride === opt.id
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                setOverdriveOn((v) => !v);
              }}
              className={`ml-1 flex items-center gap-1 rounded-md border px-2 py-1 font-mono-num text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                overdriveOn
                  ? 'border-yellow-400/70 bg-yellow-400/15 text-yellow-300'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
              title="Симуляция Форсажа Цитадели (+45% к скорости атаки героев)"
            >
              <Flame className="h-3 w-3" />
              <span>Форсаж</span>
            </button>
          </div>
        </div>

        <div className="mt-2 text-[10.5px] leading-snug text-slate-500">
          {levelMode === 'current'
            ? `Режим «База» учитывает уровни ваших постов и модули Ядра (+${bastionLv * 5}% ОЗ) и Атаки (+${attackLv * 6}% урона).`
            : `Чистые базовые характеристики для поста ${levelMode} ур. без мета-модулей.`}
        </div>
      </div>

      {/* Quick Side-by-Side Matrix when viewing all 3 */}
      {heroFilter === 'all' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/55 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Swords className="h-3.5 w-3.5 text-teal-300" />
            <span>Сравнительная сводка героев</span>
          </div>
          <HorizontalScrollStrip>
            <table className="w-full text-left font-mono-num text-[11px]">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400">
                  <th className="pb-1.5 pr-2 font-medium">Герой</th>
                  <th className="pb-1.5 px-1.5 font-medium">ОЗ</th>
                  <th className="pb-1.5 px-1.5 font-medium">ДПС</th>
                  <th className="pb-1.5 px-1.5 font-medium">Дальн.</th>
                  <th className="pb-1.5 px-1.5 font-medium">Ход</th>
                  <th className="pb-1.5 pl-1.5 text-right font-medium">КД</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {computedHeroes.map((h) => (
                  <tr
                    key={h.spec.kind}
                    onClick={() => {
                      soundEngine.uiClick();
                      setHeroFilter(h.spec.kind);
                    }}
                    className="cursor-pointer transition-colors hover:bg-slate-800/40"
                  >
                    <td className="py-2 pr-2 font-sans font-semibold" style={{ color: h.def.accent }}>
                      {h.info.heroName}
                    </td>
                    <td className="px-1.5 py-2 text-slate-200">{h.maxHp}</td>
                    <td className="px-1.5 py-2 text-slate-200">{h.avgDps}</td>
                    <td className="px-1.5 py-2 text-slate-200">{h.info.attackRange} кл.</td>
                    <td className="px-1.5 py-2 text-slate-300">{h.spec.moveSpeedPx}</td>
                    <td className="py-2 pl-1.5 text-right text-slate-300">{h.info.skillCooldown}с</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HorizontalScrollStrip>
        </div>
      )}

      {/* Detailed Hero Dossiers */}
      {visibleHeroes.map((hero) => {
        const {
          spec,
          def,
          info,
          builtItem,
          effectiveLevel,
          effectiveSpec,
          maxHp,
          baseDamage,
          effectiveRate,
          critChance,
          avgDps,
          rings,
          skillDetails,
        } = hero;

        const shotInterval = (1 / effectiveRate).toFixed(2);
        const speedCells = (spec.moveSpeedPx / BD_CELL).toFixed(2);

        return (
          <section
            key={spec.kind}
            className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5"
            style={{ borderTopColor: `${def.accent}66`, borderTopWidth: '2px' }}
          >
            {/* Dossier Header */}
            <div className="flex items-start gap-3 border-b border-slate-800/80 pb-3">
              <HeroUnitCanvasPreview kind={spec.kind} accent={def.accent} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4
                    className="font-display text-base font-bold tracking-tight"
                    style={{ color: def.accent }}
                  >
                    {info.heroName}
                  </h4>
                  <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                    {builtItem
                      ? `На базе: Ур. ${builtItem.level}${
                          builtItem.specId ? ` · Спец. ${builtItem.specId.toUpperCase()}` : ''
                        }`
                      : 'Не построен на базе'}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-medium text-slate-200">
                  {info.roleTitle} · {def.name} ({def.size}×{def.size})
                </div>
                <div className="mt-1 font-mono-num text-[10.5px] text-slate-400">
                  Расчёт для: Ур. {effectiveLevel}
                  {effectiveSpec ? ` · Спец. ${effectiveSpec.toUpperCase()}` : ' · Без спец.'}
                  {overdriveOn ? ' · Форсаж ×1.45' : ''}
                </div>
              </div>
            </div>

            {/* 1. Core Combat Stats Matrix */}
            <div className="mt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Shield className="h-3.5 w-3.5 text-sky-300" />
                <span>Боевые характеристики</span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono-num text-xs">
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Прочность</div>
                  <div className="mt-0.5 font-bold text-slate-100">{maxHp} ОЗ</div>
                  <div className="font-sans text-[9.5px] text-slate-500">
                    +{info.hpPerLevel}/ур. базы
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Урон · ДПС</div>
                  <div className="mt-0.5 font-bold text-slate-100">
                    {baseDamage}{' '}
                    <span className="text-[10.5px] font-medium text-teal-300">({avgDps}/с)</span>
                  </div>
                  <div className="font-sans text-[9.5px] text-slate-500">+25%/ур. поста</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Темп атаки</div>
                  <div className="mt-0.5 font-bold text-slate-100">
                    {effectiveRate.toFixed(2)}/с
                  </div>
                  <div className="font-sans text-[9.5px] text-slate-500">пауза {shotInterval}с</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Крит-удар</div>
                  <div className="mt-0.5 font-bold text-amber-300">
                    {Math.round(critChance * 100)}% · ×{spec.critMult.toFixed(2)}
                  </div>
                  <div className="font-sans text-[9.5px] text-slate-500">шанс и множ.</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Скорость</div>
                  <div className="mt-0.5 font-bold text-slate-100">{spec.moveSpeedPx} пикс/с</div>
                  <div className="font-sans text-[9.5px] text-slate-500">{speedCells} кл/с</div>
                </div>
                <div className="rounded-lg bg-slate-950/75 p-2">
                  <div className="font-sans text-[10px] text-slate-400">Возрождение</div>
                  <div className="mt-0.5 font-bold text-emerald-300">15.0 с</div>
                  <div className="font-sans text-[9.5px] text-slate-500">
                    {spec.projectileSpeedPx
                      ? `снаряд ${spec.projectileSpeedPx} п/с`
                      : `хитбокс ${spec.hitboxPx} px`}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Radii Visual Schematic & Exact Table */}
            <div className="mt-3.5 border-t border-slate-800/80 pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Radar className="h-3.5 w-3.5 text-cyan-300" />
                <span>Радиусы атак и зон действия</span>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
                <HeroRadiusDiagramSvg accent={def.accent} rings={rings} />
                <div className="flex-1 space-y-1.5">
                  {rings.map((ring) => (
                    <div
                      key={ring.id}
                      className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: ring.color }}
                          />
                          {ring.label}
                        </span>
                        <span
                          className="shrink-0 font-mono-num font-bold"
                          style={{ color: ring.color }}
                        >
                          {ring.cells} кл. ({ring.px} px)
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-slate-400">{ring.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Active Skill & Specializations */}
            <div className="mt-3.5 border-t border-slate-800/80 pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Zap className="h-3.5 w-3.5 text-amber-300" />
                  <span>Навык: «{skillDetails.name}»</span>
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                  КД {skillDetails.cooldownSec}с
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                {skillDetails.metrics.map((m) => (
                  <div key={m.label} className="rounded-lg bg-slate-950/75 p-2">
                    <div className="font-sans text-[9.5px] text-slate-400">{m.label}</div>
                    <div className="mt-0.5 font-semibold text-slate-100">{m.value}</div>
                  </div>
                ))}
              </div>

              {def.specializations && (
                <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {def.specializations.map((sp) => {
                    const isSelectedSpec = effectiveSpec === sp.id;
                    return (
                      <div
                        key={sp.id}
                        className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                          isSelectedSpec
                            ? 'border-amber-400/55 bg-amber-950/20'
                            : 'border-slate-800 bg-slate-950/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            Спец. {sp.id.toUpperCase()}: {sp.name}
                          </span>
                          <span className="font-mono-num text-[10px] text-yellow-300">
                            {sp.coreCost} ядро
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
                          {sp.effectSummary}
                          {spec.kind === 'nova' && sp.id === 'a'
                            ? ' (длительность замедления -50% возрастает с 2.0с до 2.8с)'
                            : spec.kind === 'nova' && sp.id === 'b'
                              ? ' (+45% также действует на лечение героев в Поле)'
                              : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Level Milestones (Perks Lv 3 / 6 / 10) */}
            {info.perks && info.perks.length > 0 && (
              <div className="mt-3.5 border-t border-slate-800/80 pt-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  <span>Перки поста героя (Ур. 3 / 6 / 10)</span>
                </div>
                <div className="space-y-1.5">
                  {info.perks.map((perk) => {
                    const active = effectiveLevel >= perk.level;
                    return (
                      <div
                        key={perk.level}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                          active
                            ? 'border-emerald-500/40 bg-emerald-950/20 text-slate-200'
                            : 'border-slate-800 bg-slate-950/60 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            Ур.{perk.level} · {perk.name}
                          </span>
                          <span className="font-mono-num text-[10px]">
                            {active ? 'Активен' : `Нужен ур.${perk.level}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">{perk.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. AI Behavior Algorithm */}
            <div className="mt-3.5 border-t border-slate-800/80 pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                <span>Алгоритм поведения и авто-ИИ в Обороне</span>
              </div>
              <ol className="space-y-1.5">
                {spec.behaviorSteps.map((step) => (
                  <li
                    key={step.title}
                    className="rounded-lg bg-slate-950/65 px-2.5 py-2 text-[11px] leading-relaxed"
                  >
                    <div className="font-semibold text-slate-200">{step.title}</div>
                    <div className="mt-0.5 text-slate-400">{step.detail}</div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}

      {/* Squad Synergies Matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          <span>Синергии героев рядом (до 3.5 кл. = 84 px)</span>
        </div>
        <div className="space-y-1.5">
          {HERO_SYNERGIES.map((syn) => (
            <div
              key={syn.id}
              className="rounded-lg border border-slate-800/80 bg-slate-950/65 px-2.5 py-2 text-[11px]"
            >
              <div className="font-semibold" style={{ color: syn.colorA }}>
                {syn.title}
              </div>
              <div className="mt-0.5 text-slate-400">{syn.effectText}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tactical Combat Control Guide */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Navigation className="h-3.5 w-3.5 text-teal-300" />
          <span>Памятка по ручному управлению в Обороне</span>
        </div>
        <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded-lg bg-slate-950/70 p-2.5">
            <Crosshair className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <div>
              <div className="font-semibold text-slate-200">Выбор героя</div>
              <p className="mt-0.5 text-slate-400">
                Тапните по герою на карте или по его карточке на нижней панели боя.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-slate-950/70 p-2.5">
            <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
            <div>
              <div className="font-semibold text-slate-200">Приказ перемещения</div>
              <p className="mt-0.5 text-slate-400">
                При выбранном герое тапните по свободной земле — герой пойдёт в эту точку.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-slate-950/70 p-2.5">
            <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
            <div>
              <div className="font-semibold text-slate-200">Фокус-цель</div>
              <p className="mt-0.5 text-slate-400">
                Тап по врагу закрепляет его приоритетом и заставляет выбранного героя подойти на 92% дальности.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-slate-950/70 p-2.5">
            <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <div>
              <div className="font-semibold text-slate-200">Навык и Форсаж</div>
              <p className="mt-0.5 text-slate-400">
                Активируйте способность кнопкой на карточке героя; Форсаж Цитадели ускоряет атаки героев на +45%.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
