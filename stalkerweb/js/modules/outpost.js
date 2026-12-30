// =========================================================
// МОДУЛЬ БЛОКПОСТА «РЖАВАЯ НАСЫПЬ» (ПЕРЕГОВОРЫ И СИЛОВОЙ ПРОРЫВ)
// =========================================================

// === 1. КОНФИГУРАЦИЯ БЛОКПОСТА И КОНТУРЫ БАНДИТОВ ===
const OUTPOST_CONFIG = {
  bg: 'assets/img/bg/bg_embankment.png',
  tollRubles: 300,
  rewardXp: 90,
  combatReward: { rub: 3500, tok: 25, rep: 30, xp: 600 },
  bandits: [
    {
      id: 'lookout',
      name: 'Дозорный',
      role: 'Охрана периметра',
      maxHp: 5000,
      dps: 150,
      x: 23.8,
      y: 41.2,
      w: 10.2,
      h: 37.2,
      poly: '46% 2%, 53% 3%, 59% 8%, 62% 15%, 61% 22%, 70% 26%, 78% 32%, 82% 40%, 84% 48%, 96% 56%, 98% 60%, 86% 62%, 78% 58%, 76% 72%, 74% 86%, 76% 97%, 62% 98%, 56% 94%, 52% 76%, 46% 76%, 42% 94%, 36% 98%, 23% 97%, 25% 84%, 24% 66%, 20% 54%, 14% 48%, 16% 38%, 24% 30%, 33% 24%, 36% 14%, 40% 6%',
      greeting: 'Стой где стоишь! Путь в тоннели перекрыт. Выкладывай 300 ₽ за проход, либо разворачивайся назад — иначе откроем огонь.'
    },
    {
      id: 'guard',
      name: 'Часовой',
      role: 'Постовой у блока',
      maxHp: 5000,
      dps: 150,
      x: 33.2,
      y: 38.2,
      w: 13.5,
      h: 45.2,
      poly: '47% 1%, 55% 2%, 61% 7%, 64% 14%, 63% 21%, 74% 25%, 83% 31%, 86% 40%, 88% 49%, 99% 57%, 98% 62%, 86% 63%, 78% 59%, 76% 74%, 75% 88%, 77% 98%, 62% 99%, 56% 94%, 51% 75%, 45% 75%, 40% 94%, 34% 99%, 20% 98%, 22% 84%, 21% 66%, 16% 54%, 10% 47%, 13% 37%, 22% 28%, 32% 22%, 36% 13%, 41% 5%',
      greeting: 'Без оплаты шлагбаум не поднимем. Плати 300 ₽ пошлины за проход в тоннели, или проваливай по-хорошему.'
    },
    {
      id: 'boss',
      name: 'Бугор',
      role: 'Старший на насыпи',
      maxHp: 5000,
      dps: 150,
      x: 67.6,
      y: 39.6,
      w: 12.8,
      h: 44.2,
      poly: '46% 1%, 54% 2%, 60% 7%, 63% 14%, 62% 21%, 73% 25%, 81% 31%, 84% 40%, 86% 49%, 97% 57%, 96% 62%, 84% 63%, 76% 59%, 74% 74%, 73% 88%, 75% 98%, 60% 99%, 55% 94%, 50% 75%, 44% 75%, 39% 94%, 33% 99%, 19% 98%, 21% 84%, 20% 66%, 15% 54%, 9% 47%, 12% 37%, 21% 28%, 31% 22%, 35% 13%, 40% 5%',
      greeting: 'Ну, чего встал у костра, сталкер? По поводу прохода через пути — это к моим часовым. А ко мне подходи, если дело или посылка от барыги имеется.'
    }
  ]
};

