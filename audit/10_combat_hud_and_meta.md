# Аудит 10: Боевой HUD, модалки, сплэш-скрин, обучение («Искра»), глобальная шапка, системные окна и сквозная гигиена `src/`

> **Ограничение среды (честно):** в текущем воркере отсутствует инструмент `invoke_subagent` (`browser`), а HTTP-проба `http://localhost:3000/?admin=1` завершилась по таймауту (в PATH нет `chrome`/`msedge`/`playwright`). Поэтому **все оценки, дефекты и номера строк основаны исключительно на прямом чтении исходного кода и реальных grep-проверках по `src/`** с меткой `[Код]`. Живые браузерные замеры (`390×844`, `360×800`, `scrollWidth > clientWidth`, computed `fontSize`, `getBoundingClientRect()` наложения, реальные ошибки/warning консоли и интерактивный `F5`-проход) не выполнялись — ниже указаны конкретные места риска для обязательной допроверки в браузере.

---

## 1. Вердикт

**Итоговая оценка: `5/10`** `[Код]`

Кодовая база дисциплинирована в плане производительности (`0` ненулевых вызовов `ctx.shadowBlur` по всему `src/`) и неплохо продумана по игровым сценариям (переходы после босса Акта, условные кнопки выхода для Разлома дня и Рейда, двухэтапный сброс прогресса). Но с точки зрения требовательного игрока и продакшен-качества интерфейс и мета-слои содержат ряд критичных расхождений данных, сломанных обещаний, микро-типографики и остаточного мусора.

### Главные проблемы (топ-5)
1. **Мёртвый переключатель «Вибро: Вкл/Выкл»** `[Код]` — `src/components/AudioSettingsPanel.tsx:186` показывает рабочий тумблер, флаг пишется в сохранение (`src/state/persistence.ts:188`), но в `src/engine/combatEngine.ts:1000-1002` метод `vibrate()` полностью заглушён комментарием, а вызовов `navigator.vibrate` во всём `src/` — **ноль**.
2. **Критические рассинхроны счётчиков и наград в «Заданиях»** `[Код]` — `MISSIONS_100` реально содержит **150 уникальных миссий** (`m100`: 100 + `m150`: 50), но `src/components/QuestsView.tsx:326,331` зашивает `/ 100`, строка `350` ставит `width: ${completedMissionsCount}%` (переполнение полосы >100%!), строки `465–496` **вообще не отображают алмазную награду (`r.diamonds`)** у `m150_d01..d15`, а `DAILY_ALL_CLEAR_DIAMONDS = 5` импортирован в `QuestsView.tsx:32`, не показан и **не начисляется** в `handleClaimDailyBonus` (`src/App.tsx:4377-4398`). Плюс `DailyQuestsModal.tsx:245` скрывает `+150 Сплава`, которые реально начисляются.
3. **Неполный сброс прогресса ломает повторное прохождение обучения «Искра»** `[Код]` — `resetProgress()` (`src/state/persistence.ts:1593-1623`) и `handleResetProgress()` (`src/App.tsx:4767-4775`) **не сбрасывают `storyOnboarding`, `localStorage['coreward_story_onboarding_v1']` и `endlessProgress`**. После полного сброса в Настройках и `F5` игрок получает чистый профиль со статусом `completed: true` и навсегда теряет сюжетное обучение.
4. **Массовая микро-типографика `< 11px` и мелкие зоны тапа `< 44×44px`** `[Код]` — в проверенных 12 файлах найдено **211** вхождений `text-[8.5px..10.5px]` (в т.ч. `CombatScreen.tsx`: **53**, `ArchiveView.tsx`: **31**, `TacticalCodexView.tsx`: **29**, `App.tsx`: **27**). Критичные кнопки управления — `24×24px` (пауза/звук в бою, карандаш позывного) и `28×28px` (настройки/звук в шапке, закрытие модалок), что вдвое меньше мобильного стандарта `44×44px`.
5. **111 строк кода с остаточными эмодзи/глифами вместо `<ResourceIcon />` / Lucide + отсутствие обещанных систем** `[Код]` — в `src/` всё ещё активно рендерятся `⚡`, `⚠`, `💎`, `🛠`, `🏰`, `🧬`, `♥`, `✓`, `✕`, `☣`, `☄`, `★`, `✦`. Кроме того, в коде **полностью отсутствуют** заявленные в ТЗ аудита механики **Эволюций**, **Проклятых сделок** и **график/отчёт урона после боя**; а `ArchiveView.tsx:715` ложно обещает «3D-превью фаз» для 2D-canvas рендера.

---

## 2. Полная попозиционная таблица оценок

