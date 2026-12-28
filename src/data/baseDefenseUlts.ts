export type BaseDefenseUltId =
  | 'circular_barrage'
  | 'stasis_dome'
  | 'aegis_ward'
  | 'orbital_burn'
  | 'tesla_storm'
  | 'carpet_salvo'
  | 'gravity_singularity'
  | 'intercept_squadron'
  | 'annihilation_beam'
  | 'supernova_collapse';

export type BaseDefenseUltIconKey =
  | 'crosshair'
  | 'snowflake'
  | 'shield'
  | 'flame'
  | 'zap'
  | 'rocket'
  | 'orbit'
  | 'radar'
  | 'ray'
  | 'sun';

export interface BaseDefenseUltDef {
  id: BaseDefenseUltId;
  unlockLabLevel: number;
  name: string;
  shortName: string;
  powerIndexPct: number;
  durationSec: number;
  chargeSec: number;
  ventSec: number;
  color: string;
  accent: string;
  icon: BaseDefenseUltIconKey;
  heroInteraction: string;
  summary: string;
  keyEffects: string[];
}

export const BASE_DEFENSE_ULTS: BaseDefenseUltDef[] = [
  {
    id: 'circular_barrage',
    unlockLabLevel: 1,
    name: 'Круговой шквал',
    shortName: 'Шквал',
    powerIndexPct: 100,
    durationSec: 3.5,
    chargeSec: 0.12,
    ventSec: 0.3,
    color: '#38BDF8',
    accent: '#BAE6FD',
    icon: 'crosshair',
    heroInteraction: 'Герой вращается на 360°, ведя плотный спиральный огонь прямо из ствола (+25% скорости, затем сброс пара).',
    summary: '360° плазменная спираль из оружия Героя',
    keyEffects: ['+25% скорость на 3.5 с', 'Спиральные залпы из дула', 'Охлаждение ствола паром'],
  },
  {
    id: 'stasis_dome',
    unlockLabLevel: 2,
    name: 'Стазис-купол',
    shortName: 'Стазис',
    powerIndexPct: 108,
    durationSec: 4.0,
    chargeSec: 0.14,
    ventSec: 0.2,
    color: '#22D3EE',
    accent: '#CFFAFE',
    icon: 'snowflake',
    heroInteraction: 'Из нагрудного реактора Героя разворачивается крио-сфера, движущаяся за ним. Сближение с замёрзшими вызывает «РАСКОЛ!» (+35%).',
    summary: 'Замораживающий купол вокруг Героя + раскол вблизи',
    keyEffects: ['Заморозка врагов внутри', 'Пули замедляются на 70%', '«РАСКОЛ!» +35% урона вплотную'],
  },
  {
    id: 'aegis_ward',
    unlockLabLevel: 3,
    name: 'Защитная эгида',
    shortName: 'Эгида',
    powerIndexPct: 116,
    durationSec: 4.0,
    chargeSec: 0.2,
    ventSec: 0.2,
    color: '#F59E0B',
    accent: '#FEF3C7',
    icon: 'shield',
    heroInteraction: 'Удар в пол отбрасывает врагов, лучи из реактора Героя чинят турели (+18% ОЗ), а гекса-щит на Герое ускоряет Рывок на +30%.',
    summary: 'Отброс врагов, ремонт лучами и гекса-щит Героя',
    keyEffects: ['Ремонт турелей +18% ОЗ', 'Гекса-щит отталкивает врагов', 'Перезарядка Рывка быстрее на 30%'],
  },
  {
    id: 'orbital_burn',
    unlockLabLevel: 4,
    name: 'Орбитальный прожиг',
    shortName: 'Прожиг',
    powerIndexPct: 125,
    durationSec: 3.0,
    chargeSec: 0.22,
    ventSec: 0.25,
    color: '#FB923C',
    accent: '#FFEDD5',
    icon: 'flame',
    heroInteraction: 'Герой стреляет маяком в скопление или Босса и удерживает лазер наведения с плеча, плавно ведя огненный столб своим движением.',
    summary: 'Управляемый Героем огненный столб по лучу наведения',
    keyEffects: ['Выстрел маяком из ствола', 'Движение Героя ведёт столб', 'Мощный урон по Боссам'],
  },
  {
    id: 'tesla_storm',
    unlockLabLevel: 5,
    name: 'Тесла-буря',
    shortName: 'Тесла',
    powerIndexPct: 134,
    durationSec: 4.5,
    chargeSec: 0.14,
    ventSec: 0.22,
    color: '#60A5FA',
    accent: '#E0F2FE',
    icon: 'zap',
    heroInteraction: 'Броня Героя искрится дугами: каждые 0.4 с молнии бьют прямо из корпуса по цепи 4–5 врагов, сбивая выпады убийц и ускоряя Героя.',
    summary: 'Цепные молнии из брони Героя + срыв атак убийц',
    keyEffects: ['Цепь 4–5 врагов каждые 0.4 с', '+20% скорости и заряд щита', 'Сбивает рывки убийц'],
  },
  {
    id: 'carpet_salvo',
    unlockLabLevel: 6,
    name: 'Ковровый залп',
    shortName: 'Ракеты',
    powerIndexPct: 144,
    durationSec: 2.8,
    chargeSec: 0.2,
    ventSec: 0.3,
    color: '#F43F5E',
    accent: '#FFE4E6',
    icon: 'rocket',
    heroInteraction: 'Из плеч Героя выдвигаются ракетные блоки и поочерёдно запускают 16 самонаводящихся микро-ракет с ощутимой отдачей и тягой ранца.',
    summary: '16 самонаводящихся ракет из плечевых установок Героя',
    keyEffects: ['16 ракет поочерёдно с плеч', 'Мощный взрывной урон по площади', '+12% скорость от ранца'],
  },
  {
    id: 'gravity_singularity',
    unlockLabLevel: 7,
    name: 'Гравитационная сингулярность',
    shortName: 'Сингуляр.',
    powerIndexPct: 155,
    durationSec: 4.0,
    chargeSec: 0.2,
    ventSec: 0.25,
    color: '#A855F7',
    accent: '#F3E8FF',
    icon: 'orbit',
    heroInteraction: 'Ствол сжимает и выпускает воронку на фиолетовом тросе удержания от ядра Героя. Имплозия возвращает импульс в Героя (+12% щита, −2 с к откату).',
    summary: 'Грави-воронка на тросе удержания + импульс возврата',
    keyEffects: ['Стягивает врагов + взрыв', 'Герой неуязвим к притяжению', '+12% щита и −2 с отката навыков'],
  },
  {
    id: 'intercept_squadron',
    unlockLabLevel: 8,
    name: 'Эскадрилья перехвата',
    shortName: 'Дроны',
    powerIndexPct: 167,
    durationSec: 8.0,
    chargeSec: 0.3,
    ventSec: 0.2,
    color: '#10B981',
    accent: '#D1FAE5',
    icon: 'radar',
    heroInteraction: 'Из спинного отсека Героя вылетают 4 боевых дрона на орбиту вокруг него: обстреливают врагов и перехватывают вражеские пули на подлёте.',
    summary: '4 дрона из ранца Героя с перехватом вражеских пуль',
    keyEffects: ['4 дрона на орбите 8 с', 'Перехват вражеских пуль', 'Динамически следуют за Героем'],
  },
  {
    id: 'annihilation_beam',
    unlockLabLevel: 9,
    name: 'Аннигиляционный луч',
    shortName: 'Луч',
    powerIndexPct: 180,
    durationSec: 4.0,
    chargeSec: 0.35,
    ventSec: 0.6,
    color: '#EF4444',
    accent: '#FED7AA',
    icon: 'ray',
    heroInteraction: 'Заслонки на спине Героя раскрываются, и ствол выпускает широкий гиперлуч с живой отдачей, испаряя пули и прошивая всех врагов.',
    summary: 'Широкий пробивной гиперлуч из ствола с отдачей',
    keyEffects: ['Пробивает всех + испаряет пули', 'Живая отдача при выстреле', 'Сброс перегрева паром 0.6 с'],
  },
  {
    id: 'supernova_collapse',
    unlockLabLevel: 10,
    name: 'Коллапс Сверхновой',
    shortName: 'Сверхновая',
    powerIndexPct: 195,
    durationSec: 2.0,
    chargeSec: 1.0,
    ventSec: 0.4,
    color: '#FACC15',
    accent: '#FEF9C3',
    icon: 'sun',
    heroInteraction: 'Герой взлетает в неуязвимости, затягивая в грудной реактор все вражеские пули (+5% к взрыву за пулю, до +40%), затем взрывает экран и чинит турели.',
    summary: 'Левитация, поглощение пуль и двойная волна Сверхновой',
    keyEffects: ['Поглощает пули (+до 40% урона)', 'Оглушение 2.5 с + ремонт +15%', '+25% скорость на 2 с после'],
  },
];

