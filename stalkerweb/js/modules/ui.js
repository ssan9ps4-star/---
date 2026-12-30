// =========================================================
// МОДАЛКА СМЕНЫ НИКА
// =========================================================

const NicknameModal = {
  el: null,
  inputEl: null,

  init() {
    this.el = document.getElementById('nicknameModal') || document.querySelector('.nickname-modal');
    if (!this.el) return;

    this.inputEl = this.el.querySelector('input');
    const saveBtn = this.el.querySelector('#nicknameSaveBtn, .btn.primary');
    const cancelBtn = this.el.querySelector('#nicknameCancelBtn, .btn:not(.primary)');

    saveBtn?.addEventListener('click', () => this.save());
    cancelBtn?.addEventListener('click', () => this.close());

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });

    this.inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.save();
      if (e.key === 'Escape') this.close();
    });
  },

  open() {
    if (typeof GameGuards !== 'undefined' && !GameGuards.canOpenModal()) return;
    if (!this.el) return;
    if (this.inputEl) {
      this.inputEl.value = state.nickname || 'Ворон';
    }
    this.el.classList.remove('hidden');
    this.el.style.display = 'flex';
    this.el.setAttribute('aria-hidden', 'false');
    this.el.removeAttribute('inert');
    setTimeout(() => this.inputEl?.focus(), 50);
  },

  save() {
    if (!this.inputEl) return;
    const raw = this.inputEl.value.trim();
    if (raw.length < 2) {
      pushMessage('Позывной должен быть не короче 2 символов', 'bad');
      return;
    }
    state.nickname = raw.slice(0, 18);
    saveState();

    const nickEl = $('#nicknameDisplay');
    if (nickEl) nickEl.textContent = state.nickname;

    pushMessage(`Новый позывной: ${state.nickname}`, 'good');
    this.close();
  },

  close() {
    if (!this.el) return;
    if (document.activeElement && this.el.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    this.el.classList.add('hidden');
    this.el.style.display = '';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.setAttribute('inert', '');
  }
};

// =========================================================
// UI МОДУЛЬ И НАВИГАЦИЯ
// =========================================================