| Объект | Оценка | Источник | Что не так | Как улучшить |
| --- | :---: | :---: | --- | --- |
| Боевой HUD — верхняя шапка (`CombatScreen.tsx:732-1303`) | **5/10** | `[Код]` | Кнопки скорости (`h-6 min-w-[34px]`), звука и паузы (`h-6 w-6` = `24×24px`) критично малы под палец; 53 вхождения шрифтов `< 11px` (до `8.5px`); на `360px` строка цели/Блица/ОЗ/золота/кристаллов перегружена | Увеличить зоны тапа до `min-h-[40px] min-w-[40px]` (или расширить hitbox невидимым padding); поднять базовый текст HUD минимум до `11px`; разнести ресурсы и кнопки на 2 чёткие строки при ширине `<=360px` |
| Полоса дебаффов, Овердрайв и Поддержка Героя (`CombatScreen.tsx:1781-1977`) | **5/10** | `[Код]` | Высота Овердрайва и кнопки Поддержки `h-8` (`32px`); подтекст роли поддержки `text-[8.5px]` (`1955`), имя `text-[9.5px]`; на `360px` строка Овердрайва сжимается, когда рядом кнопка Поддержки | Поднять высоту строки до `44px`, шрифты статуса до `11px`; при наличии Поддержки использовать компактную иконку-портрет + счётчик зарядов `1/1` без длинного «Использовано (0/1)» |
| Нижняя панель: 3 навыка и 3 апгрейда за золото (`CombatScreen.tsx:1980-2365`) | **5/10** | `[Код]` | На обучении `1-1` (волна 2) заблокированные слоты `idx > 0` (`storyLockedSlot`) рисуются янтарной рамкой **без замка и без подписи** (`2059-2062`) и показывают «Готов» (`2102`); подсказка навыка `text-[8.5px]` (`2113`); в Осаде 4 кнопки апгрейдов (`grid-cols-4`) на `360px` дают `<82px` на кнопку, `Ур.` — `9px` (`2222, 2254, 2322, 2352`) | Добавить оверлей `<Lock />` + «ВОЛНА 2/3» для `storyLockedSlot`; поднять шрифты подписей до `11px` и высоту кнопок апгрейда до `min-h-[44px]`; для `grid-cols-4` вынести цену на вторую строку |
| Подсказки 3/4 линий и свайпов (`CombatScreen.tsx:1371-1397, 1590-1604, 1724-1728`) | **6/10** | `[Код]` | Маркеры `I / II / III / IV` мелкие (`text-[10px]`); анимированная плашка `← ТАП ПО ЛИНИИ / СВАЙП →` висит на `top-[44%]` прямо поверх падающих врагов; `4lane` подсказка не ждёт закрытия `toast` и может наложиться на `bottom-3` | Сместить маркеры линий чуть выше и поднять до `11px`; поднять swipe-подсказку к пустой зоне или скрывать при спавне в центре; развести слоты `toast` / `4lane` через единую очередь |
| `BriefingModal.tsx` | **7/10** | `[Код]` | Нет ПК-подсказок `Q/W/E` (хорошо!), корректное склонение волн через `pluralize`. Минусы: крестик закрытия `h-8 w-8` (`32×32px`); 12 шрифтов `< 11px`; в карточке мини-босса сокращения `Спл.` / `Кр.` (`257, 259`) вместо `<ResourceIcon />` | Заменить `Спл.`/`Кр.` на `<ResourceIcon type="alloy" />` и `<ResourceIcon type="crystals" />`; крестик расширить до `44×44px`; поднять `9.5px–10.5px` до `11px` |
| Roguelite-карты (`CombatScreen.tsx:2368-2419`) | **4/10** | `[Код]` | В заголовке сырой эмодзи `⚡` (`2378`); **у всех 3 карточек одинаковая иконка `Sparkles`**, нет редкости/цветовой дифференциации/категорий. **Эволюции и Проклятые сделки полностью отсутствуют** в `src/` | Заменить `⚡` на Lucide `<Zap />`; привязать уникальные иконки и цвета редкости (обычный/редкий/эпик) по `card.tag`; если Эволюции и Проклятые сделки планируются — реализовать отдельную систему, иначе убрать из чеклистов |
| Пауза, Победа, Поражение и Отчёт боя (`CombatScreen.tsx:2431-3029`) | **6/10** | `[Код]` | Логика кнопок выхода отличная. Минусы: **отсутствует отчёт боя и график урона** (по оружию/навыкам/турелям); в `2720` `+{outcome.diamondsEarned} Алмазов` без `pluralize`; `sticky -bottom-4 -mx-4` (`2871`) при прокрутке длинного окна победы (новый трофей + навыки + ресурсы) может конфликтовать с `overflow-y-auto` скруглением | Добавить сводку «Урон по источникам» (полосы прогресса Оружие / Навыки / Перехват / Турели); подключить `pluralize(outcome.diamondsEarned, ['Алмаз', 'Алмаза', 'Алмазов'])`; вынести нижнюю панель кнопок в отдельный `shrink-0` блок вне скролла (как в `BriefingModal.tsx`) |
| Загрузочный экран (`CorewardSplashScreen.tsx`) | **5/10** | `[Код]` | `0 shadowBlur`, `<=30` частиц, учёт `safe-area-inset` и тап-пропуск — отлично. Минусы: **фейковый прогресс-бар** по жёстким `setTimeout` (`180/680/1250/1650/2050мс`), не связанный с `artLoaded`; тени под ботинками (`387-390`) и луч (`398-401`) нарисованы по фиксированным долям `w`/`h`, тогда как `<img>` стоит с `object-contain scale-[0.90]` и `mix-blend-lighten` (`527`) — при смене пропорций (`360×800` vs `390×844`) тени и луч «уезжают» с Героя и Босса; подпись `v{APP_VERSION} · Нажмите...` — `text-[9.5px]` (`573`) | Привязать прогресс к реальной готовности `splash-screen.jpg` + `document.fonts.ready` + SW; вычислять координаты теней/луча от фактического bounding-box картинки (naturalWidth/Height); поднять нижний текст до `11px` |
| Обучение «Искра» — кинематограф и `StoryOnboardingOverlay.tsx` | **5/10** | `[Код]` | Красивые голо-баннеры и умный выбор позиции карточки. Минусы: (1) `intro_cinematic` держит кнопку «Вступить в бой» скрытой `2.75с` (`88`) без кнопки «Пропустить»; (2) **указатель «НАЖМИ» (`628`) не имеет `-translate-x-1/2`**, поэтому сдвинут вправо от центра цели (в отличие от `TutorialOverlay.tsx:184`); (3) `top: Math.min(containerH - 175, holeBottom + 44)` (`523`) может вывалиться за нижний край на `360×800`; (4) `toast` в `CombatScreen.tsx:1463` **не скрывается** при активных `storyOnboarding`-подсказках и накладывается на `bottom-2.5` | Добавить `-translate-x-1/2` на плашку «НАЖМИ»; разрешить пропуск/ускорение `intro_cinematic` тапом; считать позицию карточки от реального `offsetHeight` через `useLayoutEffect`; скрывать `toast`, когда показан `storyDoneToast` или `combat_1_1` / `combat_1_2_blitz` callout |
| Обучение «Искра» — переходы, `F5` и тексты (`storyOnboarding.ts`, `App.tsx`) | **4/10** | `[Код]` | **Баг P0**: `resetProgress()` и `handleResetProgress()` не очищают `storyOnboarding` и `coreward_story_onboarding_v1`, так что после сброса и `F5` обучение не стартует. **Противоречие**: `storyOnboarding.ts:952` описывает Рейд как «7 комнат», а `StoryOnboardingOverlay.tsx:268` — тренировку на «3 волны». На шаге `after_1_3_quests_unlock`, если нет доступных квестов, текст всё равно велит «Нажми на кнопку получения награды» (`892`). В `CombatScreen.tsx:241-254` комментарий обещает учёт `repair`, но `totalTacticalLevels` считает только `damage + speed` | Очищать `STORY_ONBOARDING_STORAGE_KEY`, `storyState` и `endlessProgress` в `handleResetProgress()`; синхронизировать описание Рейда (уточнить «7 комнат» vs «тренировка: 3 волны»); показывать альтернативный текст на `after_1_3_quests_unlock`, если `unclaimed === 0` |
| Глобальная шапка и Склад ресурсов (`App.tsx:5077-5274`) | **5/10** | `[Код]` | Хорошо работает прогрессивное скрытие валют и `tabular-nums`. Минусы: иконки настроек/звука `h-7 w-7` (`28×28px`), аватар `h-9 w-9` (`36×36px`); стрелка склада — текстовый символ `▾` (`5149`) вместо `ChevronDown`; на `360px` в одну строку набиваются аватар + Сплав + Кристаллы + Алмазы + Склад + Серия + PWA + Настройки + Звук — экстремальная теснота | Заменить `▾` на Lucide `<ChevronDown />`; увеличить интерактивные зоны кнопок (минимум `36–40px`, визуально можно оставить компактными через `-m-1 p-1.5`); при `<=360px` перенести редкие кнопки или сократить формат чисел (`>=1000` → `1.2к`) |
| Задания и Достижения (`QuestsView.tsx`, `DailyQuestsModal.tsx`, `missions100.ts`, `achievements100.ts`) | **4/10** | `[Код]` | **СВЕРКА СЧЁТЧИКОВ**: `ACHIEVEMENTS_100` = **100** (совпадает); `MISSIONS_100` = **150** (`m100`: 100 + `m150`: 50), а `QuestsView.tsx:326,331` пишет `/ 100` и **прогресс-бар `350` переполняется >100%**! Кроме того: `r.diamonds` у миссий `m150_d01..d15` **не отображается** (`465-496`); `DAILY_ALL_CLEAR_DIAMONDS = 5` не показан и **не выдаётся** в `handleClaimDailyBonus`; `DailyQuestsModal.tsx:245` не показывает `+150 Сплава`; вкладка `Миссии` `text-[10px]`, а соседние 3 — `text-[11px]` (`244` vs `265,284,305`); крестик `DailyQuestsModal` `28×28px` | Заменить `/ 100` на `/ {missionStatuses.length}` и ширину бара на `(completedMissionsCount / Math.max(1, missionStatuses.length)) * 100%`; добавить рендер `r.diamonds` в наградах миссии; синхронизировать дневной сундук между `dailyQuests.ts`, `App.tsx`, `QuestsView.tsx` и `DailyQuestsModal.tsx`; выровнять шрифт всех 4 вкладок |
| Серия входов (`LoginStreakModal.tsx`, `loginStreak.ts`) | **6/10** | `[Код]` | Хороший крестик `h-10 w-10`, удобный 7-дневный цикл и полоса 9 вех с Алмазами, есть `formatDaysRussian`. Минусы: строка `122` хардкодит `'Сплав · Плазма'` для любого дня с `>1` ресурсом (ошибка для будущих/иных наборов); строка `168` хардкодит `'Алмазов!'` без `pluralize`; 12 шрифтов `< 11px` (`9.5px–10.5px`) | Формировать подпись в `122` динамически: `rows.map(r => r.label).join(' · ')`; подключить `pluralize` в `168`; поднять мелкие подписи до `11px` |
| Архив и Тактический Кодекс (`ArchiveView.tsx`, `TacticalCodexView.tsx`) | **6/10** | `[Код]` | Сильные живые Canvas-превью и наглядные SVG-схемы радиусов. Минусы: **`ArchiveView.tsx:715` ложно пишет «3D-превью фаз»** (фактически 2D Canvas); `TacticalCodexView.tsx:885` хардкодит **`{sp.coreCost} ядро`** (при `coreCost: 2` — а в `baseGridConfig.ts:808-1151` есть **18** специализаций с `coreCost: 2`! — выйдет «2 ядро»); `ArchiveView.tsx`: 31 шрифт `< 11px` (до `8.5px`), `TacticalCodexView.tsx`: 29 шрифтов `< 11px` | Заменить «3D-превью» на «интерактивное превью фаз»; исправить `{sp.coreCost} {pluralize(sp.coreCost, ['ядро', 'ядра', 'ядер'])}`; убрать `text-[8.5px]` на счётчиках вкладок Архива |
| Профиль Командира (`CommanderProfileView.tsx`) | **6/10** | `[Код]` | Чёткая карточка ранга, титулы, скины и экспорт/импорт кода сохранения. Минусы: строка `285` оставляет английский **`XP`**; кнопка редактирования позывного `h-6 w-6` (`24×24px`, `239`); 17 шрифтов `< 11px` (включая `9px`) | Заменить `XP` на `опыта` / `ед. опыта`; расширить кнопку карандаша до `36–44px`; поднять подписи рангов и требований титулов до `11px` |
| Настройки и Проверка обновлений (`App.tsx:5946-6250`, `UpdateCheckerPanel.tsx`, `AudioSettingsPanel.tsx`) | **4/10** | `[Код]` | Хорошее двухэтапное подтверждение сброса и скрытие GitHub-апдейтера в `IS_STORE_BUILD`. Минусы: **мёртвый тумблер «Вибро»** (см. Вердикт); **неполный сброс** (`storyOnboarding` и `endlessProgress`); сырой эмодзи `🛠` (`App.tsx:6054`); англицизмы `sci-fi` (`6011`), `60 FPS+` (`AudioSettingsPanel.tsx:203`), `APK` (`UpdateCheckerPanel.tsx:142`); крестик закрытия `28×28px` (`5974`) | Либо реально подключить `navigator.vibrate` (с проверкой `hapticsEnabled`), либо убрать тумблер из UI; дописать очистку `storyOnboarding` и `endlessProgress` в сброс; заменить `🛠` на Lucide `<Wrench />`; расширить крестик до `44×44px` |