export const BASE_DEFENSE_ULT_IDS: BaseDefenseUltId[] = BASE_DEFENSE_ULTS.map((u) => u.id);

export function isValidBaseDefenseUltId(val: unknown): val is BaseDefenseUltId {
  return typeof val === 'string' && (BASE_DEFENSE_ULT_IDS as string[]).includes(val);
}

export function getBaseDefenseUltById(id: BaseDefenseUltId | string | undefined | null): BaseDefenseUltDef {
  const found = BASE_DEFENSE_ULTS.find((u) => u.id === id);
  return found ?? BASE_DEFENSE_ULTS[0];
}

export function getUnlockedBaseDefenseUlts(labLevel: number): BaseDefenseUltDef[] {
  const effectiveLevel = Math.max(1, Math.floor(labLevel));
  return BASE_DEFENSE_ULTS.filter((u) => u.unlockLabLevel <= effectiveLevel);
}

export function getHighestUnlockedUltId(labLevel: number): BaseDefenseUltId {
  const unlocked = getUnlockedBaseDefenseUlts(labLevel);
  return unlocked[unlocked.length - 1]?.id ?? 'circular_barrage';
}

export function resolveSelectedBaseDefenseUlt(
  selectedId: BaseDefenseUltId | undefined | null,
  labLevel: number
): BaseDefenseUltId {
  const effectiveLevel = Math.max(1, Math.floor(labLevel));
  if (selectedId && isValidBaseDefenseUltId(selectedId)) {
    const def = getBaseDefenseUltById(selectedId);
    if (def.unlockLabLevel <= effectiveLevel) {
      return def.id;
    }
  }
  return getHighestUnlockedUltId(effectiveLevel);
}

