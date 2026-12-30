// =========================================================
// АВТОБОЙ С БОССАМИ + СОХРАНЕНИЕ И ВОССТАНОВЛЕНИЕ РЕЙДА
// =========================================================

// === 1. КОНСТАНТЫ И СОСТОЯНИЕ БОЯ ===
const RAID_DURATION_SEC = 6 * 60 * 60; // 21600 секунд = 6 часов
const RAID_SAVE_KEY = 'stalker_raid_state_v2';
const AUTO_TURN_DELAY_MS = 1700; // Плавная задержка между ударами
const GRENADE_CD_SEC = 10; // Перезарядка гранаты

const Combat = {
    raidState: null,
    raidTimers: [],

    clearRaidTimers() {
        this.raidTimers.forEach(t => {
            clearInterval(t);
            clearTimeout(t);
        });
        this.raidTimers = [];
    },

    stopBossRaid() {
        this.clearRaidTimers();
        this.raidState = null;
        localStorage.removeItem(RAID_SAVE_KEY);
        if (typeof UI !== 'undefined' && UI.setOverlayCloseLocked) {
            UI.setOverlayCloseLocked(false);
        }
    },

    addRaidTimer(t) {
        this.raidTimers.push(t);
        return t;
    },

    // === 2. СОХРАНЕНИЕ И ВОССТАНОВЛЕНИЕ РЕЙДА ===
    tryRestoreRaid(container) {
        try {
            const raw = localStorage.getItem(RAID_SAVE_KEY);
            if (!raw) return false;

            const saved = JSON.parse(raw);
            const boss = BOSSES.find(b => b.id === saved.bossId);
            if (!boss || saved.finished) {
                localStorage.removeItem(RAID_SAVE_KEY);
                return false;
            }

            this.raidState = { ...saved, boss };

            const now = Math.floor(Date.now() / 1000);
            const elapsed = now - saved.lastSaveTime;
            this.raidState.timeLeft = Math.max(0, saved.timeLeft - elapsed);

            if (this.raidState.timeLeft <= 0) {
                localStorage.removeItem(RAID_SAVE_KEY);
                return false;
            }

            this.renderMutantsScreen(container, true);
            return true;
        } catch (e) {
            console.warn('Ошибка восстановления рейда:', e);
            localStorage.removeItem(RAID_SAVE_KEY);
            return false;
        }
    },

    saveRaidState() {
        if (!this.raidState) return;
        try {
            const toSave = {
                ...this.raidState,
                boss: undefined,
                lastSaveTime: Math.floor(Date.now() / 1000)
            };
            localStorage.setItem(RAID_SAVE_KEY, JSON.stringify(toSave));
        } catch (e) {
            console.error('Ошибка сохранения рейда:', e);
        }
    },

    getMedkitCount() {
        if (!state || !Array.isArray(state.backpack)) return 0;
        return state.backpack.filter(id => id === 'medkit').length;
    },

    getThreatInfo(boss) {
        if (boss.hp <= 120) return { label: 'НИЗКАЯ УГРОЗА', cls: 'low' };
        if (boss.hp <= 800) return { label: 'ОПАСНОСТЬ', cls: 'mid' };
        return { label: 'СМЕРТЕЛЬНО', cls: 'high' };
    },

    // === 3. ЭКРАН ВЫБОРА ЦЕЛИ (ДОСЬЕ ЗОНЫ) ===
    renderMutantsList(container) {
        const activeId = state.activeBossId;
        const activeBoss = BOSSES.find(b => b.id === activeId) || BOSSES[0];
        if (!container) return;

        const threat = this.getThreatInfo(activeBoss);
        const kills = (state.bossesDefeated && state.bossesDefeated[activeBoss.id]) || 0;
        const xpGain = activeBoss.rewardXp || Math.max(25, Math.round(activeBoss.hp / 6));
        const dmg = typeof clickDamage === 'function' ? clickDamage() : 1;
        const def = typeof totalDefense === 'function' ? totalDefense() : 0;

        container.innerHTML = `
          <div class="hunt-hub">
            <div class="hunt-roster">
              <div class="hunt-roster__head">ЦЕЛИ ПЕРИМЕТРА (${BOSSES.length})</div>
              <div class="hunt-roster__list">
                ${BOSSES.map(b => {
                  const t = this.getThreatInfo(b);
                  const bKills = (state.bossesDefeated && state.bossesDefeated[b.id]) || 0;
                  const icoHtml = b.iconImg
                    ? `<img src="${b.iconImg}" alt="${b.name}"
                         style="width:100%;height:100%;object-fit:contain;border-radius:6px;"
                         onerror="this.style.display='none';this.nextElementSibling.style.display='inline';">
                       <span style="display:none;">${b.icon}</span>`
                    : b.icon;
                  return `
                    <div class="hunt-target-card ${b.id === activeId ? 'active' : ''}" data-boss-id="${b.id}">
                      <div class="hunt-target-card__ico" style="overflow:hidden;">${icoHtml}</div>
                      <div class="hunt-target-card__info">
                        <div class="hunt-target-card__name">${b.name}</div>
                        <div class="hunt-target-card__meta">HP: ${fmt(b.hp)} · Убито: ${bKills}</div>
                      </div>
                      <span class="hunt-threat-badge ${t.cls}">${t.label.split(' ')[0]}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="hunt-dossier">
              <div class="hunt-dossier__top">
                <span class="hunt-threat-badge ${threat.cls}">${threat.label}</span>
                <span class="hunt-dossier__kills">УНИЧТОЖЕНО: ${kills}</span>
              </div>

              <div class="hunt-dossier__visual">
                <img src="${activeBoss.sprite}" alt="${activeBoss.name}"
                     onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                <div class="hunt-dossier__fallback" style="display:none;">${activeBoss.icon}</div>
              </div>

              <div class="hunt-dossier__title">${activeBoss.name}</div>

              <div class="hunt-dossier__stats">
                <div class="hunt-stat">
                  <span class="hunt-stat__lbl">ЖИВУЧЕСТЬ</span>
                  <span class="hunt-stat__val danger">${fmt(activeBoss.hp)} HP</span>
                </div>
                <div class="hunt-stat">
                  <span class="hunt-stat__lbl">АТАКА ЦЕЛИ</span>
                  <span class="hunt-stat__val warn">~${activeBoss.dps} / ход</span>
                </div>
                <div class="hunt-stat">
                  <span class="hunt-stat__lbl">ВАШ УРОН / БРОНЯ</span>
                  <span class="hunt-stat__val good">${fmt(dmg)} / ${def}</span>
                </div>
              </div>

              <div class="hunt-dossier__rewards">
                <span class="rw-rub">+${fmt(activeBoss.rewardRub)} ₽</span>
                <span class="rw-tok">+${activeBoss.rewardTok} 🎫</span>
                <span class="rw-xp">+${xpGain} XP</span>
              </div>

              <button class="btn primary full hunt-start-btn" id="startBossRaidBtn">
                <span>⚔️ ВЫЙТИ НА ОХОТУ</span>
                <span class="hunt-start-sub">АВТОБОЙ</span>
              </button>
            </div>
          </div>`;

        $$('.hunt-target-card', container).forEach(el => {
            el.addEventListener('click', () => {
                state.activeBossId = el.dataset.bossId;
                saveState();
                this.renderMutantsList(container);
            });
        });

        const startBtn = $('#startBossRaidBtn', container);
        if (startBtn) startBtn.addEventListener('click', () => {
            state.bossHp[activeBoss.id] = activeBoss.hp;
            saveState();
            this.renderMutantsScreen(container);
        });
    },
    // === 4. ЭКРАН АРЕНЫ БОЯ (ТАКТИЧЕСКИЙ ТЕРМИНАЛ) ===
    renderMutantsScreen(container, isRestored = false) {
        const boss = this.raidState
            ? this.raidState.boss
            : (BOSSES.find(b => b.id === state.activeBossId) || BOSSES[0]);

        if (!this.raidState && !isRestored) {
            if (state.bossHp[boss.id] === undefined) state.bossHp[boss.id] = boss.hp;
        }

        if (!container) return;

        const maxPlayerHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
        const currentBossHp = this.raidState ? this.raidState.currentHp : (state.bossHp[boss.id] || boss.hp);
        const currentPlayerHp = this.raidState ? this.raidState.playerHP : maxPlayerHp;
        const medkits = this.getMedkitCount();
        const threat = this.getThreatInfo(boss);
        const def = typeof totalDefense === 'function' ? totalDefense() : 0;

        container.innerHTML = `
          <div class="arena-terminal">
            <div class="arena-target-hud">
              <div class="arena-target-hud__top">
                <div class="arena-target-title">
                  <span class="hunt-threat-badge ${threat.cls}">${threat.label.split(' ')[0]}</span>
                  <span>${boss.icon} ${boss.name}</span>
                </div>
                <div class="arena-timer-pill">
                  <span class="arena-rec-dot"></span>
                  <span id="raidTimerDisplay">06:00:00</span>
                </div>
              </div>
              <div class="arena-boss-hp">
                <div class="arena-boss-hp__fill" id="bossHpFill" style="width:100%;"></div>
                <div class="arena-boss-hp__text" id="bossHpText">${Math.ceil(currentBossHp)} / ${boss.hp} HP</div>
              </div>
            </div>

            <div class="raid-arena" id="raidArena" style="background-image: url('${boss.bg || 'assets/img/bg/bg_ghoul.png'}');">
              <div class="arena-vignette" id="arenaVignette"></div>
              <div class="boss-holder" id="bossHolder" style="cursor:default;">
                <img id="bossImg" src="${boss.sprite}" alt="${boss.name}" draggable="false"
                     onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"/>
                <div style="display:none;align-items:center;justify-content:center;width:200px;height:200px;background:#1b2413;border-radius:50%;font-size:70px;">${boss.icon}</div>
              </div>
            </div>

            <div class="arena-console">
              <div class="arena-player-panel">
                <div class="arena-player-head">
                  <span>🕵️ СТАЛКЕР · БРОНЯ ${def}</span>
                  <span class="arena-player-hp-val" id="playerHpText">${Math.ceil(currentPlayerHp)} / ${maxPlayerHp} HP</span>
                </div>
                <div class="arena-player-hp">
                  <div class="arena-player-hp__fill" id="playerHpFill" style="width:100%;"></div>
                </div>
                <div class="arena-actions-grid" id="actionPanel">
                  <button class="arena-act-btn grenade" id="btnGrenade" data-action="grenade">
                    <span class="act-ico">💣</span>
                    <div class="act-meta">
                      <span class="act-name">ГРАНАТА</span>
                      <span class="act-sub" id="grenadeCostLabel">Готово</span>
                    </div>
                  </button>
                  <button class="arena-act-btn heal" id="btnHeal" data-action="heal">
                    <span class="act-ico"><img src="assets/img/icons/medkit.png" alt="Аптечка" style="width:28px;height:28px;object-fit:contain;" onerror="this.replaceWith('💊')"></span>
                    <div class="act-meta">
                      <span class="act-name">АПТЕЧКА (+40)</span>
                      <span class="act-sub" id="healCountLabel">В рюкзаке: ${medkits}</span>
                    </div>
                  </button>
                </div>
              </div>

              <div class="arena-telemetry">
                <div class="arena-telemetry__head">📡 ТЕЛЕМЕТРИЯ СХВАТКИ</div>
                <div class="combat-log" id="combatLog">
                  <div class="log-entry info">Контакт с целью! Автобой запущен.</div>
                </div>
              </div>
            </div>
          </div>`;

        if (this.raidState) {
            this.updateCombatUI();
            this.startBossRaidTimers();
            if (typeof UI !== 'undefined' && UI.setOverlayCloseLocked) {
                UI.setOverlayCloseLocked(true);
            }
        } else {
            this.startBossRaid(boss);
        }

        $$('[data-action]', container).forEach(btn => {
            btn.addEventListener('click', () => this.playerSupportAction(btn.dataset.action));
        });
    },

    // === 5. ЗАПУСК И ТАЙМЕРЫ АВТОБОЯ ===
    startBossRaid(boss) {
        this.clearRaidTimers();
        localStorage.removeItem(RAID_SAVE_KEY);
        const maxHp = boss.hp;
        const maxPlayerHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
        state.bossHp[boss.id] = maxHp;

        this.raidState = {
            bossId: boss.id,
            boss,
            maxHp,
            currentHp: maxHp,
            timeLeft: RAID_DURATION_SEC,
            timeMax: RAID_DURATION_SEC,
            grenadeReadyAt: 0,
            finished: false,
            playerHP: maxPlayerHp,
            playerMaxHP: maxPlayerHp,
            isPlayerTurn: true,
            turnCount: 0,
            lastSaveTime: Math.floor(Date.now() / 1000)
        };

        this.updateCombatUI();
        this.saveRaidState();
        this.startBossRaidTimers();
        if (typeof UI !== 'undefined' && UI.setOverlayCloseLocked) {
            UI.setOverlayCloseLocked(true);
        }
    },

    startBossRaidTimers() {
        this.clearRaidTimers();

        this.addRaidTimer(setInterval(() => {
            if (!this.raidState || this.raidState.finished) return;

            this.raidState.timeLeft -= 1;
            this.raidState.lastSaveTime = Math.floor(Date.now() / 1000);

            if (this.raidState.timeLeft <= 0) {
                this.raidState.timeLeft = 0;
                this.updateCombatUI();
                this.finishBossRaid(false);
                return;
            }

            this.updateCombatUI();
            this.saveRaidState();
        }, 1000));

        this.addRaidTimer(setInterval(() => {
            if (!this.raidState || this.raidState.finished) return;
            const arena = document.getElementById('raidArena');
            if (!arena || !document.body.contains(arena)) return;

            if (this.raidState.isPlayerTurn) {
                this.autoPlayerTurn();
            } else {
                this.autoBossTurn();
            }
        }, AUTO_TURN_DELAY_MS));
    },

    updateCombatUI() {
        if (!this.raidState) return;

        const bossPct = this.raidState.maxHp > 0
            ? Math.max(0, Math.round((this.raidState.currentHp / this.raidState.maxHp) * 100))
            : 0;
        const playerPct = this.raidState.playerMaxHP > 0
            ? Math.max(0, Math.round((this.raidState.playerHP / this.raidState.playerMaxHP) * 100))
            : 0;

        const bFill = $('#bossHpFill');
        const bText = $('#bossHpText');
        const pFill = $('#playerHpFill');
        const pText = $('#playerHpText');

        if (bFill) bFill.style.width = bossPct + '%';
        if (bText) bText.textContent = `${Math.max(0, Math.ceil(this.raidState.currentHp))} / ${this.raidState.maxHp} HP`;

        if (pFill) {
            pFill.style.width = playerPct + '%';
            pFill.style.background = playerPct > 50
                ? 'linear-gradient(90deg,#4d7c0f,#84cc16)'
                : playerPct > 25
                    ? 'linear-gradient(90deg,#d97706,#fbbf24)'
                    : 'linear-gradient(90deg,#b91c1c,#ef4444)';
        }
        if (pText) pText.textContent = `${Math.max(0, Math.ceil(this.raidState.playerHP))} / ${this.raidState.playerMaxHP} HP`;

        const vignette = $('#arenaVignette');
        if (vignette) {
            vignette.classList.toggle('low-hp', playerPct <= 30 && playerPct > 0);
        }

        const h = Math.floor(this.raidState.timeLeft / 3600);
        const m = Math.floor((this.raidState.timeLeft % 3600) / 60);
        const s = this.raidState.timeLeft % 60;
        const tEl = $('#raidTimerDisplay');
        if (tEl) {
            tEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }

        const grenBtn = $('#btnGrenade');
        const grenLbl = $('#grenadeCostLabel');
        if (grenBtn && grenLbl) {
            const left = Math.max(0, Math.ceil(((this.raidState.grenadeReadyAt || 0) - Date.now()) / 1000));
            grenBtn.disabled = this.raidState.finished || left > 0;
            grenLbl.textContent = left > 0 ? `Перезарядка: ${left}с` : 'Готово к броску';
        }

        const healBtn = $('#btnHeal');
        const healLbl = $('#healCountLabel');
        if (healBtn && healLbl) {
            const medkits = this.getMedkitCount();
            healLbl.textContent = `В рюкзаке: ${medkits} шт.`;
            const fullHp = this.raidState.playerHP >= this.raidState.playerMaxHP;
            healBtn.disabled = this.raidState.finished || medkits <= 0 || fullHp;
        }
    },
    // === 6. ОБМЕН УДАРАМИ И ПОДДЕРЖКА ===
    autoPlayerTurn() {
        if (!this.raidState || this.raidState.finished) return;
        this.raidState.isPlayerTurn = false;

        const baseDmg = Math.max(1, clickDamage());
        const spread = Math.floor(Math.random() * Math.max(2, Math.round(baseDmg * 0.1)));
        const rawDmg = baseDmg + spread;

        if (typeof RaidSound !== 'undefined') {
            RaidSound.playShot(state.equipped.weapon === 'raid_rife1');
        }

        const dealt = this.applyDamageToBoss(rawDmg, { hit: true });
        if (dealt > 0) {
            this.addLog(`🔫 Выстрел: -${dealt} HP`, 'damage');
        }
        if (this.raidState && !this.raidState.finished) {
            this.saveRaidState();
        }
    },

    autoBossTurn() {
        if (!this.raidState || this.raidState.finished) return;
        this.raidState.isPlayerTurn = true;
        this.raidState.turnCount += 1;

        const baseDps = this.raidState.boss.dps || 10;
        const rawDmg = Math.floor(baseDps * (0.85 + Math.random() * 0.3));
        const def = typeof totalDefense === 'function' ? totalDefense() : 0;
        const finalDmg = Math.max(1, Math.round(rawDmg * (100 / (100 + def * 3))));

        const holder = $('#bossHolder');
        if (holder) {
            holder.classList.remove('hit-juicy', 'mutant-attacking');
            void holder.offsetWidth;
            holder.classList.add('mutant-attacking');
            setTimeout(() => holder.classList.remove('mutant-attacking'), 760);
        }

        const arena = $('#raidArena');
        if (arena) {
            const flash = document.createElement('div');
            flash.className = 'boss-hit-flash';
            arena.appendChild(flash);
            setTimeout(() => flash.remove(), 660);
        }

        this.raidState.playerHP = Math.max(0, this.raidState.playerHP - finalDmg);
        this.addLog(`🐾 ${this.raidState.boss.name} наносит -${finalDmg} HP`, 'crit');

        this.updateCombatUI();
        if (this.raidState.playerHP <= 0) {
            this.finishBossRaid(false);
        } else {
            this.saveRaidState();
        }
    },

    applyDamageToBoss(dmg, opts) {
        if (!this.raidState || this.raidState.finished) return 0;

        const isCrit = !opts?.noCrit && Math.random() < 0.15;
        const totalDmg = isCrit ? Math.floor(dmg * 1.75) : Math.floor(dmg);
        const realDmg = Math.min(totalDmg, this.raidState.currentHp);
        if (realDmg <= 0) return 0;

        this.raidState.currentHp = Math.max(0, this.raidState.currentHp - realDmg);
        state.bossHp[this.raidState.boss.id] = this.raidState.currentHp;
        this.updateCombatUI();

        if (opts && opts.hit) {
            const holder = $('#bossHolder');
            if (holder) {
                holder.classList.remove('hit-juicy');
                void holder.offsetWidth;
                holder.classList.add('hit-juicy');
                setTimeout(() => holder.classList.remove('hit-juicy'), 400);
            }

            const arena = $('#raidArena');
            const arenaRect = arena ? arena.getBoundingClientRect() : { left: 0, top: 0, width: 300, height: 300 };
            const bossRect = holder ? holder.getBoundingClientRect() : { left: arenaRect.width / 2, top: arenaRect.height / 2, width: 100 };
            const x = (bossRect.left - arenaRect.left) + bossRect.width / 2 + (Math.random() - 0.5) * 30;
            const y = (bossRect.top - arenaRect.top) + 10;
            VisualEffects.spawnDamageNumber(x, y, realDmg, isCrit || Boolean(opts.isGrenade));
        }

        if (this.raidState.currentHp <= 0) {
            this.finishBossRaid(true);
        } else {
            this.saveRaidState();
        }
        return realDmg;
    },

    // === 7. ЗАВЕРШЕНИЕ БОЯ И НАГРАДЫ ===
    finishBossRaid(win) {
        if (!this.raidState || this.raidState.finished) return;
        this.raidState.finished = true;
        this.clearRaidTimers();
        localStorage.removeItem(RAID_SAVE_KEY);

        const boss = this.raidState.boss;
        const arena = $('#raidArena');
        const holder = $('#bossHolder');

        let rewardSummary = '';
        if (win) {
            if (holder) holder.classList.add('defeated');
            if (!state.bossesDefeated) state.bossesDefeated = {};
            state.bossesDefeated[boss.id] = (state.bossesDefeated[boss.id] || 0) + 1;
            rewardSummary = this.grantBossReward(boss.id);
            state.bossHp[boss.id] = boss.hp;
        } else {
            pushMessage(this.raidState.playerHP <= 0 ? 'Вы погибли в бою!' : 'Время вышло!', 'bad');
        }

        this.updateCombatUI();
        this.raidState = null;
        if (typeof UI !== 'undefined' && UI.setOverlayCloseLocked) {
            UI.setOverlayCloseLocked(false);
        }

        if (arena) {
            arena.querySelectorAll('.raid-result').forEach(el => el.remove());
            const box = document.createElement('div');
            box.className = `raid-result ${win ? 'good' : 'bad'}`;
            box.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;width:min(350px,90%);text-align:center;padding:18px;box-shadow:0 16px 40px rgba(0,0,0,0.9);';
            box.innerHTML = `
              <div class="bold" style="color:${win ? '#a3e635' : '#fca5a5'};margin-bottom:6px;font-size:20px;letter-spacing:0.06em;">
                ${win ? '🏆 ЦЕЛЬ УНИЧТОЖЕНА' : '💀 ПОРАЖЕНИЕ'}
              </div>
              <div class="small" style="color:#e7f7c8;margin-bottom:14px;line-height:1.45;">
                ${win ? rewardSummary : 'Снаряжение не выдержало натиска мутанта'}
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                <button class="btn primary full" id="raidRepeatBtn">⚔️ Охотиться ещё раз</button>
                <button class="btn full" id="raidEndBtn">К выбору целей</button>
              </div>`;
            arena.appendChild(box);

            $('#raidRepeatBtn')?.addEventListener('click', () => {
                this.stopBossRaid();
                const body = $('#overlayBody');
                if (body) this.renderMutantsScreen(body);
            });

            $('#raidEndBtn')?.addEventListener('click', () => {
                this.stopBossRaid();
                const body = $('#overlayBody');
                const title = $('#overlayTitle');
                if (body && title) {
                    title.textContent = 'Мутанты';
                    this.renderMutantsList(body);
                }
            });
        }
        saveState();
    },
    grantBossReward(bossId) {
        const boss = BOSSES.find(b => b.id === bossId);
        if (!boss) return '';
        const xpGain = boss.rewardXp || Math.max(25, Math.round(boss.hp / 6));
        state.rubles += boss.rewardRub;
        state.tokens += boss.rewardTok;

        let dropText = '';
        if (typeof TRADER_QUEST_CHAIN !== 'undefined' && Array.isArray(TRADER_QUEST_CHAIN)) {
            const activeQuest = TRADER_QUEST_CHAIN.find(q => state.quests?.[q.id] === 'active');
            if (activeQuest && activeQuest.goalType === 'item' && activeQuest.targetBossId === boss.id) {
                if (Math.random() < (activeQuest.dropChance || 0.6)) {
                    if (typeof addItem === 'function') addItem(activeQuest.itemId);
                    const count = (state.backpack || []).filter(id => id === activeQuest.itemId).length;
                    dropText = `<br><span style="color:#fde68a;">🐕‍🦺 Трофей: Хвост пса (${count}/${activeQuest.required})</span>`;
                }
            }
        }

        const toastDrop = dropText ? ' · 🐕‍🦺 Хвост пса' : '';
        pushMessage(`${boss.name} побеждён! +${fmt(boss.rewardRub)} ₽, +${boss.rewardTok} 🎫, +${xpGain} XP${toastDrop}`, 'good');
        if (typeof addXp === 'function') addXp(xpGain);
        saveState();
        if (typeof UI !== 'undefined') UI.updateResources();

        return `<span style="color:#fde68a;">+${fmt(boss.rewardRub)} ₽</span> · <span style="color:#7dd3fc;">+${boss.rewardTok} 🎫</span> · <span style="color:#a3e635;">+${xpGain} XP</span>${dropText}`;
    },

    playerSupportAction(actionType) {
        if (!this.raidState || this.raidState.finished) return;

        if (actionType === 'grenade') {
            if (Date.now() < (this.raidState.grenadeReadyAt || 0)) {
                this.addLog('Граната ещё перезаряжается!', 'info');
                return;
            }
            this.raidState.grenadeReadyAt = Date.now() + GRENADE_CD_SEC * 1000;
            const grenDmg = 60 + playerLevel() * 15;
            if (typeof RaidSound !== 'undefined') {
                RaidSound.playExplosion();
            }
            VisualEffects.doGrenadeShake();
            const dealt = this.applyDamageToBoss(grenDmg, { hit: true, noCrit: true, isGrenade: true });
            this.addLog(`💣 Граната: взрыв нанёс ${dealt} урона!`, 'crit');
            if (this.raidState && !this.raidState.finished) {
                this.updateCombatUI();
                this.saveRaidState();
            }
            return;
        }

        if (actionType === 'heal') {
            const idx = state.backpack.indexOf('medkit');
            if (idx === -1) {
                this.addLog('В рюкзаке нет аптечек!', 'info');
                return;
            }
            if (this.raidState.playerHP >= this.raidState.playerMaxHP) {
                this.addLog('Здоровье уже полное!', 'info');
                return;
            }
            state.backpack.splice(idx, 1);
            const healAmount = 40;
            this.raidState.playerHP = Math.min(this.raidState.playerMaxHP, this.raidState.playerHP + healAmount);
            this.addLog(`💊 Аптечка: +${healAmount} HP`, 'heal');
            saveState();
            this.updateCombatUI();
            this.saveRaidState();
        }
    },
    // === 8. ЛОГ БОЯ И ВИЗУАЛЬНЫЕ ЭФФЕКТЫ ===
    addLog(message, type = 'info') {
        const log = $('#combatLog');
        if (!log) return;
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        entry.textContent = `[${time}] ${message}`;
        log.appendChild(entry);
        log.scrollTop = log.scrollHeight;
        while (log.children.length > 50) log.removeChild(log.firstChild);
    }
};

const VisualEffects = {
    spawnDamageNumber(x, y, amount, isCrit = false) {
        const el = document.createElement('div');
        el.className = `float-dmg ${isCrit ? 'crit' : ''}`;
        el.textContent = isCrit ? `КРИТ! -${amount}` : `-${amount}`;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        const arena = document.getElementById('raidArena');
        if (arena) {
            arena.appendChild(el);
            setTimeout(() => el.remove(), 1100);
        }
    },
    doGrenadeShake() {
        const arena = document.getElementById('raidArena');
        if (!arena) return;
        arena.classList.add('arena-shake');
        const flash = document.createElement('div');
        flash.className = 'grenade-flash';
        arena.appendChild(flash);
        setTimeout(() => {
            arena.classList.remove('arena-shake');
            flash.remove();
        }, 400);
    }
};