---

## 3. Разбор по критериям

### Визуал и стиль `[Код]`
- Сильная сторона: единая тёмная палитра (`#050811` / `#070B14` / `#0C1322`), выразительные цветовые акценты секторов и **безупречный рендер без `ctx.shadowBlur`**.
- Слабая сторона: стилистический разрыв между аккуратным Lucide / `<ResourceIcon />` UI и **111** строками кода с сырыми эмодзи/глифами (`⚡`, `⚠`, `💎`, `🛠`, `🏰`, `🧬`, `♥`, `✓`, `✕`), а также одинаковая иконка `Sparkles` на всех Roguelite-картах.
- На `CorewardSplashScreen.tsx` решение с `object-contain scale-[0.90]` + `mix-blend-lighten` поверх процедурного canvas-фона рискованно: на нестандартных соотношениях сторон фиксированные проценты теней ботинок и луча неизбежно сместятся.

### Шрифты, тексты и понятность `[Код]`
- Веб-шрифты подключены локально через `@fontsource/*` в `src/main.tsx:3-12` (`Manrope`, `Unbounded`, `JetBrains Mono`) — это плюс, проблем с CDN нет. Класс `.font-mono-num` корректно задаёт `font-variant-numeric: tabular-nums` (`src/index.css:85-88`).
- **Главная типографическая проблема**: тотальное злоупотребление кеглем `< 11px` (от `8.5px` до `10.5px`). На экране смартфона `8.5px–9.5px` плохо читаются на бегу в бою.
  - `CombatScreen.tsx`: **53** (`8.5`: 2, `9`: 8, `9.5`: 12, `10`: 23, `10.5`: 8)
  - `ArchiveView.tsx`: **31** (`8.5`: 1, `9.5`: 11, `10`: 16, `10.5`: 3)
  - `TacticalCodexView.tsx`: **29** (`9.5`: 7, `10`: 10, `10.5`: 12)
  - `App.tsx`: **27** (`8.5`: 6, `9`: 6, `9.5`: 2, `10`: 6, `10.5`: 7)
  - `CommanderProfileView.tsx`: **17** (`9`: 1, `9.5`: 3, `10`: 12, `10.5`: 1)
  - `StoryOnboardingOverlay.tsx`: **16** (`9`: 1, `9.5`: 7, `10`: 6, `10.5`: 2)
  - `BriefingModal.tsx`: **12** (`9.5`: 3, `10`: 4, `10.5`: 5)
  - `LoginStreakModal.tsx`: **12** (`9.5`: 4, `10`: 6, `10.5`: 2)
  - `QuestsView.tsx`: **9** (`10`: 7, `10.5`: 2)
  - `UpdateCheckerPanel.tsx`: **3** (`9.5`: 1, `10.5`: 2)
  - `CorewardSplashScreen.tsx`: **1** (`9.5`: 1)
  - `DailyQuestsModal.tsx`: **1** (`10`: 1)
