// =========================================================
// МОДУЛЬ ГЛОБАЛЬНОЙ КАРТЫ (ПЛАНШЕТ РАЗВЕДЧИКА · БЛОКПОСТ)
// =========================================================

// === 1. АВТОРСКИЕ ЛОКАЦИИ СЕКТОРА И ТОЧНЫЕ КОНТУРЫ ТОННЕЛЕЙ (УР. 1–25) ===
const WORLD_LOCATIONS = [
  {
    id: 'camp',
    name: 'Привал «Огонёк»',
    zone: 'Дальний кордон · Край ветки',
    lineColor: '#8b5a2b',
    minLvl: 1,
    x: 9.2,
    y: 50.5,
    icon: '🔥',
    type: 'safe',
    isHub: true,
    neighbors: ['cordon_dogs'],
    desc: 'Охраняемая стоянка у старого вентиляционного ствола на самом краю сектора. Отсюда начинается путь к центру.',
    actionLabel: 'Вернуться на привал'
  },
  {
    id: 'cordon_dogs',
    name: 'Ржавая насыпь',
    zone: 'Внешний периметр · Блокпост',
    lineColor: '#d97706',
    minLvl: 1,
    x: 26.8,
    y: 50.5,
    labelTop: true,
    icon: '🚧',
    type: 'outpost',
    isSurface: true,
    neighbors: ['camp', 'metro_tunnel', 'dead_avenue'],
    desc: 'Железнодорожная насыпь перекрыта блокпостом бандитов. Чтобы пройти дальше вглубь сектора, придётся договориться и оплатить пошлину.',
    actionLabel: 'Выйти к блокпосту'
  },
  {
    id: 'metro_tunnel',
    name: 'Перегон «Сырой тупик»',
    zone: 'Нижний ярус · База бандитов',
    lineColor: '#dc2626',
    minLvl: 3,
    requiresOutpost: true,
    x: 31.2,
    y: 79.5,
    icon: '🚇',
    type: 'location',
    bgImg: 'assets/img/bg/bg_tunnel_base.png',
    threat: 'УМЕРЕННАЯ',
    neighbors: ['cordon_dogs', 'collectors'],
    desc: 'Обрушенный бетонный тоннель старой линии под землёй, обжитой местными бандитами. Здесь можно взять заказы и заглянуть к подпольному барыге.',
    actionLabel: 'Спуститься в тоннель'
  },
  {
    id: 'collectors',
    name: 'Затопленный шлюз',
    zone: 'Южный обвод · Уровень -2',
    lineColor: '#2563eb',
    minLvl: 7,
    requiresOutpost: true,
    x: 47.4,
    y: 80.5,
    icon: '🌊',
    type: 'location',
    bgImg: 'assets/img/bg/bg_cordon.jpg',
    threat: 'ПОВЫШЕННАЯ',
    neighbors: ['metro_tunnel', 'dead_avenue'],
    desc: 'Полузатопленные технические галереи на подступах к Кольцу. Сырые коллекторы хранят редкие детали и тайники диггеров.',
    actionLabel: 'Войти в коллектор'
  },
  {
    id: 'dead_avenue',
    name: 'Разбитый виадук',
    zone: 'Внешнее кольцо · Поверхность',
    lineColor: '#d97706',
    minLvl: 11,
    requiresOutpost: true,
    x: 38.2,
    y: 50.5,
    icon: '🌉',
    type: 'location',
    isSurface: true,
    bgImg: 'assets/img/bg/bg_cordon.jpg',
    threat: 'ВЫСОКАЯ',
    neighbors: ['cordon_dogs', 'collectors', 'anomalous_park'],
    desc: 'Руины эстакады и бетонных высоток на границе внешнего кольца. Высокий радиационный фон и брошенные армейские блокпосты.',
    actionLabel: 'Вылазка на виадук'
  },
  {
    id: 'anomalous_park',
    name: 'Пепельный разлом',
    zone: 'Внутреннее кольцо · Аномалия',
    lineColor: '#7c3aed',
    minLvl: 15,
    requiresOutpost: true,
    x: 42.2,
    y: 41.5,
    labelTop: true,
    icon: '🌀',
    type: 'location',
    isSurface: true,
    bgImg: 'assets/img/bg/bg_cordon.jpg',
    threat: 'КРИТИЧЕСКАЯ',
    neighbors: ['dead_avenue', 'great_library'],
    desc: 'Провал грунта с сильнейшим пси-излучением у самого ядра сектора. Аномальная зона с редкими артефактами.',
    actionLabel: 'Войти в разлом'
  },
  {
    id: 'great_library',
    name: 'Залы старого архива',
    zone: 'Внутреннее кольцо · Рубеж',
    lineColor: '#059669',
    minLvl: 20,
    requiresOutpost: true,
    x: 56.8,
    y: 50.5,
    labelTop: true,
    icon: '🏛️',
    type: 'location',
    isSurface: true,
    bgImg: 'assets/img/bg/bg_cordon.jpg',
    threat: 'СМЕРТЕЛЬНАЯ',
    neighbors: ['anomalous_park', 'chimera_lair'],
    desc: 'Полуразрушенное книгохранилище, прикрывающее подходы к центру. Последний рубеж перед самым сердцем сектора.',
    actionLabel: 'Войти в архив'
  },
  {
    id: 'chimera_lair',
    name: 'Гнездо Альфы',
    zone: 'Сердце сектора · Красный рейд',
    lineColor: '#b91c1c',
    minLvl: 25,
    requiresOutpost: true,
    x: 49.5,
    y: 50.5,
    icon: '💀',
    type: 'raid',
    neighbors: ['great_library'],
    desc: 'Самый центр аномального кольца. Требуется 25 уровень и 15 жетонов для входа в тяжёлый рейд на Матёрую Химеру.',
    actionLabel: 'Войти в рейд (15 🎫)'
  }
];

