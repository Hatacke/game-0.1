/**
 * Уникальные 2D-Боссы для режима «Оборона базы / Осада».
 * Выходят в финальной волне на каждом 5-м уровне Осады (5, 10, 15, 20, 25, 30, 35+ Омега).
 * Весь рендер строго без ctx.shadowBlur (только лёгкие globalAlpha-слои).
 */

export type SiegeBossArchetypeId =
  | 'ram_juggernaut'
  | 'cryo_matriarch'
  | 'phantom_assassin'
  | 'inferno_sieger'
  | 'tesla_archon'
  | 'rift_broodmother';

export interface SiegeBossDef {
  id: SiegeBossArchetypeId;
  name: string;
  ultName: string;
  shortRole: string;
  color: string;
  accent: string;
  coreColor: string;
  radius: number;
  baseSpeed: number;
  hpMult: number;
  contactDamage: number;
  bulletDamage: number;
  ultCooldownSec: number;
  ultTelegraphSec: number;
}

export const SIEGE_BOSS_ROSTER: SiegeBossDef[] = [
  {
    id: 'ram_juggernaut',
    name: 'Таран-Джаггернаут',
    ultName: 'Проломный Таран',
    shortRole: 'Штурмовой бронетанк',
    color: '#F97316',
    accent: '#FDBA74',
    coreColor: '#FEF08A',
    radius: 36,
    baseSpeed: 50,
    hpMult: 1.12,
    contactDamage: 68,
    bulletDamage: 22,
    ultCooldownSec: 8.5,
    ultTelegraphSec: 1.0,
  },
  {
    id: 'cryo_matriarch',
    name: 'Крио-Матриарх',
    ultName: 'Абсолютный Ноль',
    shortRole: 'Крио-контролёр',
    color: '#22D3EE',
    accent: '#67E8F9',
    coreColor: '#ECFEFF',
    radius: 34,
    baseSpeed: 54,
    hpMult: 1.04,
    contactDamage: 52,
    bulletDamage: 21,
    ultCooldownSec: 9.0,
    ultTelegraphSec: 1.1,
  },
  {
    id: 'phantom_assassin',
    name: 'Призрак-Ассасин',
    ultName: 'Теневой Росчерк',
    shortRole: 'Молниеносный перехватчик',
    color: '#C026D3',
    accent: '#F43F5E',
    coreColor: '#FDF4FF',
    radius: 30,
    baseSpeed: 84,
    hpMult: 0.94,
    contactDamage: 62,
    bulletDamage: 23,
    ultCooldownSec: 8.0,
    ultTelegraphSec: 0.9,
  },
  {
    id: 'inferno_sieger',
    name: 'Инферно-Осадник',
    ultName: 'Огненный Вал',
    shortRole: 'Артиллерийская платформа',
    color: '#EA580C',
    accent: '#FACC15',
    coreColor: '#FFF7ED',
    radius: 38,
    baseSpeed: 40,
    hpMult: 1.16,
    contactDamage: 60,
    bulletDamage: 25,
    ultCooldownSec: 9.2,
    ultTelegraphSec: 1.05,
  },
  {
    id: 'tesla_archon',
    name: 'Тесла-Архонт',
    ultName: 'Штормовой Вихрь',
    shortRole: 'Электромагнитное ядро',
    color: '#38BDF8',
    accent: '#F59E0B',
    coreColor: '#E0F2FE',
    radius: 34,
    baseSpeed: 52,
    hpMult: 1.08,
    contactDamage: 56,
    bulletDamage: 24,
    ultCooldownSec: 9.5,
    ultTelegraphSec: 1.0,
  },
  {
    id: 'rift_broodmother',
    name: 'Матка Разлома',
    ultName: 'Прорыв Улья',
    shortRole: 'Био-механический улей',
    color: '#E11D48',
    accent: '#A3E635',
    coreColor: '#FFE4E6',
    radius: 39,
    baseSpeed: 42,
    hpMult: 1.18,
    contactDamage: 64,
    bulletDamage: 23,
    ultCooldownSec: 9.5,
    ultTelegraphSec: 1.0,
  },
];

export interface ResolvedSiegeBoss {
  def: SiegeBossDef;
  isOmega: boolean;
  displayName: string;
  tierIndex: number; // 0 for 5..30, 1 for 35..60, etc.
}

export function isSiegeBossLevel(siegeLevel: number): boolean {
  return siegeLevel >= 5 && siegeLevel % 5 === 0;
}