- Непереведённые англицизмы и термины (подробно в §5): `HP`, `AoE`, `DoT`, `XP`, `60 FPS+`, `APK`, `JSON`, `sci-fi`, `3D`, `2D`. ПК-подсказки `Q/W/E` в `BriefingModal.tsx` и мобильном UI отсутствуют (слушатели клавиатуры есть только в `CombatScreen.tsx:465-530` и `ReflexCombatScreen.tsx:192-195`).
- Ошибки/риски в текстах: `«3D-превью фаз»` (`ArchiveView.tsx:715`), `«7 комнат»` vs `«3 волны»` (`storyOnboarding.ts:952` vs `StoryOnboardingOverlay.tsx:268`), `«100»` вместо `150` (`QuestsView.tsx:326,331`), жёсткое `'Сплав · Плазма'` (`LoginStreakModal.tsx:122`).

### Механики и ощущения `[Код]`
- **Неработающий фидбек**: `Вибро` отключено в движке (`combatEngine.ts:1000-1002`), хотя настройка активно предлагается и на паузе, и в главном меню.
- **Прогрессия вслепую**: на миссиях `m150_d01..d15` игрок не видит обещанную награду Алмазами (`QuestsView.tsx:465-496`), а дневной бонус в `QuestsView.tsx` и `DailyQuestsModal.tsx` расходится с реальной выдачей в `App.tsx:4377-4398`.
- **Путаница в обучении 1-1**: заблокированные слоты навыков на волне 2 не объясняют, почему не нажимаются (нет иконки замка), `intro_cinematic` искусственно запирает старт на 2.75с.
- **Честность по отсутствующим механикам**: в `src/` нет ни Эволюций, ни Проклятых сделок, ни послебоевого отчёта/графика урона.

