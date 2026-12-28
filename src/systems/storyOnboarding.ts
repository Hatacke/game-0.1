import { PlayerProgress } from '../types/game';

export type StoryOnboardingStep =
  | 'intro_cinematic'
  | 'combat_1_1'
  | 'after_1_1_hero_unlock'
  | 'hero_upgrade_attack'
  | 'return_map_level_2'
  | 'combat_1_2_blitz'
  | 'after_1_2_base_unlock'
  | 'base_build_alloy'
  | 'base_collect_alloy'
  | 'base_build_turret'
  | 'base_siege_alarm'
  | 'base_siege_combat'
  | 'return_map_level_3'
  | 'after_1_3_quests_unlock'
  | 'before_1_4_boss_intro'
  | 'completed';

export type StoryTabId = 'map' | 'hero' | 'base' | 'quests';

export type StoryCurrencyId =
  | 'crystals'
  | 'alloy'
  | 'plasma'
  | 'nanites'
  | 'techData'
  | 'swarmCores'
  | 'diamonds'
  | 'streak';

export type StoryPostEventId =
  | 'post_1_4_reflex'
  | 'post_2_1_reactor'
  | 'post_2_2_forge'
  | 'post_2_4_daily_rift'
  | 'post_3_1_ult_lab'
  | 'post_3_2_drones'
  | 'post_3_4_lab_build'
  | 'post_3_4_skill_synth'
  | 'post_3_4_skill_upgrade'
  | 'post_30_deep_raid';

export const ALL_STORY_POST_EVENTS: StoryPostEventId[] = [
  'post_1_4_reflex',
  'post_2_1_reactor',
  'post_2_2_forge',
  'post_2_4_daily_rift',
  'post_3_1_ult_lab',
  'post_3_2_drones',
  'post_3_4_lab_build',
  'post_3_4_skill_synth',
  'post_3_4_skill_upgrade',
  'post_30_deep_raid',
];

export interface StoryOnboardingState {
  step: StoryOnboardingStep;
  completed: boolean;
  unlockedTabs: StoryTabId[];
  unlockedCurrencies: StoryCurrencyId[];
  seenModeIntros: string[];
  seenBuildingIntros: string[];
  seenStoryBeats: string[];
  lastRevealedMissionIndex: number;
  activePostEvent?: StoryPostEventId | null;
  completedPostEvents?: StoryPostEventId[];
}

export interface StoryUnlockBanner {
  id: string;
  tag: 'СИСТЕМА РАЗБЛОКИРОВАНА' | 'ДОСТУП ОТКРЫТ' | 'ПЕРЕХВАТ РОЯ';
  title: string;
  subtitle: string;
  speaker: 'iskra' | 'swarm';
  accent: 'teal' | 'amber' | 'crimson' | 'violet';
  dialogue: string;
  secondaryDialogue?: string;
  resourceIcon?: 'crystals' | 'alloy' | 'plasma' | 'nanites' | 'techData' | 'swarmCores' | 'diamonds';
}

export interface StorySpotlightSpec {
  id: string;
  step: StoryOnboardingStep;
  speaker: 'iskra' | 'swarm';
  title: string;
  message: string;
  targetSelector: string;
  accent: 'teal' | 'amber' | 'crimson';
  /** If true, shows a primary continue button instead of strictly requiring clicking targetSelector */
  actionButtonLabel?: string;
  /** Optional secondary badge e.g. 'ФАЗА 2 · ГЕРОЙ' */
  phaseLabel?: string;
  /** If true (post-boss 1..3 guided events), shows a secondary "Позже" button */
  allowDismissLater?: boolean;
}

export const STORY_ONBOARDING_STORAGE_KEY = 'coreward_story_onboarding_v1';
export const STORY_ONBOARDING_BACKUP_KEY = 'coreward_story_onboarding_admin_backup_v1';

export function createFreshStoryOnboardingState(): StoryOnboardingState {
  return {
    step: 'intro_cinematic',
    completed: false,
    unlockedTabs: ['map'],
    unlockedCurrencies: ['crystals'],
    seenModeIntros: [],
    seenBuildingIntros: [],
    seenStoryBeats: [],
    lastRevealedMissionIndex: 0,
    activePostEvent: null,
    completedPostEvents: [],
  };
}

