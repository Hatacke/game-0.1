import { PlayerProgress, TutorialFlags, TutorialStepId } from '../types/game';

export interface FeatureUnlocks {
  /** Monotonic cleared level count (counts stars or unlockedMissionIndex) */
  clearedLevels: number;
  /** Base tab (Grid, Resource Collection, Weapon Forge): unlocks after Level 1 */
  baseUnlocked: boolean;
  /** Citadel Defense (2D Base Siege): unlocks after Level 3 */
  citadelDefenseUnlocked: boolean;
  /** Skill Synthesis Lab, Consumables Craft & Drone Expeditions: unlocks after 1st Boss (Level 4 / Sector 1) */
  labCraftExpeditionsUnlocked: boolean;
  /** Endless («Рубеж»): unlocks after 2nd Boss (Level 8 / Sector 2) */
  endlessAndDeepRaidUnlocked: boolean;
  /** Deep Raid («Глубокий Рейд»): unlocks after clearing Act III (Sector 30) */
  deepRaidUnlocked: boolean;
}

export const UNLOCK_BADGES = {
  base: 'Ур. 2',
  citadelDefense: 'Ур. 4',
  labCraftExpeditions: 'Босс 1',
  endlessAndDeepRaid: 'Босс 2',
  deepRaid: 'Акт 3',
} as const;

export const UNLOCK_MESSAGES = {
  base: 'База откроется после прохождения 1-го уровня кампании.',
  citadelDefense: 'Оборона Цитадели откроется после прохождения 3-го уровня кампании.',
  labCraftExpeditions: 'Лаборатория навыков, крафт и экспедиции откроются после победы над 1-м Боссом (1-4).',
  endlessAndDeepRaid: 'Режим «Рубеж» откроется после победы над 2-м Боссом (2-4).',
  deepRaid: 'Режим «Глубокий Рейд» откроется после прохождения 3-го Акта (победы над Боссом Сектора 30).',
} as const;

export function getFeatureUnlocks(progress: PlayerProgress): FeatureUnlocks {
  const starsCleared = Object.values(progress.missionStars || {}).filter((s) => s > 0).length;
  const clearedLevels = Math.max(starsCleared, progress.unlockedMissionIndex || 0);
  const clearedSectors = progress.clearedSectors || [];

  return {
    clearedLevels,
    baseUnlocked: clearedLevels >= 1,
    citadelDefenseUnlocked: clearedLevels >= 3,
    labCraftExpeditionsUnlocked: clearedSectors.includes(1) || clearedLevels >= 4,
    endlessAndDeepRaidUnlocked: clearedSectors.includes(2) || clearedLevels >= 8,
    deepRaidUnlocked: clearedSectors.includes(30) || clearedLevels >= 120,
  };
}

export interface ActiveTutorialHint {
  id: TutorialStepId;
  stepNumber: number;
  totalSteps: number;
  title: string;
  message: string;
  targetSelector: string;
  mood: 'calm' | 'alert' | 'victory';
  /** Optional button to dismiss/acknowledge step without getting softlocked */
  ackLabel?: string;
  ackFlag?: keyof TutorialFlags;
}

export interface MenuTutorialContext {
  progress: PlayerProgress;
  activeTab: 'map' | 'base' | 'hero' | 'quests';
  baseSubTab: 'grid' | 'lab' | 'ops' | 'siege';
  heroSubTab: 'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile';
  hasPendingBaseResources: boolean;
}

/**
 * Checks if all key onboarding milestones are already satisfied or seen,
 * allowing us to auto-complete the tutorial cleanly with zero softlocks.
 */
export function isTutorialNaturallyFinished(progress: PlayerProgress): boolean {
  const flags = progress.tutorialFlags || {};
  const unlocks = getFeatureUnlocks(progress);
  const hasForge =
    (progress.base.buildings.weapon_forge || 0) >= 1 ||
    (progress.base.gridItems || []).some((i) => i.defId === 'weapon_forge') ||
    progress.unlockedWeapons.length > 1 ||
    Boolean(flags.baseForgeSeen);
  const hasEquippedWeapon =
    progress.selectedWeapon !== 'pulse_rifle' || Boolean(flags.weaponEquipSeen);
  const hasBossHint =
    Boolean(flags.bossDodgeSeen) || progress.clearedSectors.includes(1);
  const hasCitadelDefense =
    Boolean(flags.citadelDefenseSeen) || (progress.stats.siegesWon || 0) > 0;

  return (
    unlocks.citadelDefenseUnlocked &&
    hasForge &&
    hasEquippedWeapon &&
    hasBossHint &&
    hasCitadelDefense
  );
}

/**
 * Computes the current non-combat spotlight tutorial step.
 * Built with automatic softlock skipping: if the player already performed an action,
 * that step is silently bypassed.
 */
