// =========================================================
// МОДУЛЬ ЛОКАЦИИ: ПЕРЕГОН «СЫРОЙ ТУПИК» (БАЗА БАНДИТОВ)
// =========================================================

window.TUNNEL_CONFIG = {
  bg: 'assets/img/bg/bg_tunnel_base.png',
  npcs: [
    {
      id: 'guard_front',
      name: 'Гвоздь',
      role: 'Старший дозора',
      x: 28.0,
      y: 41.0,
      w: 11.5,
      h: 35.5,
      poly: '34% 2%, 56% 2%, 68% 12%, 76% 28%, 88% 46%, 82% 58%, 74% 96%, 54% 96%, 48% 68%, 38% 96%, 18% 96%, 22% 56%, 14% 38%, 24% 16%',
      greeting: 'Ствол опусти, бродяга. Раз уж пацаны с насыпи тебя пропустили — проходи к костру, но без резких движений.'
    },
    {
      id: 'guard_back',
      name: 'Рыжий',
      role: 'Патрульный перегона',
      x: 38.0,
      y: 41.5,
      w: 8.5,
      h: 29.0,
      poly: '32% 4%, 64% 4%, 78% 22%, 88% 48%, 76% 96%, 54% 96%, 48% 68%, 40% 96%, 20% 96%, 18% 46%, 24% 20%',
      greeting: 'В глубине сырого тоннеля по ночам твари скребутся. Скоро соберём отряд на зачистку — заглядывай, если захочешь подзаработать.'
    },
    {
      id: 'merchant',
      name: 'Барыга «Крот»',
      role: 'Подпольный торговец',
      x: 59.0,
      y: 40.5,
      w: 14.5,
      h: 34.0,
      poly: '38% 4%, 58% 4%, 68% 20%, 88% 42%, 94% 96%, 8% 96%, 10% 48%, 28% 26%',
      greeting: 'Подходи ближе к прилавку, сталкер. У нас тут не бункер на кордоне — без лишних вопросов и наценок. Глянь товар или скинь трофеи!'
    },
    {
      id: 'coordinator',
      name: 'Шпала',
      role: 'Координатор банды',
      x: 72.5,
      y: 39.5,
      w: 10.5,
      h: 36.5,
      poly: '34% 2%, 58% 2%, 72% 16%, 84% 38%, 80% 96%, 22% 96%, 16% 52%, 22% 18%',
      greeting: 'Здорово, бродяга. Я тут списки по перегону свожу — скоро подкину тебе пару стоящих контрактов от нашей братвы.'
    }
  ]
};