### Технические баги и вёрстка `390×844` и `360×800` `[Код]`
- **Критический риск переполнения в `QuestsView.tsx:350`**: `style={{ width: `${completedMissionsCount}%` }}` при `101..150` выполненных миссий выводит полосу за пределы контейнера (и спасает только `overflow-hidden`).
- **Риск переполнения на `360px`**:
  - `App.tsx:5077-5274`: в одной flex-строке шапки живут 8–9 элементов (аватар `36px` + 4 иконки валют/кнопки + склад + серия + PWA + настройки + звук). При разблокированных валютах нужна обязательная живая проверка `scrollWidth > clientWidth` на `360×800`.
  - `CombatScreen.tsx:2183`: в режиме Осады (`grid-cols-4`) 4 кнопки тактических апгрейдов с ценой, названием и `Ур.X` делят `340px` (`~80px` на карточку).
  - `QuestsView.tsx:237`: 4 вкладки в `grid-cols-4` с бейджами `(unclaimedCount)` — на `360px` вкладка `Миссии (12)` урезается `overflow-hidden`, причём её шрифт уже сжат до `10px`.
  - `StoryOnboardingOverlay.tsx:523`: при `placeAbove === false` нижний отступ считается по магической константе `175px` — при длинном тексте карточка может уйти под нижний край `360×800`.
  - `StoryOnboardingOverlay.tsx:628`: плашка «НАЖМИ» смещена вправо от оси цели (нет `-translate-x-1/2`).
- **`AdminFloatingButton`** (`src/components/AdminFloatingButton.tsx:43-44, 143`): по умолчанию висит на `top: 46%` (в меню) и `initialTop: 58, initialRight: 8` (в бою, `AdminCombatMiniPanel.tsx:76`). На `360×800` позиция `top: 58px, right: 8px` находится **прямо рядом с кнопками скорости/звука/паузы или полосой модификаторов/ОЗ Босса** в боевом HUD — это артефакт исключительно Режима Админа (не баг обычного игрока), нужно перепроверить в браузере.
- **`safe-area-inset`**: корректно заданы на `#root` (`src/index.css:72-78`), `CombatScreen.tsx` (`733, 1777`) и `CorewardSplashScreen.tsx` (`546, 557`). В `App.tsx` у `<header>` в меню полагается на padding `#root` — двойного отступа нет.
- **Живые проверки, которые нужно доделать в браузере (`390×844` и `360×800`)**: `scrollWidth > clientWidth` на всех экранах, реальный `getComputedStyle().fontSize`, `AdminFloatingButton` перекрытие верхней шапки боя, визуальный дрейф теней/луча на `CorewardSplashScreen`, наложение `toast` и `storyOnboarding`-плашки в `1-1`, и проход `F5` на шагах `combat_1_1` → `base_build_alloy` → `after_1_3_quests_unlock`.

---

## 4. План улучшений по приоритетам

### `P0 Критично`
1. **Починить счётчики, прогресс-бар и показ Алмазов в «Миссиях»** — `src/components/QuestsView.tsx` (строки `326, 331, 350, 465-496`): заменить `/ 100` на `/ {missionStatuses.length}`, ширину полосы — на `(completedMissionsCount / Math.max(1, missionStatuses.length)) * 100%`, добавить вывод `r.diamonds` через `<ResourceIcon type="diamonds" size={12} />`.
2. **Синхронизировать награду за сундук 3/3 ежедневных задач** — `src/data/dailyQuests.ts:32`, `src/App.tsx:4377-4398`, `src/components/QuestsView.tsx:32,683,702`, `src/components/DailyQuestsModal.tsx:245`: решить, выдаются ли `DAILY_ALL_CLEAR_DIAMONDS = 5`, и привести все 4 места к единому отображению и начислению (включая `+150 Сплава`).
3. **Устранить мёртвую настройку «Вибро»** — `src/engine/combatEngine.ts:1000-1002` и `src/components/AudioSettingsPanel.tsx:186`: либо реализовать реальный `if (this.hapticsEnabled && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern)`, либо скрыть тумблер из UI.
4. **Починить полный сброс прогресса для обучения «Искра» и Бездны** — `src/state/persistence.ts:1593-1623` и `src/App.tsx:4767-4775`: в `handleResetProgress()` вызывать очистку `STORY_ONBOARDING_STORAGE_KEY`, `setStoryState(createFreshStoryOnboardingState())` и `setEndlessProgress(resetEndlessProgress())` + `resetAllOnboardingGuides()`.
5. **Исправить смещение указателя «НАЖМИ» в обучении** — `src/components/StoryOnboardingOverlay.tsx:624-632`: добавить `-translate-x-1/2` (как в `TutorialOverlay.tsx:184`).