export function resolveMenuTutorialHint(ctx: MenuTutorialContext): ActiveTutorialHint | null {
  const { progress, activeTab, baseSubTab, heroSubTab, hasPendingBaseResources } = ctx;
  if (progress.tutorialCompleted) return null;

  const unlocks = getFeatureUnlocks(progress);
  const flags = progress.tutorialFlags || {};

  const hasForgeBuilt =
    (progress.base.buildings.weapon_forge || 0) >= 1 ||
    (progress.base.gridItems || []).some((i) => i.defId === 'weapon_forge');
  const hasNewWeaponUnlocked = progress.unlockedWeapons.length > 1;
  const hasEquippedNewWeapon = progress.selectedWeapon !== 'pulse_rifle';
  const hasPlayedCitadelDefense =
    (progress.stats.siegesWon || 0) > 0 || Boolean(flags.citadelDefenseSeen);

  // STEP 2: Base & Weapon Forge (triggers right after Level 1 is cleared)
  if (unlocks.baseUnlocked && !hasForgeBuilt && !hasNewWeaponUnlocked && !flags.baseForgeSeen) {
    if (activeTab !== 'base') {
      return {
        id: 'go_base',
        stepNumber: 2,
        totalSteps: 5,
        title: 'Искра · База открыта',
        message: 'Отличная победа! Перейди на «Базу», чтобы собирать ресурсы и открыть новое оружие.',
        targetSelector: '[data-tutorial-target="nav-base"]',
        mood: 'victory',
      };
    }

    if (baseSubTab !== 'grid') {
      return {
        id: 'base_forge',
        stepNumber: 2,
        totalSteps: 5,
        title: 'Искра · Сетка базы',
        message: 'Открой вкладку «Сетка», чтобы собирать ресурсы и возводить постройки.',
        targetSelector: '[data-tutorial-target="base-tab-grid"]',
        mood: 'calm',
      };
    }

    if (hasPendingBaseResources && !flags.baseCollectSeen) {
      return {
        id: 'base_forge',
        stepNumber: 2,
        totalSteps: 5,
        title: 'Искра · Сбор ресурсов',
        message: 'Жми «Собрать», чтобы забрать ресурсы базы. Затем построй Оружейную Кузницу Ур. 1!',
        targetSelector: '[data-tutorial-target="base-collect-all"]',
        mood: 'calm',
        ackLabel: 'Далее',
        ackFlag: 'baseCollectSeen',
      };
    }

    return {
      id: 'base_forge',
      stepNumber: 2,
      totalSteps: 5,
      title: 'Искра · Оружейная Кузница',
      message: 'Нажми «Построить» и возведи Оружейную Кузницу до 1 ур. (или Завод Сплавов), чтобы открыть новое оружие.',
      targetSelector: '[data-tutorial-target="base-build-btn"]',
      mood: 'victory',
      ackLabel: 'Понятно',
      ackFlag: 'baseForgeSeen',
    };
  }

  // STEP 3: Hero Arsenal & Equip newly unlocked weapon
  if (hasNewWeaponUnlocked && !hasEquippedNewWeapon && !flags.weaponEquipSeen) {
    if (activeTab !== 'hero') {
      return {
        id: 'go_hero_arsenal',
        stepNumber: 3,
        totalSteps: 5,
        title: 'Искра · Новое оружие',
        message: 'Открыта новая пушка! Перейди во вкладку «Герой», чтобы вооружить командира.',
        targetSelector: '[data-tutorial-target="nav-hero"]',
        mood: 'victory',
      };
    }

    if (heroSubTab !== 'arsenal') {
      return {
        id: 'go_hero_arsenal',
        stepNumber: 3,
        totalSteps: 5,
        title: 'Искра · Арсенал',
        message: 'Открой раздел «Оружие», чтобы выбрать новую пушку.',
        targetSelector: '[data-tutorial-target="hero-tab-arsenal"]',
        mood: 'calm',
      };
    }

    return {
      id: 'equip_weapon',
      stepNumber: 3,
      totalSteps: 5,
      title: 'Искра · Арсенал',
      message: 'Каждое новое оружие из Кузницы и с Боссов сильнее предыдущего. Нажми «Экипировать»!',
      targetSelector: '[data-tutorial-target="weapon-equip-new"]',
      mood: 'victory',
      ackLabel: 'Понятно',
      ackFlag: 'weaponEquipSeen',
    };
  }

  // STEP 5: Citadel Defense (triggers after Level 3 is cleared)
  if (unlocks.citadelDefenseUnlocked && !hasPlayedCitadelDefense) {
    if (activeTab !== 'base') {
      return {
        id: 'go_citadel_defense',
        stepNumber: 5,
        totalSteps: 5,
        title: 'Искра · Оборона Цитадели',
        message: 'После 3-го уровня открылась «Оборона Цитадели»! Загляни на Базу, чтобы испытать защиту.',
        targetSelector: '[data-tutorial-target="nav-base"]',
        mood: 'victory',
        ackLabel: 'Позже',
        ackFlag: 'citadelDefenseSeen',
      };
    }

    if (baseSubTab !== 'siege') {
      return {
        id: 'go_citadel_defense',
        stepNumber: 5,
        totalSteps: 5,
        title: 'Искра · Оборона Цитадели',
        message: 'Здесь твоя база сама отбивает осаду. Строй турели и стены, чтобы защитить Командный Центр.',
        targetSelector: '[data-tutorial-target="base-tab-siege"]',
        mood: 'victory',
        ackLabel: 'Понятно',
        ackFlag: 'citadelDefenseSeen',
      };
    }

    return {
      id: 'go_citadel_defense',
      stepNumber: 5,
      totalSteps: 5,
      title: 'Искра · К обороне!',
      message: 'Здесь твоя база сама отбивает осаду. Строй турели и стены, чтобы защитить Командный Центр.',
      targetSelector: '[data-tutorial-target="base-start-siege"]',
      mood: 'victory',
      ackLabel: 'Понятно',
      ackFlag: 'citadelDefenseSeen',
    };
  }

  return null;
}
