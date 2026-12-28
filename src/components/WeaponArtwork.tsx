import React, { useId } from 'react';
import { getWeaponById } from '../data/campaign';
import { WeaponId } from '../types/game';

interface WeaponArtworkProps {
  weaponId: WeaponId;
  className?: string;
  showBackdrop?: boolean;
  accentColor?: string;
}

/**
 * Детальные боковые SVG-иллюстрации (viewBox="0 0 220 90") для всего Арсенала.
 * Все орудия построены по строгой оружейной анатомии: приклад, рукоять, спусковая скоба,
 * ствольная коробка, магазин/энергоячейка, оптика, ствол и дульный тормоз.
 */
export const WeaponArtwork: React.FC<WeaponArtworkProps> = ({
  weaponId,
  className = 'w-full h-full',
  showBackdrop = true,
  accentColor,
}) => {
  const uid = useId().replace(/:/g, '');
  const def = getWeaponById(weaponId);
  const accent = accentColor || def.projectileColor;

  const renderGunProfile = () => {
    switch (weaponId) {
      // 1. Импульсная винтовка (классический тактический sci-fi автомат)
      case 'pulse_rifle':
        return (
          <g>
            {/* Приклад с амортизатором */}
            <path d="M16 39 L44 37 L46 50 L27 56 L16 55 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            <rect x="14" y="39" width="4" height="16" rx="1" fill="#0F172A" stroke="#475569" strokeWidth="0.8" />
            <path d="M22 48 L36 46 L36 51 L24 53 Z" fill="#0B1120" />
            {/* Пистолетная рукоять и спусковая скоба */}
            <path d="M52 50 L62 50 L57 73 L46 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 51 L78 51 L76 61 L60 61" fill="none" stroke="#64748B" strokeWidth="1.4" />
            <path d="M68 51 Q67 56 70 58" fill="none" stroke="#CBD5E1" strokeWidth="1.2" />
            {/* Наклонный магазин с голубым индикатором */}
            <path d="M84 51 L99 51 L107 76 L92 78 Z" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
            <path d="M90 55 L94 55 L100 72 L96 72 Z" fill={accent} />
            <line x1="91" y1="60" x2="96" y2="60" stroke="#E0F2FE" strokeWidth="1" />
            {/* Ствольная коробка и верхняя планка Пикатинни */}
            <path d="M44 36 L124 36 L128 51 L46 51 Z" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <line x1="48" y1="36" x2="122" y2="36" stroke="#CBD5E1" strokeWidth="1.2" />
            <rect x="52" y="33.5" width="66" height="2.5" fill="#334155" />
            {/* Индикатор заряда на коробке */}
            <rect x="58" y="40" width="22" height="4" rx="1" fill="#090D16" stroke="#475569" strokeWidth="0.7" />
            <rect x="60" y="41.2" width="14" height="1.6" fill={accent} />
            {/* Коллиматорный прицел */}
            <path d="M68 33.5 L72 25 L94 25 L97 33.5 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
            <rect x="74" y="27" width="16" height="4.5" rx="0.8" fill="#0B1120" />
            <circle cx="82" cy="29.2" r="1.4" fill={accent} />
            {/* Перфорированное цевьё и ствол */}
            <path d="M124 37 L168 38 L166 49 L126 50 Z" fill="#1E293B" stroke="#64748B" strokeWidth="1" />
            <rect x="131" y="40" width="6" height="3" rx="0.8" fill="#090D16" />
            <rect x="140" y="40" width="6" height="3" rx="0.8" fill="#090D16" />
            <rect x="149" y="40" width="6" height="3" rx="0.8" fill="#090D16" />
            <rect x="132" y="45.5" width="24" height="1.8" fill={accent} opacity="0.85" />
            {/* Внешний ствол и короткий дульный тормоз */}
            <rect x="167" y="40" width="22" height="5.5" fill="#475569" stroke="#94A3B8" strokeWidth="0.8" />
            <path d="M189 38.5 L204 38.5 L206 41 L204 47 L189 47 Z" fill="#1E293B" stroke="#CBD5E1" strokeWidth="0.9" />
            <line x1="194" y1="39.5" x2="194" y2="46" stroke="#0F172A" strokeWidth="1.5" />
            <line x1="199" y1="39.5" x2="199" y2="46" stroke="#0F172A" strokeWidth="1.5" />
          </g>
        );

      // 2. Плазменный дробовик (массивный корпус, помпа, двойной ствол, оранжевый энергоблок)
      case 'plasma_scatter':
        return (
          <g>
            {/* Тяжёлый приклад с прорезиненным тыльником */}
            <path d="M15 41 L46 37 L48 53 L25 60 L15 58 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            <rect x="13" y="41" width="4.5" height="17" rx="1" fill="#090D16" stroke="#FB923C" strokeOpacity="0.6" strokeWidth="0.9" />
            {/* Рукоять и скоба */}
            <path d="M51 52 L63 52 L57 75 L45 73 Z" fill="#1E293B" stroke="#475569" strokeWidth="1" />
            <path d="M63 53 L80 53 L78 63 L61 63" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            <path d="M69 53 Q68 58 72 60" fill="none" stroke="#E2E8F0" strokeWidth="1.3" />
            {/* Массивная ствольная коробка */}
            <path d="M46 34 L126 34 L130 53 L47 53 Z" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1.1" />
            <line x1="50" y1="35.5" x2="124" y2="35.5" stroke="#CBD5E1" strokeWidth="1" />
            {/* Оранжево-красный энергоблок сбоку */}
            <rect x="78" y="38" width="38" height="11" rx="2" fill="#0F172A" stroke="#FB923C" strokeWidth="1" />
            <rect x="82" y="40.5" width="9" height="6" rx="1" fill="#FB923C" />
            <rect x="93" y="40.5" width="9" height="6" rx="1" fill="#EA580C" />
            <rect x="104" y="40.5" width="9" height="6" rx="1" fill="#FED7AA" />
            {/* Прицел открытого типа */}
            <path d="M60 34 L63 27 L79 27 L82 34 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="71" cy="30.5" r="1.5" fill="#FB923C" />
            {/* Широкий двойной ствол (верх/низ) */}
            <rect x="126" y="34.5" width="68" height="6.5" rx="1" fill="#334155" stroke="#CBD5E1" strokeWidth="0.9" />
            <rect x="126" y="42.5" width="64" height="6" rx="1" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            {/* Толстое ребристое цевьё-помпа */}
            <rect x="118" y="48.5" width="46" height="10" rx="2" fill="#0F172A" stroke="#64748B" strokeWidth="1.1" />
            {[124, 130, 136, 142, 148, 154, 160].map((rx) => (
              <line key={rx} x1={rx} y1="49.5" x2={rx} y2="57.5" stroke="#475569" strokeWidth="1.8" />
            ))}
            {/* Светящиеся вентиляционные прорези и дульный блок */}
            <rect x="166" y="36.5" width="22" height="2.2" fill="#FB923C" />
            <path d="M190 33.5 L202 33.5 L204 49.5 L190 49.5 Z" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1" />
            <rect x="195" y="35.5" width="5" height="4" fill="#FED7AA" />
            <rect x="195" y="43.5" width="5" height="4" fill="#FB923C" />
          </g>
        );

      // 3. Рельсотрон «Копьё» (длинные параллельные рельсы с зазором, 4 катушки, крупная оптика)
      case 'rail_lance':
        return (
          <g>
            {/* Тяжёлый ортопедический приклад */}
            <path d="M11 39 L44 37 L46 53 L20 59 L11 56 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            <path d="M22 45 L39 43 L40 50 L23 52 Z" fill="#090D16" stroke="#475569" strokeWidth="0.7" />
            {/* Рукоять и скоба */}
            <path d="M47 52 L57 52 L52 74 L42 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M57 53 L73 53 L71 62 L55 62" fill="none" stroke="#94A3B8" strokeWidth="1.3" />
            {/* Конденсаторный магазин снизу */}
            <rect x="75" y="52" width="24" height="16" rx="1.5" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
            <rect x="79" y="55" width="16" height="4" fill={accent} />
            <rect x="79" y="61" width="16" height="3" fill="#334155" />
            {/* Ствольная коробка */}
            <rect x="44" y="36" width="58" height="16" rx="1.5" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <line x1="48" y1="38" x2="98" y2="38" stroke="#CBD5E1" strokeWidth="1" />
            {/* Крупный оптический прицел */}
            <path d="M56 36 L60 30 L88 30 L91 36" fill="#334155" />
            <path d="M48 22 L98 22 L104 20 L104 31 L98 29 L48 29 L44 31 L44 20 Z" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
            <rect x="102" y="21.5" width="2.2" height="8" fill={accent} />
            <circle cx="72" cy="25.5" r="2" fill="#38BDF8" opacity="0.7" />
            {/* Две длинные параллельные направляющие рельсы с видимым зазором */}
            <rect x="102" y="36.5" width="106" height="4.5" rx="0.8" fill="#475569" stroke="#CBD5E1" strokeWidth="0.9" />
            <rect x="102" y="47" width="104" height="4.5" rx="0.8" fill="#334155" stroke="#94A3B8" strokeWidth="0.9" />
            {/* Светящийся ускорительный канал в зазоре */}
            <line x1="104" y1="44" x2="205" y2="44" stroke={accent} strokeWidth="1.6" strokeDasharray="6 3" />
            {/* 4 светящиеся голубые электромагнитные катушки */}
            {[114, 136, 158, 180].map((cx) => (
              <g key={cx}>
                <rect x={cx} y="34.5" width="8" height="19" rx="1.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.8" />
                <rect x={cx + 2} y="36.5" width="4" height="15" rx="0.6" fill="#38BDF8" />
                <rect x={cx + 3} y="38" width="2" height="12" rx="0.4" fill="#E0F2FE" />
              </g>
            ))}
          </g>
        );

      // 4. Тесла-проектор (трансформаторные катушки, вилка-излучатель с дугой)
      case 'arc_projector':
        return (
          <g>
            {/* Изолированный приклад */}
            <path d="M16 40 L45 38 L47 52 L24 58 L16 55 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M52 51 L62 51 L57 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Изогнутая энергобатарея */}
            <path d="M84 52 L98 52 L103 73 L88 74 Z" fill="#0F172A" stroke={accent} strokeWidth="1" />
            <rect x="88" y="56" width="6" height="12" rx="1" fill={accent} opacity="0.85" />
            {/* Коробка и трансформаторные диски */}
            <rect x="45" y="36" width="84" height="16" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            {[74, 83, 92, 101].map((kx) => (
              <rect key={kx} x={kx} y="32" width="5" height="22" rx="1" fill="#334155" stroke={accent} strokeWidth="0.9" />
            ))}
            {/* Коллиматор */}
            <rect x="52" y="29" width="16" height="7" rx="1" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="60" cy="32.5" r="1.5" fill="#E9D5FF" />
            {/* Передний блок с разнесёнными электродами-рогами */}
            <path d="M129 38 L162 35 L162 41 L129 42 Z" fill="#475569" stroke="#CBD5E1" strokeWidth="0.9" />
            <path d="M129 46 L162 49 L162 55 L129 50 Z" fill="#334155" stroke="#94A3B8" strokeWidth="0.9" />
            <path d="M162 34 L196 31 L202 36 L162 39 Z" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1" />
            <path d="M162 50 L202 47 L196 55 L162 55 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
            {/* Центральный стержень и дуга */}
            <rect x="129" y="42.5" width="52" height="3.5" fill={accent} />
            <polyline
              points="181,44 189,37 194,45 201,38"
              fill="none"
              stroke="#EDE9FE"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );

      // 5. Резонатор Пустоты (багровый агрессивный корпус, кристалл-излучатель и красная энерготрубка)
      case 'void_resonator':
        return (
          <g>
            {/* Угловатый скелетный приклад */}
            <path d="M13 38 L44 36 L47 51 L21 57 L13 53 Z" fill="#18181B" stroke="#64748B" strokeWidth="1" />
            <polygon points="20,44 37,42 36,48 21,50" fill="#090D16" />
            {/* Рукоять и скоба */}
            <path d="M51 50 L61 50 L56 73 L45 71 Z" fill="#1E293B" stroke="#F43F5E" strokeOpacity="0.65" strokeWidth="0.9" />
            <path d="M61 51 L77 51 L75 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Багровая энергоячейка */}
            <path d="M84 51 L99 51 L103 71 L87 72 Z" fill="#1F0B16" stroke="#F43F5E" strokeWidth="1" />
            <rect x="89" y="55" width="5" height="12" fill="#F43F5E" />
            {/* Агрессивная ствольная коробка */}
            <path d="M44 35 L138 35 L146 51 L46 51 Z" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
            {/* Светящаяся красная энерготрубка вдоль коробки */}
            <rect x="52" y="38.5" width="82" height="4" rx="2" fill="#4C0519" stroke="#FB7185" strokeWidth="0.8" />
            <line x1="55" y1="40.5" x2="130" y2="40.5" stroke="#FDA4AF" strokeWidth="1.6" />
            {/* Оптика с рубиновым объективом */}
            <path d="M66 35 L71 26 L98 26 L102 35 Z" fill="#0F172A" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="96" cy="30.5" r="2" fill="#F43F5E" />
            {/* Открытое ложе и кристалл-излучатель спереди */}
            <path d="M138 35 L194 34 L188 40 L140 40 Z" fill="#334155" stroke="#CBD5E1" strokeWidth="0.9" />
            <path d="M140 47 L190 47 L196 52 L144 52 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <polygon points="156,43.5 178,39 205,43.5 178,48" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1" />
            <polygon points="164,43.5 179,41.5 194,43.5 179,45.5" fill="#FFE4E6" />
          </g>
        );

      // 6. Сдвоенный Гатлинг (ручка переноски, барабанный короб, 5 вращающихся стволов с хомутами)
      case 'twin_gatling':
        return (
          <g>
            {/* Плечевой упор-приклад */}
            <path d="M12 40 L42 36 L44 54 L18 59 L12 55 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Задняя рукоять с гашеткой */}
            <path d="M46 53 L58 53 L53 74 L42 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M58 54 L73 54 L71 63 L56 63" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Верхняя ручка переноски */}
            <path d="M58 35 L66 20 L114 20 L120 35" fill="none" stroke="#64748B" strokeWidth="4.5" strokeLinejoin="round" />
            <path d="M58 35 L66 20 L114 20 L120 35" fill="none" stroke="#94A3B8" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Массивный приводной корпус */}
            <rect x="42" y="34" width="80" height="21" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1.1" />
            <rect x="50" y="38" width="46" height="5" rx="1" fill="#0F172A" />
            <rect x="52" y="39.5" width="32" height="2" fill={accent} />
            {/* Крупный барабанный короб снизу + лента */}
            <rect x="76" y="54" width="38" height="23" rx="5" fill="#1E293B" stroke="#64748B" strokeWidth="1.1" />
            <circle cx="95" cy="65.5" r="8" fill="#0F172A" stroke="#475569" strokeWidth="1" />
            <circle cx="95" cy="65.5" r="3" fill={accent} />
            {/* Блок из 5 длинных стволов с хомутами */}
            {[36, 39.5, 43, 46.5, 50].map((sy, idx) => (
              <rect
                key={sy}
                x="122"
                y={sy}
                width={idx % 2 === 0 ? 84 : 80}
                height="2.3"
                rx="0.5"
                fill={idx === 2 ? '#CBD5E1' : '#64748B'}
                stroke="#0F172A"
                strokeWidth="0.4"
              />
            ))}
            {/* Хомуты стволов */}
            <rect x="136" y="34.5" width="7" height="19.5" rx="1" fill="#334155" stroke="#CBD5E1" strokeWidth="0.9" />
            <rect x="166" y="34.5" width="7" height="19.5" rx="1" fill="#334155" stroke="#CBD5E1" strokeWidth="0.9" />
            <rect x="193" y="34.5" width="8" height="19.5" rx="1" fill="#1E293B" stroke={accent} strokeWidth="0.9" />
          </g>
        );

      // 7. Крио-пушка «Вьюга» (округлый корпус, 2 баллона жидкого азота, трубки, широкое сопло)
      case 'cryo_blizzard':
        return (
          <g>
            {/* Округлый эргономичный приклад */}
            <path d="M16 40 Q30 37 48 37 L48 53 Q30 57 16 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M52 52 L62 52 L57 74 L47 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 53 L77 53 L75 62 L60 62" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Округлый крио-корпус */}
            <rect x="46" y="34" width="98" height="20" rx="7" fill={`url(#gunBody_${uid})`} stroke="#7DD3FC" strokeWidth="1" />
            {/* Верхний прозрачный баллон жидкого азота */}
            <rect x="70" y="21" width="54" height="11" rx="5" fill="#082F49" stroke="#BAE6FD" strokeWidth="1" />
            <rect x="74" y="24" width="38" height="5" rx="2.5" fill="#38BDF8" opacity="0.8" />
            <rect x="86" y="20" width="4" height="13" fill="#475569" />
            <rect x="104" y="20" width="4" height="13" fill="#475569" />
            {/* Нижний баллон жидкого азота */}
            <rect x="80" y="56" width="52" height="12" rx="5.5" fill="#082F49" stroke="#BAE6FD" strokeWidth="1" />
            <rect x="84" y="59" width="36" height="6" rx="3" fill="#7DD3FC" opacity="0.85" />
            {/* Трубки охлаждения */}
            <path d="M62 34 C62 26, 68 26, 70 26" fill="none" stroke="#94A3B8" strokeWidth="2.2" />
            <path d="M124 27 C134 27, 138 34, 144 39" fill="none" stroke="#7DD3FC" strokeWidth="2" />
            <path d="M132 62 C142 62, 146 54, 152 49" fill="none" stroke="#38BDF8" strokeWidth="2" />
            {/* Широкое раструбное крио-сопло */}
            <path d="M144 37 L186 35 L204 29 L204 59 L186 53 L144 51 Z" fill="#1E293B" stroke="#BAE6FD" strokeWidth="1.1" />
            <rect x="150" y="40" width="32" height="8" rx="2" fill="#0C4A6E" />
            <ellipse cx="203" cy="44" rx="3" ry="13" fill="#7DD3FC" opacity="0.7" />
          </g>
        );

      // 8. Дискомёт «Рикошет» (плоский горизонтальный ствол-щель, выступающий диск, магазин дисков)
      case 'ricochet_disc':
        return (
          <g>
            {/* Приклад */}
            <path d="M15 39 L45 37 L47 52 L24 58 L15 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M51 51 L62 51 L56 74 L45 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Магазин энерго-дисков */}
            <rect x="82" y="52" width="26" height="19" rx="2" fill="#0F172A" stroke="#34D399" strokeWidth="1" />
            <line x1="86" y1="57" x2="104" y2="57" stroke="#34D399" strokeWidth="1.6" />
            <line x1="86" y1="62" x2="104" y2="62" stroke="#34D399" strokeWidth="1.6" />
            <line x1="86" y1="67" x2="104" y2="67" stroke="#6EE7B7" strokeWidth="1.6" />
            {/* Ствольная коробка и коллиматор */}
            <rect x="45" y="36" width="76" height="16" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <path d="M66 36 L70 28 L88 28 L91 36 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="79" cy="32" r="1.5" fill="#34D399" />
            {/* Выступающий контрастный бирюзовый энерго-диск из щели */}
            <ellipse cx="195" cy="44" rx="17" ry="10.5" fill="#065F46" stroke="#6EE7B7" strokeWidth="2" />
            <ellipse cx="195" cy="44" rx="10.5" ry="5.5" fill="#A7F3D0" stroke="#FFFFFF" strokeWidth="0.8" />
            <circle cx="195" cy="44" r="2.6" fill="#FFFFFF" />
            {/* Плоский горизонтальный ствол-щель */}
            <rect x="120" y="37" width="74" height="5" rx="1" fill="#334155" stroke="#CBD5E1" strokeWidth="0.9" />
            <rect x="120" y="46" width="74" height="5" rx="1" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <rect x="122" y="42.5" width="60" height="3" fill="#34D399" opacity="0.6" />
          </g>
        );

      // 9. Кислотный гранатомёт (напорный зелёный резервуар снизу, толстый ствол мортиры)
      case 'acid_launcher':
        return (
          <g>
            {/* Усиленный приклад */}
            <path d="M14 40 L45 37 L47 54 L23 60 L14 56 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M51 53 L62 53 L57 75 L46 73 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 54 L78 54 L76 63 L60 63" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Напорный баллон кислоты под стволом */}
            <rect x="82" y="53" width="54" height="17" rx="7" fill="#14532D" stroke="#84CC16" strokeWidth="1.1" />
            <rect x="88" y="57" width="42" height="9" rx="4" fill="#84CC16" opacity="0.85" />
            <circle cx="98" cy="61.5" r="2" fill="#ECFCCB" />
            <circle cx="114" cy="60.5" r="1.5" fill="#ECFCCB" />
            {/* Коробка и дальномер */}
            <rect x="45" y="34" width="78" height="19" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <rect x="64" y="25" width="26" height="9" rx="1.5" fill="#1E293B" stroke="#84CC16" strokeWidth="0.9" />
            <circle cx="84" cy="29.5" r="2" fill="#BEF264" />
            {/* Толстый ствол-мортира */}
            <rect x="123" y="35" width="66" height="17" rx="1.5" fill="#334155" stroke="#CBD5E1" strokeWidth="1" />
            <rect x="135" y="35" width="6" height="17" fill="#84CC16" opacity="0.7" />
            <rect x="155" y="35" width="6" height="17" fill="#84CC16" opacity="0.7" />
            <rect x="186" y="33" width="12" height="21" rx="1.5" fill="#1E293B" stroke="#84CC16" strokeWidth="1" />
          </g>
        );

      // 10. Микро-ракетница «Оса» (многоствольный короб пусковых ячеек с ракетами)
      case 'wasp_missiles':
        return (
          <g>
            {/* Булл-пап приклад с затыльником */}
            <path d="M15 37 L56 35 L58 55 L22 59 L15 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M56 54 L67 54 L62 76 L51 74 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M67 55 L83 55 L81 64 L65 64" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Ствольная коробка и радар-прицел наведения */}
            <rect x="56" y="33" width="44" height="21" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <path d="M64 33 L68 21 L98 21 L102 33 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1" />
            <rect x="74" y="24" width="16" height="6" fill="#0F172A" />
            <circle cx="86" cy="27" r="2" fill="#F59E0B" />
            {/* Массивный пусковой блок микро-ракет */}
            <rect x="100" y="30" width="90" height="28" rx="3" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.1" />
            {/* Видимые головные части 3 ярусов ракет и боковые газоотводы */}
            {[35, 42.5, 50].map((my) => (
              <g key={my}>
                <rect x="106" y={my} width="66" height="4.2" rx="1" fill="#0F172A" stroke="#475569" strokeWidth="0.6" />
                <polygon points={`189,${my} 197,${my + 2.1} 189,${my + 4.2}`} fill="#F59E0B" />
              </g>
            ))}
            <rect x="190" y="29" width="6" height="30" rx="1" fill="#334155" stroke="#F59E0B" strokeWidth="0.8" />
          </g>
        );

      // 11. Призма-лазер (гранёная аметистовая призма и двойные линзы фокусировки)
      case 'prism_laser':
        return (
          <g>
            {/* Изящный приклад */}
            <path d="M14 40 L46 37 L48 51 L24 57 L14 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M52 51 L62 51 L57 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Кристальный энергоблок */}
            <rect x="85" y="51" width="20" height="17" rx="2" fill="#2E1065" stroke="#E879F9" strokeWidth="1" />
            <rect x="90" y="54" width="10" height="10" fill="#E879F9" opacity="0.8" />
            {/* Ствольная коробка с гранёной призмой */}
            <rect x="46" y="36" width="84" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <polygon points="74,36 86,25 104,25 112,36" fill="#4A044E" stroke="#F0ABFC" strokeWidth="1" />
            <polygon points="82,34 89,27 101,27 105,34" fill="#E879F9" opacity="0.85" />
            {/* Вентилируемый кожух с двумя фокусирующими линзами */}
            <rect x="130" y="38.5" width="62" height="9.5" rx="1.5" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <line x1="133" y1="43.2" x2="195" y2="43.2" stroke="#F5D0FE" strokeWidth="1.6" />
            <rect x="148" y="35.5" width="6" height="15.5" rx="1" fill="#334155" stroke="#E879F9" strokeWidth="0.9" />
            <rect x="172" y="35.5" width="6" height="15.5" rx="1" fill="#334155" stroke="#E879F9" strokeWidth="0.9" />
            <path d="M192 38 L205 41 L205 45.5 L192 48.5 Z" fill="#334155" stroke="#F0ABFC" strokeWidth="0.9" />
          </g>
        );

      // 12. Грави-мортира (толстый короткий ствол крупного калибра, револьверный барабан, грави-кольца)
      case 'grav_mortar':
        return (
          <g>
            {/* Массивный упор-приклад */}
            <path d="M13 39 L45 36 L47 54 L22 61 L13 56 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1.1" />
            <rect x="11" y="39" width="4" height="17" rx="1" fill="#0F172A" stroke="#FB923C" strokeWidth="0.8" />
            {/* Рукоять и скоба */}
            <path d="M51 53 L62 53 L56 76 L45 74 Z" fill="#1E293B" stroke="#475569" strokeWidth="1" />
            <path d="M62 54 L78 54 L76 63 L60 63" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            {/* Рама коробки и прицел */}
            <rect x="45" y="34" width="84" height="19" rx="2" fill={`url(#gunBody_${uid})`} stroke="#94A3B8" strokeWidth="1" />
            <rect x="56" y="26" width="22" height="8" rx="1.2" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            {/* Револьверный барабан в центре корпуса */}
            <rect x="78" y="36" width="38" height="27" rx="4" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.1" />
            <line x1="78" y1="45" x2="116" y2="45" stroke="#475569" strokeWidth="1.5" />
            <line x1="78" y1="54" x2="116" y2="54" stroke="#475569" strokeWidth="1.5" />
            <circle cx="97" cy="49.5" r="4" fill="#FB923C" opacity="0.8" />
            {/* Короткий очень толстый ствол крупного калибра */}
            <rect x="129" y="33" width="52" height="21" rx="2" fill="#334155" stroke="#CBD5E1" strokeWidth="1.1" />
            <rect x="140" y="37" width="26" height="4" fill="#090D16" />
            {/* Грави-кольца у дула */}
            <ellipse cx="188" cy="43.5" rx="4" ry="14" fill="none" stroke="#C084FC" strokeWidth="2" />
            <ellipse cx="197" cy="43.5" rx="3.5" ry="12" fill="none" stroke="#FB923C" strokeWidth="1.8" />
          </g>
        );

      // 13. Снайперский импульс «Тень» (удлинённый ствол с глушителем, скелетный приклад, сошки, длинная оптика с красной линзой)
      case 'shadow_sniper':
        return (
          <g>
            {/* Скелетный снайперский приклад */}
            <path d="M10 38 L44 37 L46 49 L14 55 Z" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
            <polygon points="18,43 38,41 38,47 19,50" fill="#050811" stroke="#334155" strokeWidth="0.8" />
            <rect x="20" y="35" width="16" height="3" rx="1" fill="#334155" />
            {/* Рукоять и скоба */}
            <path d="M48 49 L57 49 L52 72 L42 70 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M57 50 L72 50 L70 59 L55 59" fill="none" stroke="#94A3B8" strokeWidth="1.3" />
            {/* Тонкий низкопрофильный магазин */}
            <rect x="76" y="49" width="20" height="13" rx="1" fill="#0F172A" stroke="#C084FC" strokeWidth="0.9" />
            {/* Ствольная коробка */}
            <rect x="44" y="37" width="66" height="12.5" rx="1.2" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
            {/* Длинная снайперская оптика с красной линзой */}
            <rect x="54" y="31" width="6" height="6" fill="#334155" />
            <rect x="82" y="31" width="6" height="6" fill="#334155" />
            <path d="M44 23 L102 23 L108 21 L108 31 L102 29 L44 29 L40 31 L40 21 Z" fill="#09090B" stroke="#94A3B8" strokeWidth="1" />
            <rect x="106.5" y="22.5" width="2.2" height="7" fill="#F43F5E" />
            {/* Цевьё и сошки снизу */}
            <rect x="110" y="38.5" width="42" height="9" rx="1" fill="#1E293B" stroke="#64748B" strokeWidth="0.9" />
            <line x1="138" y1="47.5" x2="128" y2="66" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="142" y1="47.5" x2="152" y2="66" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="125" y="65" width="6" height="2.5" fill="#94A3B8" />
            <rect x="149" y="65" width="6" height="2.5" fill="#94A3B8" />
            {/* Изящный удлинённый ствол и цилиндрический глушитель */}
            <rect x="152" y="40.5" width="20" height="4.5" fill="#475569" />
            <rect x="172" y="38" width="38" height="9.5" rx="2" fill="#0F172A" stroke="#C084FC" strokeWidth="0.9" />
            <line x1="178" y1="42.5" x2="205" y2="42.5" stroke="#C084FC" strokeWidth="1" strokeDasharray="4 2" />
          </g>
        );

      // 14. Нова-винтовка (золотой звёздный карбин с радиаторными рёбрами)
      case 'nova_rifle':
        return (
          <g>
            <path d="M15 39 L45 36 L47 52 L24 58 L15 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#FDE047" strokeOpacity="0.65" strokeWidth="1" />
            <path d="M51 51 L62 51 L57 74 L46 72 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Плазменный барабан/ячейка */}
            <path d="M84 52 L102 52 L105 71 L86 71 Z" fill="#451A03" stroke="#FDE047" strokeWidth="1" />
            <circle cx="95" cy="61" r="4" fill="#FDE047" />
            {/* Ствольная коробка и коллиматор */}
            <rect x="45" y="35" width="84" height="17" rx="2" fill={`url(#gunBody_${uid})`} stroke="#FBBF24" strokeWidth="1" />
            <path d="M66 35 L70 26 L94 26 L97 35 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="0.9" />
            <circle cx="82" cy="30.5" r="1.6" fill="#FEF08A" />
            {/* Двойной радиатор охлаждения вдоль ствола и коронарное дуло (финал Кузницы Ур. 10) */}
            <rect x="129" y="34" width="50" height="18" rx="1.5" fill="#1E293B" stroke="#FBBF24" strokeWidth="1" />
            {[134, 141, 148, 155, 162, 169].map((rx) => (
              <g key={rx}>
                <rect x={rx} y="32" width="3.2" height="8" rx="0.5" fill="#FDE047" opacity="0.95" />
                <rect x={rx} y="46" width="3.2" height="8" rx="0.5" fill="#F59E0B" opacity="0.9" />
              </g>
            ))}
            <rect x="131" y="41.5" width="46" height="3" fill="#FEF08A" />
            <rect x="179" y="39" width="12" height="8" fill="#475569" stroke="#FDE047" strokeWidth="0.8" />
            <path d="M191 35 L208 36.5 L212 43 L208 49.5 L191 51 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="1.2" />
            <circle cx="211" cy="43" r="3.2" fill="#FEF08A" opacity="0.9" />
            <ellipse cx="211" cy="43" rx="6" ry="9" fill="none" stroke="#FDE047" strokeOpacity="0.55" strokeWidth="1" />
          </g>
        );

      // 15. Квантовый расщепитель (раздвоенный верхний/нижний ствол с квантовым ядром посередине)
      case 'quantum_splitter':
        return (
          <g>
            <path d="M14 40 L44 37 L46 52 L22 58 L14 54 Z" fill={`url(#gunMetal_${uid})`} stroke="#64748B" strokeWidth="1" />
            <path d="M50 51 L61 51 L56 73 L45 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M61 52 L76 52 L74 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <path d="M84 52 L98 52 L102 72 L87 73 Z" fill="#042F2E" stroke="#2DD4BF" strokeWidth="1" />
            <rect x="44" y="36" width="78" height="16" rx="2" fill={`url(#gunBody_${uid})`} stroke="#2DD4BF" strokeWidth="1" />
            <path d="M64 36 L68 27 L88 27 L91 36 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
            <circle cx="78" cy="31.5" r="1.5" fill="#2DD4BF" />
            {/* Квантовое ядро со стабилизаторами, кабелями и раздвоенной вилкой ствола */}
            <path d="M108 36 C120 27, 134 27, 144 35" fill="none" stroke="#2DD4BF" strokeWidth="1.2" strokeDasharray="3 1.5" />
            <path d="M108 52 C120 61, 134 61, 144 53" fill="none" stroke="#E879F9" strokeWidth="1.2" strokeDasharray="3 1.5" />
            <circle cx="136" cy="44" r="8.5" fill="#2DD4BF" opacity="0.16" />
            <circle cx="136" cy="44" r="5.4" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.3" />
            <circle cx="136" cy="44" r="2.2" fill="#FFFFFF" />
            <path d="M122 36 L196 32 L205 37 L148 40 L122 40 Z" fill="#334155" stroke="#2DD4BF" strokeWidth="1" />
            <path d="M122 48 L148 48 L205 51 L196 56 L122 52 Z" fill="#1E293B" stroke="#E879F9" strokeWidth="1" />
            <rect x="164" y="34" width="4" height="5" fill="#5EEAD4" />
            <rect x="164" y="49" width="4" height="5" fill="#F0ABFC" />
          </g>
        );

      // 16. Пушка Сингулярности (открытая передняя камера, между 3 лепестками парит микро-чёрная дыра с аккреционным кольцом)
      case 'singularity_cannon':
        return (
          <g>
            {/* Тяжёлый космический приклад */}
            <path d="M12 38 L46 35 L48 54 L20 60 L12 55 Z" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1" />
            {/* Рукоять и скоба */}
            <path d="M52 53 L63 53 L57 75 L46 73 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M63 54 L79 54 L77 63 L61 63" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            {/* Грави-батарея */}
            <rect x="84" y="54" width="26" height="17" rx="3" fill="#0F172A" stroke="#E879F9" strokeWidth="1" />
            <rect x="88" y="58" width="18" height="7" rx="1.5" fill="#A855F7" />
            {/* Ствольная коробка */}
            <rect x="46" y="34" width="84" height="20" rx="3" fill={`url(#gunBody_${uid})`} stroke="#C084FC" strokeWidth="1.1" />
            <path d="M64 34 L69 26 L92 26 L96 34 Z" fill="#1E293B" stroke="#E879F9" strokeWidth="0.9" />
            <circle cx="80" cy="30" r="1.8" fill="#E879F9" />
            {/* Открытая передняя камера с 3 металлическими лепестками */}
            <path d="M130 35 L164 26 L194 31 L168 35 L130 39 Z" fill="#334155" stroke="#CBD5E1" strokeWidth="1" />
            <path d="M130 49 L168 53 L194 57 L164 62 L130 53 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
            <path d="M130 42 L155 42 L162 44 L155 46 L130 46 Z" fill="#475569" />
            {/* Парящая микро-чёрная дыра с аккреционным кольцом */}
            <ellipse
              cx="181"
              cy="44"
              rx="15"
              ry="5"
              transform="rotate(-18 181 44)"
              fill="none"
              stroke="#E879F9"
              strokeWidth="1.8"
            />
            <circle cx="181" cy="44" r="7" fill="#020617" stroke="#C084FC" strokeWidth="1.4" />
            <ellipse
              cx="181"
              cy="44"
              rx="15"
              ry="5"
              transform="rotate(-18 181 44)"
              fill="none"
              stroke="#F5D0FE"
              strokeWidth="0.9"
              strokeDasharray="16 14"
            />
          </g>
        );

      // 17. Тахионное копьё (ультра-длинный сверхсветовой профиль, 3 парящих кольца-ускорителя)
      case 'tachyon_lance':
        return (
          <g>
            <path d="M10 39 L44 37 L46 51 L18 57 L10 53 Z" fill={`url(#gunMetal_${uid})`} stroke="#38BDF8" strokeWidth="1" />
            <path d="M48 50 L58 50 L53 73 L43 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M58 51 L74 51 L72 60 L56 60" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <rect x="78" y="51" width="22" height="14" rx="2" fill="#083344" stroke="#22D3EE" strokeWidth="1" />
            <rect x="44" y="36" width="66" height="14" rx="2" fill={`url(#gunBody_${uid})`} stroke="#38BDF8" strokeWidth="1" />
            {/* Заклёпки, рёбра жёсткости и энергомагистрали к кольцам */}
            <line x1="52" y1="40" x2="102" y2="40" stroke="#7DD3FC" strokeOpacity="0.45" strokeWidth="1" />
            <circle cx="50" cy="43" r="1.2" fill="#94A3B8" />
            <circle cx="104" cy="43" r="1.2" fill="#94A3B8" />
            <path d="M104 37 L132 34 L184 34" fill="none" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1" />
            <path d="M104 49 L132 52 L184 52" fill="none" stroke="#22D3EE" strokeOpacity="0.6" strokeWidth="1" />
            <path d="M54 24 L98 24 L103 29 L52 29 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
            <rect x="64" y="29" width="22" height="7" fill="#334155" />
            {/* Тонкий острый сверхсветовой ствол */}
            <path d="M110 39 L208 42 L208 44 L110 47 Z" fill="#475569" stroke="#CFFAFE" strokeWidth="0.9" />
            <line x1="112" y1="43" x2="206" y2="43" stroke="#22D3EE" strokeWidth="1.6" />
            {/* 3 кольца ускорителя */}
            {[132, 158, 184].map((rx) => (
              <ellipse key={rx} cx={rx} cy="43" rx="3" ry="9" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
            ))}
          </g>
        );

      // 18. Астральная спираль (двойная переплетённая спираль вокруг центрального стержня)
      case 'astral_helix':
        return (
          <g>
            <path d="M14 40 L45 37 L47 52 L23 58 L14 54 Z" fill="#2E1065" stroke="#A78BFA" strokeWidth="1" />
            <path d="M51 51 L61 51 L56 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M61 52 L76 52 L74 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <rect x="84" y="52" width="18" height="17" rx="2" fill="#1E1B4B" stroke="#F472B6" strokeWidth="1" />
            <rect x="45" y="36" width="76" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#A78BFA" strokeWidth="1" />
            <path d="M64 36 L68 27 L88 27 L91 36 Z" fill="#1E293B" stroke="#F472B6" strokeWidth="0.9" />
            {/* Центральный стержень + двойная спираль */}
            <rect x="121" y="41.5" width="74" height="4" fill="#334155" stroke="#CBD5E1" strokeWidth="0.7" />
            <path d="M122 36 Q138 52 154 36 T186 36" fill="none" stroke="#F472B6" strokeWidth="2.1" />
            <path d="M122 51 Q138 35 154 51 T186 51" fill="none" stroke="#38BDF8" strokeWidth="2.1" />
            <ellipse cx="198" cy="43.5" rx="4" ry="10" fill="none" stroke="#E879F9" strokeWidth="1.6" />
          </g>
        );

      // 19. Жнец Времени (бирюзовый хроно-карабин с гироскопическим кольцом времени в центре ствола)
      case 'chrono_reaver':
        return (
          <g>
            <path d="M14 40 L45 37 L47 52 L22 58 L14 54 Z" fill="#042F2E" stroke="#2DD4BF" strokeWidth="1" />
            <path d="M51 51 L61 51 L56 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M61 52 L76 52 L74 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <path d="M84 52 L98 52 L102 72 L87 73 Z" fill="#042F2E" stroke="#2DD4BF" strokeWidth="1" />
            <rect x="45" y="36" width="76" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#2DD4BF" strokeWidth="1" />
            <path d="M63 36 L68 27 L88 27 L91 36 Z" fill="#1E293B" stroke="#2DD4BF" strokeWidth="0.9" />
            {/* Гироскопическое хроно-кольцо в камере ствола */}
            <circle cx="144" cy="43.5" r="10.5" fill="#042F2E" stroke="#2DD4BF" strokeWidth="1.6" />
            <circle cx="144" cy="43.5" r="6" fill="none" stroke="#FEF08A" strokeWidth="1.2" strokeDasharray="3 2" />
            <line x1="144" y1="38" x2="144" y2="43.5" stroke="#FEF08A" strokeWidth="1.4" />
            <line x1="144" y1="43.5" x2="149" y2="45" stroke="#CCFBF1" strokeWidth="1.4" />
            {/* Разделённый дульный срез */}
            <path d="M154 38 L198 37 L204 41 L154 42 Z" fill="#334155" stroke="#CBD5E1" strokeWidth="0.8" />
            <path d="M154 45 L204 46 L198 50 L154 49 Z" fill="#1E293B" stroke="#2DD4BF" strokeWidth="0.8" />
          </g>
        );

      // 20. Катализатор Предела (вершина оружейного искусства: три-ядро, золотая отделка, крылья стабилизаторы)
      case 'beyond_catalyst':
        return (
          <g>
            <path d="M12 38 L46 35 L48 53 L20 59 L12 55 Z" fill="#1E1B4B" stroke="#FDE047" strokeWidth="1.1" />
            <path d="M52 52 L62 52 L57 74 L46 72 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="0.9" />
            <path d="M62 53 L78 53 L76 62 L60 62" fill="none" stroke="#FDE047" strokeWidth="1.4" />
            <path d="M84 53 L102 53 L106 74 L88 74 Z" fill="#1E1B4B" stroke="#FDE047" strokeWidth="1" />
            {/* Богато детализированная коробка с 3 призматическими ядрами */}
            <rect x="46" y="34" width="88" height="19" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#FDE047" strokeWidth="1.2" />
            <circle cx="78" cy="43.5" r="3.2" fill="#38BDF8" />
            <circle cx="92" cy="43.5" r="3.8" fill="#FDE047" />
            <circle cx="106" cy="43.5" r="3.2" fill="#E879F9" />
            {/* Корона-прицел */}
            <path d="M66 34 L71 23 L99 23 L103 34 Z" fill="#1E1B4B" stroke="#FDE047" strokeWidth="1" />
            <polygon points="85,25 89,29 85,32 81,29" fill="#FFFFFF" />
            {/* Крылья-стабилизаторы вдоль золотого ствола */}
            <path d="M134 36 L178 30 L194 37 L134 40 Z" fill="#334155" stroke="#FDE047" strokeWidth="1" />
            <path d="M134 47 L194 50 L178 57 L134 51 Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" />
            <rect x="134" y="41" width="70" height="5" fill="#FDE047" />
            <polygon points="204,40 212,43.5 204,47" fill="#FFFFFF" />
          </g>
        );

      // 21. Дезинтегратор Бездны (кибер-карабин с раздвоенными пробойными рельсами и ледяно-голубой катушкой)
      case 'abyss_disruptor':
        return (
          <g>
            {/* Приклад, рукоять, спусковая скоба и магазин */}
            <path d="M15 41 L46 37 L48 52 L21 58 L15 54 Z" fill="#082F49" stroke="#38BDF8" strokeWidth="1" />
            <path d="M52 51 L62 51 L57 73 L47 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <path d="M84 52 L98 52 L103 73 L87 74 Z" fill="#082F49" stroke="#38BDF8" strokeWidth="1" />
            {/* Ствольная коробка и коллиматор */}
            <rect x="46" y="36" width="78" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#38BDF8" strokeWidth="1" />
            <rect x="66" y="40" width="28" height="6" rx="1" fill="#0284C7" stroke="#E0F2FE" strokeWidth="0.7" />
            <path d="M64 36 L69 27 L91 27 L95 36 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
            <line x1="72" y1="31.5" x2="88" y2="31.5" stroke="#7DD3FC" strokeWidth="1.2" />
            {/* Парные пробойные рельсы и дульный стабилизатор */}
            <rect x="124" y="37" width="72" height="4.5" fill="#334155" stroke="#CBD5E1" strokeWidth="0.8" />
            <rect x="124" y="45.5" width="72" height="4.5" fill="#1E293B" stroke="#38BDF8" strokeWidth="0.8" />
            <rect x="132" y="42" width="54" height="3" fill="#38BDF8" />
            <path d="M196 35 L208 38 L208 49 L196 52 Z" fill="#0F172A" stroke="#7DD3FC" strokeWidth="0.9" />
          </g>
        );

      // 22. Пушка Тёмной Звезды (массивная грави-пушка с силовой катушкой коллапса)
      case 'dark_star_cannon':
        return (
          <g>
            {/* Усиленный плечевой приклад и рукоять */}
            <path d="M12 37 L46 34 L48 54 L18 60 L12 55 Z" fill="#2E1065" stroke="#A855F7" strokeWidth="1.1" />
            <path d="M52 53 L63 53 L58 75 L47 73 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M63 54 L79 54 L77 63 L61 63" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <rect x="85" y="54" width="22" height="19" rx="2" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1" />
            {/* Массивный кожух и верхняя оптика */}
            <rect x="46" y="32" width="88" height="22" rx="3" fill={`url(#gunBody_${uid})`} stroke="#A855F7" strokeWidth="1.1" />
            <path d="M68 32 L73 24 L98 24 L102 32 Z" fill="#0F172A" stroke="#C084FC" strokeWidth="0.9" />
            {/* Камера тёмной сингулярности и тяжёлый ствол */}
            <ellipse cx="148" cy="43" rx="11" ry="11" fill="#090218" stroke="#A855F7" strokeWidth="1.6" />
            <ellipse cx="148" cy="43" rx="5.5" ry="5.5" fill="#E9D5FF" />
            <rect x="158" y="36" width="42" height="14" rx="1.5" fill={`url(#gunMetal_${uid})`} stroke="#C084FC" strokeWidth="1" />
            <rect x="196" y="34" width="10" height="18" rx="1" fill="#3B0764" stroke="#E9D5FF" strokeWidth="0.9" />
          </g>
        );

      // 23. Штурмовик «Пульсар» (бирюзовый штурмовой пулемёт-пушка с двойным стволом и диском-аккумулятором)
      case 'pulsar_storm_gun':
        return (
          <g>
            <path d="M16 40 L46 37 L48 52 L22 57 L16 52 Z" fill="#083344" stroke="#22D3EE" strokeWidth="1" />
            <path d="M51 51 L61 51 L56 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M61 52 L75 52 L73 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Энергобарабан под ствольной коробкой */}
            <rect x="80" y="51" width="26" height="21" rx="5" fill="#083344" stroke="#22D3EE" strokeWidth="1.1" />
            <rect x="86" y="55" width="14" height="13" rx="3" fill="#22D3EE" fillOpacity="0.28" />
            {/* Коробка с верхним экраном-прицелом */}
            <rect x="46" y="36" width="76" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#22D3EE" strokeWidth="1" />
            <path d="M64 36 L68 27 L94 27 L98 36 Z" fill="#0F172A" stroke="#22D3EE" strokeWidth="0.9" />
            {/* Спаренные пульсар-стволы с рёбрами охлаждения */}
            <rect x="122" y="37" width="76" height="5" fill="#334155" stroke="#CBD5E1" strokeWidth="0.8" />
            <rect x="122" y="45" width="76" height="5" fill="#1E293B" stroke="#22D3EE" strokeWidth="0.8" />
            <line x1="138" y1="35" x2="138" y2="52" stroke="#67E8F9" strokeWidth="1.2" />
            <line x1="154" y1="35" x2="154" y2="52" stroke="#67E8F9" strokeWidth="1.2" />
            <line x1="170" y1="35" x2="170" y2="52" stroke="#67E8F9" strokeWidth="1.2" />
            <rect x="198" y="36" width="8" height="15" rx="1" fill="#083344" stroke="#22D3EE" strokeWidth="0.9" />
          </g>
        );

      // 24. Клинок Багрового Затмения (агрессивная штурмовая винтовка с подствольным энергетическим клинком)
      case 'crimson_eclipse_blade':
        return (
          <g>
            <path d="M14 40 L46 37 L48 52 L20 58 L14 53 Z" fill="#4C0519" stroke="#FB7185" strokeWidth="1" />
            <path d="M51 51 L61 51 L56 73 L46 71 Z" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
            <path d="M61 52 L76 52 L74 61 L59 61" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
            <path d="M84 52 L98 52 L104 72 L88 73 Z" fill="#4C0519" stroke="#FB7185" strokeWidth="1" />
            {/* Багровая коробка + тактическая оптика с линзой */}
            <rect x="46" y="36" width="78" height="15" rx="2" fill={`url(#gunBody_${uid})`} stroke="#FB7185" strokeWidth="1" />
            <rect x="65" y="40" width="34" height="5" rx="1" fill="#F43F5E" />
            <path d="M60 36 L66 24 L98 24 L102 36 Z" fill="#0F172A" stroke="#FB7185" strokeWidth="1" />
            <rect x="68" y="27" width="24" height="4.5" rx="1" fill="#9F1239" stroke="#FDA4AF" strokeWidth="0.7" />
            <circle cx="96" cy="29.2" r="2.2" fill="#FDA4AF" />
            {/* Верхний рельсовый ствол + нижний багровый штык-клинок */}
            <rect x="124" y="36" width="74" height="7" fill="#334155" stroke="#FDA4AF" strokeWidth="0.8" />
            <path d="M124 46 L208 46 L192 58 L124 53 Z" fill="#9F1239" stroke="#FDA4AF" strokeWidth="1" />
            <line x1="132" y1="50" x2="196" y2="48" stroke="#FFF1F2" strokeWidth="1.1" />
          </g>
        );

      // 25. Владыка Вечности (уникальная корона-нимб Акта 6, космический ствол и парящие кольца)
      case 'eternity_sovereign':
        return (
          <g>
            <path d="M12 37 L46 34 L48 53 L19 60 L12 55 Z" fill="#17153B" stroke="#FDE047" strokeWidth="1.1" />
            <path d="M52 52 L62 52 L57 74 L46 72 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="0.9" />
            <path d="M62 53 L78 53 L76 62 L60 62" fill="none" stroke="#FDE047" strokeWidth="1.4" />
            <path d="M84 53 L103 53 L107 74 L88 74 Z" fill="#17153B" stroke="#38BDF8" strokeWidth="1" />
            {/* Королевская коробка с парящим золотым нимбом */}
            <rect x="46" y="33" width="88" height="20" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#FDE047" strokeWidth="1.2" />
            <ellipse cx="90" cy="43" rx="18" ry="8.5" fill="none" stroke="#FDE047" strokeWidth="1.1" strokeDasharray="6 3" />
            <polygon points="90,35 98,43 90,51 82,43" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1" />
            {/* Трехзубая корона-оптика */}
            <path d="M62 33 L68 18 L78 26 L86 15 L94 26 L104 18 L108 33 Z" fill="#17153B" stroke="#FDE047" strokeWidth="1.1" />
            <circle cx="86" cy="24" r="2.6" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.7" />
            {/* Разнесённые космические рельсы с парящими кристаллами */}
            <path d="M134 32 L188 24 L204 34 L134 38 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="1.1" />
            <path d="M134 48 L204 52 L188 62 L134 54 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.1" />
            <rect x="134" y="40.5" width="72" height="5" fill="#FDE047" />
            <line x1="138" y1="43" x2="210" y2="43" stroke="#FFFFFF" strokeWidth="1.6" />
            <polygon points="205,37 217,43 205,49 208,43" fill="#FFFFFF" stroke="#FDE047" strokeWidth="0.8" />
          </g>
        );

      // ==================== 5 ЭЛИТНЫХ ПУШЕК АЛМАЗНОГО МАГАЗИНА ====================

      // 1. Звёздный Аннигилятор (тяжёлая фотонная пушка)
      case 'star_annihilator':
        return (
          <g>
            <path d="M12 38 L44 35 L46 54 L20 62 L12 56 Z" fill="#1F1210" stroke="#FB923C" strokeWidth="1.1" />
            <path d="M50 53 L62 53 L56 75 L45 73 Z" fill="#1E293B" stroke="#FB923C" strokeWidth="1" />
            <path d="M62 54 L80 54 L78 63 L60 63" fill="none" stroke="#FB923C" strokeWidth="1.4" />
            {/* Массивная фотонная камера с пылающим ядром */}
            <rect x="44" y="31" width="90" height="23" rx="3" fill={`url(#gunBody_${uid})`} stroke="#FB923C" strokeWidth="1.2" />
            <circle cx="90" cy="42.5" r="8" fill="#431407" stroke="#FDE047" strokeWidth="1.2" />
            <circle cx="90" cy="42.5" r="4.5" fill="#FB923C" />
            <circle cx="90" cy="42.5" r="2" fill="#FEF08A" />
            {/* Прицел-коллиматор и ребра охлаждения */}
            <path d="M60 31 L65 22 L98 22 L102 31 Z" fill="#1C1917" stroke="#FDE047" strokeWidth="1" />
            <rect x="70" y="25" width="22" height="3.5" rx="1" fill="#FB923C" />
            {/* Широкий фотонный ствол и пламегаситель */}
            <path d="M134 33 L188 31 L194 38 L194 47 L188 54 L134 52 Z" fill="#1E293B" stroke="#FB923C" strokeWidth="1.1" />
            <rect x="138" y="39" width="54" height="7" rx="1.5" fill="#FB923C" />
            <rect x="142" y="41" width="46" height="3" rx="1" fill="#FEF08A" />
            <path d="M194 34 L212 37 L212 48 L194 51 Z" fill="#0F172A" stroke="#FDE047" strokeWidth="1.1" />
          </g>
        );

      // 2. Тесла-Шторм Мк.IV (дуговой электро-карабин)
      case 'tesla_storm_mk4':
        return (
          <g>
            <path d="M14 40 L44 37 L46 52 L22 58 L14 54 Z" fill="#0C192C" stroke="#38BDF8" strokeWidth="1" />
            <path d="M50 51 L61 51 L56 73 L46 71 Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="0.9" />
            <path d="M80 52 L98 52 L104 75 L86 76 Z" fill="#082F49" stroke="#38BDF8" strokeWidth="1" />
            <rect x="87" y="56" width="5" height="15" rx="1" fill="#38BDF8" />
            {/* Ствольная коробка карабина с конденсаторами */}
            <rect x="44" y="35" width="84" height="17" rx="2" fill={`url(#gunBody_${uid})`} stroke="#38BDF8" strokeWidth="1.1" />
            <rect x="64" y="26" width="32" height="9" rx="1.5" fill="#0F172A" stroke="#7DD3FC" strokeWidth="1" />
            <line x1="70" y1="30.5" x2="90" y2="30.5" stroke="#38BDF8" strokeWidth="2" />
            {/* Тройные кольца Теслы и электродуга */}
            <rect x="128" y="40" width="66" height="7" fill="#1E293B" stroke="#7DD3FC" strokeWidth="0.9" />
            {[138, 154, 170, 186].map((cx) => (
              <rect key={cx} x={cx} y="32" width="5" height="23" rx="1.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.1" />
            ))}
            <polyline points="132,37 148,47 164,36 180,48 206,43" fill="none" stroke="#E0F2FE" strokeWidth="1.8" />
            <polygon points="196,36 214,43 196,50" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.9" />
          </g>
        );

      // 3. Призма Затмения (сфокусированный лазерный излучатель со скобой и энергоячейкой)
      case 'eclipse_prism':
        return (
          <g>
            <path d="M13 38 L45 35 L47 52 L21 59 L13 54 Z" fill="#1B0E2E" stroke="#E879F9" strokeWidth="1" />
            <path d="M51 51 L62 51 L57 74 L46 72 Z" fill="#1E293B" stroke="#E879F9" strokeWidth="0.9" />
            {/* Спусковая скоба и призматическая энергоячейка */}
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#E879F9" strokeWidth="1.4" />
            <path d="M84 52 L104 52 L107 71 L87 71 Z" fill="#2E1065" stroke="#E879F9" strokeWidth="1" />
            <rect x="89" y="56" width="12" height="10" rx="1.5" fill="#F0ABFC" opacity="0.85" />
            {/* Удлинённый призматический корпус */}
            <path d="M45 34 L132 34 L138 43 L132 52 L45 52 Z" fill={`url(#gunBody_${uid})`} stroke="#E879F9" strokeWidth="1.1" />
            {/* Кристаллическая призма в центре */}
            <polygon points="88,36 104,43 88,50 72,43" fill="#E879F9" stroke="#FFFFFF" strokeWidth="1" />
            <polygon points="88,39 96,43 88,47 80,43" fill="#FAE8FF" />
            {/* Фокусировочные линзы на стволе */}
            <line x1="138" y1="43" x2="206" y2="43" stroke="#E879F9" strokeWidth="3.5" />
            <line x1="138" y1="43" x2="206" y2="43" stroke="#FFFFFF" strokeWidth="1.2" />
            <path d="M132 33 L188 36 L188 39 L132 37 Z" fill="#311042" stroke="#E879F9" strokeWidth="0.9" />
            <path d="M132 53 L188 50 L188 47 L132 49 Z" fill="#311042" stroke="#E879F9" strokeWidth="0.9" />
            <polygon points="196,35 215,43 196,51 201,43" fill="#F0ABFC" stroke="#FFFFFF" strokeWidth="0.9" />
          </g>
        );

      // 4. Крио-Жнец (сдвоенный осколочный крио-пулемёт)
      case 'cryo_reaper':
        return (
          <g>
            <path d="M12 40 L44 37 L46 53 L20 60 L12 55 Z" fill="#0B1E2E" stroke="#67E8F9" strokeWidth="1" />
            <path d="M50 52 L61 52 L56 74 L46 72 Z" fill="#1E293B" stroke="#67E8F9" strokeWidth="0.9" />
            {/* Криогенный баллон снизу */}
            <rect x="74" y="52" width="44" height="17" rx="6" fill="#083344" stroke="#67E8F9" strokeWidth="1.2" />
            <rect x="82" y="56" width="28" height="9" rx="3" fill="#22D3EE" />
            <line x1="88" y1="56" x2="88" y2="65" stroke="#ECFEFF" strokeWidth="1.5" />
            <line x1="104" y1="56" x2="104" y2="65" stroke="#ECFEFF" strokeWidth="1.5" />
            {/* Основной корпус пулемёта */}
            <rect x="44" y="34" width="84" height="19" rx="2" fill={`url(#gunBody_${uid})`} stroke="#67E8F9" strokeWidth="1.1" />
            {/* Сдвоенные ледяные стволы */}
            <rect x="128" y="34" width="74" height="6" rx="1.5" fill="#164E63" stroke="#67E8F9" strokeWidth="1" />
            <rect x="128" y="44" width="74" height="6" rx="1.5" fill="#164E63" stroke="#67E8F9" strokeWidth="1" />
            <rect x="148" y="32" width="6" height="20" rx="1" fill="#0F172A" stroke="#A5F3FC" strokeWidth="0.9" />
            <rect x="176" y="32" width="6" height="20" rx="1" fill="#0F172A" stroke="#A5F3FC" strokeWidth="0.9" />
            <polygon points="202,34 214,37 202,40" fill="#E0F2FE" />
            <polygon points="202,44 214,47 202,50" fill="#E0F2FE" />
          </g>
        );

      // 5. Квантовый Опустошитель (эндгейм-рельсотрон с тёмной материей)
      case 'quantum_devastator':
        return (
          <g>
            <path d="M10 37 L44 34 L47 54 L18 62 L10 56 Z" fill="#120824" stroke="#C084FC" strokeWidth="1.2" />
            <path d="M51 53 L62 53 L57 75 L46 73 Z" fill="#1E293B" stroke="#C084FC" strokeWidth="1" />
            {/* Ядро тёмной материи в корпусе */}
            <rect x="44" y="32" width="90" height="22" rx="3" fill={`url(#gunBody_${uid})`} stroke="#C084FC" strokeWidth="1.2" />
            <circle cx="92" cy="43" r="8" fill="#090414" stroke="#C084FC" strokeWidth="1.4" />
            <circle cx="92" cy="43" r="4" fill="#A855F7" />
            <ellipse cx="92" cy="43" rx="12" ry="4" fill="none" stroke="#E9D5FF" strokeWidth="1" />
            {/* Оптика сингулярности */}
            <path d="M62 32 L68 21 L104 21 L110 32 Z" fill="#120824" stroke="#C084FC" strokeWidth="1" />
            <rect x="74" y="24.5" width="24" height="4" rx="1" fill="#A855F7" />
            {/* Двойные гиперзвуковые рельсы */}
            <path d="M134 32 L206 30 L212 36 L134 38 Z" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.1" />
            <path d="M134 48 L212 50 L206 56 L134 54 Z" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.1" />
            <rect x="134" y="40.5" width="76" height="5" fill="#C084FC" />
            <line x1="138" y1="43" x2="212" y2="43" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        );

      // ==================== 10 ТРОФЕЙНЫХ ПУШЕК АКТОВ 7–10 (ПОЛНАЯ SCI-FI АНАТОМИЯ) ====================
      case 'grav_impulsor':
        return (
          <g>
            {/* Приклад, рукоять, спусковая скоба и грави-ячейка */}
            <path d="M11 38 L45 35 L47 54 L19 61 L11 55 Z" fill="#0B1D33" stroke="#38BDF8" strokeWidth="1.1" />
            <path d="M51 54 L62 54 L56 75 L45 73 Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="0.9" />
            <path d="M62 55 L78 55 L76 64 L60 64" fill="none" stroke="#7DD3FC" strokeWidth="1.4" />
            <rect x="84" y="55" width="24" height="16" rx="2.5" fill="#082F49" stroke="#38BDF8" strokeWidth="1.1" />
            <rect x="89" y="59" width="14" height="8" rx="1.5" fill="#38BDF8" opacity="0.85" />
            {/* Корпус + оптика */}
            <rect x="45" y="33" width="88" height="22" rx="3" fill={`url(#gunBody_${uid})`} stroke="#38BDF8" strokeWidth="1.2" />
            <path d="M62 33 L67 22 L98 22 L102 33 Z" fill="#082F49" stroke="#7DD3FC" strokeWidth="1" />
            <rect x="72" y="25.5" width="20" height="3.5" rx="1" fill="#38BDF8" />
            <circle cx="92" cy="44" r="7.5" fill="#082F49" stroke="#7DD3FC" strokeWidth="1.3" />
            <circle cx="92" cy="44" r="3.5" fill="#38BDF8" />
            {/* Открытый грави-излучатель с двойными кольцами */}
            <path d="M133 34 L190 30 L198 37 L146 40 L133 40 Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.1" />
            <path d="M133 48 L146 48 L198 51 L190 58 L133 54 Z" fill="#0F172A" stroke="#7DD3FC" strokeWidth="1.1" />
            <ellipse cx="166" cy="44" rx="5" ry="11" fill="none" stroke="#38BDF8" strokeWidth="1.6" />
            <ellipse cx="186" cy="44" rx="4" ry="9" fill="none" stroke="#BAE6FD" strokeWidth="1.4" />
            <circle cx="206" cy="44" r="4.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.1" />
          </g>
        );

      case 'resonance_carbine':
        return (
          <g>
            {/* Приклад, рукоять, скоба, звуковой магазин */}
            <path d="M13 40 L45 37 L47 52 L22 58 L13 54 Z" fill="#082430" stroke="#22D3EE" strokeWidth="1.1" />
            <path d="M51 51 L62 51 L56 74 L46 72 Z" fill="#1E293B" stroke="#22D3EE" strokeWidth="0.9" />
            <path d="M62 52 L77 52 L75 61 L60 61" fill="none" stroke="#67E8F9" strokeWidth="1.4" />
            <path d="M84 52 L100 52 L105 73 L88 74 Z" fill="#083344" stroke="#22D3EE" strokeWidth="1" />
            <rect x="90" y="56" width="8" height="12" rx="1" fill="#22D3EE" />
            {/* Ствольная коробка и коллиматор */}
            <rect x="45" y="35" width="84" height="17" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#22D3EE" strokeWidth="1.1" />
            <path d="M64 35 L68 24 L98 24 L102 35 Z" fill="#0F172A" stroke="#67E8F9" strokeWidth="1" />
            <line x1="72" y1="29.5" x2="94" y2="29.5" stroke="#22D3EE" strokeWidth="2.2" />
            {/* Резонансный акустический ствол с 3 излучающими дугами */}
            <rect x="129" y="39" width="68" height="8.5" rx="2" fill="#164E63" stroke="#22D3EE" strokeWidth="1.1" />
            <line x1="132" y1="43.2" x2="195" y2="43.2" stroke="#CFFAFE" strokeWidth="1.4" />
            {[146, 165, 184].map((rx) => (
              <path key={rx} d={`M${rx} 31 Q${rx + 8} 43 ${rx} 55`} fill="none" stroke="#67E8F9" strokeWidth="1.8" />
            ))}
            <path d="M199 35 Q211 43 199 51" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        );

      case 'acid_sprayer':
        return (
          <g>
            {/* Приклад, рукоять, скоба */}
            <path d="M11 39 L44 36 L46 54 L20 60 L11 54 Z" fill="#0B2416" stroke="#4ADE80" strokeWidth="1.1" />
            <path d="M50 54 L61 54 L56 75 L45 73 Z" fill="#1E293B" stroke="#4ADE80" strokeWidth="0.9" />
            <path d="M61 55 L76 55 L74 63 L59 63" fill="none" stroke="#86EFAC" strokeWidth="1.4" />
            {/* Промышленный корпус, верхний баллон и шланг-подвод */}
            <rect x="44" y="33" width="84" height="22" rx="3" fill={`url(#gunBody_${uid})`} stroke="#4ADE80" strokeWidth="1.2" />
            <rect x="62" y="20" width="48" height="11" rx="5" fill="#14532D" stroke="#86EFAC" strokeWidth="1.1" />
            <rect x="68" y="23" width="34" height="5" rx="2.5" fill="#4ADE80" />
            <path d="M110 25 C122 25, 126 32, 134 38" fill="none" stroke="#86EFAC" strokeWidth="2.2" />
            {/* Нижний реагентный бак */}
            <rect x="82" y="55" width="42" height="16" rx="5" fill="#14532D" stroke="#4ADE80" strokeWidth="1.2" />
            <rect x="88" y="59" width="30" height="8" rx="3" fill="#86EFAC" />
            {/* Широкий раструб-распылитель */}
            <path d="M128 36 L186 34 L206 29 L206 58 L186 53 L128 51 Z" fill="#0F172A" stroke="#4ADE80" strokeWidth="1.2" />
            <rect x="134" y="41.5" width="54" height="4.5" fill="#4ADE80" />
            <ellipse cx="204" cy="43.5" rx="3.5" ry="12" fill="#86EFAC" opacity="0.75" />
          </g>
        );

      case 'plasma_trident':
        return (
          <g>
            {/* Приклад, рукоять, скоба, плазма-ячейка */}
            <path d="M11 38 L44 35 L46 53 L19 60 L11 54 Z" fill="#2A1208" stroke="#F97316" strokeWidth="1.1" />
            <path d="M50 53 L61 53 L56 75 L45 73 Z" fill="#1E293B" stroke="#F97316" strokeWidth="0.9" />
            <path d="M61 54 L76 54 L74 63 L59 63" fill="none" stroke="#FDBA74" strokeWidth="1.4" />
            <path d="M84 54 L104 54 L108 73 L88 73 Z" fill="#431407" stroke="#F97316" strokeWidth="1.1" />
            <circle cx="96" cy="63" r="4" fill="#FDE047" />
            {/* Корпус и оптика */}
            <rect x="44" y="33" width="84" height="21" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#F97316" strokeWidth="1.2" />
            <path d="M62 33 L67 23 L96 23 L100 33 Z" fill="#2A1208" stroke="#FDE047" strokeWidth="1" />
            <rect x="72" y="26.5" width="18" height="3.5" rx="1" fill="#F97316" />
            {/* Настоящий трезубый плазменный излучатель */}
            <path d="M128 33 L166 26 L204 29 L196 35 L164 33 L128 38 Z" fill="#1E293B" stroke="#F97316" strokeWidth="1.1" />
            <rect x="128" y="40.5" width="76" height="6" rx="1" fill="#F97316" stroke="#FEF08A" strokeWidth="0.8" />
            <polygon points="204,39 216,43.5 204,48" fill="#FEF08A" />
            <path d="M128 54 L166 61 L204 58 L196 52 L164 54 L128 49 Z" fill="#1E293B" stroke="#F97316" strokeWidth="1.1" />
            <circle cx="202" cy="31" r="2.2" fill="#FEF08A" />
            <circle cx="202" cy="56" r="2.2" fill="#FEF08A" />
          </g>
        );

      case 'inferno_rail':
        return (
          <g>
            {/* Приклад, рукоять, скоба, термоблок */}
            <path d="M10 38 L44 35 L46 54 L18 61 L10 55 Z" fill="#290C14" stroke="#FB7185" strokeWidth="1.1" />
            <path d="M50 54 L61 54 L56 75 L45 73 Z" fill="#1E293B" stroke="#FB7185" strokeWidth="0.9" />
            <path d="M61 55 L77 55 L75 64 L59 64" fill="none" stroke="#FDA4AF" strokeWidth="1.4" />
            <rect x="84" y="55" width="28" height="17" rx="2.5" fill="#4C0519" stroke="#F97316" strokeWidth="1.1" />
            <rect x="90" y="59" width="16" height="8" rx="1.5" fill="#F97316" />
            {/* Корпус и тяжёлая оптика */}
            <rect x="44" y="33" width="84" height="22" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#FB7185" strokeWidth="1.2" />
            <path d="M58 33 L64 21 L100 21 L106 33 Z" fill="#290C14" stroke="#FB7185" strokeWidth="1" />
            <rect x="70" y="25" width="24" height="4" rx="1" fill="#F97316" />
            {/* Огненный рельсотрон с 4 катушками-радиаторами */}
            <rect x="128" y="32" width="82" height="5.5" rx="1" fill="#1E293B" stroke="#FB7185" strokeWidth="1" />
            <rect x="128" y="49.5" width="82" height="5.5" rx="1" fill="#1E293B" stroke="#FB7185" strokeWidth="1" />
            {[140, 158, 176, 194].map((cx) => (
              <rect key={cx} x={cx} y="30" width="5" height="27" rx="1.2" fill="#4C0519" stroke="#F97316" strokeWidth="1" />
            ))}
            <rect x="128" y="40.5" width="84" height="6" fill="#F97316" />
            <line x1="130" y1="43.5" x2="213" y2="43.5" stroke="#FEF08A" strokeWidth="2.2" />
          </g>
        );

      case 'chrono_rifle':
        return (
          <g>
            {/* Изящный приклад, рукоять, скоба, энергомагазин */}
            <path d="M11 40 L44 37 L46 52 L20 58 L11 54 Z" fill="#1E0B36" stroke="#C084FC" strokeWidth="1.1" />
            <path d="M50 51 L60 51 L55 74 L45 72 Z" fill="#1E293B" stroke="#C084FC" strokeWidth="0.9" />
            <path d="M60 52 L75 52 L73 61 L58 61" fill="none" stroke="#E9D5FF" strokeWidth="1.4" />
            <path d="M82 52 L96 52 L100 72 L85 72 Z" fill="#2E1065" stroke="#C084FC" strokeWidth="1" />
            {/* Снайперская коробка с открытым хроно-маятником и оптикой */}
            <rect x="44" y="35" width="86" height="17" rx="2.5" fill={`url(#gunBody_${uid})`} stroke="#C084FC" strokeWidth="1.1" />
            <path d="M58 24 L104 24 L108 30 L56 30 Z" fill="#1E0B36" stroke="#E9D5FF" strokeWidth="1" />
            <rect x="70" y="30" width="22" height="5" fill="#334155" />
            <circle cx="88" cy="43.5" r="7.2" fill="#0F172A" stroke="#E9D5FF" strokeWidth="1.3" />
            <line x1="88" y1="43.5" x2="88" y2="38" stroke="#FFFFFF" strokeWidth="1.3" />
            <line x1="88" y1="43.5" x2="93" y2="45.5" stroke="#C084FC" strokeWidth="1.3" />
            {/* Тонкий снайперский хроно-ствол с парящими кольцами */}
            <rect x="130" y="39.5" width="78" height="7" rx="1.5" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.1" />
            <line x1="134" y1="43" x2="210" y2="43" stroke="#E9D5FF" strokeWidth="1.5" />
            {[150, 174, 196].map((rx) => (
              <ellipse key={rx} cx={rx} cy="43" rx="2.6" ry="8.5" fill="none" stroke="#E9D5FF" strokeWidth="1.3" />
            ))}
          </g>
        );

      case 'phase_shotgun':
        return (
          <g>
            {/* Приклад, рукоять, скоба, нижняя фазовая ячейка и цевьё-помпа */}
            <path d="M11 40 L45 36 L47 55 L19 62 L11 56 Z" fill="#260A2E" stroke="#E879F9" strokeWidth="1.1" />
            <path d="M51 54 L62 54 L56 75 L45 73 Z" fill="#1E293B" stroke="#E879F9" strokeWidth="0.9" />
            <path d="M62 55 L77 55 L75 64 L60 64" fill="none" stroke="#F0ABFC" strokeWidth="1.4" />
            <rect x="84" y="55" width="28" height="15" rx="2.5" fill="#3B0764" stroke="#E879F9" strokeWidth="1.1" />
            <rect x="90" y="59" width="16" height="7" rx="1.5" fill="#E879F9" />
            {/* Широкая коробка + голографический прицел */}
            <rect x="45" y="34" width="84" height="21" rx="3" fill={`url(#gunBody_${uid})`} stroke="#E879F9" strokeWidth="1.2" />
            <path d="M64 34 L69 24 L94 24 L98 34 Z" fill="#260A2E" stroke="#F0ABFC" strokeWidth="1" />
            <circle cx="81" cy="29" r="2.2" fill="#F5D0FE" />
            {/* Двойной фазовый кожух + рифлёная помпа снизу */}
            <rect x="129" y="34" width="72" height="8.5" rx="2" fill="#1E293B" stroke="#E879F9" strokeWidth="1.1" />
            <rect x="129" y="45" width="66" height="9" rx="2" fill="#1E293B" stroke="#F0ABFC" strokeWidth="1.1" />
            <rect x="142" y="54" width="34" height="7.5" rx="2" fill="#3B0764" stroke="#F5D0FE" strokeWidth="1" />
            {[148, 156, 164, 172].map((px) => (
              <line key={px} x1={px} y1="55" x2={px} y2="60.5" stroke="#F0ABFC" strokeWidth="1.2" />
            ))}
            <polygon points="201,35 214,38.5 201,42" fill="#F5D0FE" />
            <polygon points="195,46 208,49.5 195,53" fill="#E879F9" />
          </g>
        );

      case 'void_annihilator':
        return (
          <g>
            {/* Массивный осадный приклад, рукоять, скоба, энергоблок */}
            <path d="M10 38 L44 34 L46 54 L18 62 L10 56 Z" fill="#140726" stroke="#A855F7" strokeWidth="1.2" />
            <path d="M50 54 L61 54 L56 76 L45 74 Z" fill="#1E293B" stroke="#A855F7" strokeWidth="1" />
            <path d="M61 55 L78 55 L76 64 L59 64" fill="none" stroke="#C084FC" strokeWidth="1.5" />
            <rect x="84" y="55" width="30" height="17" rx="3" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1.1" />
            <rect x="90" y="59" width="18" height="8" rx="1.5" fill="#A855F7" />
            {/* Осадный корпус + прицел */}
            <rect x="44" y="32" width="88" height="23" rx="3" fill={`url(#gunBody_${uid})`} stroke="#A855F7" strokeWidth="1.2" />
            <path d="M60 32 L66 20 L102 20 L108 32 Z" fill="#140726" stroke="#C084FC" strokeWidth="1" />
            <rect x="72" y="24" width="24" height="4" rx="1" fill="#E879F9" />
            <circle cx="92" cy="43.5" r="7.5" fill="#090414" stroke="#A855F7" strokeWidth="1.4" />
            <circle cx="92" cy="43.5" r="3.5" fill="#E879F9" />
            {/* Разнесённые клещи Бездны и парящая сфера тёмной материи */}
            <path d="M132 32 L182 26 L202 35 L178 36 L132 38 Z" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1.2" />
            <path d="M132 55 L182 61 L202 52 L178 51 L132 49 Z" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1.2" />
            <ellipse cx="198" cy="43.5" rx="14" ry="5.5" transform="rotate(-16 198 43.5)" fill="none" stroke="#E879F9" strokeWidth="1.4" />
            <circle cx="198" cy="43.5" r="6.5" fill="#090414" stroke="#C084FC" strokeWidth="1.4" />
            <circle cx="198" cy="43.5" r="2.6" fill="#FFFFFF" />
          </g>
        );

      case 'omega_star_gatling':
        return (
          <g>
            {/* Приклад, рукоять, скоба, верхняя ручка переноски и барабан с патронной лентой */}
            <path d="M10 39 L44 36 L46 55 L18 62 L10 56 Z" fill="#241908" stroke="#FBBF24" strokeWidth="1.2" />
            <path d="M50 55 L61 55 L56 76 L45 74 Z" fill="#1E293B" stroke="#FBBF24" strokeWidth="1" />
            <path d="M61 56 L76 56 L74 64 L59 64" fill="none" stroke="#FDE047" strokeWidth="1.4" />
            <path d="M58 32 L65 20 L108 20 L114 32" fill="none" stroke="#FBBF24" strokeWidth="2.4" />
            <rect x="44" y="32" width="84" height="24" rx="3" fill={`url(#gunBody_${uid})`} stroke="#FBBF24" strokeWidth="1.2" />
            {/* Золотой барабан и лента подачи */}
            <rect x="78" y="56" width="40" height="18" rx="4" fill="#1E293B" stroke="#FBBF24" strokeWidth="1.2" />
            <circle cx="98" cy="65" r="6" fill="#78350F" stroke="#FDE047" strokeWidth="1.1" />
            <path d="M116 62 L126 50" stroke="#FDE047" strokeWidth="3.5" strokeDasharray="3 2" />
            {/* Настоящие 6 золотых вращающихся стволов */}
            {[31.5, 36, 40.5, 45, 49.5, 54].map((ry) => (
              <rect key={ry} x="128" y={ry} width="80" height="2.4" rx="0.8" fill="#FDE047" stroke="#78350F" strokeWidth="0.5" />
            ))}
            <rect x="156" y="30" width="6" height="27.5" rx="1.2" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.1" />
            <rect x="190" y="30" width="6" height="27.5" rx="1.2" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.1" />
          </g>
        );

      case 'eternity_blade':
        return (
          <g>
            {/* «Божественный» артефакт 100-го Сектора: золотой световой меч-орудие с парящими фрагментами */}
            <path d="M10 38 L44 34 L46 53 L18 61 L10 55 Z" fill="#1B1606" stroke="#FDE047" strokeWidth="1.2" />
            <path d="M50 53 L61 53 L56 76 L45 74 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="1" />
            <path d="M61 54 L77 54 L75 63 L59 63" fill="none" stroke="#FEF08A" strokeWidth="1.5" />
            <path d="M84 54 L102 54 L106 73 L88 73 Z" fill="#422006" stroke="#FDE047" strokeWidth="1.1" />
            <rect x="91" y="58" width="8" height="11" rx="1" fill="#FEF08A" />
            {/* Королевский корпус-эфес и парящий прицел-нимб */}
            <rect x="44" y="32" width="84" height="22" rx="3" fill={`url(#gunBody_${uid})`} stroke="#FDE047" strokeWidth="1.3" />
            <path d="M62 32 L70 19 L98 19 L106 32 Z" fill="#1B1606" stroke="#FDE047" strokeWidth="1.1" />
            <polygon points="84,22 89,26 84,30 79,26" fill="#FFFFFF" />
            <polygon points="88,36 97,43 88,50 79,43" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.1" />
            {/* Парящие золотые фрагменты-гарды */}
            <path d="M128 31 L162 20 L176 26 L142 35 Z" fill="#422006" stroke="#FDE047" strokeWidth="1.1" />
            <path d="M128 55 L162 66 L176 60 L142 51 Z" fill="#422006" stroke="#FDE047" strokeWidth="1.1" />
            <polygon points="184,24 198,29 186,33" fill="#FDE047" opacity="0.85" />
            <polygon points="184,62 198,57 186,53" fill="#FDE047" opacity="0.85" />
            {/* Световой клинок Апекса */}
            <path d="M128 38 L200 35 L218 43 L200 51 L128 48 Z" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.1" />
            <path d="M132 41 L212 43 L132 45 Z" fill="#FFFFFF" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 220 90"
      className={className}
      fill="none"
      role="img"
      aria-label={def.name}
    >
      <defs>
        <linearGradient id={`gunBody_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`gunMetal_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <radialGradient id={`gunGlow_${uid}`} cx="55%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.24" />
          <stop offset="70%" stopColor={accent} stopOpacity="0.06" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <pattern id={`gunGrid_${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <path
            d="M 12 0 L 0 0 0 12"
            fill="none"
            stroke="rgba(148, 163, 184, 0.1)"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>

      {showBackdrop && (
        <g>
          <rect x="1" y="1" width="218" height="88" rx="8" fill="#070C18" stroke="rgba(51,65,85,0.75)" strokeWidth="1" />
          <rect x="2" y="2" width="216" height="86" rx="7" fill={`url(#gunGrid_${uid})`} />
          <rect x="2" y="2" width="216" height="86" rx="7" fill={`url(#gunGlow_${uid})`} />
          {/* Тонкая тактическая линейка/метки по углам */}
          <path d="M8 14 L8 8 L14 8 M206 8 L212 8 L212 14 M8 76 L8 82 L14 82 M206 82 L212 82 L212 76" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
          <line x1="18" y1="78" x2="202" y2="78" stroke="rgba(148,163,184,0.14)" strokeWidth="0.7" strokeDasharray="3 3" />
        </g>
      )}

      {renderGunProfile()}
    </svg>
  );
};