export function createCompletedStoryOnboardingState(
  progress?: PlayerProgress,
  markAllPostEventsDone = false
): StoryOnboardingState {
  const revealed = Math.max(3, progress?.unlockedMissionIndex || 3);
  const isVeteran =
    markAllPostEventsDone ||
    Boolean(progress && ((progress.clearedSectors || []).includes(3) || (progress.unlockedMissionIndex || 0) >= 12));
  const hasPlayedDeepRaid =
    markAllPostEventsDone ||
    Boolean(progress && ((progress.deepRaid?.totalRuns || 0) > 0 || (progress.clearedSectors || []).includes(31)));
  const completedEvents: StoryPostEventId[] = isVeteran
    ? ALL_STORY_POST_EVENTS.filter((ev) => ev !== 'post_30_deep_raid' || hasPlayedDeepRaid)
    : [];
  return {
    step: 'completed',
    completed: true,
    unlockedTabs: ['map', 'hero', 'base', 'quests'],
    unlockedCurrencies: [
      'crystals',
      'alloy',
      'plasma',
      'nanites',
      'techData',
      'swarmCores',
      'diamonds',
      'streak',
    ],
    seenModeIntros: ['reflex', 'daily_rift', 'deep_raid', 'endless'],
    seenBuildingIntros: ['weapon_forge', 'ult_lab', 'synthesis', 'drones', 'diamond_mine', 'mastery_lv10'],
    seenStoryBeats: ['boss_1_4', 'four_lanes_act1', 'act1_finale', 'first_new_weapon', 'first_new_skill'],
    lastRevealedMissionIndex: revealed,
    activePostEvent: null,
    completedPostEvents: completedEvents,
  };
}