### `P1 Важно`
6. **Убрать перекрытие `toast` и `storyOnboarding`-подсказок в бою** — `src/components/CombatScreen.tsx:1463-1468`: добавить условия скрытия `toast`, когда показан `storyDoneToast` или callout `combat_1_1` / `combat_1_2_blitz`.
7. **Визуально обозначить заблокированные слоты навыков на обучении 1-1** — `src/components/CombatScreen.tsx:2059-2166`: для `storyLockedSlot` показывать оверлей `<Lock />` и подпись «Позже» / «Волна 2» вместо текста «Готов».
8. **Увеличить зоны тапа до мобильного стандарта** — `src/components/CombatScreen.tsx:805-835` (`h-6 w-6` → `h-9 w-9` + padding), `src/App.tsx:5239-5272` (`h-7 w-7`), `src/App.tsx:5967-5977`, `src/components/BriefingModal.tsx:105-112`, `src/components/DailyQuestsModal.tsx:102-112`, `src/components/CommanderProfileView.tsx:232-242`.
9. **Починить адаптивность сплэш-экрана** — `src/components/CorewardSplashScreen.tsx`: привязать прогресс-бар к фактической загрузке `splash-screen.jpg` и шрифтов; пересчитывать координаты теней ботинок и луча относительно реального `object-contain`-прямоугольника картинки.
10. **Вынести кнопки окна Победы/Поражения из скролла** — `src/components/CombatScreen.tsx:2520, 2871`: перевести модалку на `flex flex-col` с `overflow-y-auto` телом и `shrink-0` футером кнопок.
11. **Починить динамическую подпись в `LoginStreakModal.tsx:122`** и **согласовать склонения**: `TacticalCodexView.tsx:885` (`coreCost` через `pluralize`), `CombatScreen.tsx:2720`, `LoginStreakModal.tsx:168`, `BriefingModal.tsx:257-259` (иконки вместо `Спл.`/`Кр.`).
12. **Убрать ложное «3D-превью»** в `src/components/ArchiveView.tsx:715` и разрешить пропуск `intro_cinematic` (`StoryOnboardingOverlay.tsx:80-94, 381-407`).
13. **Выровнять описание «Глубокого Рейда»** — `src/systems/storyOnboarding.ts:952` («7 комнат») vs `src/components/StoryOnboardingOverlay.tsx:268` («3 волны» тренировки).
14. **Сгладить наложение `StoryOnboardingOverlay` карточки** — `src/components/StoryOnboardingOverlay.tsx:523`: ограничить `top` по фактической высоте карточки вместо константы `175px`.

### `P2 Полировка`
15. **Поднять шрифты `< 11px` до `11px` минимум** во всех 12 файлах (в первую очередь `8.5px` и `9px` в `CombatScreen.tsx`, `ArchiveView.tsx`, `App.tsx`, `StoryOnboardingOverlay.tsx`, `CommanderProfileView.tsx`).
16. **Выровнять вкладку `Миссии` в `QuestsView.tsx:244`** (`text-[10px]` → `text-[11px]`, сократить/перенести счётчик при `<=360px`).
17. **Заменить все остаточные текстовые эмодзи/символы** (`▾` в `App.tsx:5149`, `🛠` в `App.tsx:6054`, `⚡` в `CombatScreen.tsx:2378` и весь реестр §5) на Lucide и `<ResourceIcon />`.
18. **Уникальные иконки и рамки редкости для Roguelite-карт** (`CombatScreen.tsx:2396-2413`) + **подумать о компактном отчёте урона по источникам** после боя.
19. **Дочистить оставшиеся англицизмы** (`XP` → `опыта`, `HP` → `ОЗ`, `AoE` → `по площади`, `DoT` → `периодический урон`, `sci-fi` → `научно-фантастическая`, `60 FPS+` → `60 кадр/с+`).
20. **Исправить комментарий в `CombatScreen.tsx:241-243`** (либо добавить `repair` в `totalTacticalLevels`).
21. **Оптимизировать `AdminCombatMiniPanel` стартовую позицию** (`AdminCombatMiniPanel.tsx:76`), чтобы в режиме отладки `360×800` кнопка не перекрывала верхние контролы HUD.

---

## 5. Дополнительные проверки (полные grep-реестры по `src/`)

### 5.1. Полный аудит `ctx.shadowBlur` / `.shadowBlur` `[Код]`
**Ненулевых присваиваний: `0`.** Найдено всего **4** некомментарных присваивания во всём `src/`, и все строго сбрасывают размытие в `0`:
- `src/engine/bossDefeatCinematic.ts:2077` → `ctx.shadowBlur = 0;`
- `src/engine/combatEngine.ts:14897` → `ctx.shadowBlur = 0;`
- `src/engine/combatEngine.ts:16878` → `ctx.shadowBlur = 0;`
- `src/render/bossFatalities.ts:2353` → `ctx.shadowBlur = 0;`
*(Остальные 113 совпадений из 117 — это комментарии вида `zero shadowBlur` / `без shadowBlur`.)*

### 5.2. Аудит `navigator.vibrate` / `hapticsEnabled` `[Код]`
- Литеральных вызовов **`navigator.vibrate`**: **`0`** во всём `src/`.
- Заглушка: `src/engine/combatEngine.ts:1000-1002`: `private vibrate(_pattern: number | number[]) { // Vibration intentionally disabled across gameplay for crisp mobile responsiveness }`.
- При этом тумблер в UI жив: `src/components/AudioSettingsPanel.tsx:180-186` (`Вибро: {hapticsEnabled ? 'Вкл' : 'Выкл'}`), прокидывается из `src/App.tsx:1337, 5043, 6085` и `src/components/CombatScreen.tsx:93, 126, 2461`, сохраняется в `src/state/persistence.ts:188, 1222-1223, 1407`.

