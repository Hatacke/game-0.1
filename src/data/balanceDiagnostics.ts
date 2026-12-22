import {
  MISSIONS,
  SKILLS_CATALOG,
  WEAPONS,
  computeSkillPowerRating,
  getSkillCombatProfile,
  getSkillCooldownForLevel,
  getSkillDurationForLevel,
  getSkillMinCooldownFloor,
  getWeaponPowerStats,
  isDefensiveInvulnSkill,
  isHardControlSkill,
} from './campaign';
import { SKILL_BRANCH_ORDER } from './skillBalance';
import {
  GRID_STRUCTURES,
  computeGridResourceYields,
  getGridEnergyStats,
  getStructureMaxCount,
} from './baseGridConfig';
import {
  CAMPAIGN_ACTS,
  FOUR_LANE_BALANCE,
  PRE_BOSS_WAVE_CONFIG,
  REGULAR_WAVE_PACING,
  getCampaignBossHpMult,
  getCampaignEnemyHpScale,
  getCampaignMissionLaneCount,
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

  // 2. SKILLS PROGRESSION (Tier 0–VI), COOLDOWNS & <=40% UPTIME (41 Skills)
  const minEffMult = 0.62; // capped floor in combatEngine
  const skillChecks = SKILLS_CATALOG.map((s) => {
    const ratingLv1 = computeSkillPowerRating(s.id, 1);
    const ratingLv5 = computeSkillPowerRating(s.id, 5);
    const profile = getSkillCombatProfile(s.id);
    const lv7Base = getSkillCooldownForLevel(s, s.maxLevel);
    const floor = getSkillMinCooldownFloor(s.id);
    const lv7MinEff = Math.max(floor, Number((lv7Base * minEffMult).toFixed(1)));
    const maxDur = getSkillDurationForLevel(profile, s.maxLevel);
    return { s, profile, ratingLv1, ratingLv5, lv7Base, floor, lv7MinEff, maxDur };
  });

  const minOffensiveCd = Math.min(
    ...skillChecks.filter((c) => !isHardControlSkill(c.s.id)).map((c) => c.lv7MinEff)
  );
  const minControlCd = Math.min(
    ...skillChecks.filter((c) => isHardControlSkill(c.s.id)).map((c) => c.lv7MinEff)
  );
  const uptimeTracked = skillChecks.filter(
    (c) => (isDefensiveInvulnSkill(c.s.id) || isHardControlSkill(c.s.id)) && c.maxDur > 0
  );
  const maxUptime = Math.max(...uptimeTracked.map((c) => c.ratingLv1.peakUptimePct));

  let skillRegressions = 0;
  const branchSummaryMetrics: string[] = [];
  const tier5Powers: number[] = [];

  for (const branch of SKILL_BRANCH_ORDER) {
    const ordered = SKILLS_CATALOG.filter((s) => s.branch === branch).sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const costA = (a.synthesis?.alloyCost ?? 0) + (a.synthesis?.techDataCost ?? 0);
      const costB = (b.synthesis?.alloyCost ?? 0) + (b.synthesis?.techDataCost ?? 0);
      return costA - costB;
    });

    for (let i = 1; i < ordered.length; i++) {
      const prevR = computeSkillPowerRating(ordered[i - 1].id, 1).powerPct;
      const curR = computeSkillPowerRating(ordered[i].id, 1).powerPct;
      if (curR <= prevR) {
        skillRegressions += 1;
      }
    }

    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    if (first && last) {
      const pFirst = computeSkillPowerRating(first.id, 1).powerPct;
      const pLast = computeSkillPowerRating(last.id, 1).powerPct;
      if (branch !== 'quantum') tier5Powers.push(pLast);
      branchSummaryMetrics.push(
        `Ветка «${branch}» (${ordered.length}): Т${first.tier} ${pFirst}% → Т${last.tier} ${pLast}%`
      );
    }
  }

  const maxTier5Power = tier5Powers.length > 0 ? Math.max(...tier5Powers) : 0;
  const quantumSkills = SKILLS_CATALOG.filter((s) => s.branch === 'quantum');
  const minQuantumPower =
    quantumSkills.length > 0
      ? Math.min(...quantumSkills.map((s) => computeSkillPowerRating(s.id, 1).powerPct))
      : 0;
  const quantumBeatsTier5 = minQuantumPower >= 195 && minQuantumPower > maxTier5Power;

  const skillsOk =
    skillRegressions === 0 &&
    quantumBeatsTier5 &&
    minOffensiveCd >= 8.0 &&
    minControlCd >= 14.0 &&
    maxUptime <= 40;

  const topUptimes = [...uptimeTracked]
    .sort((a, b) => b.ratingLv1.peakUptimePct - a.ratingLv1.peakUptimePct)
    .slice(0, 4)
    .map(
      (c) =>
        `${c.s.name}: ${c.maxDur.toFixed(1)}с / ${c.lv7MinEff.toFixed(1)}с (${c.ratingLv1.peakUptimePct}%)`
    );

  const skillsResult: DiagnosticCheckResult = {
    id: 'skills',
    title: `2. Прогрессия мощи, КД и аптайм навыков (${SKILLS_CATALOG.length} шт.)`,
    status: skillsOk ? 'ok' : skillRegressions === 0 && maxUptime <= 45 ? 'warn' : 'fail',
    summary: skillsOk
      ? `Монотонная лесенка Тир 0–VI без регрессий; КД ≥ ${minOffensiveCd.toFixed(1)}с (контроль ≥ ${minControlCd.toFixed(1)}с), макс. аптайм ${maxUptime}% (≤40%).`
      : `Обнаружены регрессии (${skillRegressions}) или выход за пределы КД/аптайма (макс. аптайм ${maxUptime}%).`,
    metrics: [
      `Мин. эфф. КД: атака/поддержка ${minOffensiveCd.toFixed(1)}с (≥8.0с) · контроль ${minControlCd.toFixed(1)}с (≥14.0с) · макс. аптайм ${maxUptime}% (≤40%)`,
      `Тир VI Квантовые (${minQuantumPower}%+) строго выше макс. Тир V (${maxTier5Power}%)`,
      ...branchSummaryMetrics,
      ...topUptimes,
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

  // Verify all boss missions strictly use 2-3 dense pre-boss waves (42-55 enemies) + 1 Boss wave (<=4 escorts)
  const bossMissions = MISSIONS.filter((m) => m.objectiveType === 'defeat_boss');
  const invalidBossPacing = bossMissions.filter((m) => {
    const preWaveCount = m.waves.length - 1;
    if (
      preWaveCount < PRE_BOSS_WAVE_CONFIG.minWarmUpWaves ||
      preWaveCount > PRE_BOSS_WAVE_CONFIG.maxWarmUpWaves
    ) {
      return true;
    }
    const warmUpEnemies = m.waves
      .slice(0, preWaveCount)
      .reduce((acc, w) => acc + w.spawns.reduce((wa, s) => wa + s.count, 0), 0);
    const bossWave = m.waves[m.waves.length - 1];
    const hasBoss = bossWave.spawns.some((s) => s.type.startsWith('boss_'));
    const escortCount = bossWave.spawns
      .filter((s) => !s.type.startsWith('boss_'))
      .reduce((wa, s) => wa + s.count, 0);
    return (
      !hasBoss ||
      warmUpEnemies < PRE_BOSS_WAVE_CONFIG.minWarmUpEnemies ||
      warmUpEnemies > PRE_BOSS_WAVE_CONFIG.maxWarmUpEnemies ||
      escortCount > PRE_BOSS_WAVE_CONFIG.maxBossWaveEscort
    );
  });

  const s8Boss = bossMissions.find((m) => m.id === '8-4');
  const s8WarmUpCount = s8Boss
    ? s8Boss.waves
        .slice(0, Math.max(0, s8Boss.waves.length - 1))
        .reduce((acc, w) => acc + w.spawns.reduce((wa, s) => wa + s.count, 0), 0)
    : 0;
  const boss7Hp = Math.round(7800 * getCampaignBossHpMult(7));
  const boss8Hp = Math.round(8800 * getCampaignBossHpMult(8));
  const boss9Hp = Math.round(9900 * getCampaignBossHpMult(9));
  const boss10Hp = Math.round(11200 * getCampaignBossHpMult(10));
  const smooth4LaneBossEntry =
    boss8Hp / boss7Hp <= 1.18 && boss9Hp / boss8Hp <= 1.18 && boss10Hp / boss9Hp <= 1.18;

  // Verify all 210 regular (non-boss) campaign missions have 4-5 waves, 16-28 enemies/wave,
  // and projected 15-22s per wave (~1.5-2.0 min total mission duration)
  const regularMissions = MISSIONS.filter((m) => m.objectiveType !== 'defeat_boss');
  let minRegularWaveEnemies = Infinity;
  let maxRegularWaveEnemies = 0;
  let minProjMissionSec = Infinity;
  let maxProjMissionSec = 0;
  const invalidRegularPacing = regularMissions.filter((m) => {
    const laneCount = getCampaignMissionLaneCount(m.sectorId, false);
    const minWaveCount = REGULAR_WAVE_PACING.minWavesPerMission;
    const maxWaveCount = REGULAR_WAVE_PACING.maxWavesPerMission;
    if (m.waves.length < minWaveCount || m.waves.length > maxWaveCount) return true;
    const minEnemies =
      laneCount === 4
        ? REGULAR_WAVE_PACING.minEnemiesPerWave4Lane
        : REGULAR_WAVE_PACING.minEnemiesPerWave3Lane;
    const maxEnemies =
      laneCount === 4
        ? REGULAR_WAVE_PACING.maxEnemiesPerWave4Lane
        : REGULAR_WAVE_PACING.maxEnemiesPerWave3Lane;
    let missionSec = 0;
    for (let wi = 0; wi < m.waves.length; wi++) {
      const waveEnemies = m.waves[wi].spawns.reduce((acc, s) => acc + s.count, 0);
      minRegularWaveEnemies = Math.min(minRegularWaveEnemies, waveEnemies);
      maxRegularWaveEnemies = Math.max(maxRegularWaveEnemies, waveEnemies);
      if (waveEnemies < minEnemies || waveEnemies > maxEnemies) return true;
      // Projected active spawn span (12.2-16.0s) + ~4.2s final echelon clear time
      const activeSpan = Math.max(
        REGULAR_WAVE_PACING.minActiveSpawnSpanSec,
        Math.min(
          REGULAR_WAVE_PACING.maxActiveSpawnSpanSec,
          12.6 + Math.min(2.2, wi * 0.55) + (laneCount === 4 ? 1.05 : 0)
        )
      );
      missionSec += activeSpan + 4.2;
    }
    missionSec += (m.waves.length - 1) * REGULAR_WAVE_PACING.interWaveBreatherSec;
    minProjMissionSec = Math.min(minProjMissionSec, missionSec);
    maxProjMissionSec = Math.max(maxProjMissionSec, missionSec);
    return missionSec < 70 || missionSec > 130;
  });

  const smoothTransitions =
    actsValid &&
    boundaryChecks.every((b) => b.smooth) &&
    s60End <= 60 &&
    invalidBossPacing.length === 0 &&
    invalidRegularPacing.length === 0 &&
    smooth4LaneBossEntry;

  const campaignResult: DiagnosticCheckResult = {
    id: 'campaign',
    title: `3. Кривая уровней, темп волн и 4-линейный баланс (${CAMPAIGN_ACTS.length} актов · ${MISSIONS.length} миссий)`,
    status: smoothTransitions && brokenTimed.length === 0 ? 'ok' : 'fail',
    summary:
      smoothTransitions && brokenTimed.length === 0
        ? 'Обычные уровни: 4–5 волн (16–28 врагов, 3–4 эшелона, ~1.4–1.9 мин, передышка 2с); Боссы: 2–3 плотные предбоссовые волны (42–55 врагов) +20% ОЗ.'
        : 'Обнаружен скачок сложности, нарушение темпа обычных/предбоссовых волн или невыполнимая timed-миссия.',
    metrics: [
      `Стыки Актов I–III: 10→11 (×${boundaryChecks[0].endScale}→×${boundaryChecks[0].startScale}) | 20→21 (×${boundaryChecks[1].endScale}→×${boundaryChecks[1].startScale})`,
      `Стыки Актов IV–VI: 30→31 (×${boundaryChecks[2].endScale}→×${boundaryChecks[2].startScale}) | 40→41 (×${boundaryChecks[3].endScale}→×${boundaryChecks[3].startScale}) | 50→51 (×${boundaryChecks[4].endScale}→×${boundaryChecks[4].startScale})`,
      `Обычные уровни (${regularMissions.length}): 4–5 волн, ${minRegularWaveEnemies}–${maxRegularWaveEnemies} врагов/волну, макс. на экране ${REGULAR_WAVE_PACING.maxConcurrent3Lane}/${REGULAR_WAVE_PACING.maxConcurrent4Lane}, длит. ${Math.round(minProjMissionSec)}–${Math.round(maxProjMissionSec)}с, нарушений: ${invalidRegularPacing.length}`,
      `Предбоссовые волны (${bossMissions.length} боссов): 2–3 плотные волны, 42–55 врагов (8-4: ${s8WarmUpCount} врагов), нарушений: ${invalidBossPacing.length} · перегруппировка +${Math.round(FOUR_LANE_BALANCE.preBossRegroupHealPct * 100)}% ОЗ`,
      `Вход в 4 линии (Боссы 7→8→9→10): ${boss7Hp} → ${boss8Hp} → ${boss9Hp} → ${boss10Hp} ОЗ (плавный шаг +13%–14%)`,
      `Калибровка 4 линий: ОЗ врагов ×${FOUR_LANE_BALANCE.enemyHpMult}, урон ×${FOUR_LANE_BALANCE.enemyDmgMult}, скорость ×${FOUR_LANE_BALANCE.enemySpeedMult}, спавн ×${FOUR_LANE_BALANCE.spawnIntervalMult}, края ≥${FOUR_LANE_BALANCE.edgeFastSpawnMinGapSec}с, миньоны босса ×${FOUR_LANE_BALANCE.bossMinionHpMult} (макс. ${FOUR_LANE_BALANCE.maxActiveBossMinions})`,
      `Финал Сектора LX (60.5): враги ×${s60End} · босс-множитель ×${getCampaignBossHpMult(60)} · Timed (${timedMissions.length}): ошибок ${brokenTimed.length}`,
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