export interface UltLabOmegaBonuses {
  omegaLevels: number;
  powerBonusPct: number;
  powerMult: number;
  chargeReductionPct: number;
  chargeReqMult: number;
}

/**
 * Уровни 11–15 («Тир Омега»):
 * каждый уровень даёт +5% к силе всех Ульт Обороны и -3% к требуемому заряду Ульты.
 */
export function getUltLabOmegaBonuses(labLevel: number): UltLabOmegaBonuses {
  const omegaLevels = Math.max(0, Math.min(5, Math.floor(labLevel) - 10));
  const powerBonusPct = omegaLevels * 5;
  const chargeReductionPct = omegaLevels * 3;
  return {
    omegaLevels,
    powerBonusPct,
    powerMult: 1 + powerBonusPct / 100,
    chargeReductionPct,
    chargeReqMult: Math.max(0.85, 1 - chargeReductionPct / 100),
  };
}

export const ULT_LAB_TUTORIAL_STORAGE_KEY = 'rubezh_ult_lab_tutorial_seen_v1';
export const ULT_LAB_FIRST_SELECT_TIP_KEY = 'rubezh_ult_lab_first_select_tip_v1';

export function isUltLabTutorialSeen(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(ULT_LAB_TUTORIAL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markUltLabTutorialSeen(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ULT_LAB_TUTORIAL_STORAGE_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

export function isUltLabFirstSelectTipSeen(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(ULT_LAB_FIRST_SELECT_TIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function markUltLabFirstSelectTipSeen(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ULT_LAB_FIRST_SELECT_TIP_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}