const UI = {
  init() {
    this.bindNickname();
    this.bindHeroClick();
    this.bindSideNav();
    this.bindOverlayClose();
    this.updateResources();
  },

  bindNickname() {
    const nickEl = $('#nicknameDisplay');
    if (nickEl) {
      nickEl.textContent = state.nickname;
      nickEl.addEventListener('click', () => {
        NicknameModal.open();
      });
    }
  },

  bindHeroClick() {
    const heroWrap = $('#heroDollWrap') || $('#heroImg');
    const heroAvatar = $('#heroAvatar');
    const tooltip = $('#heroTooltip');

    if (heroAvatar) {
      heroAvatar.addEventListener('click', () => CharacterModal.open());
    }

    if (heroWrap) {
      heroWrap.addEventListener('click', () => CharacterModal.open());

      if (tooltip) {
        heroWrap.addEventListener('mouseenter', () => tooltip.classList.add('show'));
        heroWrap.addEventListener('mouseleave', () => tooltip.classList.remove('show'));
        heroWrap.addEventListener('touchstart', () => tooltip.classList.add('show'), { passive: true });
        heroWrap.addEventListener('touchend', () => setTimeout(() => tooltip.classList.remove('show'), 1500));
      }
    }
  },

  bindSideNav() {
    const navContainer = $('#sideNav');
    if (!navContainer) return;

    if (Array.isArray(NAV_ITEMS) && !NAV_ITEMS.some(i => i.id === 'clan')) { // [UPD]
      NAV_ITEMS.push({ id: 'clan', icon: '🏴', label: 'Клан' }); // [UPD]
    } // [UPD]

    const atCamp = typeof GameGuards !== 'undefined' ? GameGuards.isAtCamp() : true;
    const campOnlyTabs = ['trader', 'mutants', 'raid'];

    navContainer.innerHTML = NAV_ITEMS.map(item => {
      const lvlLocked = item.minLvl && playerLevel() < item.minLvl;
      const locLocked = !atCamp && campOnlyTabs.includes(item.id);
      const locked = lvlLocked || locLocked;

      const skillBadge = (item.id === 'skills' && (state.statPoints || 0) > 0)
        ? `<span class="badge">${state.statPoints}</span>`
        : '';

      const titleAttr = lvlLocked
        ? `title="Доступно с ${item.minLvl} уровня"`
        : locLocked
          ? `title="Доступно только на привале «Огонёк»"`
          : '';

      return `
        <button class="side-btn ${locked ? 'locked' : ''}" data-nav="${item.id}" ${titleAttr}>
          ${skillBadge}
          <span style="font-size:20px;">${lvlLocked ? '🔒' : item.icon}</span>
          <span>${lvlLocked ? `Ур. ${item.minLvl}` : item.label}</span>
        </button>
      `;
    }).join('');

    $$('.side-btn', navContainer).forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        e.stopPropagation();
        this.handleNav(btn.dataset.nav);
      }, true);
    });
  },
  bindOverlayClose() {
    document.querySelectorAll('#overlayCloseBtn').forEach(btn => {
      btn.addEventListener('click', () => this.closeOverlay());
    });
  },

  setOverlayCloseLocked(locked) {
    document.querySelectorAll('#overlayCloseBtn').forEach(btn => {
      btn.style.opacity = locked ? '0.35' : '';
      btn.style.cursor = locked ? 'not-allowed' : '';
      btn.title = locked ? 'Нельзя закрыть во время боя с мутантом' : 'Закрыть';
    });
  },

  closeOverlay() {
    if (typeof GameGuards !== 'undefined' && !GameGuards.canCloseOverlay()) return;

    this.setOverlayCloseLocked(false);
    document.querySelectorAll('#overlay, .overlay').forEach(el => {
      el.classList.remove('show');
      setTimeout(() => {
        if (!el.classList.contains('show')) el.style.display = 'none';
      }, 200);
    });
    document.querySelectorAll('.side-btn').forEach(b => b.classList.remove('active'));

    if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) {
      state.activeScreen = 'outpost';
    } else if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) {
      state.activeScreen = 'tunnel';
    } else {
      state.activeScreen = 'camp';
    }
    saveState(true);
  },

  handleNav(navId) {
    if (navId !== 'clan' && typeof GameGuards !== 'undefined' && !GameGuards.canNavigate(navId)) return;


    const navItem = NAV_ITEMS.find(i => i.id === navId);
    if (navItem && navItem.minLvl && playerLevel() < navItem.minLvl) {
      pushMessage(`Рейды откроются на ${navItem.minLvl} уровне (сейчас ур. ${playerLevel()})`, 'info');
      return;
    }

    state.activeScreen = navId;
    saveState(true);

    if (navId === 'char') {
      CharacterModal.open();
      return;
    }
    if (navId === 'trader') {
      TraderModal.open();
      return;
    }

    const overlay = document.getElementById('overlay') || document.querySelector('.overlay');
    const body = document.getElementById('overlayBody') || document.querySelector('.overlay-body');
    const title = document.getElementById('overlayTitle') || document.querySelector('.overlay-title');

    if (!overlay || !body || !title) return;

    $$('.side-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = $(`.side-btn[data-nav="${navId}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    overlay.style.display = 'flex';
    overlay.classList.add('show');

    switch (navId) {
      case 'map':
        title.textContent = 'Карта сектора';
        if (typeof WorldMap !== 'undefined') {
          WorldMap.render(body);
        } else {
          body.innerHTML = '<div class="panel">Модуль карты не загружен</div>';
        }
        break;
      case 'skills':
        title.textContent = 'Навыки';
        if (typeof SkillsSystem !== 'undefined') {
          SkillsSystem.renderPanel(body);
        } else {
          body.innerHTML = '<div class="panel">Модуль навыков не загружен</div>';
        }
        break;
      case 'mutants':
        title.textContent = 'Мутанты';
        if (typeof Combat !== 'undefined') {
          const restored = Combat.tryRestoreRaid(body);
          if (!restored) {
            Combat.renderMutantsList(body);
          }
        } else {
          body.innerHTML = '<div class="panel">Модуль боя не загружен</div>';
        }
        break;
      case 'raid':
        title.textContent = 'Тяжёлый рейд';
        if (typeof RaidBossMode !== 'undefined') {
          RaidBossMode.render(body);
        } else {
          body.innerHTML = '<div class="panel">Модуль тяжёлых рейдов не загружен</div>';
        }
        break;
      case 'clan': // [UPD]
        title.textContent = 'Группировка'; // [UPD]
        if (typeof ZoneClan !== 'undefined') { // [UPD]
          ZoneClan.render(body); // [UPD]
        } else { // [UPD]
          body.innerHTML = '<div class="panel">Модуль кланов не загружен</div>'; // [UPD]
        } // [UPD]
        break; // [UPD]
    }
  },

  updateResources() {
    const els = {
      rub: $('#rubVal'),
      xpVal: $('#xpVal'),
      xpFill: $('#xpFill'),
      tok: $('#tokVal'),
      rep: $('#repVal'),
      lvl: $('#lvlDisplay')
    };

    if (els.rub) els.rub.textContent = fmt(state.rubles);
    if (els.tok) els.tok.textContent = fmt(state.tokens);
    if (els.rep) els.rep.textContent = fmt(state.reputation);
    if (els.lvl) els.lvl.textContent = `${playerLevel()}`;
    if (els.xpVal && typeof xpToNextLevel === 'function') {
      els.xpVal.textContent = `${fmt(state.xp || 0)}/${fmt(xpToNextLevel())} XP`;
    }
    if (els.xpFill && typeof xpPct === 'function') {
      els.xpFill.style.width = `${xpPct()}%`;
    }

    const raidBtn = $(`.side-btn[data-nav="raid"]`);
    if (raidBtn && raidBtn.classList.contains('locked') && playerLevel() >= 25) {
      this.bindSideNav();
    }
  }
};

window.openOverlay = function(type) {
  if (typeof UI !== 'undefined') {
    UI.handleNav(type);
  }
};
