// =========================================================
// МОДУЛЬ ИГРОВЫХ ПРАВИЛ, БЛОКИРОВОК И ПРОВЕРОК (js/guards.js)
// =========================================================

const GameGuards = {
  // === 1. ПРОВЕРКА АКТИВНОГО БОЯ И ТЕКУЩЕЙ ЛОКАЦИИ ===
  isInOutpostCombat() {
    return typeof OutpostScene !== 'undefined' &&
           Boolean(OutpostScene.combat) &&
           !OutpostScene.combat.finished;
  },

  isInMutantCombat() {
    return typeof Combat !== 'undefined' &&
           Boolean(Combat.raidState) &&
           !Combat.raidState.finished;
  },

  isInHeavyRaidCombat() {
    return typeof RaidBossMode !== 'undefined' &&
           Boolean(RaidBossMode.activeRaid) &&
           !RaidBossMode.activeRaid.finished &&
           Boolean(RaidBossMode.activeRaid.inArena); // [UPD]
  },

  isInAnyCombat() {
    return this.isInOutpostCombat() || this.isInMutantCombat() || this.isInHeavyRaidCombat();
  },

  isAtCamp() {
    const onOutpost = typeof OutpostScene !== 'undefined' && OutpostScene.isOpen;
    const onTunnel = typeof TunnelScene !== 'undefined' && TunnelScene.isOpen;
    const locId = (typeof state !== 'undefined' && state.currentLocationId) ? state.currentLocationId : 'camp';
    return !onOutpost && !onTunnel && locId === 'camp';
  },

  // === 2. ВИЗУАЛЬНАЯ БЛОКИРОВКА МЕНЮ НА СЦЕНЕ ===
  setSceneCombatLock(locked) {
    const scene = document.getElementById('sceneWrap');
    if (scene) {
      scene.classList.toggle('in-combat', Boolean(locked));
    }
  },

  // === 3. ПРОВЕРКА ДОСТУПА К ВКЛАДКАМ И МОДАЛКАМ ===
  canNavigate(navId) {
    if (this.isInOutpostCombat()) {
      pushMessage('Нельзя переключать вкладки во время перестрелки на блокпосту!', 'bad');
      return false;
    }

    if (this.isInMutantCombat()) {
      pushMessage('Нельзя переключать вкладки во время боя с мутантом!', 'bad');
      return false;
    }

    if (this.isInHeavyRaidCombat()) {
      pushMessage('Нельзя переключать вкладки во время тяжёлого рейда! Используйте кнопку «Отход».', 'bad');
      return false;
    }

    // Разделы, доступные только в безопасном лагере (Привал «Огонёк»)
    const campOnlyTabs = ['trader', 'mutants', 'raid'];
    if (!this.isAtCamp() && campOnlyTabs.includes(navId)) {
      pushMessage('Недоступно на вылазке! Сначала вернитесь на привал «Огонёк».', 'info');
      return false;
    }

    if (typeof NAV_ITEMS !== 'undefined') {
      const navItem = NAV_ITEMS.find(i => i.id === navId);
      const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;
      if (navItem && navItem.minLvl && lvl < navItem.minLvl) {
        pushMessage(`Раздел откроется на ${navItem.minLvl} уровне (сейчас ур. ${lvl})`, 'info');
        return false;
      }
    }

    return true;
  },

  canCloseOverlay() {
    if (this.isInMutantCombat()) {
      pushMessage('Нельзя закрыть вкладку во время боя с мутантом!', 'bad');
      return false;
    }

    if (this.isInHeavyRaidCombat()) {
      pushMessage('Нельзя закрыть вкладку во время тяжёлого рейда! Нажмите «Отход».', 'bad');
      return false;
    }

    return true;
  },

  canOpenModal() {
    if (this.isInAnyCombat()) {
      pushMessage('Завершите или отступите из боя!', 'bad');
      return false;
    }
    return true;
  },

  // === 4. ПРОВЕРКА ДОПУСКА К ЛОКАЦИИ ПО УРОВНЮ ===
  canEnterLocation(loc) {
    if (!loc) return false;
    const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;

    if (loc.minLvl && lvl < loc.minLvl) {
      pushMessage(`Доступ закрыт! Требуется ${loc.minLvl} уровень (сейчас ур. ${lvl}).`, 'bad');
      return false;
    }

    if (loc.requiresOutpost && !state.embankmentPassed) {
      pushMessage('Сначала пройдите блокпост на Ржавой насыпи!', 'bad');
      return false;
    }

    return true;
  }
};