// === 2. ОСНОВНОЙ ОБЪЕКТ СЦЕНЫ БЛОКПОСТА ===
const OutpostScene = {
  isOpen: false,
  activeBandit: null,
  combat: null,
  timer: null,

  clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (typeof GameGuards !== 'undefined') {
      GameGuards.setSceneCombatLock(false);
    }
  },

  open(isRestore = false) {
    if (typeof UI !== 'undefined') UI.closeOverlay();
    const scene = document.getElementById('sceneWrap');
    if (!scene) return;

    state.currentLocationId = 'cordon_dogs';
    state.activeScreen = 'outpost';
    saveState(true);

    this.clearTimer();
    this.combat = null;
    this.isOpen = true;
    scene.classList.add('is-outpost');
    scene.style.backgroundImage = `url("${OUTPOST_CONFIG.bg}")`;

    let layer = document.getElementById('outpostActorsLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'outpostActorsLayer';
      layer.className = 'outpost-actors-layer';
      scene.appendChild(layer);
    }

    layer.classList.remove('hidden');
    if (typeof UI !== 'undefined') UI.bindSideNav();
    this.render(layer);
  },

  close() {
    this.clearTimer();
    this.combat = null;
    this.isOpen = false;
    this.activeBandit = null;

    state.currentLocationId = 'camp';
    state.activeScreen = 'camp';
    saveState(true);

    const scene = document.getElementById('sceneWrap');
    if (scene) {
      scene.classList.remove('is-outpost');
      scene.style.backgroundImage = '';
    }
    const layer = document.getElementById('outpostActorsLayer');
    if (layer) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
    }
    if (typeof UI !== 'undefined') UI.bindSideNav();
  },
  render(container) {
    if (!container) return;

    if (this.combat) {
      this.renderCombat(container);
      return;
    }

    const isPassed = Boolean(state.embankmentPassed);
    const isStormed = Boolean(state.embankmentStormed);

    container.innerHTML = `
      <div class="outpost-bottom-bar">
        <div class="outpost-bottom-bar__info">
          <span class="outpost-bar-title">🚧 РЖАВАЯ НАСЫПЬ</span>
          <span class="outpost-bar-badge ${isPassed ? 'open' : 'closed'}">
            ${isStormed ? '💀 БЛОКПОСТ ЗАЧИЩЕН' : isPassed ? '✅ ПРОХОД ОТКРЫТ' : `🔒 ПОШЛИНА: ${fmt(OUTPOST_CONFIG.tollRubles)} ₽`}
          </span>
          <span class="outpost-bar-hint">
            ${isPassed ? 'Путь в тоннели открыт · Бугор у костра принимает заказы' : 'Дозорный и Часовой — проход в тоннели · Бугор — квесты'}
          </span>
        </div>
        <div class="outpost-bottom-bar__btns">
          <button class="btn sm" id="outpostBackMapBtn">🗺️ Карта</button>
          <button class="btn sm primary" id="outpostBackCampBtn">🔥 В лагерь</button>
        </div>
      </div>

      ${OUTPOST_CONFIG.bandits.map(b => {
        const tagIcon = isStormed ? '💀' : (b.id === 'boss' ? '📜' : '🚧');
        return `
          <div
            class="outpost-actor-wrap ${isStormed ? 'dead' : ''}"
            style="left:${b.x}%; top:${b.y}%; width:${b.w}%; height:${b.h}%;"
          >
            <button
              class="outpost-hitbox"
              data-bandit-id="${b.id}"
              style="clip-path: polygon(${b.poly});"
              title="${isStormed ? `${b.name} (Устранён)` : `Поговорить: ${b.name}`}"
            ></button>
            <div class="outpost-hitbox__tag">
              <span>${tagIcon}</span>
              <span>${b.name}</span>
            </div>
          </div>
        `;
      }).join('')}

      <div class="outpost-dialog hidden" id="outpostDialog">
        <div class="outpost-dialog__head">
          <div>
            <span class="outpost-dialog__name" id="outpostDlgName">Бугор</span>
            <span class="outpost-dialog__role" id="outpostDlgRole">Старший на насыпи</span>
          </div>
          <button class="outpost-dialog__close" id="outpostDlgClose">✕</button>
        </div>

        <div class="outpost-dialog__text" id="outpostDlgText"></div>

        <div class="outpost-dialog__actions" id="outpostDlgActions"></div>
      </div>
    `;

    this.bindEvents(container);
  },

  // === 3. ОБРАБОТЧИКИ МИРНОЙ СЦЕНЫ И ДИАЛОГА (РАЗДЕЛЕНИЕ БУГРА И ЧАСОВЫХ) ===
  bindEvents(container) {
    $('#outpostBackMapBtn', container)?.addEventListener('click', () => {
      this.close();
      if (typeof UI !== 'undefined') UI.handleNav('map');
    });

    $('#outpostBackCampBtn', container)?.addEventListener('click', () => {
      this.close();
      pushMessage('Вы вернулись на привал «Огонёк»', 'info');
    });

    $$('[data-bandit-id]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.embankmentStormed) {
          pushMessage('Бандиты на этом блокпосту уже устранены.', 'info');
          return;
        }
        const bandit = OUTPOST_CONFIG.bandits.find(b => b.id === btn.dataset.banditId);
        if (bandit) this.openDialog(container, bandit);
      });
    });

    $('#outpostDlgClose', container)?.addEventListener('click', () => {
      this.closeDialog(container);
    });
  },
  openDialog(container, bandit) {
    this.activeBandit = bandit;
    const dlg = $('#outpostDialog', container);
    const nameEl = $('#outpostDlgName', container);
    const roleEl = $('#outpostDlgRole', container);
    const textEl = $('#outpostDlgText', container);
    const actionsEl = $('#outpostDlgActions', container);

    if (!dlg || !nameEl || !textEl || !actionsEl) return;

    nameEl.textContent = bandit.name;
    if (roleEl) roleEl.textContent = bandit.role;

    // ВЕТКА 1: БУГОР (ОТВЕЧАЕТ ТОЛЬКО ЗА КВЕСТЫ)
    if (bandit.id === 'boss') {
      const questActive = state.quests?.embankment_delivery === 'active' || state.quests?.bugor_provision === 'active';
      const hasProvision = questActive && (state.backpack || []).includes('provision_crate');
      const hasReceipt = (state.backpack || []).includes('bugor_receipt');

      if (hasProvision) {
        textEl.textContent = 'Ага, посылку от Сидоровича притащил? Ставь ящик у костра, пацанам как раз припасы нужны.';
        actionsEl.innerHTML = `
          <button class="btn primary sm" id="outpostDeliverCrateBtn">📦 Передать ящик от торговца</button>
          <button class="btn sm" id="outpostLeaveDlgBtn">Отойти</button>
        `;
      } else if (hasReceipt) {
        textEl.textContent = 'Ящик я принял, расписку тебе отдал. Неси её Сидоровичу, пока не потерял.';
        actionsEl.innerHTML = `
          <button class="btn sm" id="outpostLeaveDlgBtn">Бывай</button>
        `;
      } else {
        textEl.textContent = bandit.greeting;
        actionsEl.innerHTML = `
          <button class="btn sm" id="outpostLeaveDlgBtn">Понятно, бывай</button>
        `;
      }

      dlg.classList.remove('hidden');

      $('#outpostDeliverCrateBtn', container)?.addEventListener('click', () => {
        const idx = (state.backpack || []).indexOf('provision_crate');
        if (idx === -1) return;

        state.backpack.splice(idx, 1);
        if (typeof addItem === 'function') addItem('bugor_receipt');
        saveState(true);

        pushMessage('📦 Ящик передан Бугру! Получена расписка для торговца.', 'good');
        const btn = $('#outpostDeliverCrateBtn', container);
        if (btn) btn.remove();
        if (textEl) {
          textEl.textContent = 'Вовремя ты, бродяга, у моих пацанов как раз тушёнка к концу подошла. Держи расписку для Сидоровича. А если захочешь пройти дальше в тоннели — переговори с моими часовыми у шлагбаума.';
        }
      });

      $('#outpostLeaveDlgBtn', container)?.addEventListener('click', () => {
        this.closeDialog(container);
      });
      return;
    }

    // ВЕТКА 2: ДОЗОРНЫЙ И ЧАСОВОЙ (ОТВЕЧАЮТ ТОЛЬКО ЗА ПРОХОД И ШТУРМ)
    const isPassed = Boolean(state.embankmentPassed);
    const canAfford = (state.rubles || 0) >= OUTPOST_CONFIG.tollRubles;

    if (isPassed) {
      textEl.textContent = 'Пошлина оплачена, сталкер. Шлагбаум открыт — проходи в тоннели свободно.';
      actionsEl.innerHTML = `
        <button class="btn primary sm" id="outpostGoMapBtn">🗺️ Открыть карту</button>
        <button class="btn sm" id="outpostLeaveDlgBtn">Бывай</button>
      `;
    } else {
      textEl.textContent = bandit.greeting;
      actionsEl.innerHTML = `
        <button class="btn primary sm" id="outpostPayBtn" ${canAfford ? '' : 'disabled'}>
          💰 Заплатить (${fmt(OUTPOST_CONFIG.tollRubles)} ₽)
        </button>
        <button class="btn danger sm" id="outpostStormBtn">
          ⚔️ Силовой прорыв
        </button>
        <button class="btn sm" id="outpostLeaveDlgBtn">Отойти</button>
      `;
    }

    dlg.classList.remove('hidden');

    $('#outpostPayBtn', container)?.addEventListener('click', () => {
      if ((state.rubles || 0) < OUTPOST_CONFIG.tollRubles) {
        pushMessage('Недостаточно рублей для оплаты прохода!', 'bad');
        return;
      }

      state.rubles -= OUTPOST_CONFIG.tollRubles;
      state.embankmentPassed = true;
      if (!state.embankmentTollRewarded) {
        state.embankmentTollRewarded = true;
        if (typeof addXp === 'function') addXp(OUTPOST_CONFIG.rewardXp);
      }
      saveState(true);

      if (typeof UI !== 'undefined') UI.updateResources();
      pushMessage(`Проход оплачен (-${fmt(OUTPOST_CONFIG.tollRubles)} ₽)! Шлагбаум поднят.`, 'good');

      this.render(container);
      const updatedBandit = OUTPOST_CONFIG.bandits.find(b => b.id === bandit.id);
      if (updatedBandit) {
        this.openDialog(container, updatedBandit);
        const tEl = $('#outpostDlgText', container);
        if (tEl) tEl.textContent = 'Добро, сталкер. Шлагбаум открыт — можешь двигаться дальше в тоннели.';
      }
    });

    $('#outpostStormBtn', container)?.addEventListener('click', () => {
      this.startCombat(container, bandit.id);
    });

    $('#outpostGoMapBtn', container)?.addEventListener('click', () => {
      this.close();
      if (typeof UI !== 'undefined') UI.handleNav('map');
    });

    $('#outpostLeaveDlgBtn', container)?.addEventListener('click', () => {
      this.closeDialog(container);
    });
  },

  closeDialog(container) {
    this.activeBandit = null;
    const dlg = $('#outpostDialog', container);
    if (dlg) dlg.classList.add('hidden');
  },
  // === 4. СИЛОВОЙ ПРОРЫВ (ПЕРЕСТРЕЛКА НА БЛОКПОСТУ) ===
  startCombat(container, firstTargetId = 'guard') {
    this.clearTimer();
    this.activeBandit = null;
    if (typeof GameGuards !== 'undefined') {
      GameGuards.setSceneCombatLock(true);
    }
    const maxHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;

    this.combat = {
      playerHp: maxHp,
      playerMaxHp: maxHp,
      targetId: firstTargetId,
      grenadeReadyAt: 0,
      isPlayerTurn: true,
      finished: false,
      enemies: OUTPOST_CONFIG.bandits.map(b => ({
        ...b,
        hp: b.maxHp,
        dead: false
      }))
    };

    pushMessage('Началась перестрелка на блокпосту! Кликай по бандиту, чтобы сменить цель.', 'bad');
    this.renderCombat(container);

    this.timer = setInterval(() => {
      if (!this.combat || this.combat.finished) return;
      if (this.combat.isPlayerTurn) {
        this.playerTurn(container);
      } else {
        this.enemiesTurn(container);
      }
    }, 1500);
  },

  renderCombat(container) {
    if (!container || !this.combat) return;

    const c = this.combat;
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;
    const grenLeft = Math.max(0, Math.ceil(((c.grenadeReadyAt || 0) - Date.now()) / 1000));
    const playerPct = Math.max(0, Math.round((c.playerHp / c.playerMaxHp) * 100));

    container.innerHTML = `
      <div class="outpost-combat-vignette"></div>

      ${c.enemies.map(e => {
        const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
        const isTarget = !e.dead && c.targetId === e.id;
        return `
          <div
            class="outpost-actor-wrap ${e.dead ? 'dead' : ''} ${isTarget ? 'is-target' : ''}"
            style="left:${e.x}%; top:${e.y}%; width:${e.w}%; height:${e.h}%;"
          >
            <button
              class="outpost-hitbox"
              data-target-id="${e.id}"
              style="clip-path: polygon(${e.poly});"
              title="${e.dead ? 'Устранён' : `Атаковать: ${e.name}`}"
            ></button>
            <div class="outpost-enemy-hud ${isTarget ? 'target' : ''}">
              <div class="outpost-enemy-hud__name">${e.dead ? '💀' : isTarget ? '🎯' : ''} ${e.name}</div>
              <div class="outpost-enemy-hud__bar">
                <div class="outpost-enemy-hud__fill" style="width:${pct}%;"></div>
              </div>
              <div class="outpost-enemy-hud__hp">${e.dead ? 'УСТРАНЁН' : `${e.hp} / ${e.maxHp}`}</div>
            </div>
          </div>
        `;
      }).join('')}

      <div class="outpost-bottom-bar combat-mode">
        <div class="outpost-combat-player">
          <div class="outpost-combat-player__top">
            <span>🕵️ ВАШЕ ЗДОРОВЬЕ</span>
            <b>${Math.ceil(c.playerHp)} / ${c.playerMaxHp} HP</b>
          </div>
          <div class="outpost-combat-player__bar">
            <div class="outpost-combat-player__fill" style="width:${playerPct}%;"></div>
          </div>
        </div>

        <div class="outpost-bottom-bar__btns">
          <button class="btn sm amber" id="outpostCombatGrenade" ${grenLeft > 0 ? 'disabled' : ''}>
            💣 Граната ${grenLeft > 0 ? `(${grenLeft}с)` : '(по всем)'}
          </button>
          <button class="btn sm primary" id="outpostCombatHeal" ${(medkits <= 0 || c.playerHp >= c.playerMaxHp) ? 'disabled' : ''}>
            💊 Аптечка (${medkits})
          </button>
          <button class="btn sm danger" id="outpostCombatFlee">🏃 Отступить</button>
        </div>
      </div>
    `;

    $$('[data-target-id]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        const enemy = this.combat?.enemies.find(e => e.id === btn.dataset.targetId);
        if (enemy && !enemy.dead) {
          this.combat.targetId = enemy.id;
          this.renderCombat(container);
        }
      });
    });

    $('#outpostCombatGrenade', container)?.addEventListener('click', () => {
      if (!this.combat || this.combat.finished) return;
      if (Date.now() < (this.combat.grenadeReadyAt || 0)) return;
      this.combat.grenadeReadyAt = Date.now() + 10000;
      if (typeof RaidSound !== 'undefined') RaidSound.playExplosion();

      const grenDmg = 45 + playerLevel() * 12;
      this.combat.enemies.forEach(e => {
        if (!e.dead) {
          e.hp = Math.max(0, e.hp - grenDmg);
          if (e.hp <= 0) e.dead = true;
        }
      });
      pushMessage(`💣 Граната накрыла блокпост (-${grenDmg} HP всем бандитам)!`, 'good');
      this.checkCombatEnd(container);
    });

    $('#outpostCombatHeal', container)?.addEventListener('click', () => {
      if (!this.combat || this.combat.finished) return;
      const idx = state.backpack.indexOf('medkit');
      if (idx === -1 || this.combat.playerHp >= this.combat.playerMaxHp) return;
      state.backpack.splice(idx, 1);
      this.combat.playerHp = Math.min(this.combat.playerMaxHp, this.combat.playerHp + 40);
      saveState();
      pushMessage('💊 Использована аптечка (+40 HP)', 'good');
      this.renderCombat(container);
    });

    $('#outpostCombatFlee', container)?.addEventListener('click', () => {
      this.clearTimer();
      this.combat = null;
      pushMessage('Вы отступили из-под огня блокпоста.', 'info');
      this.render(container);
    });
  },

  playerTurn(container) {
    if (!this.combat || this.combat.finished) return;
    this.combat.isPlayerTurn = false;

    let target = this.combat.enemies.find(e => e.id === this.combat.targetId && !e.dead);
    if (!target) {
      target = this.combat.enemies.find(e => !e.dead);
      if (target) this.combat.targetId = target.id;
    }
    if (!target) {
      this.checkCombatEnd(container);
      return;
    }

    if (typeof RaidSound !== 'undefined') {
      RaidSound.playShot(state.equipped.weapon === 'raid_rife1');
    }

    const dmg = Math.max(1, typeof clickDamage === 'function' ? clickDamage() : 10);
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp <= 0) {
      target.dead = true;
      pushMessage(`💀 ${target.name} устранён!`, 'good');
      const next = this.combat.enemies.find(e => !e.dead);
      if (next) this.combat.targetId = next.id;
    }

    this.checkCombatEnd(container);
  },

  enemiesTurn(container) {
    if (!this.combat || this.combat.finished) return;
    this.combat.isPlayerTurn = true;

    const alive = this.combat.enemies.filter(e => !e.dead);
    if (alive.length === 0) {
      this.checkCombatEnd(container);
      return;
    }

    const totalRaw = alive.reduce((sum, e) => sum + e.dps, 0);
    const def = typeof totalDefense === 'function' ? totalDefense() : 0;
    const finalDmg = Math.max(1, Math.round(totalRaw * (100 / (100 + def * 3))));

    this.combat.playerHp = Math.max(0, this.combat.playerHp - finalDmg);
    this.checkCombatEnd(container);
  },

  checkCombatEnd(container) {
    if (!this.combat) return;
    const alive = this.combat.enemies.filter(e => !e.dead);

    if (alive.length === 0) {
      this.combat.finished = true;
      this.clearTimer();
      this.combat = null;

      state.embankmentPassed = true;
      state.embankmentStormed = true;

      // Страховка: если игрок штурмовал блокпост с ящиком от Сидоровича, забираем расписку с Бугра
      const crateIdx = (state.backpack || []).indexOf('provision_crate');
      if (crateIdx > -1) {
        state.backpack.splice(crateIdx, 1);
        if (typeof addItem === 'function') addItem('bugor_receipt');
        pushMessage('📄 Среди вещей Бугра найдена печать и расписка для Сидоровича!', 'info');
      }

      const rw = OUTPOST_CONFIG.combatReward;
      state.rubles += rw.rub;
      state.tokens += rw.tok;
      state.reputation += rw.rep;
      if (typeof addXp === 'function') addXp(rw.xp);
      saveState(true);

      if (typeof UI !== 'undefined') UI.updateResources();
      pushMessage(`🏆 Блокпост зачищен! +${fmt(rw.rub)} ₽, +${rw.tok} 🎫, +${rw.rep} ⭐, +${rw.xp} XP. Путь открыт!`, 'good');
      this.render(container);
      return;
    }

    if (this.combat.playerHp <= 0) {
      this.combat.finished = true;
      this.clearTimer();
      this.combat = null;
      pushMessage('💀 Бандиты отбили атаку! Подлечитесь и усильте снаряжение.', 'bad');
      this.render(container);
      return;
    }

    this.renderCombat(container);
  }
};