### 5.3. Сверка счётчиков данных `[Код]`
- `src/data/achievements100.ts`: **100** уникальных достижений (`id` = 100, `category` = 100) — совпадает с UI `Все (100)` и `/100`.
- `src/data/missions100.ts`: **150** уникальных миссий (`m100`: 100 + `m150`: 50) — **расходится** с `QuestsView.tsx:326, 331` (`/ 100`) и `QuestsView.tsx:350` (`width: ${completedMissionsCount}%`). При этом `QuestsView.tsx:169` и `onboardingGuides.ts:203` корректно пишут `150`.
- `src/data/dailyQuests.ts`: **10** шаблонов в пуле, `DAILY_ALL_CLEAR_BONUS = 15`, `DAILY_ALL_CLEAR_DIAMONDS = 5` (не используется!).
- `src/config/loginStreak.ts`: **9** юбилейных вех (`10..500` дней).

### 5.4. Полный реестр оставшихся текстовых эмодзи/символов в коде (некомментарные строки, 111 шт. — без 3 JSX-комментариев = 108 рабочих строк) `[Код]`
*(Отдельно отмечен Unicode-треугольник `▾` в `src/App.tsx:5149`.)*

| Файл:строка | Символ | Контекст |
| --- | :---: | --- |
| `src/App.tsx:2451` | 🛠 | `? '🛠 Режим Админа активирован (Облако на паузе)'` |
| `src/App.tsx:2475` | 🛠 | `showLockedNotice('🛠 Режим Админа открыт (Облако на паузе)');` |
| `src/App.tsx:2554` | 🛠 | `showLockedNotice('🛠 Билд применён к профилю');` |
| `src/App.tsx:5149` | ▾ | `<span>▾</span>` *(кнопка склада вместо `<ChevronDown />`)* |
| `src/App.tsx:6054` | 🛠 | `🛠 Открыть Панель Админа` |
| `src/components/AdminCombatMiniPanel.tsx:92` | 🛠 | `<span>🛠 Админ в бою</span>` |
| `src/components/AdminPanel.tsx:695` | 🛠 | `фиолетовая строка <strong>🛠 Админ</strong>...` |
| `src/components/AdminPanel.tsx:869` | ✓ | `{equipped ? 'В руках ✓' : 'Экипировать'}` |
| `src/components/AdminPreBattleBuilder.tsx:180` | ✓ | `{appliedNotice ? 'Применено ✓' : 'Применить к профилю'}` |
| `src/components/AdminPreBattleBuilder.tsx:328` | ✦ | `{... : w.isExotic ? '✦ ' : ''}` |
| `src/components/BaseGridView.tsx:1826` | 🛠 | `🛠 Админ: Ур. {curLv}/{selectedDef.maxLevel}` |
| `src/components/BaseGridView.tsx:2402` | ✦ | `<span ... aria-hidden="true">✦</span>` |
| `src/components/BaseGridView.tsx:3367` | ✓ | `` `✓ Построить · ${formatDuration(sec)}` : '✓ Построить' `` |
| `src/components/BaseGridView.tsx:3378` | ✕ | `✕ Отмена` |
| `src/components/BaseView.tsx:2104` | 🏰 | `🏰 Бонусы Базы и Обороны` |
| `src/components/CampaignMap.tsx:1009` | ★ | `{trophyWeapon.isExotic ? ' ★' : ''}` |
| `src/components/CombatScreen.tsx:2378` | ⚡ | `` `⚡ Блиц-прорыв · ${hud.blitz.defeated} / ${hud.blitz.total}` `` |
| `src/components/ReflexCombatScreen.tsx:503` | ♥ | `{outcome.livesRemaining}/{outcome.maxLives} ♥` |
| `src/components/ReflexCombatScreen.tsx:558` | ✓ | `<span>Пройдено ✓ · Тренировочный забег</span>` |
| `src/components/ReflexCombatScreen.tsx:567` | ✕ | `...ложные цели с крестом (✕)` |
| `src/components/ReflexPolygonView.tsx:367, 377` | ✓ | `<span>✓</span>` |
| `src/components/ReflexPolygonView.tsx:406` | ✕ | `✕ Ложная цель (ЭМИ)` |
| `src/components/ReflexPolygonView.tsx:414` | ♥ | `...или +1 ♥.` |
| `src/data/baseGridConfig.ts:393` | 💎 | описание Шахты алмазов |
| `src/data/campaign.ts:2965, 2975` | ⚡ | `'⚡ Блиц-прорыв: ...'`, `'⚡ Блиц-прорыв · 1 волна'` |
| `src/data/diamondContent.ts:172,197,223,249,278,307,322,337,352,367,382,397,412,427,442` | 💎 | `unlockLabel: 'Алмазный магазин · ... 💎'` (15 строк) |
| `src/data/missions100.ts:1356, 1357` | 💎 | `'Алмазный запас (100 💎)'`, `'Алмазная казна (300 💎)'` |
| `src/data/onboardingGuides.ts:53,83,135,163,175,176,203,216,240` | ⚡ ☄ ✦ 💎 ♥ ⚠ ✓ | тексты подсказок (9 строк) |
| `src/engine/combatEngine.ts:3557,3566,7994,8390,8599,9793,9795,9796,10046,10049,10051,10054,10057,10060,10063,10066,10069,10072,10074,10412,11317,13714` | ⚠ | предупреждения боссов/мини-боссов (22 строки) |
| `src/engine/combatEngine.ts:6221` | 🧬 | `` `🧬 +${heal} ОЗ` `` |
| `src/engine/combatEngine.ts:6742,6745,10442,14223,14670,14939` | ⚡ | Блиц/натиск/форсаж/энерго-ячейка (6 строк) |
| `src/engine/combatEngine.ts:14634` | 💎 | `'+10 💎 · +25% ОД!'` |
| `src/engine/combatEngine.ts:14663` | ✦ | `'✦ КОНВОЙ С КРИСТАЛЛАМИ!'` |
| `src/engine/combatEngine.ts:14681` | ☄ | `'☄ МЕТЕОРИТНЫЙ ДОЖДЬ!'` |
| `src/engine/combatEngine.ts:15204` | ⚠ ☣ | `isWarn ? '⚠ ЗАРАЖЕНИЕ' : '☣ -50% / +25%'` |
| `src/engine/miniBossRenderer.ts:657` | ⚠ | `'⚠ ОТРАЖЕНИЕ!'` |
| `src/engine/reflexEngine.ts:708,874,946,1477,1501,1527` | ♥ | урон/жизни (6 строк) |
| `src/engine/reflexEngine.ts:1620,1658,1681,1719,1755,2367,2443` | ⚠ | телеграфия атак (7 строк) |
| `src/engine/reflexEngine.ts:1808` | ★ | `'★ УЯЗВИМОСТЬ ×2'` |
| `src/engine/reflexEngine.ts:2335` | ✓ | безопасная линия |
| `src/game/BaseDefenseActionEngine.ts:2474` | ⚠ | `` `⚠ УГРОЗА ОСАДЫ: ...` `` |
| `src/game/BaseDefenseEngine.ts:2397,2651,3298` | 🧬 | ремонт/заряд/возврат героя (3 строки) |
| `src/game/BaseDefenseEngine.ts:4366,4368,4658` | ⚠ | метки прорыва (3 строки) |

