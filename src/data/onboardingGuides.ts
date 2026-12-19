export type OnboardingGuideId =
  | 'campaign_1_1'
  | 'campaign_1_2'
  | 'campaign_1_3_miniboss'
  | 'campaign_1_4_boss'
  | 'base_grid'
  | 'base_synthesis'
  | 'base_drones'
  | 'base_defense_2d'
  | 'reflex_polygon'
  | 'reflex_boss'
  | 'hero_arsenal'
  | 'quests_tab'
  | 'daily_rift'
  | 'endless_mode'
  | 'deep_raid';

export interface OnboardingGuideDef {
  id: OnboardingGuideId;
  badge: string;
  title: string;
  subtitle: string;
  accent: string;
  mood: 'calm' | 'alert' | 'victory';
  bullets: string[];
  actionLabel?: string;
}

export const ONBOARDING_GUIDES: Record<OnboardingGuideId, OnboardingGuideDef> = {
  campaign_1_1: {
    id: 'campaign_1_1',
    badge: 'Обучение · Уровень 1',
    title: 'Добро пожаловать на Рубеж!',
    subtitle: 'Основы боя на линиях',
    accent: '#2DD4BF',
    mood: 'calm',
    bullets: [
      'Тапай по любой дорожке (1–3 или 1–4) — Герой мгновенно перепрыгнет туда и откроет автоогонь.',
      'Внизу экрана расположены Навыки и Барьер — жми их, когда врагов становится много.',
      'Полоса Овердрайва копится от убийств: на 100% включай его для шквального огня!',
    ],
    actionLabel: 'В бой!',
  },
  campaign_1_2: {
    id: 'campaign_1_2',
    badge: 'Обучение · Уровень 2',
    title: 'Полевые события и комбо',
    subtitle: 'Тактические преимущества в бою',
    accent: '#F59E0B',
    mood: 'calm',
    bullets: [
      'На обычных уровнях появляются бонусы: золотая «⚡ Энерго-ячейка» (+20% урона на линии), «☄ Метеоритный дождь» и «✦ Конвой с кристаллами».',
      'Сочетай эффекты: Крио/Замедление + Крит вызывают «РАСКОЛ!» по соседним линиям.',
      'Ослабление/Коррозия + Крит или Навык запускают огненную «ДЕТОНАЦИЮ!» по области.',
    ],
    actionLabel: 'Понятно',
  },
  campaign_1_3_miniboss: {
    id: 'campaign_1_3_miniboss',
    badge: 'Обучение · Уровень 3',
    title: 'Внимание: Мини-босс!',
    subtitle: 'Предбоссовое испытание сектора',
    accent: '#C084FC',
    mood: 'alert',
    bullets: [
      'На каждом 3-м уровне сектора выходит подвижный Мини-босс — он умеет уклоняться между дорожками.',
      'Следи за его аурой: при золотом отражении на 2 сек смени линию, а невидимость сбивается AoE-навыком.',
      'Цель миссии — уничтожить именно Мини-босса. За него дают повышенную награду ресурсами!',
    ],
    actionLabel: 'К бою с Мини-боссом',
  },
  campaign_1_4_boss: {
    id: 'campaign_1_4_boss',
    badge: 'Обучение · Уровень 4',
    title: 'Босс сектора и боковые пушки',
    subtitle: 'Тактика против флагмана Роя',
    accent: '#FB7185',
    mood: 'alert',
    bullets: [
      'Корпус Босса занимает ровно 2 соседние линии — выстрелы по пустым линиям пролетают мимо.',
      'По краям стоят разрушаемые боковые пушки: пока они целы, урон по их линиям идёт только в пушку.',
      'Сломай боковые пушки, чтобы отключить их атаки! За первую победу над Боссом ты получишь Алмазы 💎 и трофейное оружие.',
    ],
    actionLabel: 'Штурмовать Босса!',
  },
  base_grid: {
    id: 'base_grid',
    badge: 'База · Сетка',
    title: 'Строительство Цитадели',
    subtitle: 'Твоя экономика и пассивные бонусы',
    accent: '#2DD4BF',
    mood: 'calm',
    bullets: [
      'Строй и улучшай Заводы, Реакторы и Турели на сетке — они приносят Сплав, Плазму и Наниты даже офлайн.',
      'Оружейная кузня открывает новые пушки, а кнопка «✦ Бонусы» сверху показывает все усиления для Кампании.',
      'Нажимай «Собрать всё», когда бункеры заполняются ресурсами.',
    ],
  },
  base_synthesis: {
    id: 'base_synthesis',
    badge: 'База · Синтез',
    title: 'Синтез, Протоколы и Гарнизон',
    subtitle: 'Превращай ресурсы в постоянную мощь',
    accent: '#38BDF8',
    mood: 'calm',
    bullets: [
      '«Переработка» позволяет обменивать избыток Сплава, Плазмы, Техноданных и Нанитов на нужные ресурсы и Ядра Роя.',
      '«Протоколы» дают постоянные усиления для всех режимов: ускорение стройки, шанс крита, комбо-реакции и пробитие пушек Боссов.',
      '«Гарнизон» усиливает турели, стены и Героя в 2D-Обороне базы.',
    ],
  },
  base_drones: {
    id: 'base_drones',
    badge: 'База · Дроны',
    title: 'Экспедиции дронов',
    subtitle: 'Пассивная добыча редких ресурсов',
    accent: '#60A5FA',
    mood: 'calm',
    bullets: [
      'Отправляй свободных дронов в рейды (от 15 минут до 12 часов) за Сплавом, Кристаллами, Нанитами и Ядрами Роя.',
      '12-часовая глубокая экспедиция приносит редкие Алмазы 💎.',
      'Улучшай протокол «Логистика дронов» в Синтезе, чтобы ускорить их возвращение.',
    ],
  },
  base_defense_2d: {
    id: 'base_defense_2d',
    badge: 'Режим · 2D-Оборона базы',
    title: 'Защити Штаб в 2D-бою!',
    subtitle: 'Свободное перемещение и тактические навыки',
    accent: '#2DD4BF',
    mood: 'alert',
    bullets: [
      'Левый джойстик — плавное движение и уклонение за зданиями; Герой стреляет автоматически по ближайшему врагу.',
      'Справа 3 навыка: «Рывок» (проскакивай сквозь пули), «Щит» (энергокупол) и «Ловушка» (удерживай и свайпни 360°, чтобы прицельно бросить приманку!).',
      'Следи за миникартой в правом верхнем углу и красными стрелками врагов за экраном. На 100% жми Ульту (её тип можно сменить по центру)!',
    ],
    actionLabel: 'Начать Оборону',
  },
  reflex_polygon: {
    id: 'reflex_polygon',
    badge: 'Режим · Полигон Реакции',
    title: 'Испытание скорости на 6–8 линиях',
    subtitle: 'Чистый скилл без прокачки',
    accent: '#38BDF8',
    mood: 'calm',
    bullets: [
      'Тапай по дорожкам, чтобы мгновенно сбивать волны врагов и уклоняться от ответных пуль, лазеров и мин (перегрева нет!).',
      'Уклонение от 4 вражеских атак заряжает «Перегрузку ×2» на 3 секунды.',
      'Каждый 10-й уровень — уникальный Босс с 5 жизнями ♥ и крупной наградой Алмазами 💎!',
    ],
    actionLabel: 'Начать испытание',
  },
  reflex_boss: {
    id: 'reflex_boss',
    badge: 'Полигон · Босс-бой',
    title: 'Босс Полигона Реакции',
    subtitle: 'Уклоняйся и лови окна урона',
    accent: '#FB7185',
    mood: 'alert',
    bullets: [
      'Красно-оранжевые коридоры со значком ⚠ — опасная зона, немедленно уходи на зелёные дорожки ✓!',
      'Герой автоматически стреляет, когда стоит на линии Босса. У тебя 5 жизней ♥.',
      'Когда Босс открывает золотую линию «×2 УРОН» — прыгай туда и сноси ему HP в двойном темпе!',
    ],
    actionLabel: 'К бою с Боссом',
  },
  hero_arsenal: {
    id: 'hero_arsenal',
    badge: 'Герой · Арсенал и Навыки',
    title: 'Вооружение и Лаборатория',
    subtitle: 'Настрой свой стиль боя',
    accent: '#F59E0B',
    mood: 'calm',
    bullets: [
      'Во вкладке «Арсенал» меняй пушки и улучшай характеристики Героя за Кристаллы.',
      'В «Навыках» открывай и комбинируй 3 активных навыка для Кампании, Рейда и Бездны.',
      'Новые трофейные пушки открываются за победы над Боссами секторов и в Оружейной кузне Базы.',
    ],
  },
  quests_tab: {
    id: 'quests_tab',
    badge: 'Задания и Достижения',
    title: 'Контракты и награды',
    subtitle: 'Дополнительный источник ресурсов',
    accent: '#FACC15',
    mood: 'victory',
    bullets: [
      'Выполняй 3 Ежедневных контракта (обновляются в 00:00), чтобы забрать бонусный сундук с Кристаллами и Сплавом.',
      'В разделе «Миссии» тебя ждут 150 сюжетных и боевых задач с Ядрами Роя и Алмазами 💎.',
    ],
  },
  daily_rift: {
    id: 'daily_rift',
    badge: 'Режим · Разлом дня',
    title: 'Ежедневное испытание с модификаторами',
    subtitle: 'Уникальный бой раз в сутки за Алмазы',
    accent: '#A855F7',
    mood: 'alert',
    bullets: [
      'Каждый день генерируется новый набор модификаторов, а сложность подстраивается под твою текущую мощь.',
      'Внимательно читай условия аномалий перед стартом и подбирай удобную пушку и навыки.',
      'За победу ты получаешь гарантированные Алмазы 💎 и поддерживаешь серию дней!',
    ],
  },
  endless_mode: {
    id: 'endless_mode',
    badge: 'Режим · Бездна «Рубеж»',
    title: 'Бесконечные волны на выживание',
    subtitle: 'Проверь предел своей сборки',
    accent: '#38BDF8',
    mood: 'calm',
    bullets: [
      'Враги становятся сильнее с каждой волной, а между волнами ты выбираешь временные усиления.',
      'Чем дальше пройдёшь — тем выше твой рекорд и щедрее награды ресурсами.',
    ],
  },
  deep_raid: {
    id: 'deep_raid',
    badge: 'Режим · Глубокий Рейд',
    title: 'Эндгейм-рейд с мутаторами',
    subtitle: 'Высокий риск — максимальные награды',
    accent: '#F43F5E',
    mood: 'alert',
    bullets: [
      'Выбирай дополнительные мутаторы сложности, чтобы поднять множитель рейтинга и наград.',
      'Накапливай рейтинг рейда и забирай веховые награды с редкими ресурсами и Алмазами 💎.',
    ],
  },
};

const STORAGE_KEY = 'rubezh_onboarding_guides_v1';

interface StoredOnboardingState {
  seen: Partial<Record<OnboardingGuideId, boolean>>;
  skippedAll: boolean;
}

function readState(): StoredOnboardingState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { seen: {}, skippedAll: false };
    const parsed = JSON.parse(raw);
    return {
      seen: parsed && typeof parsed.seen === 'object' ? parsed.seen : {},
      skippedAll: Boolean(parsed?.skippedAll),
    };
  } catch {
    return { seen: {}, skippedAll: false };
  }
}

function writeState(state: StoredOnboardingState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function shouldShowOnboardingGuide(id: OnboardingGuideId): boolean {
  const st = readState();
  if (st.skippedAll) return false;
  return !st.seen[id];
}

export function markOnboardingGuideSeen(id: OnboardingGuideId) {
  const st = readState();
  st.seen[id] = true;
  writeState(st);
}

export function skipAllOnboardingGuides() {
  const st = readState();
  st.skippedAll = true;
  writeState(st);
}

export function resetAllOnboardingGuides() {
  writeState({ seen: {}, skippedAll: false });
}
