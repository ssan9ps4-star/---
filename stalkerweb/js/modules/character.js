// =========================================================
// МОДАЛКА ПЕРСОНАЖА И РЮКЗАКА (ЕДИНЫЙ ТЕРМИНАЛ С ПРИМЕРКОЙ)
// =========================================================

const CharacterModal = {
    el: null,
    activeSlot: null,
    selectedItemId: null,
    hoverItemId: null,
    bagFilter: 'all',

    init() {
        this.el = document.getElementById('char-modal') || document.querySelector('.char-modal');
        if (!this.el) return;

        const closeBtn = this.el.querySelector('#char-modal-close, .overlay-close, .char-btn-close');
        if (closeBtn) closeBtn.addEventListener('click', () => this.close());
        
        const backdrop = this.el.querySelector('.char-modal__backdrop, .overlay-backdrop');
        if (backdrop) backdrop.addEventListener('click', () => this.close());

        $$('.char-btn-circle, .btn-close', this.el).forEach(btn => {
            btn.addEventListener('click', () => this.close());
        });

        // Горячие клавиши I / B (в т.ч. Ш / И в русской раскладке) и Escape
        document.addEventListener('keydown', (e) => {
            if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
            const code = e.code;
            if (code === 'KeyI' || code === 'KeyB') {
                if (this.el && !this.el.classList.contains('hidden')) {
                    this.close();
                } else {
                    this.open();
                }
            } else if (code === 'Escape' && this.el && !this.el.classList.contains('hidden')) {
                this.close();
            }
        });
    },

    open() {
        if (typeof GameGuards !== 'undefined' && !GameGuards.canOpenModal()) return;
        if (!this.el) return;

        state.activeScreen = 'char';
        saveState(true);

        this.el.classList.remove('hidden');
        this.el.style.display = 'flex';
        this.el.setAttribute('aria-hidden', 'false');
        this.el.removeAttribute('inert');
        this.activeSlot = null;
        this.hoverItemId = null;

        // Автовыбор первого предмета из рюкзака или экипировки для осмотра
        if (!this.selectedItemId || (!state.backpack.includes(this.selectedItemId) && !Object.values(state.equipped).includes(this.selectedItemId))) {
            this.selectedItemId = state.backpack[0] || Object.values(state.equipped).find(Boolean) || null;
        }
        
        const lvlBadge = $('#charModalLvl');
        if (lvlBadge) lvlBadge.textContent = `Ур. ${playerLevel()}`;
        
        this.render();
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
        this.activeSlot = null;
        this.hoverItemId = null;

        if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) {
            state.activeScreen = 'outpost';
        } else if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) {
            state.activeScreen = 'tunnel';
        } else {
            state.activeScreen = 'camp';
        }
        saveState(true);
    },

    getActivePreviewId() {
        const candidateId = this.hoverItemId || this.selectedItemId;
        if (!candidateId || typeof ITEMS === 'undefined') return null;
        const item = ITEMS[candidateId];
        if (!item || (item.type !== 'weapon' && item.type !== 'armor')) return null;
        if (state.equipped[item.slot] === candidateId) return null;
        return candidateId;
    },

    setHoverPreview(itemId) {
        if (this.hoverItemId === itemId) return;
        this.hoverItemId = itemId;
        this.updateDollAndStatsOnly();
    },

    updateDollAndStatsOnly() {
        if (!this.el) return;
        const previewId = this.getActivePreviewId();
        const previewItem = previewId ? ITEMS[previewId] : null;

        const previewBadge = $('#charPreviewBadge');
        if (previewBadge) {
            previewBadge.classList.toggle('hidden', !previewItem);
            if (previewItem) previewBadge.textContent = `👁️ ПРИМЕРКА: ${previewItem.name.toUpperCase()}`;
        }

        // 1. Обновляем слои бумажной куклы с учётом примерки
        const dollWrap = this.el.querySelector('.char-sprite-wrap');
        if (dollWrap && typeof renderPaperDoll === 'function') {
            renderPaperDoll(dollWrap, previewId);
        }

        // 2. Рендер всех 4 слотов вокруг манекена
        ['head', 'chest', 'legs', 'weapon'].forEach(slotId => {
            const slotEl = this.el.querySelector(`[data-slot="${slotId}"]`);
            if (!slotEl) return;

            const isPreviewSlot = previewItem && previewItem.slot === slotId;
            const displayId = isPreviewSlot ? previewId : state.equipped[slotId];
            const item = displayId ? ITEMS[displayId] : null;
            
            slotEl.innerHTML = '';
            slotEl.classList.remove('active', 'is-preview-slot');
            
            if (this.activeSlot === slotId) slotEl.classList.add('active');
            if (isPreviewSlot) slotEl.classList.add('is-preview-slot');

            if (item) {
                const wrap = document.createElement('div');
                wrap.className = 'zone-item';
                wrap.style.cssText = 'width:100%;height:100%;overflow:hidden;border-radius:9px;';
                wrap.innerHTML = this.renderItemVisual(item, slotId, true);
                slotEl.appendChild(wrap);
                
                const lbl = document.createElement('span');
                lbl.className = 'zone-label';
                lbl.textContent = item.name;
                slotEl.appendChild(lbl);
            } else {
                slotEl.innerHTML = `<span class="zone-empty">?</span><span class="zone-label">${this.getSlotName(slotId)}</span>`;
            }

            slotEl.style.cursor = 'pointer';
            slotEl.onclick = () => this.selectSlot(slotId);
        });

        // 3. Полоска максимального здоровья и мини-статы (с подсветкой прироста при примерке)
        const hpWrap = this.el.querySelector('#charHpBarWrap');
        if (hpWrap) {
            const maxHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
            hpWrap.innerHTML = `
                <div class="char-hp-bar">
                    <div class="char-hp-bar__fill" style="width: 100%;"></div>
                    <div class="char-hp-bar__text">❤️ ЗДОРОВЬЕ: ${fmt(maxHp)} / ${fmt(maxHp)} HP</div>
                </div>
            `;
        }

        const statsWrap = this.el.querySelector('.char-stats-mini, .stats-panel');
        if (statsWrap) {
            const baseDmg = typeof clickDamage === 'function' ? clickDamage() : 0;
            const baseDef = typeof totalDefense === 'function' ? totalDefense() : 0;

            let nextDmg = baseDmg;
            let nextDef = baseDef;

            if (previewItem) {
                const curSlotItem = state.equipped[previewItem.slot] ? ITEMS[state.equipped[previewItem.slot]] : null;
                if (previewItem.slot === 'weapon') {
                    nextDmg = baseDmg - (curSlotItem?.dmg || 0) + (previewItem.dmg || 0);
                } else {
                    nextDef = baseDef - (curSlotItem?.def || 0) + (previewItem.def || 0);
                }
            }

            const dmgHtml = nextDmg !== baseDmg
                ? `${baseDmg} <span class="stat-diff ${nextDmg > baseDmg ? 'up' : 'down'}">→ ${nextDmg}</span>`
                : `${baseDmg}`;

            const defHtml = nextDef !== baseDef
                ? `${baseDef} <span class="stat-diff ${nextDef > baseDef ? 'up' : 'down'}">→ ${nextDef}</span>`
                : `${baseDef}`;

            statsWrap.innerHTML = `
                <div class="stat"><span class="stat-val">${dmgHtml}</span><span class="stat-lbl">Урон</span></div>
                <div class="stat"><span class="stat-val">${defHtml}</span><span class="stat-lbl">Защита</span></div>
                <div class="stat"><span class="stat-val">${playerLevel()}</span><span class="stat-lbl">Уровень</span></div>
            `;
        }
    },

    renderItemVisual(item, slotId, isSlotZone = false) {
        if (item && item.img) {
            const size = '100%';
            const isCroppedIcon = item.img.includes('/icons/') || item.img.includes('icon_');
            const zoom = item.iconZoom || 1.05;
            const pos = item.iconPos || 'center 32%';
            const scale = item.iconScale || 1.8;
            const style = isCroppedIcon
                ? `width:${size};height:${size};object-fit:contain;transform:scale(${zoom});border-radius:6px;pointer-events:none;`
                : `width:${size};height:${size};object-fit:cover;object-position:${pos};transform:scale(${scale});border-radius:6px;pointer-events:none;`;
            return `<img src="${item.img}" alt="${item.name}" style="${style}">`;
        }
        return item ? (item.icon || this.getDefaultIcon(slotId)) : this.getDefaultIcon(slotId);
    },

    render() {
        if (!this.el) return;
        this.updateDollAndStatsOnly();
        this.renderCenterBag();
        this.renderRightPanel();
    },
    // =========================================================
    // ЦЕНТРАЛЬНАЯ КОЛОНКА: СЕТКА РЮКЗАКА СО СТЕКАМИ И ФИЛЬТРАМИ
    // =========================================================

    renderCenterBag() {
        const centerCol = this.el.querySelector('.char-col-center');
        if (!centerCol) return;

        const counts = {};
        (state.backpack || []).forEach(id => {
            if (ITEMS[id]) counts[id] = (counts[id] || 0) + 1;
        });

        const allUniqueIds = Object.keys(counts);
        const filteredIds = allUniqueIds.filter(id => {
            const item = ITEMS[id];
            if (!item) return false;
            if (this.activeSlot) return item.slot === this.activeSlot;
            if (this.bagFilter === 'all') return true;
            if (this.bagFilter === 'trophy') return item.type === 'trophy' || item.type === 'artifact';
            return item.type === this.bagFilter;
        });

        const filters = [
            { id: 'all',        label: 'Всё' },
            { id: 'weapon',     label: 'Оружие' },
            { id: 'armor',      label: 'Броня' },
            { id: 'consumable', label: 'Расходники' },
            { id: 'trophy',     label: 'Трофеи' }
        ];

        const slotBanner = this.activeSlot ? `
            <div class="char-slot-filter-bar">
                <span>Фильтр слота: <b>${this.getSlotName(this.activeSlot)}</b></span>
                <button class="btn sm" id="charClearSlotFilterBtn">Показать всё</button>
            </div>
        ` : '';

        centerCol.innerHTML = `
            <div class="char-bag-top">
                <div class="char-bag-filters">
                    ${filters.map(f => `
                        <button class="bag-filter-btn ${!this.activeSlot && this.bagFilter === f.id ? 'active' : ''}" data-cbag-filter="${f.id}">
                            ${f.label}
                        </button>
                    `).join('')}
                </div>
                <span class="char-bag-count">🎒 ${(state.backpack || []).length} шт.</span>
            </div>
            ${slotBanner}
            <div class="char-bag-grid-wrap">
                ${filteredIds.length === 0 ? `
                    <div class="bag-empty">
                        ${this.activeSlot ? 'В рюкзаке нет снаряжения для этого слота' : 'В этой категории пусто'}
                    </div>
                ` : `
                    <div class="char-bag-grid">
                        ${filteredIds.map(id => {
                            const item = ITEMS[id];
                            const qty = counts[id];
                            const isSelected = this.selectedItemId === id;
                            const isEquip = item.type === 'weapon' || item.type === 'armor';
                            return `
                                <div class="bag-slot ${isSelected ? 'active' : ''}" data-cbag-id="${id}" title="${item.name}${isEquip ? ' (наведите для примерки)' : ''}">
                                    <span class="bag-slot__tag tag-${item.type}">${this.getShortType(item.type)}</span>
                                    ${this.renderItemVisual(item, item.slot)}
                                    ${qty > 1 ? `<span class="bag-slot__qty">x${qty}</span>` : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>
        `;

        $$('[data-cbag-filter]', centerCol).forEach(btn => {
            btn.addEventListener('click', () => {
                this.activeSlot = null;
                this.bagFilter = btn.dataset.cbagFilter;
                this.render();
            });
        });

        $('#charClearSlotFilterBtn', centerCol)?.addEventListener('click', () => {
            this.activeSlot = null;
            this.render();
        });

        $$('[data-cbag-id]', centerCol).forEach(slotEl => {
            const id = slotEl.dataset.cbagId;
            slotEl.addEventListener('mouseenter', () => this.setHoverPreview(id));
            slotEl.addEventListener('mouseleave', () => this.setHoverPreview(null));
            slotEl.addEventListener('click', () => {
                this.selectedItemId = id;
                this.render();
            });
            slotEl.addEventListener('dblclick', () => {
                const item = ITEMS[id];
                if (item && (item.type === 'weapon' || item.type === 'armor')) {
                    equipItem(id);
                    this.hoverItemId = null;
                    this.selectedItemId = id;
                    this.render();
                }
            });
        });
    },

    // =========================================================
    // ПРАВАЯ КОЛОНКА: ОСМОТР ВЫБРАННОГО ПРЕДМЕТА И ДЕЙСТВИЯ
    // =========================================================

    renderRightPanel() {
        const rightCol = this.el.querySelector('.char-col-right');
        if (!rightCol) return;

        const id = this.selectedItemId;
        const item = (id && typeof ITEMS !== 'undefined') ? ITEMS[id] : null;

        if (!item) {
            rightCol.innerHTML = `
                <div class="char-right-empty">
                    <div class="char-right-empty__text">
                        <span class="hint-icon">🎒</span>
                        Наведите на вещь в рюкзаке для примерки или нажмите, чтобы осмотреть.
                    </div>
                </div>`;
            return;
        }

        const isEquipped = Object.values(state.equipped || {}).includes(id);
        const inBagCount = (state.backpack || []).filter(x => x === id).length;
        const isEquippable = item.type === 'weapon' || item.type === 'armor';
        const isConsumable = item.type === 'consumable' || item.slot === 'consumable';
        const isQuestProtected = ['provision_crate', 'bugor_receipt', 'dog_tail'].includes(id);

        let statsText = this.getItemBonusText(item);
        if (item.heal) statsText = `+${item.heal} HP в бою`;
        else if ((item.type === 'trophy' || item.type === 'artifact') && item.sellPrice > 0) {
            statsText = `Цена скупки: ${fmt(item.sellPrice)} ₽`;
        } else if (isQuestProtected) {
            statsText = 'Квестовый предмет';
        }

        let actionsHtml = '';
        if (isEquipped) {
            actionsHtml += `<button class="btn danger full" id="charActUnequip">Снять с себя</button>`;
        }
        if (inBagCount > 0 && isEquippable) {
            actionsHtml += `<button class="btn primary full" id="charActEquip">${state.equipped[item.slot] ? 'Заменить экипировку' : 'Надеть'}</button>`;
        }
        if (inBagCount > 0 && isConsumable) {
            actionsHtml += `<button class="btn full" disabled title="Доступно на панели боя с мутантами">⚔️ Применяется в бою</button>`;
        }
        if (inBagCount > 0 && !isQuestProtected) {
            actionsHtml += `<button class="btn sm danger full" id="charActDrop">Выбросить 1 шт.</button>`;
        }

        rightCol.innerHTML = `
            <div class="char-right-header">
                <div class="char-right-title">ОСМОТР ПРЕДМЕТА</div>
                ${isEquipped ? `<span class="lvl-badge" style="color:#a3e635;border-color:#65a30d;">НАДЕТО</span>` : ''}
            </div>
            <div class="bag-inspect" style="width:100%;flex:1;padding:14px;">
                <div>
                    <div class="bag-inspect__preview" style="width:108px;height:108px;margin-top:0;">
                        ${this.renderItemVisual(item, item.slot)}
                    </div>
                    <div class="bag-inspect__name" style="margin-top:10px;font-size:16px;">${item.name}</div>
                    <div class="bag-inspect__type">${this.getTypeLabel(item.type)}${inBagCount > 0 ? ` · В рюкзаке: ${inBagCount}` : ''}</div>
                </div>

                <div class="bag-inspect__stats">${statsText}</div>

                <div class="bag-inspect__actions">
                    ${actionsHtml}
                </div>
            </div>
        `;

        $('#charActEquip', rightCol)?.addEventListener('click', () => {
            equipItem(id);
            this.hoverItemId = null;
            this.render();
        });

        $('#charActUnequip', rightCol)?.addEventListener('click', () => {
            unequipItem(item.slot);
            this.hoverItemId = null;
            this.selectedItemId = null;
            this.render();
        });

        $('#charActDrop', rightCol)?.addEventListener('click', () => {
            const idx = state.backpack.indexOf(id);
            if (idx > -1) {
                state.backpack.splice(idx, 1);
                pushMessage(`Выброшено: ${item.name}`, 'info');
                saveState();
                if (!state.backpack.includes(id) && !Object.values(state.equipped).includes(id)) {
                    this.selectedItemId = state.backpack[0] || null;
                }
                this.render();
            }
        });
    },

    selectSlot(slotId) {
        this.activeSlot = (this.activeSlot === slotId) ? null : slotId;
        const eqId = state.equipped[slotId];
        if (eqId) this.selectedItemId = eqId;
        this.render();
    },

    clearSelection() {
        this.activeSlot = null;
        this.render();
    },

    getShortType(type) {
        const map = { weapon: 'ОРЖ', armor: 'БРН', consumable: 'МЕД', trophy: 'ТРФ', artifact: 'АРТ' };
        return map[type] || 'ПРД';
    },

    getTypeLabel(type) {
        const map = { weapon: 'Оружие', armor: 'Снаряжение / Броня', consumable: 'Расходник', trophy: 'Трофей', artifact: 'Артефакт' };
        return map[type] || 'Предмет';
    },

    getSlotName(id) {
        const names = {
            head: 'ГОЛОВА',
            chest: 'ГРУДЬ',
            legs: 'НОГИ',
            weapon: 'ОРУЖИЕ'
        };
return names[id] || id.toUpperCase();
},
getDefaultIcon(slotId) {
const icons = {
head: '🧢',
chest: '🧥',
legs: '👖',
weapon: '🔫'
};
return icons[slotId] || '📦';
},
    getItemBonusText(item) {
        const parts = [];
        if (item.dmg) parts.push(`+${item.dmg} Урон`);
        if (item.def) parts.push(`+${item.def} Защита`);
        if (item.luck) parts.push(`+${Math.round(item.luck * 100)}% Удача`);
        return parts.join(' · ') || 'Без боевых бонусов';
    }
};
