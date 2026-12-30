// =========================================================
// АВТОНОМНЫЙ ИИ-БОТ ТЕСТИРОВЩИК (js/bot.js)
// =========================================================

window.StalkerBot = {
  active: false,
  timer: null,
  stepDelayMs: 1400,
  logs: [],

  // =========================================================
  // ИНИЦИАЛИЗАЦИЯ И ПЛАВАЮЩАЯ ПАНЕЛЬ УПРАВЛЕНИЯ
  // =========================================================

  init() {
    if (document.getElementById('stalkerBotPanel')) return;
    if (!document.body) return;

    const panel = document.createElement('div');
    panel.id = 'stalkerBotPanel';
    panel.style.cssText = `
      position: fixed;
      left: 14px;
      bottom: 14px;
      z-index: 9999;
      width: min(350px, 92vw);
      background: rgba(10, 13, 8, 0.94);
      border: 1px solid #84cc16;
      border-radius: 10px;
      padding: 10px 12px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.85), 0 0 16px rgba(132, 204, 22, 0.25);
      font-family: 'Courier New', monospace;
      color: #e7f7c8;
      display: flex;
      flex-direction: column;
      gap: 8px;
    `;

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
        <span style="font-size:12px; font-weight:700; color:#bef264; letter-spacing:0.05em;">
          🤖 ИИ-ТЕСТЕР v1.1
        </span>
        <div style="display:flex; gap:5px;">
          <button id="botResetBtn" class="btn sm danger" style="padding:3px 7px; font-size:10px;" title="Сбросить сохранение и начать заново">🔄 Сброс</button>
          <button id="botSpeedBtn" class="btn sm" style="padding:3px 7px; font-size:10px;" title="Скорость мышления">1x</button>
          <button id="botToggleBtn" class="btn sm primary" style="padding:4px 9px; font-size:11px;">▶ СТАРТ</button>
        </div>
      </div>
      <div id="botThoughtLog" style="
        font-size: 11px;
        line-height: 1.35;
        color: #cbd5e1;
        background: rgba(0, 0, 0, 0.55);
        border: 1px solid rgba(132, 204, 22, 0.25);
        border-radius: 6px;
        padding: 6px 8px;
        max-height: 92px;
        overflow-y: auto;
      ">Готов к прогону квестов. Нажми «Сброс» для старта с 1 ур. или «Старт».</div>
    `;

    document.body.appendChild(panel);

    document.getElementById('botToggleBtn')?.addEventListener('click', () => {
      if (this.active) this.stop();
      else this.start();
    });

    document.getElementById('botResetBtn')?.addEventListener('click', () => {
      this.stop();
      localStorage.removeItem(GAME_SAVE_KEY);
      location.reload();
    });

    document.getElementById('botSpeedBtn')?.addEventListener('click', (e) => {
      if (this.stepDelayMs === 1400) {
        this.stepDelayMs = 550;
        e.target.textContent = '2.5x';
      } else {
        this.stepDelayMs = 1400;
        e.target.textContent = '1x';
      }
      if (this.active) {
        this.restartLoop();
      }
    });
  },

  think(msg) {
    const logEl = document.getElementById('botThoughtLog');
    if (!logEl) return;
    if (this.logs[this.logs.length - 1] === msg) return;

    this.logs.push(msg);
    if (this.logs.length > 20) this.logs.shift();

    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    logEl.innerHTML = this.logs
      .map((line, idx) => `<div style="color:${idx === this.logs.length - 1 ? '#fde68a' : '#94a3b8'};">[${time}] ${line}</div>`)
      .join('');
    logEl.scrollTop = logEl.scrollHeight;
  },

  start() {
    this.active = true;
    const btn = document.getElementById('botToggleBtn');
    if (btn) {
      btn.textContent = '⏹ СТОП';
      btn.classList.remove('primary');
      btn.classList.add('danger');
    }
    this.think('Автопилот включён. Проверяю контракты и снаряжение...');
    this.restartLoop();
  },

  stop() {
    this.active = false;
    clearInterval(this.timer);
    this.timer = null;
    const btn = document.getElementById('botToggleBtn');
    if (btn) {
      btn.textContent = '▶ СТАРТ';
      btn.classList.remove('danger');
      btn.classList.add('primary');
    }
    this.think('Автопилот остановлен.');
  },

  restartLoop() {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!this.active) return;
      try {
        this.tick();
      } catch (err) {
        console.error('Ошибка в ИИ-боте:', err);
        this.think(`⚠️ Ошибка логики: ${err.message}`);
      }
    }, this.stepDelayMs);
  },

  // =========================================================
  // ГЛАВНЫЙ МОЗГ И ПРИОРИТЕТЫ ДЕЙСТВИЙ
  // =========================================================

  tick() {
    const dmgLvl = state.skills?.dmg || 0;
    const hpLvl = state.skills?.hp || 0;
    const canUpgradeAnySkill = (state.statPoints || 0) > 0 && (dmgLvl < 25 || hpLvl < 25);

    const lvlModal = document.getElementById('lvlup-modal');
    if (lvlModal && !lvlModal.classList.contains('hidden')) {
      if (canUpgradeAnySkill) {
        const skill = (dmgLvl < 25 && (dmgLvl <= hpLvl || hpLvl >= 25)) ? 'dmg' : 'hp';
        this.think(`Новый уровень! Вкладываю очко в «${skill === 'dmg' ? 'Силу' : 'Живучесть'}».`);
        upgradeSkill(skill);
        return;
      }
      this.think('Закрываю окно нового уровня.');
      document.getElementById('lvlupCloseBtn')?.click();
      return;
    }

    if (canUpgradeAnySkill && typeof SkillsSystem !== 'undefined') {
      const skill = (dmgLvl < 25 && (dmgLvl <= hpLvl || hpLvl >= 25)) ? 'dmg' : 'hp';
      this.think(`Распределяю свободное очко навыка (${skill}).`);
      SkillsSystem.upgrade(skill);
      return;
    }

    if (typeof Combat !== 'undefined' && Combat.raidState) {
      this.handleMutantCombat();
      return;
    }

    const raidEndBtn = document.getElementById('raidEndBtn');
    if (raidEndBtn) {
      this.think('Бой завершён, возвращаюсь к списку целей.');
      raidEndBtn.click();
      return;
    }

    if (this.equipBestGear()) return;
    if (this.handleQuests()) return;

    if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) {
      this.think('Дела на блокпосту закончены, возвращаюсь на привал.');
      OutpostScene.close();
      return;
    }
    if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) {
      this.think('Возвращаюсь из тоннеля в лагерь.');
      TunnelScene.close();
      return;
    }

    if (this.handleShopping()) return;
    this.goHuntBestMutant();
  },
  // =========================================================
  // ТАКТИКА В БОЮ С МУТАНТОМ
  // =========================================================

  handleMutantCombat() {
    const rs = Combat.raidState;
    if (!rs || rs.finished) return;

    const hpPct = rs.playerHP / rs.playerMaxHP;
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;

    if (hpPct <= 0.55 && medkits > 0) {
      this.think(`HP просело (${Math.ceil(rs.playerHP)}/${rs.playerMaxHP}) — использую аптечку!`);
      document.getElementById('btnHeal')?.click();
      return;
    }

    const grenBtn = document.getElementById('btnGrenade');
    if (grenBtn && !grenBtn.disabled && rs.currentHp > 35) {
      this.think(`Бросаю гранату в цель (${rs.boss.name})!`);
      grenBtn.click();
      return;
    }

    this.think(`Веду автобой с целью: ${rs.boss.name} (${Math.ceil(rs.currentHp)} HP).`);
  },

  // =========================================================
  // ПОДБОР ЛУЧШЕЙ ЭКИПИРОВКИ ИЗ РЮКЗАКА
  // =========================================================

  equipBestGear() {
    if (!Array.isArray(state.backpack) || typeof ITEMS === 'undefined') return false;

    for (const id of state.backpack) {
      const item = ITEMS[id];
      if (!item || (item.type !== 'weapon' && item.type !== 'armor')) continue;

      const curId = state.equipped[item.slot];
      const curItem = curId ? ITEMS[curId] : null;
      const newPower = (item.dmg || 0) + (item.def || 0);
      const curPower = curItem ? ((curItem.dmg || 0) + (curItem.def || 0)) : 0;

      if (newPower > curPower) {
        this.think(`Нашёл в рюкзаке снаряжение лучше: «${item.name}». Надеваю!`);
        equipItem(id);
        return true;
      }
    }
    return false;
  },

    // =========================================================
  // ВЫПОЛНЕНИЕ КОНТРАКТОВ СИДОРОВИЧА И ДОСТАВКА БУГРУ
  // =========================================================

  handleQuests() {
    if (typeof TRADER_QUEST_CHAIN === 'undefined') return false;
    const q = TRADER_QUEST_CHAIN.find(item => state.quests?.[item.id] !== 'completed');
    if (!q) return false;

    const status = state.quests?.[q.id] || 'not_started';
    const count = (state.backpack || []).filter(id => id === q.itemId).length;

    if (status === 'not_started' || (status === 'active' && count >= q.required)) {
      const traderModal = document.getElementById('trader-modal');
      if (!traderModal || traderModal.classList.contains('hidden')) {
        this.think(status === 'not_started'
          ? `Иду к Сидоровичу за контрактом «${q.title}».`
          : `Собрал всё по контракту «${q.title}» — иду сдавать!`);
        UI.handleNav('trader');
        return true;
      }

      const contractsTab = document.querySelector('#shop-filters [data-filter="contracts"]');
      if (contractsTab && !contractsTab.classList.contains('active')) {
        contractsTab.click();
        return true;
      }

      const acceptBtn = document.getElementById('btnAcceptChainQuest');
      if (acceptBtn) {
        this.think(`Принимаю контракт: «${q.title}».`);
        acceptBtn.click();
        setTimeout(() => TraderModal.close(), 350);
        return true;
      }

      const finishBtn = document.getElementById('btnFinishChainQuest');
      if (finishBtn) {
        this.think(`Сдаю контракт «${q.title}» и забираю награду!`);
        finishBtn.click();
        setTimeout(() => TraderModal.close(), 350);
        return true;
      }
    }

        if (status === 'active' && q.goalType === 'delivery') {
      const hasCrate = (state.backpack || []).includes(q.giveItemId);
      const hasReceipt = (state.backpack || []).includes(q.itemId);

      if (hasCrate && !hasReceipt) {
        if (typeof OutpostScene === 'undefined' || !OutpostScene.isOpen) {
          this.think('Несу ящик провизии Бугру на блокпост «Ржавая насыпь».');
          OutpostScene.open();
          return true;
        }

        const dlg = document.getElementById('outpostDialog');
        if (!dlg || dlg.classList.contains('hidden')) {
          this.think('Подхожу к Бугру у костра.');
          const bossBtn = document.querySelector('[data-actor-id="boss"], [data-bandit-id="boss"], .outpost-hitbox');
          if (bossBtn) {
            bossBtn.click();
          } else if (typeof OutpostScene.openDialog === 'function') {
            OutpostScene.openDialog('boss');
          }
          return true;
        }

        const deliverBtn = [...dlg.querySelectorAll('button')].find(b =>
          b.id === 'outpostDeliverBtn' ||
          b.id === 'outpostDeliverQuestBtn' ||
          b.textContent.toLowerCase().includes('ящик') ||
          b.textContent.toLowerCase().includes('посылк') ||
          b.textContent.toLowerCase().includes('отдать') ||
          b.textContent.toLowerCase().includes('передать')
        );

        if (deliverBtn) {
          this.think('Передаю ящик Бугру и забираю расписку!');
          deliverBtn.click();
          return true;
        }
      }
    }

    return false;
  },


  // =========================================================
  // ПОКУПКА СНАРЯЖЕНИЯ И АПТЕЧЕК У СИДОРОВИЧА
  // =========================================================

  handleShopping() {
    if (typeof SHOP_ITEMS === 'undefined') return false;
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;

    const targetEquip = SHOP_ITEMS.find(item => {
      if (item.cat === 'consumable') return false;
      const owned = state.equipped[ITEMS[item.id]?.slot] === item.id || (state.backpack || []).includes(item.id);
      return !owned && state.rubles >= item.price;
    });

    const needMedkit = medkits < 2 && state.rubles >= 250;

    if (!targetEquip && !needMedkit) return false;

    const traderModal = document.getElementById('trader-modal');
    if (!traderModal || traderModal.classList.contains('hidden')) {
      this.think(targetEquip
        ? `Накопил ${fmt(state.rubles)} ₽ — иду покупать «${targetEquip.name}»!`
        : 'Заканчиваются аптечки — загляну к Сидоровичу.');
      UI.handleNav('trader');
      return true;
    }

    const allTab = document.querySelector('#shop-filters [data-filter="all"]');
    if (allTab && !allTab.classList.contains('active')) {
      allTab.click();
      return true;
    }

    const buyId = targetEquip ? targetEquip.id : 'medkit';
    const buyBtn = document.querySelector(`#shop-shelf [data-action="buy"][data-id="${buyId}"]`);
    if (buyBtn && !buyBtn.disabled) {
      this.think(`Покупаю у Сидоровича: ${targetEquip ? targetEquip.name : 'Армейскую аптечку'}.`);
      buyBtn.click();
      setTimeout(() => TraderModal.close(), 300);
      return true;
    }

    TraderModal.close();
    return false;
  },

  // =========================================================
  // ВЫБОР МУТАНТА ПО СИЛАМ И ЗАПУСК ОХОТЫ
  // =========================================================

  goHuntBestMutant() {
    if (typeof BOSSES === 'undefined' || typeof Combat === 'undefined') return;

    const dogQuestActive = state.quests?.blind_dog_tails === 'active' &&
                           (state.backpack || []).filter(id => id === 'dog_tail').length < 3;

    let targetBoss = BOSSES[0];
    if (!dogQuestActive) {
      const dmg = typeof clickDamage === 'function' ? clickDamage() : 1;
      const hp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
      const def = typeof totalDefense === 'function' ? totalDefense() : 0;

      const affordable = BOSSES.filter(b => {
        const turnsToKill = Math.ceil(b.hp / Math.max(1, dmg));
        const bossDmgPerTurn = Math.max(1, Math.round(b.dps * (100 / (100 + def * 3))));
        return turnsToKill * bossDmgPerTurn < hp * 0.85;
      });
      if (affordable.length > 0) {
        targetBoss = affordable[affordable.length - 1];
      }
    }

    const overlay = document.getElementById('overlay');
    const title = document.getElementById('overlayTitle');
    if (!overlay || !overlay.classList.contains('show') || title?.textContent !== 'Мутанты') {
      this.think(`Открываю раздел «Мутанты» для охоты на: ${targetBoss.name}.`);
      UI.handleNav('mutants');
      return;
    }

    if (state.activeBossId !== targetBoss.id) {
      const card = document.querySelector(`.hunt-target-card[data-boss-id="${targetBoss.id}"]`);
      if (card) {
        this.think(`Выбираю цель: ${targetBoss.name} (${targetBoss.hp} HP).`);
        card.click();
        return;
      }
    }

    const startBtn = document.getElementById('startBossRaidBtn');
    if (startBtn) {
      this.think(`Выхожу на охоту против: ${targetBoss.name}!`);
      startBtn.click();
    }
  }
};

// =========================================================
// ГАРАНТИРОВАННЫЙ ЗАПУСК ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
// =========================================================

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => StalkerBot.init());
} else {
  StalkerBot.init();
}
