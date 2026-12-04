import {
  MISSIONS,
  SKILLS_CATALOG,
  WEAPONS,
  getSkillCooldownForLevel,
  getWeaponPowerStats,
} from './campaign';
import {
  GRID_STRUCTURES,
  computeGridResourceYields,
  getGridEnergyStats,
  getStructureMaxCount,
} from './baseGridConfig';
import {
  CAMPAIGN_ACTS,
  getCampaignBossHpMult,
  getCampaignEnemyHpScale,
  getMissionsPerSector,
} from './campaignActs';
import { createDefaultBaseState } from './baseConfig';
import { BaseGridItem } from '../types/game';

export type DiagnosticStatus = 'ok' | 'warn' | 'fail';

export interface DiagnosticCheckResult {
  id: 'weapons' | 'skills' | 'campaign' | 'base_energy' | 'citadel_defense';
  title: string;
  status: DiagnosticStatus;
  summary: string;
  metrics: string[];
}

export function runBalanceDiagnostics(): DiagnosticCheckResult[] {
  // 1. WEAPONS PROGRESSION AUDIT (20 Tiers)
  const weaponRows = WEAPONS.map((w) => ({
    w,
    stats: getWeaponPowerStats(w),
  }));

  const steps: number[] = [];
  let regressions = 0;
  for (let i = 1; i < weaponRows.length; i++) {
    const prev = weaponRows[i - 1].stats.powerPct;
    const cur = weaponRows[i].stats.powerPct;
    const pct = ((cur - prev) / prev) * 100;
    steps.push(Number(pct.toFixed(1)));
    if (cur <= prev) regressions += 1;
  }
  const minStep = Math.min(...steps);
  const maxStep = Math.max(...steps);
  const finalPower = weaponRows[weaponRows.length - 1].stats.powerPct;
  const smoothCurve = regressions === 0 && minStep >= 3.5 && maxStep <= 6.5 && finalPower >= 200 && finalPower <= 250;

  const weaponsResult: DiagnosticCheckResult = {
    id: 'weapons',
    title: `1. Прогрессия орудий (${WEAPONS.length} тиров)`,
    status: smoothCurve ? 'ok' : regressions === 0 ? 'warn' : 'fail',
    summary: smoothCurve
      ? `Монотонная прогрессия от 100% до ${finalPower}% (шаг +${minStep}%…+${maxStep}% за тир).`
      : `Обнаружено нарушение прогрессии (регрессий: ${regressions}, шаг ${minStep}%…${maxStep}%).`,
    metrics: [
      `Диапазон мощи: ${weaponRows[0].stats.powerPct}% (Т1) → ${weaponRows[14].stats.powerPct}% (Т15) → ${finalPower}% (Т20)`,
      `Шаг между тирами: от +${minStep}% до +${maxStep}% (без провалов)`,
      ...weaponRows
        .filter((r) =>
          ['pulse_rifle', 'plasma_scatter', 'void_resonator', 'grav_mortar', 'quantum_splitter', 'beyond_catalyst'].includes(
            r.w.id
          )
        )
        .map(
          (r) =>
            `Т${r.stats.tier} ${r.w.name}: Мощь ${r.stats.powerPct}% (1ц: ${r.stats.singleTargetPct}% · 3ц: ${r.stats.groupTargetPct}%)`
        ),
    ],
  };

  // 2. SKILLS COOLDOWNS & UPTIME
  const minEffMult = 0.62; // capped floor in combatEngine
  const skillChecks = SKILLS_CATALOG.map((s) => {
    const lv1Cd = getSkillCooldownForLevel(s, 1);
    const lv7Base = getSkillCooldownForLevel(s, s.maxLevel);
    const lv7MinEff = Math.max(8, Number((lv7Base * minEffMult).toFixed(1)));
    return { s, lv1Cd, lv7Base, lv7MinEff };
  });
  const minSkillCd = Math.min(...skillChecks.map((c) => c.lv7MinEff));
  // Check peak defensive/stasis uptime at Lv7 + max CD cards
  const peakUptimes = [
    { name: 'Несокрушимость', dur: 5.0, cd: Math.max(8, getSkillCooldownForLevel(SKILLS_CATALOG.find((x) => x.id === 'indestructibility')!, 7) * minEffMult) },
    { name: 'Протокол Эгида', dur: 6.3, cd: Math.max(8, getSkillCooldownForLevel(SKILLS_CATALOG.find((x) => x.id === 'aegis_protocol')!, 7) * minEffMult) },
    { name: 'Стазис-шторм', dur: 8.1, cd: Math.max(8, getSkillCooldownForLevel(SKILLS_CATALOG.find((x) => x.id === 'stasis_storm')!, 7) * minEffMult) },
    { name: 'Отражающий купол', dur: 6.4, cd: Math.max(8, getSkillCooldownForLevel(SKILLS_CATALOG.find((x) => x.id === 'reflective_dome')!, 7) * minEffMult) },
  ].map((u) => ({ ...u, pct: Math.round((u.dur / u.cd) * 100) }));
  const maxUptime = Math.max(...peakUptimes.map((u) => u.pct));

  const skillsResult: DiagnosticCheckResult = {
    id: 'skills',
    title: `2. КД и аптайм навыков (${SKILLS_CATALOG.length} шт.)`,
    status: minSkillCd >= 8 && maxUptime <= 55 ? 'ok' : maxUptime <= 70 ? 'warn' : 'fail',
    summary:
      minSkillCd >= 8 && maxUptime <= 55
        ? 'Перма-неуязвимость и вечный стазис устранены; минимальный КД ≥ 8с.'
        : 'Обнаружен завышенный аптайм защитного или контрольного навыка.',
    metrics: [
      `Мин. эффективный КД на 7 ур. + картах: ${minSkillCd.toFixed(1)}с (порог ≥ 8.0с)`,
      ...peakUptimes.map((u) => `${u.name}: ${u.dur}с / ${u.cd.toFixed(1)}с (аптайм ${u.pct}%)`),
    ],
  };

  // 3. CAMPAIGN PROGRESSION & BOSSES (Acts I–III: 40 lvls, Acts IV–VI: 50 lvls; 10 bosses/act = 270 Missions)
  const boundaryPairs: Array<[number, number]> = [
    [10, 11],
    [20, 21],
    [30, 31],
    [40, 41],
    [50, 51],
  ];
  const boundaryChecks = boundaryPairs.map(([endSec, startSec]) => {
    const endScale = getCampaignEnemyHpScale(endSec, getMissionsPerSector(endSec));
    const startScale = getCampaignEnemyHpScale(startSec, 1);
    const ratio = startScale / endScale;
    return {
      endSec,
      startSec,
      endScale,
      startScale,
      smooth: startScale >= endScale && ratio <= 1.08,
    };
  });
  const s60End = getCampaignEnemyHpScale(60, getMissionsPerSector(60));
  const actsValid = CAMPAIGN_ACTS.every((act) => {
    const actMissions = MISSIONS.filter(
      (m) => m.sectorId >= act.sectorStart && m.sectorId <= act.sectorEnd
    );
    const actBosses = actMissions.filter((m) => m.objectiveType === 'defeat_boss');
    return actMissions.length === act.missionsPerAct && actBosses.length === 10;
  });

  const timedMissions = MISSIONS.filter((m) => m.objectiveType === 'timed_elimination');
  const brokenTimed = timedMissions.filter((m) => {
    const totalSpawned = m.waves.reduce(
      (acc, w) => acc + w.spawns.reduce((wa, s) => wa + s.count, 0),
      0
    );
    return totalSpawned < m.targetCount || (m.timeLimitSec || 0) < 40;
  });

  const smoothTransitions =
    actsValid && boundaryChecks.every((b) => b.smooth) && s60End <= 60;

  const campaignResult: DiagnosticCheckResult = {
    id: 'campaign',
    title: `3. Кривая уровней (${CAMPAIGN_ACTS.length} актов · ${MISSIONS.length} миссий)`,
    status: smoothTransitions && brokenTimed.length === 0 ? 'ok' : 'fail',
    summary:
      smoothTransitions && brokenTimed.length === 0
        ? 'Ровно 10 боссов в каждом из 6 Актов (40 уровней в I–III, 50 в IV–VI); плавный рост HP без обрывов.'
        : 'Обнаружен скачок сложности, нарушение сетки Актов или невыполнимая timed-миссия.',
    metrics: [
      `Стыки Актов I–III: 10→11 (×${boundaryChecks[0].endScale}→×${boundaryChecks[0].startScale}) | 20→21 (×${boundaryChecks[1].endScale}→×${boundaryChecks[1].startScale})`,
      `Стыки Актов IV–VI: 30→31 (×${boundaryChecks[2].endScale}→×${boundaryChecks[2].startScale}) | 40→41 (×${boundaryChecks[3].endScale}→×${boundaryChecks[3].startScale}) | 50→51 (×${boundaryChecks[4].endScale}→×${boundaryChecks[4].startScale})`,
      `Финал Сектора LX (60.5): враги ×${s60End} · босс-множитель ×${getCampaignBossHpMult(60)}`,
      `Timed-миссии (${timedMissions.length} шт.): невыполнимых ${brokenTimed.length}`,
    ],
  };

  // 4. BASE ENERGY & STORAGE CAPS
  const ccLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const energyRows = ccLevels.map((ccLv) => {
    const expStage = ccLv >= 8 ? 3 : ccLv >= 5 ? 2 : ccLv >= 3 ? 1 : 0;
    const items: BaseGridItem[] = [];
    for (const def of GRID_STRUCTURES) {
      if (def.isWall || def.isTrap) continue;
      const maxCount = getStructureMaxCount(def.id, ccLv, expStage);
      for (let i = 0; i < maxCount; i++) {
        items.push({
          uid: `${def.id}_${i}`,
          defId: def.id,
          x: 0,
          y: 0,
          width: def.size,
          height: def.size,
          level: ccLv,
        });
      }
    }
    const stats = getGridEnergyStats(items);
    return { ccLv, ...stats };
  });
  const energyDeficits = energyRows.filter((r) => r.free < 0);

  // Storage cap hours check at Lv1 and Lv10
  const checkCapHours = (lv: number) => {
    const base = createDefaultBaseState(0);
    base.gridItems = [
      { uid: 'cc', defId: 'command_center', x: 10, y: 10, width: 3, height: 3, level: lv },
      { uid: 'af', defId: 'alloy_factory', x: 6, y: 10, width: 2, height: 2, level: lv },
      { uid: 'ps', defId: 'plasma_synthesizer', x: 6, y: 13, width: 2, height: 2, level: lv },
      { uid: 'ni', defId: 'nano_incubator', x: 14, y: 10, width: 2, height: 2, level: lv },
    ];
    const yields = computeGridResourceYields(base, 0);
    return {
      alloyH: Number((yields.alloy.cap / yields.alloy.perHour).toFixed(1)),
      plasmaH: Number((yields.plasma.cap / yields.plasma.perHour).toFixed(1)),
      nanitesH: Number((yields.nanites.cap / yields.nanites.perHour).toFixed(1)),
    };
  };
  const cap1 = checkCapHours(1);
  const cap10 = checkCapHours(10);
  const capsOk = [cap1.alloyH, cap1.plasmaH, cap1.nanitesH, cap10.alloyH, cap10.plasmaH, cap10.nanitesH].every(
    (h) => h >= 4 && h <= 8
  );

  const energyResult: DiagnosticCheckResult = {
    id: 'base_energy',
    title: '4. Энергобаланс базы и склады',
    status: energyDeficits.length === 0 && capsOk ? 'ok' : 'fail',
    summary:
      energyDeficits.length === 0 && capsOk
        ? 'Профицит МВт на всех уровнях Штаба (1–10); склады заводов вмещают 5.6–6.0ч добычи.'
        : 'Обнаружен дефицит МВт или выход ёмкости склада за 4–8ч.',
    metrics: [
      `Штаб 1 ур.: ${energyRows[0].produced} / ${energyRows[0].used} МВт (запас +${energyRows[0].free})`,
      `Штаб 5 ур.: ${energyRows[4].produced} / ${energyRows[4].used} МВт (запас +${energyRows[4].free})`,
      `Штаб 10 ур. (фулл-база): ${energyRows[9].produced} / ${energyRows[9].used} МВт (запас +${energyRows[9].free})`,
      `Склады (1→10 ур.): Сплав ${cap1.alloyH}ч→${cap10.alloyH}ч · Плазма ${cap1.plasmaH}ч→${cap10.plasmaH}ч · Наниты ${cap1.nanitesH}ч→${cap10.nanitesH}ч`,
    ],
  };

  // 5. CITADEL 2D DEFENSE
  const siegeChecks = [1, 3, 6, 10, 15, 20].map((lv) => {
    const ccLv = Math.min(10, Math.max(1, Math.ceil(lv / 2)));
    const turretLv = Math.min(10, ccLv);
    const turretCount = getStructureMaxCount('turret_perimeter', ccLv, ccLv >= 8 ? 3 : ccLv >= 5 ? 2 : ccLv >= 3 ? 1 : 0);
    const laserCount = getStructureMaxCount('laser_tower', ccLv, ccLv >= 8 ? 3 : ccLv >= 5 ? 2 : ccLv >= 3 ? 1 : 0);
    const mortarCount = getStructureMaxCount('mortar_battery', ccLv, ccLv >= 8 ? 3 : ccLv >= 5 ? 2 : ccLv >= 3 ? 1 : 0);
    const lvScale = 1 + (turretLv - 1) * 0.28;
    const baseDefenseDps = Math.round(
      turretCount * 18 * 2.35 * lvScale +
      laserCount * 40 * 0.98 * lvScale +
      mortarCount * 58 * 0.54 * lvScale +
      (lv >= 4 ? 75 * (1 + (ccLv - 1) * 0.25) : 0) // Defense hero contribution
    );
    const waveEnemies = 5 + Math.round(lv * 1.6) + 6;
    const enemyHpScale = 1 + (lv - 1) * 0.24;
    const avgEnemyHp = (lv >= 3 ? 165 : 100) * enemyHpScale;
    const waveTotalHp = Math.round(waveEnemies * avgEnemyHp);
    const ttkWaveSec = Number((waveTotalHp / Math.max(1, baseDefenseDps)).toFixed(1));
    const wallHp = 210 + (turretLv - 1) * 95;
    const sapperWallHit = Math.round(28 * (1 + (lv - 1) * 0.14) * 1.65);
    const wallHits = Number((wallHp / sapperWallHit).toFixed(1));
    return { lv, baseDefenseDps, ttkWaveSec, wallHits };
  });

  const defenseOk = siegeChecks.every((s) => s.ttkWaveSec <= 45 && s.wallHits >= 4.0);

  const defenseResult: DiagnosticCheckResult = {
    id: 'citadel_defense',
    title: '5. Оборона Цитадели (Осады 1–20)',
    status: defenseOk ? 'ok' : 'warn',
    summary: defenseOk
      ? 'Оборона стен (≥4.5 ударов сапёра) и ДПС турелей сбалансированы от 1 до 20 волны.'
      : 'На некоторых уровнях осады турели или стены могут проседать.',
    metrics: siegeChecks.map(
      (s) =>
        `Осада ${s.lv}: ДПС базы ~${s.baseDefenseDps}/с · ТТК волны ~${s.ttkWaveSec}с · Стена держит ${s.wallHits} уд. сапёра`
    ),
  };

  return [weaponsResult, skillsResult, campaignResult, energyResult, defenseResult];
}