export function saveStoryOnboardingToLocal(state: StoryOnboardingState): void {
  try {
    window.localStorage.setItem(STORY_ONBOARDING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStoryOnboardingFromLocal(): StoryOnboardingState | null {
  try {
    const raw = window.localStorage.getItem(STORY_ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoryOnboardingState>;
    if (!parsed) return null;
    if (parsed.completed) {
      return {
        step: 'completed',
        completed: true,
        unlockedTabs: ['map', 'hero', 'base', 'quests'],
        unlockedCurrencies: [
          'crystals',
          'alloy',
          'plasma',
          'nanites',
          'techData',
          'swarmCores',
          'diamonds',
          'streak',
        ],
        seenModeIntros: Array.isArray(parsed.seenModeIntros) ? parsed.seenModeIntros : [],
        seenBuildingIntros: Array.isArray(parsed.seenBuildingIntros) ? parsed.seenBuildingIntros : [],
        seenStoryBeats: Array.isArray(parsed.seenStoryBeats) ? parsed.seenStoryBeats : [],
        lastRevealedMissionIndex:
          typeof parsed.lastRevealedMissionIndex === 'number' ? parsed.lastRevealedMissionIndex : 3,
        activePostEvent: null,
        completedPostEvents: Array.isArray(parsed.completedPostEvents)
          ? (parsed.completedPostEvents as StoryPostEventId[])
          : [...ALL_STORY_POST_EVENTS],
      };
    }
    if (typeof parsed.step !== 'string') return null;
    return {
      step: parsed.step as StoryOnboardingStep,
      completed: Boolean(parsed.completed),
      unlockedTabs: Array.isArray(parsed.unlockedTabs) ? (parsed.unlockedTabs as StoryTabId[]) : ['map'],
      unlockedCurrencies: Array.isArray(parsed.unlockedCurrencies)
        ? (parsed.unlockedCurrencies as StoryCurrencyId[])
        : ['crystals'],
      seenModeIntros: Array.isArray(parsed.seenModeIntros) ? parsed.seenModeIntros : [],
      seenBuildingIntros: Array.isArray(parsed.seenBuildingIntros) ? parsed.seenBuildingIntros : [],
      seenStoryBeats: Array.isArray(parsed.seenStoryBeats) ? parsed.seenStoryBeats : [],
      lastRevealedMissionIndex:
        typeof parsed.lastRevealedMissionIndex === 'number' ? parsed.lastRevealedMissionIndex : 0,
      activePostEvent: (parsed.activePostEvent as StoryPostEventId | null) ?? null,
      completedPostEvents: Array.isArray(parsed.completedPostEvents)
        ? (parsed.completedPostEvents as StoryPostEventId[])
        : [],
    };
  } catch {
    return null;
  }
}

/**
 * Guarantees backward compatibility for existing saves:
 * if player already cleared Level 1+ or built Alloy Factory and has no explicit storyOnboarding state,
 * mark story onboarding as completed so nothing is ever hidden from veteran players.
 */
export function resolveInitialStoryOnboarding(progress: PlayerProgress): StoryOnboardingState {
  if (progress.storyOnboarding) {
    if (progress.storyOnboarding.completed) {
      return createCompletedStoryOnboardingState(progress, true);
    }
    if (typeof progress.storyOnboarding.step === 'string') {
      return progress.storyOnboarding;
    }
  }

  const fromLocal = loadStoryOnboardingFromLocal();
  const hasAnyLegacyProgress =
    (progress.unlockedMissionIndex || 0) > 0 ||
    Object.values(progress.missionStars || {}).some((s) => s > 0) ||
    (progress.base?.buildings?.alloy_factory || 0) > 0 ||
    (progress.clearedSectors || []).length > 0 ||
    Boolean(progress.tutorialCompleted);

  if (hasAnyLegacyProgress) {
    // If local state is explicitly completed or veteran save has no onboarding state -> completed
    if (fromLocal && !fromLocal.completed && (progress.unlockedMissionIndex || 0) <= 3) {
      return fromLocal;
    }
    return createCompletedStoryOnboardingState(progress);
  }

  if (fromLocal) {
    return fromLocal;
  }

  return createFreshStoryOnboardingState();
}

export function isTabVisibleInOnboarding(
  tab: StoryTabId,
  state: StoryOnboardingState,
  adminUnlockAll: boolean
): boolean {
  if (adminUnlockAll || state.completed) return true;
  return state.unlockedTabs.includes(tab);
}

export function isBottomNavVisibleInOnboarding(
  state: StoryOnboardingState,
  adminUnlockAll: boolean
): boolean {
  if (adminUnlockAll || state.completed) return true;
  return state.step !== 'intro_cinematic' && state.step !== 'combat_1_1';
}

export function isCurrencyVisibleInOnboarding(
  currency: StoryCurrencyId,
  state: StoryOnboardingState,
  progress: PlayerProgress,
  adminUnlockAll: boolean
): boolean {
  if (adminUnlockAll || state.completed) return true;
  if (currency === 'crystals') return true;
  if (state.unlockedCurrencies.includes(currency)) return true;

  // Dynamic progressive unlocks during onboarding: strict gating until Base opens
  const baseOpen = state.unlockedTabs.includes('base');
  if (currency === 'alloy') {
    return baseOpen;
  }
  if (currency === 'plasma') {
    return (
      baseOpen &&
      ((progress.plasma || 0) > 0 ||
        Boolean(progress.base?.gridItems?.some((i) => i.defId === 'plasma_synthesizer')))
    );
  }
  if (currency === 'nanites') {
    return (
      baseOpen &&
      ((progress.nanites || 0) > 0 ||
        Boolean(progress.base?.gridItems?.some((i) => i.defId === 'nano_incubator')))
    );
  }
  if (currency === 'techData') {
    return (
      baseOpen &&
      ((progress.techData || 0) > 0 || (progress.base?.buildings?.synthesis_lab || 0) > 0)
    );
  }
  if (currency === 'swarmCores') {
    return baseOpen && ((progress.swarmCores || 0) > 0 || (progress.clearedSectors || []).length >= 1);
  }
  if (currency === 'diamonds') {
    return (progress.diamonds || 0) > 0 || (progress.clearedSectors || []).includes(1);
  }
  if (currency === 'streak') {
    return state.unlockedTabs.includes('quests') || (progress.unlockedMissionIndex || 0) >= 3;
  }
  return false;
}

export interface StoryMenuContext {
  state: StoryOnboardingState;
  progress: PlayerProgress;
  activeTab: StoryTabId;
  mapSubMode?: 'campaign' | 'endless' | 'reflex' | 'deep_raid';
  baseSubTab: 'grid' | 'lab' | 'ops' | 'siege';
  heroSubTab: 'arsenal' | 'skills' | 'squad' | 'modules' | 'codex' | 'profile';
  hasPendingAlloyCollect: boolean;
  adminUnlockAll: boolean;
  inCombat: boolean;
  hasModalOpen: boolean;
  /** Allows Admin preview of a post-event spotlight even if adminUnlockAll is ON */
  forcePostEventSpotlight?: boolean;
}

function resolvePostEventSpotlight(ctx: StoryMenuContext): StorySpotlightSpec | null {
  const { state, activeTab, mapSubMode = 'campaign', baseSubTab, heroSubTab } = ctx;
  const ev = state.activePostEvent;
  if (!ev) return null;

  const buildGuidedBaseSpotlight = (
    id: string,
    phaseLabel: string,
    buildingTitle: string,
    desc: string
  ): StorySpotlightSpec => {
    if (activeTab !== 'base') {
      return {
        id: `${id}_nav_base`,
        step: 'completed',
        speaker: 'iskra',
        phaseLabel,
        title: `Искра · ${buildingTitle}`,
        message: `${desc} Открой вкладку «База»!`,
        targetSelector: '[data-tutorial-target="nav-base"]',
        accent: 'amber',
        allowDismissLater: true,
      };
    }
    if (baseSubTab !== 'grid') {
      return {
        id: `${id}_tab_grid`,
        step: 'completed',
        speaker: 'iskra',
        phaseLabel,
        title: `Искра · Сетка базы`,
        message: `Перейди на «Сетку», чтобы установить «${buildingTitle}».`,
        targetSelector: '[data-tutorial-target="base-tab-grid"]',
        accent: 'teal',
        allowDismissLater: true,
      };
    }
    return {
      id: `${id}_build_btn`,
      step: 'completed',
      speaker: 'iskra',
      phaseLabel,
      title: `Искра · Построй «${buildingTitle}»`,
      message: `Нажми «Строить» и поставь «${buildingTitle}» на сетку — первая сборка завершится мгновенно!`,
      targetSelector: '[data-story-target="base-build-open"]',
      accent: 'amber',
      allowDismissLater: true,
    };
  };

  switch (ev) {
    case 'post_1_4_reflex':
      if (activeTab !== 'map') {
        return {
          id: 'post_reflex_nav_map',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · ПОЛИГОН',
          title: 'Искра · Полигон Реакции открыт!',
          message: 'Вернись на «Карту» — открыт скоростной тренажёр с наградами в Алмазах!',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'teal',
          allowDismissLater: true,
        };
      }
      if (mapSubMode !== 'reflex') {
        return {
          id: 'post_reflex_tab',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · ПОЛИГОН',
          title: 'Искра · Полигон Реакции',
          message: 'Открой вкладку «Полигон» — здесь проверяется чистая реакция и выдаются Алмазы!',
          targetSelector: '[data-story-target="map-mode-reflex"]',
          accent: 'teal',
          allowDismissLater: true,
        };
      }
      return {
        id: 'post_reflex_start',
        step: 'completed',
        speaker: 'iskra',
        phaseLabel: 'ПОЛИГОН · ИСПЫТАНИЕ 1',
        title: 'Искра · Запусти испытание',
        message: 'Нажми «Начать Испытание», чтобы опробовать Полигон Реакции!',
        targetSelector: '[data-story-target="reflex-start-btn"]',
        accent: 'amber',
        allowDismissLater: true,
      };

    case 'post_2_1_reactor':
      return buildGuidedBaseSpotlight(
        'post_reactor',
        'БАЗА · ЭНЕРГИЯ',
        'Энергореактор',
        'Новым турелям и цехам нужна энергия (МВт)!'
      );

    case 'post_2_2_forge':
      return buildGuidedBaseSpotlight(
        'post_forge',
        'БАЗА · ВООРУЖЕНИЕ',
        'Оружейная Кузница',
        'Пора усилить пушку Героя — Кузница сразу откроет новое оружие!'
      );

    case 'post_2_4_daily_rift':
      if (activeTab !== 'map') {
        return {
          id: 'post_rift_nav_map',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · РАЗЛОМ ДНЯ',
          title: 'Искра · Разлом дня открыт!',
          message: 'Перейди на «Карту» — после 2-го Босса открылся ежедневный особый бой!',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'amber',
          allowDismissLater: true,
        };
      }
      if (mapSubMode !== 'campaign') {
        return {
          id: 'post_rift_tab_campaign',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · РАЗЛОМ ДНЯ',
          title: 'Искра · К Разлому дня',
          message: 'Открой «Кампанию» — сверху появилась карточка «Разлом дня».',
          targetSelector: '[data-story-target="map-mode-campaign"]',
          accent: 'amber',
          allowDismissLater: true,
        };
      }
      return {
        id: 'post_rift_card',
        step: 'completed',
        speaker: 'iskra',
        phaseLabel: 'ЕЖЕДНЕВНЫЙ БОЙ · РАЗЛОМ ДНЯ',
        title: 'Искра · Разлом дня',
        message: 'Нажми на «Разлом дня» — каждый день здесь новые модификаторы и награда в Алмазах и Ядрах Роя!',
        targetSelector: '[data-story-target="daily-rift-card"]',
        accent: 'amber',
        allowDismissLater: true,
      };

    case 'post_3_1_ult_lab':
      return buildGuidedBaseSpotlight(
        'post_ult_lab',
        'БАЗА · УЛЬТЫ',
        'Лаборатория Ульт',
        'Открой доступ к 10 боевым Ультам для Обороны базы!'
      );

    case 'post_3_2_drones':
      return buildGuidedBaseSpotlight(
        'post_drones',
        'БАЗА · ЭКСПЕДИЦИИ',
        'Ангар Экспедиций',
        'Запусти автономных дронов — они будут приносить ресурсы, пока ты в бою!'
      );

    case 'post_3_4_lab_build':
      return buildGuidedBaseSpotlight(
        'post_lab_build',
        'НАВЫКИ · ШАГ 1/3',
        'Лаборатория Синтеза',
        'После 3-го Босса открылось древо технологий навыков!'
      );

    case 'post_3_4_skill_synth':
      if (activeTab !== 'base') {
        return {
          id: 'post_synth_nav_base',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НАВЫКИ · ШАГ 2/3',
          title: 'Искра · Создание навыков',
          message: 'Лаборатория готова! Перейди на «Базу», чтобы открыть вкладку «Синтез».',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'teal',
          allowDismissLater: true,
        };
      }
      if (baseSubTab !== 'lab') {
        return {
          id: 'post_synth_tab_lab',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НАВЫКИ · ШАГ 2/3',
          title: 'Искра · Центр Синтеза',
          message: 'Открой вкладку «Синтез» — здесь создаются новые активные навыки за Сплав и Техноданные!',
          targetSelector: '[data-story-target="base-tab-lab"]',
          accent: 'teal',
          allowDismissLater: true,
        };
      }
      return {
        id: 'post_synth_skills_sec',
        step: 'completed',
        speaker: 'iskra',
        phaseLabel: 'НАВЫКИ · ШАГ 2/3',
        title: 'Искра · Синтез нового навыка',
        message: 'Перейди в раздел «Навыки» и синтезируй новый навык — затем перейдём к улучшению навыков у Героя!',
        targetSelector: '[data-story-target="lab-section-skills"]',
        accent: 'amber',
        actionButtonLabel: 'К улучшению навыков',
        allowDismissLater: true,
      };

    case 'post_3_4_skill_upgrade':
      if (activeTab !== 'hero') {
        return {
          id: 'post_upg_nav_hero',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НАВЫКИ · ШАГ 3/3',
          title: 'Искра · Улучшение навыков',
          message: 'Отлично! Теперь открой вкладку «Герой», чтобы экипировать и улучшить навыки.',
          targetSelector: '[data-tutorial-target="nav-hero"]',
          accent: 'teal',
          allowDismissLater: true,
        };
      }
      if (heroSubTab !== 'skills') {
        return {
          id: 'post_upg_tab_skills',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НАВЫКИ · ШАГ 3/3',
          title: 'Искра · Отсек навыков',
          message: 'Нажми «Навыки» — здесь можно ставить навыки в 3 слота и повышать их уровень!',
          targetSelector: '[data-story-target="hero-tab-skills"]',
          accent: 'amber',
          allowDismissLater: true,
        };
      }
      return {
        id: 'post_upg_skill_done',
        step: 'completed',
        speaker: 'iskra',
        phaseLabel: 'НАВЫКИ · ШАГ 3/3',
        title: 'Искра · Усиль навык!',
        message: 'Выбери любой открытый навык и нажми «Улучшить», чтобы усилить его урон и сократить перезарядку!',
        targetSelector: '[data-story-target="hero-tab-skills"]',
        accent: 'amber',
        actionButtonLabel: 'Понятно, готово!',
        allowDismissLater: true,
      };

    case 'post_30_deep_raid':
      if (activeTab !== 'map') {
        return {
          id: 'post_raid_nav_map',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · ГЛУБОКИЙ РЕЙД',
          title: 'Искра · Глубокий Рейд открыт!',
          message: 'Перейди на «Карту» — после Акта III открылся прорыв в глубинные слои Разлома!',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'crimson',
          allowDismissLater: true,
        };
      }
      if (mapSubMode !== 'deep_raid') {
        return {
          id: 'post_raid_tab',
          step: 'completed',
          speaker: 'iskra',
          phaseLabel: 'НОВЫЙ РЕЖИМ · ГЛУБОКИЙ РЕЙД',
          title: 'Искра · Открой вкладку «Рейд»',
          message: 'Нажми «Рейд» — здесь каждый час меняется сектор, а мутаторы риска умножают награду и приносят Ядра Роя!',
          targetSelector: '[data-story-target="map-mode-deep-raid"]',
          accent: 'crimson',
          allowDismissLater: true,
        };
      }
      return {
        id: 'post_raid_start_tutorial',
        step: 'completed',
        speaker: 'iskra',
        phaseLabel: 'ОБУЧЕНИЕ · ГЛУБОКИЙ РЕЙД',
        title: 'Искра · Тренировочный прорыв',
        message: 'Запусти короткий тренировочный Рейд (3 волны + Босс с мутатором «Форсаж Роя»), чтобы освоить механику прорыва!',
        targetSelector: '[data-story-target="deep-raid-start-btn"]',
        accent: 'amber',
        allowDismissLater: true,
      };

    default:
      return null;
  }
}

/**
 * Resolves the active spotlight instruction for non-combat screens.
 * Never blocks when Admin "Открыть все уровни и режимы" is ON,
 * except during explicit Admin preview of a post-event spotlight.
 */
export function resolveStoryMenuSpotlight(ctx: StoryMenuContext): StorySpotlightSpec | null {
  const {
    state,
    progress,
    activeTab,
    baseSubTab,
    heroSubTab,
    hasPendingAlloyCollect,
    adminUnlockAll,
    inCombat,
    hasModalOpen,
    forcePostEventSpotlight,
  } = ctx;

  if (inCombat || hasModalOpen) return null;
  if (forcePostEventSpotlight && state.activePostEvent) {
    return resolvePostEventSpotlight(ctx);
  }
  if (adminUnlockAll) return null;
  if (state.completed) {
    return resolvePostEventSpotlight(ctx);
  }

  switch (state.step) {
    case 'combat_1_1':
      return {
        id: 'story_launch_1_1',
        step: 'combat_1_1',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 1 · ПЕРВЫЙ БОЙ',
        title: 'Искра · Боевая тревога',
        message: 'Авангард Роя на подходе! Запускай Уровень 1, чтобы отразить первую волну.',
        targetSelector: '[data-story-target="mission-1-1"]',
        accent: 'teal',
      };

    case 'after_1_1_hero_unlock':
      if (activeTab !== 'hero') {
        return {
          id: 'story_open_hero',
          step: 'after_1_1_hero_unlock',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 2 · ГЕРОЙ',
          title: 'Искра · Модуль вооружения',
          message: 'Кристаллы собраны. Открой вкладку «Герой», чтобы усилить орудия Бастиона перед следующей волной!',
          targetSelector: '[data-tutorial-target="nav-hero"]',
          accent: 'teal',
        };
      }
      return null;

    case 'hero_upgrade_attack':
      if (activeTab !== 'hero') {
        return {
          id: 'story_go_hero_for_atk',
          step: 'hero_upgrade_attack',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 2 · ГЕРОЙ',
          title: 'Искра · Усиление урона',
          message: 'Перейди во вкладку «Герой», чтобы прокачать модуль «Урон».',
          targetSelector: '[data-tutorial-target="nav-hero"]',
          accent: 'teal',
        };
      }
      if (heroSubTab !== 'modules') {
        return {
          id: 'story_open_hero_modules',
          step: 'hero_upgrade_attack',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 2 · МОДУЛИ',
          title: 'Искра · Отсек модулей',
          message: 'Перейди в «Модули», чтобы установить первый апгрейд «Урона».',
          targetSelector: '[data-story-target="hero-tab-modules"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_buy_attack',
        step: 'hero_upgrade_attack',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 2 · ПРОКАЧКА',
        title: 'Искра · Усиль орудие',
        message: 'Нажми «Улучшить» на модуле «Урон» — это навсегда повысит огневую мощь Героя!',
        targetSelector: '[data-story-target="hero-upgrade-attack"]',
        accent: 'amber',
      };

    case 'return_map_level_2':
      if (activeTab !== 'map') {
        return {
          id: 'story_return_map_2',
          step: 'return_map_level_2',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 3 · БЛИЦ-ПРОРЫВ',
          title: 'Искра · Маршрут проложен',
          message: 'Оружие усилено! Возвращайся на «Карту» — впереди Уровень 2 (Блиц-прорыв).',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_launch_1_2',
        step: 'return_map_level_2',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 3 · БЛИЦ-ПРОРЫВ',
        title: 'Искра · Уровень 2 открыт',
        message: 'Нажми на Уровень 2: там откроется полный набор навыков и шкала Овердрайва!',
        targetSelector: '[data-story-target="mission-1-2"]',
        accent: 'amber',
      };

    case 'after_1_2_base_unlock':
      if (activeTab !== 'base') {
        return {
          id: 'story_open_base',
          step: 'after_1_2_base_unlock',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 4 · БАЗА',
          title: 'Искра · Аванпост открыт',
          message: 'Сектор стабилизирован! Переходим на «Базу» — пора запустить производство Сплава и оборону.',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'teal',
        };
      }
      return null;

    case 'base_build_alloy':
      if (activeTab !== 'base') {
        return {
          id: 'story_go_base_alloy',
          step: 'base_build_alloy',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 4 · СТРОЙКА',
          title: 'Искра · Аванпост',
          message: 'Открой вкладку «База», чтобы построить первый Завод Сплавов.',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'teal',
        };
      }
      if (baseSubTab !== 'grid') {
        return {
          id: 'story_base_grid_alloy',
          step: 'base_build_alloy',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 4 · СТРОЙКА',
          title: 'Искра · Сетка базы',
          message: 'Перейди на «Сетку», чтобы разместить Завод Сплавов.',
          targetSelector: '[data-tutorial-target="base-tab-grid"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_build_alloy_btn',
        step: 'base_build_alloy',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 4 · ЗАВОД СПЛАВОВ',
        title: 'Искра · Запусти добычу',
        message: 'Открой «Строить», выбери «Завод Сплавов» и поставь его на сетку. Первая постройка завершится мгновенно!',
        targetSelector: '[data-story-target="base-build-open"]',
        accent: 'amber',
      };

    case 'base_collect_alloy':
      if (activeTab !== 'base') {
        return {
          id: 'story_go_base_collect',
          step: 'base_collect_alloy',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 4 · СБОР РЕСУРСОВ',
          title: 'Искра · Собери Сплав',
          message: 'Вернись на «Базу», чтобы собрать первую партию Сплава.',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_collect_alloy_btn',
        step: 'base_collect_alloy',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 4 · СБОР РЕСУРСОВ',
        title: 'Искра · Первая добыча',
        message: hasPendingAlloyCollect
          ? 'Завод готов! Нажми «Собрать» или тапни по значку Сплава над Заводом.'
          : 'Завод запущен и производит Сплав! Переходим к установке первой оборонительной турели.',
        targetSelector: '[data-tutorial-target="base-collect-all"]',
        accent: 'amber',
        actionButtonLabel: hasPendingAlloyCollect ? undefined : 'Далее к турели',
      };

    case 'base_build_turret':
      if (activeTab !== 'base') {
        return {
          id: 'story_go_base_turret',
          step: 'base_build_turret',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 4 · ОБОРОНА БАЗЫ',
          title: 'Искра · Установи турель',
          message: 'Перейди на «Базу» и построй первую оборонительную турель!',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_build_turret_btn',
        step: 'base_build_turret',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 4 · ПЕРВАЯ ТУРЕЛЬ',
        title: 'Искра · Защити Штаб',
        message: 'Нажми «Строить» и установи «Турельный Периметр» рядом со Штабом — он строится мгновенно!',
        targetSelector: '[data-story-target="base-build-open"]',
        accent: 'amber',
      };

    case 'base_siege_alarm':
      if (activeTab !== 'base') {
        return {
          id: 'story_go_base_siege',
          step: 'base_siege_alarm',
          speaker: 'swarm',
          phaseLabel: 'ФАЗА 5 · ТРЕВОГА ОСАДЫ',
          title: 'ПЕРЕХВАТ РОЯ · ШТУРМ БАЗЫ',
          message: '«Обнаружен источник энергии. Высылаю штурмовой отряд на аванпост!» — Бегом на «Базу»!',
          targetSelector: '[data-tutorial-target="nav-base"]',
          accent: 'crimson',
        };
      }
      if (baseSubTab !== 'siege') {
        return {
          id: 'story_open_siege_tab',
          step: 'base_siege_alarm',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 5 · ОБОРОНА БАЗЫ',
          title: 'Искра · Они идут на Штаб!',
          message: 'Открой вкладку «Оборона» — выводим боевой экзокостюм на защиту аванпоста!',
          targetSelector: '[data-tutorial-target="base-tab-siege"]',
          accent: 'crimson',
        };
      }
      return {
        id: 'story_start_siege_1',
        step: 'base_siege_alarm',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 5 · ОСАДА 1',
        title: 'Искра · Запуск обороны',
        message: 'Жми «В Оборону»! Управляй Героем джойстиком, используй навыки и Ульту прямо от корпуса!',
        targetSelector: '[data-story-target="base-siege-start"]',
        accent: 'crimson',
      };

    case 'return_map_level_3':
      if (activeTab !== 'map') {
        return {
          id: 'story_return_map_3',
          step: 'return_map_level_3',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 6 · МИНИ-БОСС',
          title: 'Искра · Осада отбита!',
          message: 'Отличная защита аванпоста! Возвращайся на «Карту» к Уровню 3 — там ждёт первый Мини-босс.',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'teal',
        };
      }
      return {
        id: 'story_launch_1_3',
        step: 'return_map_level_3',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 6 · МИНИ-БОСС',
        title: 'Искра · Уровень 3 открыт',
        message: 'Запускай Уровень 3 и разгроми элитного Мини-босса Сектора 1!',
        targetSelector: '[data-story-target="mission-1-3"]',
        accent: 'amber',
      };

    case 'after_1_3_quests_unlock':
      if (activeTab !== 'quests') {
        return {
          id: 'story_open_quests',
          step: 'after_1_3_quests_unlock',
          speaker: 'iskra',
          phaseLabel: 'ФАЗА 6 · ЗАДАНИЯ',
          title: 'Искра · Вкладка «Задания»',
          message: 'Открыт журнал контрактов и Кодекс! Зайди в «Задания» и забери первую выполненную награду.',
          targetSelector: '[data-story-target="nav-quests"]',
          accent: 'amber',
        };
      }
      return {
        id: 'story_claim_first_quest',
        step: 'after_1_3_quests_unlock',
        speaker: 'iskra',
        phaseLabel: 'ФАЗА 6 · ПЕРВАЯ НАГРАДА',
        title: 'Искра · Забери награду',
        message: 'Нажми на кнопку получения награды — и мы готовы к штурму Главного Босса Сектора 1!',
        targetSelector: '[data-story-target="quest-claim-first"]',
        accent: 'amber',
        actionButtonLabel: 'К Боссу Сектора 1',
      };

    case 'before_1_4_boss_intro':
      if (activeTab !== 'map') {
        return {
          id: 'story_return_map_4',
          step: 'before_1_4_boss_intro',
          speaker: 'swarm',
          phaseLabel: 'ФИНАЛ СЕКТОРА 1 · БОСС',
          title: 'ПЕРЕХВАТ · СТРАЖ ПЕРИМЕТРА',
          message: '«Ничтожный аванпост. Я сотру твой Бастион в пыль!» — Возвращайся на «Карту» к Боссу!',
          targetSelector: '[data-story-target="nav-map"]',
          accent: 'crimson',
        };
      }
      return {
        id: 'story_launch_1_4',
        step: 'before_1_4_boss_intro',
        speaker: 'iskra',
        phaseLabel: 'ФИНАЛ СЕКТОРА 1 · БОСС',
        title: 'Искра · Тактика против Босса',
        message: 'Запускай Уровень 4! Ломай боковые модули Босса и уводи огонь с красных зон телеграфии.',
        targetSelector: '[data-story-target="mission-1-4"]',
        accent: 'crimson',
      };

    default:
      return null;
  }
}

export const STORY_MODE_INTROS: Record<string, StoryUnlockBanner> = {
  reflex: {
    id: 'mode_reflex',
    tag: 'ДОСТУП ОТКРЫТ',
    title: 'Полигон Реакции',
    subtitle: 'Тренировочный симулятор · 5–7 дорожек',
    speaker: 'iskra',
    accent: 'teal',
    dialogue:
      'Тренировочный симулятор на чистый рефлекс: здесь твоё оружие и прокачка отключены — всё решает скорость реакции на 5–7 дорожках!',
  },
  daily_rift: {
    id: 'mode_daily_rift',
    tag: 'ПЕРЕХВАТ РОЯ',
    title: 'Разлом дня',
    subtitle: 'Ежедневная аномалия · 2 модификатора',
    speaker: 'swarm',
    accent: 'crimson',
    dialogue:
      'Зафиксирован нестабильный пространственный разлом с двумя случайными модификаторами. Чем выше риск — тем ценнее награда!',
  },
  deep_raid: {
    id: 'mode_deep_raid',
    tag: 'ДОСТУП ОТКРЫТ',
    title: 'Глубокий Рейд',
    subtitle: 'Экспедиция из 7 комнат · Перенос ОЗ и карт',
    speaker: 'iskra',
    accent: 'violet',
    dialogue:
      'Открыт маршрут в Глубокий Рейд: 7 комнат подряд с переносом прочности Бастиона, Roguelite-картами и переходом на 4 линии!',
  },
  endless: {
    id: 'mode_endless',
    tag: 'ДОСТУП ОТКРЫТ',
    title: 'Бездна (Рубеж)',
    subtitle: 'Бесконечное выживание · Таблица волн',
    speaker: 'iskra',
    accent: 'amber',
    dialogue:
      'Открыт бесконечный рубеж выживания! Держи оборону как можно дольше — на 51-й волне поле расширится до 4 линий, а за рекорды дают редкие титулы и облик.',
  },
};

export const STORY_BUILDING_INTROS: Record<string, StoryUnlockBanner> = {
  weapon_forge: {
    id: 'bldg_weapon_forge',
    tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
    title: 'Оружейная Кузница',
    subtitle: 'Крафт и чертежи новых орудий',
    speaker: 'iskra',
    accent: 'amber',
    dialogue:
      'Оружейная Кузница готова! Улучшай её уровень, чтобы открывать мощные пушки для кампании и Обороны базы.',
  },
  ult_lab: {
    id: 'bldg_ult_lab',
    tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
    title: 'Лаборатория Ульт',
    subtitle: '10 боевых Ульт для Обороны базы',
    speaker: 'iskra',
    accent: 'violet',
    dialogue:
      'Каждый уровень Лаборатории Ульт открывает новую, более разрушительную Ульту Героя, исходящую прямо от его корпуса в Обороне базы!',
  },
  synthesis: {
    id: 'bldg_synthesis',
    tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
    title: 'Центр Синтеза',
    subtitle: 'Переработка · Протоколы · Гарнизон',
    speaker: 'iskra',
    accent: 'teal',
    dialogue:
      'Центр Синтеза запущен! Перерабатывай ресурсы, активируй боевые Протоколы и усиливай Гарнизон аванпоста.',
    resourceIcon: 'plasma',
  },
  drones: {
    id: 'bldg_drones',
    tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
    title: 'Ангар Экспедиций (Дроны)',
    subtitle: 'Автономная добыча ресурсов',
    speaker: 'iskra',
    accent: 'teal',
    dialogue:
      'Ангар дронов активен! Отправляй разведдронов в экспедиции, чтобы получать Сплав, Кристаллы, Плазму и Алмазы даже офлайн.',
    resourceIcon: 'alloy',
  },
  diamond_mine: {
    id: 'bldg_diamond_mine',
    tag: 'ДОСТУП ОТКРЫТ',
    title: 'Шахта алмазов',
    subtitle: 'Трофей Акта I · Добыча Алмазов',
    speaker: 'iskra',
    accent: 'amber',
    dialogue:
      'Акт I пройден! На Базе открылась Шахта алмазов — собирай Алмазы для легендарных пушек и редких обликов.',
    resourceIcon: 'diamonds',
  },
  mastery_lv10: {
    id: 'bldg_mastery_lv10',
    tag: 'СИСТЕМА РАЗБЛОКИРОВАНА',
    title: 'Модули Мастерства',
    subtitle: 'Усиление зданий Ур. 10 и 15 за Ядра Роя',
    speaker: 'iskra',
    accent: 'crimson',
    dialogue:
      'Первое здание достигло 10-го уровня! Теперь ты можешь активировать Модули Мастерства за Ядра Роя для мощных постоянных бонусов.',
    resourceIcon: 'swarmCores',
  },
};
