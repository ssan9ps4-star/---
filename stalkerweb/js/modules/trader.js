// =========================================================
// ТОРГОВЕЦ (модалка)
// =========================================================

const TraderModal = {
  el: null,
  shopState: { owned: new Set(), equipped: new Set(), filter: 'all' },

  init() {
    this.el = document.getElementById('trader-modal');
    if (!this.el) return;

    document.getElementById('trader-modal-close')?.addEventListener('click', () => this.close());
    this.el.querySelector('.trader-modal__backdrop')?.addEventListener('click', () => this.close());

    this.ensureContractsTab();

    document.getElementById('shop-filters')?.addEventListener('click', e => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      document.querySelectorAll('#shop-filters .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      this.shopState.filter = btn.dataset.filter;
      this.renderRightPane();
    });

    document.getElementById('shop-shelf')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const item = SHOP_ITEMS.find(i => i.id === id);
      if (!item) return;

      if (btn.dataset.action === 'buy') this.buy(item);
    });
  },

  ensureContractsTab() {
    const filters = document.getElementById('shop-filters');
    if (!filters || filters.querySelector('[data-filter="contracts"]')) return;

    const tabBtn = document.createElement('button');
    tabBtn.className = 'filter-btn filter-btn--contracts';
    tabBtn.dataset.filter = 'contracts';
    tabBtn.innerHTML = '📜 КОНТРАКТЫ <span class="contract-tab-dot hidden" id="contractTabDot">!</span>';
    filters.appendChild(tabBtn);
  },

  updateContractsBadge() {
    const dot = document.getElementById('contractTabDot');
    if (!dot) return;

    const q = this.getCurrentChainQuest();
    if (!q) {
      dot.classList.add('hidden');
      return;
    }

    const status = state.quests?.[q.id] || 'not_started';
    const currentCount = (state.backpack || []).filter(id => id === q.itemId).length;
    const isReady = status === 'active' && currentCount >= q.required;
    const isNew = status === 'not_started';

    dot.classList.toggle('hidden', !(isNew || isReady));
    dot.textContent = isReady ? '✓' : '!';
    dot.classList.toggle('ready', isReady);
  },

  open() {
    if (typeof GameGuards !== 'undefined' && !GameGuards.canNavigate('trader')) return;

    state.activeScreen = 'trader';
    saveState(true);

    this.hideBackgroundOverlay();
    this.ensureContractsTab();
    this.el.classList.remove('hidden');
    this.el.setAttribute('aria-hidden', 'false');
    this.syncWithInventory();

    document.getElementById('trader-quest-box')?.remove();

    this.setDialog(TRADER_LINES.enter[Math.floor(Math.random() * TRADER_LINES.enter.length)]);
    this.updateContractsBadge();
    this.renderRightPane();
    this.updateTokens();
  },

  renderRightPane() {
    if (this.shopState.filter === 'contracts') {
      this.renderContractsTab();
    } else {
      this.renderShop();
    }
  },

  getCurrentChainQuest() {
    if (typeof TRADER_QUEST_CHAIN === 'undefined' || !Array.isArray(TRADER_QUEST_CHAIN)) return null;
    if (!state.quests) state.quests = {};
    return TRADER_QUEST_CHAIN.find(q => state.quests[q.id] !== 'completed') || null;
  },

  renderContractsTab() {
    const shelf = document.getElementById('shop-shelf');
    if (!shelf) return;

    if (typeof TRADER_QUEST_CHAIN === 'undefined' || !Array.isArray(TRADER_QUEST_CHAIN)) {
      shelf.innerHTML = `<div class="contract-pane"><div class="contract-empty">Нет доступных контрактов.</div></div>`;
      return;
    }

    const q = this.getCurrentChainQuest();

    const stepsHtml = `
      <div class="contract-steps">
        ${TRADER_QUEST_CHAIN.map(stepQ => {
          const st = state.quests?.[stepQ.id] || 'not_started';
          const isDone = st === 'completed';
          const isCur = q && q.id === stepQ.id;
          return `
            <div class="contract-step ${isDone ? 'done' : ''} ${isCur ? 'current' : ''}">
              <span>${isDone ? '✓' : isCur ? '●' : '🔒'}</span>
              <span>${stepQ.step}. ${stepQ.title}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    if (!q) {
      shelf.innerHTML = `
        <div class="contract-pane">
          ${stepsHtml}
          <div class="contract-card done">
            <div class="contract-card__top">
              <span class="contract-card__code">АРХИВ ЗАКАЗОВ</span>
              <span class="contract-status ready">ЗАКРЫТО</span>
            </div>
            <div class="contract-card__title">✅ Все контракты кордона выполнены</div>
            <div class="contract-card__desc">Ты закрыл все поручения Сидоровича на периметре. Готовь снаряжение для вылазок вглубь Сектора.</div>
          </div>
        </div>`;
      return;
    }

    const status = state.quests?.[q.id] || 'not_started';
    const currentCount = (state.backpack || []).filter(id => id === q.itemId).length;
    const isReady = currentCount >= q.required;
    const hasCrate = q.giveItemId && (state.backpack || []).includes(q.giveItemId);

    const iconChar = q.goalType === 'delivery' ? (isReady ? '📄' : '📦') : '🐕‍🦺';
    let statusLabel = 'НОВЫЙ ЗАКАЗ';
    let statusClass = 'new';
    let progressPct = 0;
    let progressText = 'Ожидает принятия';

    if (status === 'active') {
      if (isReady) {
        statusLabel = 'ГОТОВО К СДАЧЕ';
        statusClass = 'ready';
        progressPct = 100;
        progressText = q.goalType === 'delivery' ? 'Расписка Бугра получена (1/1)' : `Трофеи собраны (${currentCount}/${q.required})`;
      } else if (q.goalType === 'delivery') {
        statusLabel = 'В ПУТИ';
        statusClass = 'active';
        progressPct = hasCrate ? 50 : 25;
        progressText = hasCrate ? 'Ящик в рюкзаке → Отнести Бугру на насыпь' : 'Добраться до Ржавой насыпи';
      } else {
        statusLabel = 'В РАБОТЕ';
        statusClass = 'active';
        progressPct = Math.min(100, Math.round((currentCount / q.required) * 100));
        progressText = `Собрано трофеев: ${currentCount} из ${q.required}`;
      }
    }

    let actionBtn = '';
    if (status === 'not_started') {
      actionBtn = `<button class="contract-btn accept" id="btnAcceptChainQuest">ПРИНЯТЬ КОНТРАКТ</button>`;
    } else if (isReady) {
      actionBtn = `<button class="contract-btn finish" id="btnFinishChainQuest">СДАТЬ И ЗАБРАТЬ НАГРАДУ</button>`;
    } else {
      actionBtn = `<button class="contract-btn waiting" disabled>КОНТРАКТ В ВЫПОЛНЕНИИ</button>`;
    }

    shelf.innerHTML = `
      <div class="contract-pane">
        ${stepsHtml}

        <div class="contract-card">
          <div class="contract-card__top">
            <span class="contract-card__code">ДЕЛО №0${q.step} // КОРДОН</span>
            <span class="contract-status ${statusClass}">${statusLabel}</span>
          </div>

          <div class="contract-card__main">
            <div class="contract-card__ico">${iconChar}</div>
            <div>
              <div class="contract-card__title">${q.title}</div>
              <div class="contract-card__desc">${q.desc}</div>
            </div>
          </div>

          <div class="contract-progress">
            <div class="contract-progress__meta">
              <span>СТАТУС ЗАДАЧИ</span>
              <b>${progressText}</b>
            </div>
            <div class="contract-progress__bar">
              <div class="contract-progress__fill ${statusClass}" style="width:${progressPct}%;"></div>
            </div>
          </div>

          <div class="contract-rewards">
            <span class="cr-pill rub">+${fmt(q.rewardRub)} ₽</span>
            <span class="cr-pill tok">+${q.rewardTok} 🎫</span>
            <span class="cr-pill rep">+${q.rewardRep} ⭐</span>
            <span class="cr-pill xp">+${q.rewardXp} XP</span>
          </div>

          ${actionBtn}
        </div>
      </div>
    `;
    document.getElementById('btnAcceptChainQuest')?.addEventListener('click', () => {
      if (!state.quests) state.quests = {};
      state.quests[q.id] = 'active';

      if (q.giveItemId && typeof addItem === 'function') {
        const alreadyHasCrate = (state.backpack || []).includes(q.giveItemId);
        const alreadyHasReceipt = q.itemId && (state.backpack || []).includes(q.itemId);
        if (!alreadyHasCrate && !alreadyHasReceipt) {
          addItem(q.giveItemId);
        }
      }

      this.setDialog(q.acceptDialog || 'Хорошо, сталкер. Жду с выполнением.');
      pushMessage(`Контракт принят: ${q.title}`, 'info');
      saveState();
      this.updateContractsBadge();
      this.renderContractsTab();
    });

    document.getElementById('btnFinishChainQuest')?.addEventListener('click', () => {
      if (q.itemId) {
        let removed = 0;
        state.backpack = state.backpack.filter(id => {
          if (id === q.itemId && removed < q.required) {
            removed++;
            return false;
          }
          return true;
        });
      }

      state.quests[q.id] = 'completed';
      state.rubles += q.rewardRub;
      state.tokens += q.rewardTok;
      state.reputation += q.rewardRep;
      if (typeof addXp === 'function') addXp(q.rewardXp);

      const nextQuest = this.getCurrentChainQuest();
      if (nextQuest) {
        this.setDialog(`Отличная работа, сталкер! Вот твоя доля. Есть ещё дело: «${nextQuest.title}».`);
      } else {
        this.setDialog('Отличная работа, сталкер! Все заказы на кордоне закрыты.');
      }

      pushMessage(`Контракт выполнен! +${fmt(q.rewardRub)} ₽, +${q.rewardTok} 🎫, +${q.rewardRep} ⭐`, 'good');

      saveState();
      this.updateTokens();
      this.updateContractsBadge();
      this.renderContractsTab();
      if (typeof UI !== 'undefined') UI.updateResources();
    });
  },

  close() {
    if (document.activeElement && this.el.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    this.el.classList.add('hidden');
    this.el.setAttribute('aria-hidden', 'true');
    this.hideBackgroundOverlay();

    state.activeScreen = 'camp';
    saveState(true);
  },

  hideBackgroundOverlay() {
    document.querySelectorAll('#overlay, .overlay').forEach(el => {
      el.classList.remove('show');
      el.style.display = 'none';
    });
    document.querySelectorAll('.side-btn').forEach(b => b.classList.remove('active'));
  },

  syncWithInventory() {
    this.shopState.owned.clear();
    this.shopState.equipped.clear();

    const equippedIds = Object.values(state.equipped || {}).filter(Boolean);
    equippedIds.forEach(id => {
      this.shopState.owned.add(id);
      this.shopState.equipped.add(id);
    });

    (state.backpack || []).forEach(id => {
      const item = ITEMS[id];
      if (item && item.type !== 'consumable') {
        this.shopState.owned.add(id);
      }
    });
  },

  renderShop() {
    const shelf = document.getElementById('shop-shelf');
    if (!shelf) return;

    const items = this.shopState.filter === 'all'
      ? SHOP_ITEMS
      : SHOP_ITEMS.filter(i => i.cat === this.shopState.filter);

    shelf.innerHTML = items.map(item => {
      const isConsumable = item.cat === 'consumable';
      const owned = !isConsumable && this.shopState.owned.has(item.id);
      const equipped = !isConsumable && this.shopState.equipped.has(item.id);
      const canAfford = state.rubles >= item.price;
      let actionHtml;

      if (equipped) {
        actionHtml = `<span class="shop-card__status--equipped">✓ Надето</span>`;
      } else if (owned) {
        actionHtml = `<span class="shop-card__status--equipped">✓ В рюкзаке</span>`;
      } else {
        actionHtml = `<button class="shop-card__btn shop-card__btn--buy" data-action="buy" data-id="${item.id}" ${canAfford ? '' : 'disabled'}>Купить</button>`;
      }

      const isCroppedIcon = item.img && (item.img.includes('/icons/') || item.img.includes('icon_'));
      const zoom = item.iconZoom || 1.05;
      const pos = item.iconPos || 'center 32%';
      const scale = item.iconScale || 1.6;
      const imgStyle = isCroppedIcon
        ? `width:100%;height:100%;object-fit:contain;transform:scale(${zoom});`
        : `width:100%;height:100%;object-fit:cover;object-position:${pos};transform:scale(${scale});`;
      const visualHtml = item.img
        ? `<img src="${item.img}" alt="${item.name}" style="${imgStyle}">`
        : item.icon;

      return `<div class="shop-card">
        <div class="shop-card__top">
          <div class="shop-card__icon" style="overflow:hidden;">${visualHtml}</div>
          <div>
            <div class="shop-card__title">${item.name}</div>
            <div class="shop-card__bonus">${item.bonus}</div>
          </div>
        </div>
        <div class="shop-card__bottom">
          <div class="shop-card__price">${fmt(item.price)}</div>
          ${actionHtml}
        </div>
      </div>`;
    }).join('');
  },

  buy(item) {
    if (state.rubles < item.price) {
      this.setDialog(TRADER_LINES.noTokens[Math.floor(Math.random() * TRADER_LINES.noTokens.length)]);
      return;
    }
    state.rubles -= item.price;

    if (item.cat === 'consumable') {
      if (typeof addItem === 'function') addItem(item.id);
      pushMessage(`Куплено: ${item.name}`, 'good');
    } else {
      this.shopState.owned.add(item.id);
      if (typeof addItem === 'function') addItem(item.id);
      pushMessage(`Куплено: ${item.name} (в рюкзаке)`, 'good');
    }

    this.setDialog(TRADER_LINES.bought[Math.floor(Math.random() * TRADER_LINES.bought.length)]);
    this.updateTokens();
    this.renderShop();
    saveState();
    if (typeof UI !== 'undefined') UI.updateResources();
  },

  setDialog(text) {
    const el = document.getElementById('trader-dialog-text');
    if (!el) return;
    el.style.opacity = '0';
    setTimeout(() => {
      el.textContent = text;
      el.style.transition = 'opacity .3s';
      el.style.opacity = '1';
    }, 150);
  },

  updateTokens() {
    const el = document.getElementById('trader-tokens-value');
    if (el) el.textContent = fmt(state.rubles);
  }
};