### 5.5. Полный реестр англицизмов и сокращений в пользовательском UI `[Код]`
*(Проверены все файлы `src/`; исключены комментарии, импорты и типы.)*
- **`XP`**: `src/components/CommanderProfileView.tsx:285` (`${rank.currentLevelXp} / ${rank.nextLevelXp} XP`)
- **`HP`**: `src/components/BaseView.tsx:1214, 1241`; `src/data/enemiesExpansion.ts:193`; `src/data/onboardingGuides.ts:177`; `src/data/resourceSinks.ts:246, 253, 259, 266, 285, 526`
- **`AoE`**: `src/config/dailyRift.ts:208, 209, 249, 250`; `src/data/act4Campaign50.ts:229`; `src/data/baseGridConfig.ts:780`; `src/data/buildingMasteryBuffs.ts:392, 1389`; `src/data/diamondContent.ts:167`; `src/data/enemiesExpansion.ts:12, 154, 244`; `src/data/exoticWeaponsAndSkins.ts:20`; `src/data/miniBosses.ts:51`; `src/data/onboardingGuides.ts:68`; `src/data/weaponsExpansion.ts:143`
- **`DoT`**: `src/data/skillsExpansion.ts:772, 781`; `src/data/weaponsExpansion.ts:75`
- **`FPS`**: `src/components/AudioSettingsPanel.tsx:203` (`60 FPS+`)
- **`APK`**: `src/components/UpdateCheckerPanel.tsx:142` (`Скачать обновление (APK)`)
- **`JSON`**: `src/components/CommanderProfileView.tsx:546` (`JSON-код сохранения`)
- **`sci-fi`**: `src/App.tsx:6011` (`Тактическая sci-fi оборона...`)
- **`3D` (неточность!)**: `src/components/ArchiveView.tsx:715` (`3D-превью фаз` — на деле 2D Canvas)
- **`2D`**: `src/components/BaseGridView.tsx:3443`; `src/data/onboardingGuides.ts:123, 141, 142`; `src/data/resourceSinks.ts:193, 272, 285, 298`; `src/engine/reflexEngine.ts:338`
- **`Q/W/E`, `God Mode`, `Win`, `Lose`, `SFX`**: в видимом UI не обнаружены (`God Mode` только в комментарии `AdminCombatMiniPanel.tsx:109`; `Q/W/E` только в обработчике клавиатуры `CombatScreen.tsx:480-507`).

### 5.6. Реестр рисков склонения числительных `[Код]`
- `src/components/TacticalCodexView.tsx:885` → `{sp.coreCost} ядро` (жёсткий ед.ч. при наличии **18** специализаций с `coreCost: 2` в `src/data/baseGridConfig.ts:808-1151` → сломается в `«2 ядро»`).
- `src/components/CombatScreen.tsx:2720` → `+{outcome.diamondsEarned} Алмазов` (нет `pluralize` — сломается при `1..4`, `21..24` и т.п.).
- `src/components/LoginStreakModal.tsx:168` → `` `...+${gained} Алмазов!` `` (нет `pluralize`; при текущих значениях `5..250` все кратны 5, но хрупко при изменении баланса).
- `src/components/LoginStreakModal.tsx:122` → `rows.length === 1 ? rows[0].label : 'Сплав · Плазма'` (захардкожена пара ресурсов для любого дня с `>1` ресурсом).
- `src/components/QuestsView.tsx:169` → `{missionStatuses.length} миссий` (корректно для `150`, но без `pluralize`).
- *(Хорошая практика в коде: `BriefingModal.tsx:144` использует `pluralize`, `LoginStreakModal.tsx:195, 432` и `QuestsView.tsx:207` используют `formatDaysRussian`.)*

### 5.7. Консольные ошибки и warning `[Не проверено в браузере]`
Живая консоль браузера из данного воркера недоступна (см. дисклеймер вверху). Статически замечен потенциальный React-warning: неиспользуемый импорт `DAILY_ALL_CLEAR_DIAMONDS` в `src/components/QuestsView.tsx:32` (TS/ESLint warning, не рантайм) и отсутствие `try/catch` не требуется, кроме уже имеющегося в `CombatScreen.tsx:355-359`. Обязательно проверить в браузере на `390×844` и `360×800` при прохождении `CombatScreen` → `Victory` → `QuestsView` → `LoginStreakModal` → `Settings` → сброс обучения и `F5`.