// Точная геометрия изгибов тоннелей на подложке world_map.png
const ROUTE_PATHS = {
  'camp--cordon_dogs': [
    [9.2, 50.5], [26.8, 50.5]
  ],
  'cordon_dogs--metro_tunnel': [
    [26.8, 50.5], [26.8, 74.2], [29.5, 79.5], [31.2, 79.5]
  ],
  'cordon_dogs--dead_avenue': [
    [26.8, 50.5], [38.2, 50.5]
  ],
  'collectors--metro_tunnel': [
    [31.2, 79.5], [38.2, 79.5], [41.5, 77.2], [45.0, 77.2], [47.4, 80.5]
  ],
  'collectors--dead_avenue': [
    [47.4, 80.5], [47.4, 67.5], [40.2, 59.5], [38.2, 50.5]
  ],
  'anomalous_park--dead_avenue': [
    [38.2, 50.5], [39.5, 44.5], [42.2, 41.5]
  ],
  'anomalous_park--great_library': [
    [42.2, 41.5], [46.5, 37.8], [52.5, 37.8], [56.0, 44.0], [56.8, 50.5]
  ],
  'chimera_lair--great_library': [
    [56.8, 50.5], [49.5, 50.5]
  ]
};
// === 2. ОСНОВНОЙ ОБЪЕКТ ПЛАНШЕТА РАЗВЕДЧИКА ===
const WorldMap = {
  selectedId: null,

  getCurrentLocId() {
    if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) return 'cordon_dogs';
    if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) return 'metro_tunnel';
    const cur = (typeof state !== 'undefined' && state.currentLocationId) ? state.currentLocationId : 'camp';
    return WORLD_LOCATIONS.some(l => l.id === cur) ? cur : 'camp';
  },

  isLocationLocked(loc, lvl) {
    if (lvl < loc.minLvl) return true;
    if (loc.requiresOutpost && !state.embankmentPassed) return true;
    return false;
  },

  renderRoutesSvg(currentLoc, lvl) {
    const drawnPairs = new Set();
    const activeNeighbors = new Set(currentLoc.neighbors || []);
    let linesHtml = '';

    WORLD_LOCATIONS.forEach(locA => {
      (locA.neighbors || []).forEach(nbId => {
        const pairKey = [locA.id, nbId].sort().join('--');
        if (drawnPairs.has(pairKey)) return;
        drawnPairs.add(pairKey);

        const locB = WORLD_LOCATIONS.find(l => l.id === nbId);
        if (!locB) return;

        const pts = ROUTE_PATHS[pairKey] || [[locA.x, locA.y], [locB.x, locB.y]];
        const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');

        const isFromCurrent = (locA.id === currentLoc.id && activeNeighbors.has(locB.id)) ||
                              (locB.id === currentLoc.id && activeNeighbors.has(locA.id));

        if (isFromCurrent) {
          const targetLoc = locA.id === currentLoc.id ? locB : locA;
          const locked = this.isLocationLocked(targetLoc, lvl);
          const cls = locked ? 'wmap-route-line locked' : 'wmap-route-line open';
          linesHtml += `
            <path d="${d}" class="wmap-route-casing" />
            <path d="${d}" class="${cls}" />
          `;
        } else {
          linesHtml += `
            <path d="${d}" class="wmap-route-line base" />
          `;
        }
      });
    });

    return `
      <svg class="wmap-routes-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${linesHtml}
      </svg>
    `;
  },

  render(container) {
    if (!container) return;

    const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;
    const currentLocId = this.getCurrentLocId();
    const currentLoc = WORLD_LOCATIONS.find(l => l.id === currentLocId) || WORLD_LOCATIONS[0];

    if (!this.selectedId) {
      this.selectedId = currentLocId;
    }

    const selectedLoc = WORLD_LOCATIONS.find(l => l.id === this.selectedId) || currentLoc;
    const isHere = selectedLoc.id === currentLocId;
    const isLocked = this.isLocationLocked(selectedLoc, lvl);
    const blockedByOutpost = selectedLoc.requiresOutpost && !state.embankmentPassed && lvl >= selectedLoc.minLvl;
    const openCount = WORLD_LOCATIONS.filter(l => !this.isLocationLocked(l, lvl)).length;

    let btnText = `🧭 ${selectedLoc.actionLabel.toUpperCase()}`;
    if (isHere) {
      btnText = '📍 ВЫ УЖЕ НА ЭТОЙ ТОЧКЕ';
    } else if (blockedByOutpost) {
      btnText = '🚧 ОПЛАТИТЕ ПРОХОД НА НАСЫПИ';
    } else if (isLocked) {
      btnText = `🔒 ЗАКРЫТО (НУЖЕН УР. ${selectedLoc.minLvl})`;
    } else if (selectedLoc.type === 'location' && selectedLoc.id !== 'metro_tunnel') {
      btnText = '🚧 В РАЗРАБОТКЕ, СКОРО БУДУТ';
    }

    container.innerHTML = `
      <div class="scout-folder">
        <div class="scout-folder__header">
          <div class="scout-folder__classified">📁 СЕКРЕТНО · ПОЗИЦИЯ: <span style="color:#bef264;">${currentLoc.name.toUpperCase()}</span></div>
          <div class="scout-folder__status">
            <span>РАЗВЕДАНО: <b>${openCount} / ${WORLD_LOCATIONS.length}</b></span>
            <span class="scout-clearance">ДОПУСК: УР. ${lvl}</span>
          </div>
        </div>

        <div class="scout-folder__body">
          <div class="scout-map-pane">
            <div class="metro-paper-board">
              <img class="metro-bg-img" src="assets/img/bg/world_map.png" alt="Карта сектора" draggable="false">
              ${this.renderRoutesSvg(currentLoc, lvl)}

              ${WORLD_LOCATIONS.map(loc => {
                const locked = this.isLocationLocked(loc, lvl);
                const active = loc.id === selectedLoc.id;
                const here = loc.id === currentLocId;
                const reachable = (currentLoc.neighbors || []).includes(loc.id) && !locked;
                return `
                  <button
                    class="metro-station ${active ? 'active' : ''} ${here ? 'is-here' : ''} ${reachable ? 'is-reachable' : ''} ${locked ? 'locked' : ''} ${loc.isHub ? 'hub' : ''} ${loc.labelTop ? 'label-top' : ''}"
                    data-loc-id="${loc.id}"
                    style="left:${loc.x}%; top:${loc.y}%; --st-color:${loc.lineColor};"
                    title="${loc.name} (Ур. ${loc.minLvl}+)${here ? ' — Вы здесь' : ''}"
                  >
                    ${here ? `<span class="metro-here-pin">📍 ВЫ ЗДЕСЬ</span>` : ''}
                    <span class="metro-station__ring">
                      <span class="metro-station__core">${here ? '🧍' : locked ? '🔒' : ''}</span>
                    </span>
                    <span class="metro-station__label">
                      ${loc.isSurface ? '☢️ ' : ''}${loc.name}
                      <small>${here ? 'Текущая' : `Ур.${loc.minLvl}`}</small>
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="scout-dossier-pane">
            <div class="scout-paper-sheet">
              <div class="scout-paperclip" aria-hidden="true">📎</div>

              <div class="scout-sheet__top">
                <span class="scout-sheet__code">ОБЪЕКТ // ${selectedLoc.id.toUpperCase()}</span>
                <span class="scout-sheet__lvl">УР. ${selectedLoc.minLvl}+</span>
              </div>

              ${this.renderDossierPhoto(selectedLoc, isLocked, blockedByOutpost)}

              <div class="scout-sheet__title">${selectedLoc.name}</div>
              <div class="scout-sheet__zone">${selectedLoc.zone}</div>
              <div class="scout-sheet__desc">${selectedLoc.desc}</div>

              ${this.renderDossierStats(selectedLoc, currentLoc, lvl)}

              <div class="scout-sheet__footer">
                <button class="scout-action-btn ${(isLocked || isHere) ? 'locked' : ''}" id="wmapTravelBtn" ${(isLocked || isHere) ? 'disabled' : ''}>
                  ${btnText}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents(container, selectedLoc);
  },
  // === 3. ФОТОГРАФИЯ ОБЪЕКТА И РЕЗИНОВЫЙ ШТАМП ===
  renderDossierPhoto(loc, isLocked, blockedByOutpost = false) {
    let imgSrc = loc.bgImg || 'assets/img/bg/bg_cordon.jpg';
    let fallbackIcon = loc.icon;

    if (loc.type === 'outpost') {
      imgSrc = 'assets/img/bg/bg_embankment.png';
    } else if (loc.type === 'raid') {
      imgSrc = 'assets/img/chars/raid_boss_1.png';
    }

    let stampHtml = `<div class="scout-stamp open">ДОПУСК РАЗРЕШЁН</div>`;
    if (blockedByOutpost) {
      stampHtml = `<div class="scout-stamp denied">КОРДОН БАНДИТОВ</div>`;
    } else if (isLocked) {
      stampHtml = `<div class="scout-stamp denied">ТРЕБУЕТСЯ УР. ${loc.minLvl}</div>`;
    } else if (loc.type === 'outpost' && state.embankmentPassed) {
      stampHtml = `<div class="scout-stamp cleared">ПРОХОД ОПЛАЧЕН</div>`;
    }

    return `
      <div class="scout-photo-frame ${isLocked ? 'is-locked' : ''}">
        <img src="${imgSrc}" alt="${loc.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <div class="scout-photo-fallback" style="display:none;">${fallbackIcon}</div>
        ${stampHtml}
      </div>
    `;
  },

  // === 4. РАЗВЕДДАННЫЕ ПО ЛОКАЦИИ И СОСЕДНИМ ПЕРЕХОДАМ ===
  renderDossierStats(loc, currentLoc, lvl) {
    const neighborLinks = (loc.neighbors || []).map(nbId => {
      const nb = WORLD_LOCATIONS.find(l => l.id === nbId);
      if (!nb) return '';
      const locked = this.isLocationLocked(nb, lvl);
      return `<span class="scout-route-chip ${locked ? 'locked' : 'open'}" data-jump-id="${nb.id}">${locked ? '🔒' : '➡️'} ${nb.name}</span>`;
    }).join('');

    const routesBlock = neighborLinks ? `
      <div class="scout-routes-box">
        <div class="scout-routes-box__title">ПУТИ С ЭТОЙ ТОЧКИ:</div>
        <div class="scout-routes-box__list">${neighborLinks}</div>
      </div>
    ` : '';

    if (loc.type === 'outpost') {
      const passed = Boolean(state.embankmentPassed);
      return `
        <div class="scout-intel-box">
          <div class="scout-intel-row">
            <span>КОНТРОЛЬ: <b>БАНДИТЫ (3 ЧЕЛ.)</b></span>
            <span>СТАТУС: <b>${passed ? 'ОТКРЫТО' : 'ШЛАГБАУМ'}</b></span>
          </div>
          <div class="scout-intel-row">
            <span>ПЛАТА ЗА ПРОХОД:</span>
            <span><b>${passed ? 'УЖЕ ОПЛАЧЕНО' : '300 ₽'}</b></span>
          </div>
        </div>
        ${routesBlock}
      `;
    }
    if (loc.type === 'location') {
      return `
        <div class="scout-intel-box">
          <div class="scout-intel-row">
            <span>ДОПУСК ПО УРОВНЮ:</span>
            <span><b>УР. ${loc.minLvl}+</b></span>
          </div>
          <div class="scout-intel-row">
            <span>УРОВЕНЬ ОПАСНОСТИ:</span>
            <span><b class="bad">${loc.threat || 'ВЫСОКАЯ'}</b></span>
          </div>
          <div class="scout-intel-row">
            <span>СРЕДА:</span>
            <span><b>${loc.isSurface ? '☢️ ПОВЕРХНОСТЬ' : '🚇 ПОДЗЕМЕЛЬЕ'}</b></span>
          </div>
        </div>
        ${routesBlock}
      `;
    }
    if (loc.type === 'raid') {
      return `
        <div class="scout-intel-box">
          <div class="scout-intel-row">
            <span>БОСС РЕЙДА: <b>Матёрая Химера</b></span>
            <span>ВХОД: <b>УР. ${loc.minLvl} · 15 🎫</b></span>
          </div>
          <div class="scout-intel-row">
            <span>ЖИВУЧЕСТЬ: <b class="bad">25 000 HP</b></span>
            <span>НАГРАДА: <b>15 000 ₽ + ДРОП</b></span>
          </div>
        </div>
        ${routesBlock}
      `;
    }
    return `
      <div class="scout-intel-box">
        <div class="scout-intel-row">
          <span>СТАТУС: <b>БЕЗОПАСНАЯ ЗОНА</b></span>
          <span>УГРОЗА: <b>ОТСУТСТВУЕТ</b></span>
        </div>
      </div>
      ${routesBlock}
    `;
  },
  // === 5. ПЕРЕХОДЫ ПО ЛОКАЦИЯМ (БЕЗ НАЛОЖЕНИЯ СЦЕН) ===
  bindEvents(container, selectedLoc) {
    $$('[data-loc-id]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        this.selectedId = btn.dataset.locId;
        this.render(container);
      });
    });

    $$('[data-jump-id]', container).forEach(chip => {
      chip.addEventListener('click', () => {
        this.selectedId = chip.dataset.jumpId;
        this.render(container);
      });
    });

    $('#wmapTravelBtn', container)?.addEventListener('click', () => {
      const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;
      if (selectedLoc.id === this.getCurrentLocId()) {
        pushMessage('Вы уже находитесь на этой локации', 'info');
        return;
      }

      if (this.isLocationLocked(selectedLoc, lvl)) {
        if (lvl < selectedLoc.minLvl) {
          pushMessage(`Доступ закрыт! Требуется ${selectedLoc.minLvl} уровень.`, 'bad');
        } else if (selectedLoc.requiresOutpost && !state.embankmentPassed) {
          pushMessage('Сначала пройдите блокпост на Ржавой насыпи!', 'bad');
        }
        return;
      }

      // 1. Всегда выгружаем текущую сцену перед открытием новой
      if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) {
        OutpostScene.close();
      }
      if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) {
        TunnelScene.close();
      }

      // 2. Возврат в лагерь (Привал «Огонёк»)
      if (selectedLoc.type === 'safe') {
        state.currentLocationId = 'camp';
        state.activeScreen = 'camp';
        saveState(true);
        if (typeof UI !== 'undefined') UI.closeOverlay();
        pushMessage('Вы прибыли на привал «Огонёк»', 'info');
        return;
      }

      // 3. Переход на сцену Блокпоста
      if (selectedLoc.type === 'outpost') {
        if (typeof OutpostScene !== 'undefined') {
          OutpostScene.open();
        }
        return;
      }

      // 4. Перегон «Сырой тупик» (база бандитов)
      if (selectedLoc.id === 'metro_tunnel') {
        if (typeof TunnelScene !== 'undefined') {
          TunnelScene.open();
        }
        return;
      }

      // Остальные локации 7–20 ур. (в разработке)
      if (selectedLoc.type === 'location') {
        pushMessage('В РАЗРАБОТКЕ, СКОРО БУДУТ', 'info');
        return;
      }

      // 5. Переход в тяжёлый рейд (Ур. 25+)
      if (selectedLoc.type === 'raid') {
        if (typeof UI !== 'undefined') UI.handleNav('raid');
      }
    });
  }
};