window.TunnelScene = {
  isOpen: false,
  activeNpc: null,
  krotTab: 'buy',

  open() {
    if (typeof UI !== 'undefined') UI.closeOverlay();
    if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) {
      OutpostScene.close();
    }

    const scene = document.getElementById('sceneWrap');
    if (!scene) return;

    state.currentLocationId = 'metro_tunnel';
    state.activeScreen = 'tunnel';
    saveState(true);

    this.isOpen = true;
    this.activeNpc = null;
    scene.classList.add('is-tunnel');
    scene.style.backgroundImage = `url("${TUNNEL_CONFIG.bg}")`;

    let layer = document.getElementById('tunnelActorsLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'tunnelActorsLayer';
      layer.className = 'outpost-actors-layer';
      scene.appendChild(layer);
    }

    layer.classList.remove('hidden');
    if (typeof UI !== 'undefined') UI.bindSideNav();
    this.render(layer);
  },

  close() {
    this.isOpen = false;
    this.activeNpc = null;

    state.currentLocationId = 'camp';
    state.activeScreen = 'camp';
    saveState(true);

    const scene = document.getElementById('sceneWrap');
    if (scene) {
      scene.classList.remove('is-tunnel');
      scene.style.backgroundImage = '';
    }

    const layer = document.getElementById('tunnelActorsLayer');
    if (layer) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
    }

    if (typeof UI !== 'undefined') UI.bindSideNav();
  },

  render(container) {
    if (!container) return;

    container.innerHTML = `
      <div class="outpost-bottom-bar">
        <div class="outpost-bottom-bar__info">
          <span class="outpost-bar-title">🚇 ПЕРЕГОН «СЫРОЙ ТУПИК»</span>
          <span class="outpost-bar-badge open">⛺ БАЗА БАНДИТОВ</span>
          <span class="outpost-bar-hint">Кликни на обитателя базы, чтобы поговорить или заглянуть на чёрный рынок</span>
        </div>
        <div class="outpost-bottom-bar__btns">
          <button class="btn sm" id="tunnelBackMapBtn">🗺️ Карта</button>
          <button class="btn sm primary" id="tunnelBackCampBtn">🔥 В лагерь</button>
        </div>
      </div>

      ${TUNNEL_CONFIG.npcs.map(npc => `
        <div
          class="outpost-actor-wrap"
          style="left:${npc.x}%; top:${npc.y}%; width:${npc.w}%; height:${npc.h}%;"
        >
          <button
            class="outpost-hitbox"
            data-tunnel-npc="${npc.id}"
            style="clip-path: polygon(${npc.poly});"
            title="Поговорить: ${npc.name}"
          ></button>
          <div class="outpost-hitbox__tag">
            <span>${npc.id === 'merchant' ? '🛒' : '💬'}</span>
            <span>${npc.name}</span>
          </div>
        </div>
      `).join('')}

      <div class="outpost-dialog hidden" id="tunnelDialog">
        <div class="outpost-dialog__head">
          <div>
            <span class="outpost-dialog__name" id="tunnelDlgName">Барыга «Крот»</span>
            <span class="outpost-dialog__role" id="tunnelDlgRole">Подпольный торговец</span>
          </div>
          <button class="outpost-dialog__close" id="tunnelDlgClose">✕</button>
        </div>

        <div class="outpost-dialog__text" id="tunnelDlgText"></div>
        <div id="tunnelDlgDynamic" style="margin-bottom:10px;"></div>
        <div class="outpost-dialog__actions" id="tunnelDlgActions"></div>
      </div>
    `;

    this.bindEvents(container);
  },

  bindEvents(container) {
    $('#tunnelBackMapBtn', container)?.addEventListener('click', () => {
      this.close();
      if (typeof UI !== 'undefined') UI.handleNav('map');
    });

    $('#tunnelBackCampBtn', container)?.addEventListener('click', () => {
      this.close();
      pushMessage('Вы вернулись на привал «Огонёк»', 'info');
    });

    $$('[data-tunnel-npc]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        const npc = TUNNEL_CONFIG.npcs.find(n => n.id === btn.dataset.tunnelNpc);
        if (npc) this.openDialog(container, npc);
      });
    });

    $('#tunnelDlgClose', container)?.addEventListener('click', () => {
      this.closeDialog(container);
    });
  },
  openDialog(container, npc) {
    this.activeNpc = npc;
    const dlg = $('#tunnelDialog', container);
    const nameEl = $('#tunnelDlgName', container);
    const roleEl = $('#tunnelDlgRole', container);
    const textEl = $('#tunnelDlgText', container);
    const dynEl = $('#tunnelDlgDynamic', container);
    const actionsEl = $('#tunnelDlgActions', container);

    if (!dlg || !nameEl || !textEl || !actionsEl || !dynEl) return;

    nameEl.textContent = npc.name;
    if (roleEl) roleEl.textContent = npc.role;
    textEl.textContent = npc.greeting;
    dynEl.innerHTML = '';

    if (npc.id === 'merchant') {
      this.renderKrotMarket(container, dynEl, actionsEl, textEl);
    } else {
      actionsEl.innerHTML = `<button class="btn sm" id="tunnelLeaveDlgBtn">Бывай</button>`;
      $('#tunnelLeaveDlgBtn', container)?.addEventListener('click', () => this.closeDialog(container));
    }

    dlg.classList.remove('hidden');
  },

  // =========================================================
  // МЕНЮ ТОРГОВЛИ ПОДПОЛЬНОГО БАРЫГИ «КРОТА»
  // =========================================================
  renderKrotMarket(container, dynEl, actionsEl, textEl) {
    const shopList = typeof KROT_SHOP_ITEMS !== 'undefined' ? KROT_SHOP_ITEMS : [];
    const ownedSet = new Set([
      ...Object.values(state.equipped || {}).filter(Boolean),
      ...(state.backpack || []).filter(id => ITEMS[id] && ITEMS[id].type !== 'consumable')
    ]);

    let bodyHtml = '';
    if (this.krotTab === 'buy') {
      bodyHtml = `
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:7px; max-height:210px; overflow-y:auto; padding-right:2px;">
          ${shopList.map(item => {
            const isConsumable = item.cat === 'consumable';
            const owned = !isConsumable && ownedSet.has(item.id);
            const canAfford = (state.rubles || 0) >= item.price;
            const iconHtml = item.img
              ? `<img src="${item.img}" alt="${item.name}" style="width:22px; height:22px; object-fit:contain; vertical-align:middle; margin-right:5px;" onerror="this.replaceWith('${item.icon}')">`
              : `${item.icon} `;
            return `
              <div style="background:rgba(16,20,12,0.92); border:1px solid rgba(201,166,107,0.4); border-radius:7px; padding:7px 9px; display:flex; flex-direction:column; gap:5px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <span style="font-size:12.5px; font-weight:700; color:#ffd98a; display:flex; align-items:center;">${iconHtml}${item.name}</span>
                  <span style="font-size:11px; color:#a3e635;">${item.bonus}</span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; border-top:1px dashed rgba(201,166,107,0.25); padding-top:4px;">
                  <span style="font-size:12px; font-weight:700; color:#fde68a;">${fmt(item.price)} ₽</span>
                  ${owned
                    ? `<span style="font-size:10.5px; color:#84cc16; font-weight:700;">✓ В наличии</span>`
                    : `<button class="btn sm primary" data-krot-buy="${item.id}" ${canAfford ? '' : 'disabled'}>Купить</button>`
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const counts = {};
      (state.backpack || []).forEach(id => {
        const it = ITEMS[id];
        if (it && (it.type === 'trophy' || it.type === 'artifact') && (it.sellPrice || 0) > 0) {
          counts[id] = (counts[id] || 0) + 1;
        }
      });
      const sellIds = Object.keys(counts);

      if (sellIds.length === 0) {
        bodyHtml = `<div style="padding:14px; text-align:center; color:var(--muted2); font-size:12px; background:rgba(8,10,6,0.7); border-radius:7px;">В рюкзаке нет трофеев на продажу.</div>`;
      } else {
        bodyHtml = `
          <div style="display:flex; flex-direction:column; gap:6px; max-height:210px; overflow-y:auto;">
            ${sellIds.map(id => {
              const it = ITEMS[id];
              const qty = counts[id];
              const iconHtml = it.img
                ? `<img src="${it.img}" alt="${it.name}" style="width:20px; height:20px; object-fit:contain; vertical-align:middle; margin-right:5px;" onerror="this.replaceWith('${it.icon}')">`
                : `${it.icon} `;
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 10px; background:rgba(16,20,12,0.92); border:1px solid rgba(201,166,107,0.35); border-radius:7px;">
                  <span style="font-size:12.5px; color:#e7f7c8; font-weight:700; display:flex; align-items:center;">${iconHtml}${it.name} <span style="color:#fde68a; margin-left:4px;">(×${qty})</span></span>
                  <button class="btn sm amber" data-krot-sell="${id}">Продать 1 шт. (+${fmt(it.sellPrice)} ₽)</button>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    }

    dynEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
        <div style="display:flex; gap:6px;">
          <button class="btn sm ${this.krotTab === 'buy' ? 'primary' : ''}" id="krotTabBuy">🛒 Товар Крота</button>
          <button class="btn sm ${this.krotTab === 'sell' ? 'primary' : ''}" id="krotTabSell">💰 Скупка трофеев</button>
        </div>
        <span style="font-size:12px; font-weight:700; color:#fde68a;">Баланс: ${fmt(state.rubles)} ₽</span>
      </div>
      ${bodyHtml}
    `;

    actionsEl.innerHTML = `<button class="btn sm" id="tunnelLeaveDlgBtn">Закрыть прилавок</button>`;

    $('#krotTabBuy', container)?.addEventListener('click', () => {
      this.krotTab = 'buy';
      this.renderKrotMarket(container, dynEl, actionsEl, textEl);
    });

    $('#krotTabSell', container)?.addEventListener('click', () => {
      this.krotTab = 'sell';
      this.renderKrotMarket(container, dynEl, actionsEl, textEl);
    });

    $$('[data-krot-buy]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        const item = shopList.find(i => i.id === btn.dataset.krotBuy);
        if (!item || (state.rubles || 0) < item.price) return;

        state.rubles -= item.price;
        if (typeof addItem === 'function') addItem(item.id);
        saveState(true);
        if (typeof UI !== 'undefined') UI.updateResources();

        textEl.textContent = `Держи, ${item.name} — вещь проверенная, в тоннеле не подведёт.`;
        pushMessage(`Куплено у Крота: ${item.name} (-${fmt(item.price)} ₽)`, 'good');
        this.renderKrotMarket(container, dynEl, actionsEl, textEl);
      });
    });

    $$('[data-krot-sell]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.krotSell;
        const idx = (state.backpack || []).indexOf(id);
        const it = ITEMS[id];
        if (idx === -1 || !it) return;

        state.backpack.splice(idx, 1);
        state.rubles += it.sellPrice;
        saveState(true);
        if (typeof UI !== 'undefined') UI.updateResources();

        textEl.textContent = `Годится, забираю ${it.name}. Вот твои ${fmt(it.sellPrice)} ₽.`;
        pushMessage(`Продано: ${it.name} (+${fmt(it.sellPrice)} ₽)`, 'good');
        this.renderKrotMarket(container, dynEl, actionsEl, textEl);
      });
    });

    $('#tunnelLeaveDlgBtn', container)?.addEventListener('click', () => this.closeDialog(container));
  },

  closeDialog(container) {
    this.activeNpc = null;
    const dlg = $('#tunnelDialog', container);
    if (dlg) dlg.classList.add('hidden');
  }
};