export function resolveSiegeBossForLevel(siegeLevel: number): ResolvedSiegeBoss {
  const stepIdx = Math.max(0, Math.floor((Math.max(5, siegeLevel) - 5) / 5));
  const def = SIEGE_BOSS_ROSTER[stepIdx % SIEGE_BOSS_ROSTER.length];
  const tierIndex = Math.floor(stepIdx / SIEGE_BOSS_ROSTER.length);
  const isOmega = siegeLevel >= 35;
  const displayName = isOmega ? `${def.name} · Омега` : def.name;
  return { def, isOmega, displayName, tierIndex };
}

/**
 * Отрисовка уникальной модели 2D-Босса Осады в локальных координатах (0,0), носом в +X.
 * Строго 0 вызовов ctx.shadowBlur!
 */
export function drawSiegeBossModel(
  ctx: CanvasRenderingContext2D,
  params: {
    archetype: SiegeBossArchetypeId;
    radius: number;
    time: number;
    hitFlash: boolean;
    isOmega: boolean;
    ultCharging: boolean;
    ultActive: boolean;
    hpRatio: number;
  }
) {
  const { archetype, radius: r, time, hitFlash, isOmega, ultCharging, ultActive } = params;
  const pulse = 0.5 + 0.5 * Math.sin(time * 7);

  ctx.save();

  // Omega / Ult outer soft glow ring (layered alpha, zero shadowBlur)
  if (isOmega || ultCharging || ultActive) {
    ctx.globalAlpha = ultCharging ? 0.34 + pulse * 0.25 : ultActive ? 0.42 : 0.22;
    ctx.fillStyle = ultCharging ? '#F43F5E' : isOmega ? '#E879F9' : '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 0, r * (ultCharging ? 1.45 + pulse * 0.14 : 1.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const hullDark = hitFlash ? '#FFFFFF' : '#1E293B';
  const hullMid = hitFlash ? '#F8FAFC' : '#334155';

  if (archetype === 'ram_juggernaut') {
    // 1. «Таран-Джаггернаут»: угловатый бронетанк, энергощит спереди, оранжевые сопла сзади
    const flame = 10 + Math.sin(time * 36) * 4 + (ultActive ? 14 : 0);
    // Rear orange thruster plumes
    ctx.fillStyle = '#F97316';
    ctx.globalAlpha = 0.78;
    for (const oy of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, oy - 6);
      ctx.lineTo(-r * 0.78 - flame, oy);
      ctx.lineTo(-r * 0.78, oy + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Armored angular tank chassis
    ctx.fillStyle = hullDark;
    ctx.strokeStyle = hitFlash ? '#FFFFFF' : '#F97316';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.92, -r * 0.42);
    ctx.lineTo(r * 0.92, r * 0.42);
    ctx.lineTo(r * 0.25, r * 0.85);
    ctx.lineTo(-r * 0.78, r * 0.72);
    ctx.lineTo(-r * 0.9, r * 0.36);
    ctx.lineTo(-r * 0.9, -r * 0.36);
    ctx.lineTo(-r * 0.78, -r * 0.72);
    ctx.lineTo(r * 0.25, -r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy armored top plates
    ctx.fillStyle = hullMid;
    ctx.fillRect(-r * 0.52, -r * 0.46, r * 0.92, r * 0.92);
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-r * 0.52, -r * 0.46, r * 0.92, r * 0.92);

    // Glowing furnace core
    ctx.fillStyle = ultCharging ? '#FEF08A' : '#FB923C';
    ctx.beginPath();
    ctx.arc(-r * 0.06, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Front curved energy ram shield
    ctx.strokeStyle = ultActive ? '#FEF08A' : '#38BDF8';
    ctx.lineWidth = ultActive ? 5.5 : 3.5;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(r * 0.25, 0, r * 0.86, -0.78, 0.78);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (archetype === 'cryo_matriarch') {
    // 2. «Крио-Матриарх»: парящий кристаллический гексагон с вращающимися ледяными лепестками
    ctx.save();
    ctx.rotate(time * (ultActive ? 3.2 : 1.1));
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0E7490';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(r * 0.48, 0);
      ctx.lineTo(r * 1.15, -r * 0.22);
      ctx.lineTo(r * 1.32, 0);
      ctx.lineTo(r * 1.15, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Inner hexagonal crystal hull
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#164E63';
    ctx.strokeStyle = '#A5F3FC';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = Math.cos(a) * r * 0.78;
      const py = Math.sin(a) * r * 0.78;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright icy core
    ctx.fillStyle = '#ECFEFF';
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.28 + pulse * 0.06), 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'phantom_assassin') {
    // 3. «Призрак-Ассасин»: хищный заострённый фиолетово-алый перехватчик
    // Afterimage ghost wings
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#C026D3';
    ctx.beginPath();
    ctx.moveTo(r * 0.8, 0);
    ctx.lineTo(-r * 1.15, -r * 0.95);
    ctx.lineTo(-r * 0.6, 0);
    ctx.lineTo(-r * 1.15, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Sharp crimson-violet predator silhouette
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#2E1065';
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(r * 1.24, 0);
    ctx.lineTo(r * 0.15, -r * 0.42);
    ctx.lineTo(-r * 0.85, -r * 0.92);
    ctx.lineTo(-r * 0.42, -r * 0.22);
    ctx.lineTo(-r * 0.95, 0);
    ctx.lineTo(-r * 0.42, r * 0.22);
    ctx.lineTo(-r * 0.85, r * 0.92);
    ctx.lineTo(r * 0.15, r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing blade edges & cockpit visor
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(r * 0.85, 0);
    ctx.lineTo(r * 0.15, -r * 0.16);
    ctx.lineTo(r * 0.15, r * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (archetype === 'inferno_sieger') {
    // 4. «Инферно-Осадник»: шагающая артиллерийская платформа с 2 раскалёнными мортирами
    const legShift = Math.sin(time * 5) * 4;
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 5;
    for (const sy of [-1, 1]) {
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * r * 0.35, sy * r * 0.45);
        ctx.lineTo(sx * r * 0.78 + legShift * sx * sy, sy * r * 0.98);
        ctx.stroke();
      }
    }

    // Heavy octagonal siege deck
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#431407';
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-r * 0.82, -r * 0.74, r * 1.64, r * 1.48, 8);
    ctx.fill();
    ctx.stroke();

    // Dual glowing mortar barrels
    for (const my of [-r * 0.36, r * 0.36]) {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-r * 0.2, my - 7, r * 1.05, 14);
      ctx.strokeRect(-r * 0.2, my - 7, r * 1.05, 14);
      // Glowing muzzle glow
      ctx.fillStyle = ultCharging || ultActive ? '#FEF08A' : '#F97316';
      ctx.beginPath();
      ctx.arc(r * 0.85, my, 4.5 + pulse * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central molten furnace
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-r * 0.18, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'tesla_archon') {
    // 5. «Тесла-Архонт»: сферическое ядро с вращающимися медными катушками и дугами разрядов
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4 rotating copper Tesla coils
    ctx.save();
    ctx.rotate(time * (ultActive ? 4.2 : 1.6));
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      const cx = Math.cos(a) * r * 0.92;
      const cy = Math.sin(a) * r * 0.92;
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crackling electric arc between coils
      const na = a + Math.PI / 2;
      const nx = Math.cos(na) * r * 0.92;
      const ny = Math.sin(na) * r * 0.92;
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo((cx + nx) * 0.5 + Math.sin(time * 24 + i) * 6, (cy + ny) * 0.5 + Math.cos(time * 24 + i) * 6);
      ctx.lineTo(nx, ny);
      ctx.stroke();
    }
    ctx.restore();

    // Bright cyan plasma heart
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.34 + pulse * 0.06), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 6. «Матка Разлома»: крупный био-механический улей с пульсирующим алым ядром и створками
    const wingOpen = 0.22 + pulse * 0.16 + (ultActive ? 0.25 : 0);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * wingOpen);
      ctx.fillStyle = hitFlash ? '#FFFFFF' : '#4C0519';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, side * r * 0.2);
      ctx.lineTo(-r * 0.72, side * r * 1.05);
      ctx.lineTo(-r * 0.96, side * r * 0.58);
      ctx.lineTo(-r * 0.35, side * r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Organic armored carapace
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#3B0764';
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.94, r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Acidic bio-nodes along flanks
    ctx.fillStyle = '#A3E635';
    for (const [nx, ny] of [[r * 0.42, -r * 0.34], [r * 0.42, r * 0.34], [-r * 0.38, -r * 0.38], [-r * 0.38, r * 0.38]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pulsing crimson hive heart
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * (0.34 + pulse * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE4E6';
    ctx.beginPath();
    ctx.arc(r * 0.12, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
