// =========================================================
// МОДУЛЬ ТЯЖЁЛЫХ РЕЙДОВЫХ БОССОВ (Дуэльный кооператив, с 25 ур.)
// =========================================================

const HEAVY_RAID_DURATION = 6 * 60 * 60;
const HEAVY_RAID_SAVE_KEY = 'stalker_heavy_raid_v1';
const HEAVY_TURN_DELAY_MS = 1700;
const HEAVY_GRENADE_CD = 12;
const HEAVY_STIM_CD = 15;
const HEAVY_DEATH_COOLDOWN_SEC = 30;

const RaidBossMode = {
  activeRaid: null,
  pendingVictory: null,
  selectedBossId: null,
  squadStats: {},
  timers: [],

  clearTimers() {
    this.timers.forEach(t => { clearInterval(t); clearTimeout(t); });
    this.timers = [];
  },

  addTimer(t) {
    this.timers.push(t);
    return t;
  },

  render(container) {
    if (!container) return;
    if (this.pendingVictory) {
      this.renderVictorySummary(container);
      return;
    }
    if (this.tryRestore() && this.activeRaid.inArena) {
      this.renderArena(container);
      return;
    }
    this.renderLobby(container);
  },

  buildVictoryHtml(v, btnId = 'hrClaimVictoryBtn') {
    const squad = Array.isArray(v.squadReport) && v.squadReport.length > 0
      ? v.squadReport
      : [{ uid: 'me', name: state.nickname || 'Ворон', dmg: v.bossMaxHp || 25000, pct: 100, isMe: true, isMvp: true }];

    const squadHtml = squad.map((f, idx) => `
      <div class="hr-vic-row ${f.isMvp ? 'is-mvp' : (f.isMe ? 'is-me' : '')}">
        <div class="hr-vic-row__top">
          <span style="color:${f.isMvp ? '#fde68a' : (f.isMe ? '#bef264' : '#bae6fd')};">
            ${idx + 1}. ${f.isMvp ? '👑 ' : (f.isMe ? '⚔️ ' : '🤝 ')}${f.name}${f.isMe ? ' (вы)' : ''}
            ${f.isMvp ? '<span class="hr-vic-mvp-badge">MVP +15% ₽</span>' : ''}
          </span>
          <span style="color:#e7f7c8;">${fmt(f.dmg)} ур. (${f.pct}%)</span>
        </div>
        <div class="hr-vic-bar">
          <div class="hr-vic-bar__fill" style="width:${Math.max(4, f.pct)}%;"></div>
        </div>
      </div>
    `).join('');

    const typeLabels = {
      weapon: 'Оружие',
      armor: 'Снаряжение / Броня',
      trophy: 'Редкий трофей',
      artifact: 'Артефакт',
      consumable: 'Расходник'
    };

    const lootHtml = (v.droppedItems && v.droppedItems.length > 0)
      ? `<div class="hr-vic-loot">
          <div class="hr-vic-section-lbl" style="color:#fde68a; margin-bottom:8px; text-align:center;">🎁 Полученная добыча (отправлено в рюкзак):</div>
          <div class="hr-vic-loot-grid">
            ${v.droppedItems.map(it => {
              const isEquip = it.type === 'weapon' || it.type === 'armor';
              const catName = typeLabels[it.type] || 'Редкая добыча';

              let visualHtml = `<span class="hr-vic-loot-card__emoji">${it.icon || '📦'}</span>`;
              if (it.img) {
                const isCropped = it.img.includes('/icons/') || it.img.includes('icon_');
                const zoom = it.iconZoom || 1.05;
                const pos = it.iconPos || 'center 32%';
                const scale = it.iconScale || 1.6;
                const imgStyle = isCropped
                  ? `transform:scale(${zoom});object-fit:contain;`
                  : `object-position:${pos};transform:scale(${scale});object-fit:cover;`;
                visualHtml = `<img src="${it.img}" alt="${it.name}" style="${imgStyle}" draggable="false">`;
              }

              return `
                <div class="hr-vic-loot-card ${isEquip ? 'is-rare' : 'is-trophy'}">
                  <div class="hr-vic-loot-card__glow"></div>
                  <div class="hr-vic-loot-card__icon">${visualHtml}</div>
                  <div class="hr-vic-loot-card__name">${it.name}</div>
                  <div class="hr-vic-loot-card__type">${catName}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>`
      : `<div class="small muted" style="text-align:center; margin-bottom:12px;">Редкие трофеи при обыске не обнаружены</div>`;

    return `
      <div class="hr-vic-head">
        <div class="hr-vic-title">🏆 ЦЕЛЬ ЛИКВИДИРОВАНА</div>
        <div class="hr-vic-sub">${v.bossName} · Время штурма: ${v.durationText || '00:01:15'}</div>
      </div>

      <div class="hr-vic-section-lbl">📊 Вклад отряда в победу:</div>
      <div class="hr-vic-squad">${squadHtml}</div>

      <div class="hr-vic-section-lbl">💰 Ваша доля награды:</div>
      <div class="hr-vic-rewards-grid">
        <div class="hr-vic-rw-card">
          <span class="hr-vic-rw-ico">💵</span>
          <span class="hr-vic-rw-val" style="color:#fde68a;">+${fmt(v.rewardRub)}</span>
          <span class="hr-vic-rw-lbl">Рублей ₽</span>
        </div>
        <div class="hr-vic-rw-card">
          <span class="hr-vic-rw-ico">🎫</span>
          <span class="hr-vic-rw-val" style="color:#7dd3fc;">+${v.rewardTok}</span>
          <span class="hr-vic-rw-lbl">Жетонов</span>
        </div>
        <div class="hr-vic-rw-card">
          <span class="hr-vic-rw-ico">⭐</span>
          <span class="hr-vic-rw-val" style="color:#c4b5fd;">+${v.rewardRep}</span>
          <span class="hr-vic-rw-lbl">Репутация</span>
        </div>
        <div class="hr-vic-rw-card">
          <span class="hr-vic-rw-ico">⚡</span>
          <span class="hr-vic-rw-val" style="color:#bef264;">+${v.xpGain}</span>
          <span class="hr-vic-rw-lbl">Опыт XP</span>
        </div>
      </div>

      ${lootHtml}

      <button class="btn sm full primary" id="${btnId}">✅ Забрать и вернуться в лобби</button>
    `;
  },

  renderVictorySummary(container) {
    const v = this.pendingVictory;

    if (!v) {
      this.renderLobby(container);
      return;
    }

    container.innerHTML = `
      <div class="hr-lobby" style="position:relative; justify-content:center; align-items:center;">
        <div class="hr-victory-modal" style="position:relative; left:auto; top:auto; transform:none;">
          ${this.buildVictoryHtml(v, 'hrClaimVictoryBtn')}
        </div>
      </div>
    `;

    $('#hrClaimVictoryBtn', container)?.addEventListener('click', () => {
      this.pendingVictory = null;
      this.renderLobby(container);
    });
  },
  renderLobby(container) {
    this.clearTimers();
    const bosses = (typeof RAID_BOSSES !== 'undefined') ? RAID_BOSSES : [];
    if (bosses.length === 0) {
      container.innerHTML = '<div class="panel">Список рейдовых боссов пуст</div>';
      return;
    }

    if (!this.selectedBossId || !bosses.some(b => b.id === this.selectedBossId)) {
      this.selectedBossId = (this.activeRaid && this.activeRaid.bossId) || bosses[0].id;
    }

    const activeBoss = bosses.find(b => b.id === this.selectedBossId) || bosses[0];
    const isOngoing = Boolean(this.activeRaid && !this.activeRaid.finished && this.activeRaid.bossId === activeBoss.id);
    const canAfford = isOngoing || state.tokens >= (activeBoss.entryTokens || 0);
    const maxHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;

    const selectorHtml = bosses.length > 1
      ? `<div class="boss-list" style="margin-bottom:4px;">
          ${bosses.map(b => `
            <div class="boss-chip ${b.id === activeBoss.id ? 'active' : ''}" data-select-hr="${b.id}">
              ${b.icon || '☠️'} ${b.name}
            </div>
          `).join('')}
        </div>`
      : '';

    const ongoingBanner = isOngoing ? `
      <div style="background:rgba(251,191,36,0.12); border:1px solid rgba(251,191,36,0.45); border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:4px;">
        <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:700; color:#fde68a;">
          <span>⚠️ РЕЙД УЖЕ ИДЁТ (ВХОД СВОБОДНЫЙ)</span>
          <span id="lobbyOngoingTimer">⏱ 06:00:00</span>
        </div>
        <div style="font-size:12px; color:#fca5a5; font-weight:700;">
          Оставшееся HP цели: ${fmt(this.activeRaid.currentHp)} / ${fmt(activeBoss.hp)} HP
        </div>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="hr-lobby">
        <div class="hr-alert-banner">
          <span class="hr-alert-pulse"></span>
          <span>КООПЕРАТИВНЫЙ ШТУРМ S-КЛАССА · УРОН ДРУЗЕЙ В БОЮ СУММИРУЕТСЯ</span>
          <span class="hr-alert-code">СЕКТОР // S-01</span>
        </div>

        ${selectorHtml}

        <div class="hr-boss-card">
          <div class="hr-boss-card__visual">
            <div class="hr-danger-tag">УГРОЗА: S-КЛАСС</div>
            <img src="${activeBoss.sprite}" alt="${activeBoss.name}" draggable="false" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
            <div class="hr-boss-fallback" style="display:none;">${activeBoss.icon}</div>
          </div>

          <div class="hr-boss-card__info">
            <div class="hr-boss-card__head">
              <div>
                <div class="hr-boss-card__name">${activeBoss.name}</div>
                <div class="hr-boss-card__subcode">ОБЪЕКТ // ${activeBoss.id.toUpperCase()} · АНОМАЛЬНЫЙ ХИЩНИК</div>
              </div>
              <div class="hr-boss-card__time" data-lobby-timer="${activeBoss.id}">⏱ 06:00:00</div>
            </div>

            ${ongoingBanner}

            <div class="hr-stats-grid">
              <div class="hr-stat-box">
                <span class="hr-stat-lbl">ЖИВУЧЕСТЬ ЦЕЛИ</span>
                <span class="hr-stat-val danger">${fmt(isOngoing ? this.activeRaid.currentHp : activeBoss.hp)} HP</span>
              </div>
              <div class="hr-stat-box">
                <span class="hr-stat-lbl">УРОН ЦЕЛИ</span>
                <span class="hr-stat-val danger">~${activeBoss.dps} / ход</span>
              </div>
              <div class="hr-stat-box">
                <span class="hr-stat-lbl">ВАШИ СТАТЫ</span>
                <span class="hr-stat-val good">${maxHp} HP · ${typeof totalDefense === 'function' ? totalDefense() : 0} 🛡</span>
              </div>
            </div>

            <div class="hr-rewards-bar" style="flex-direction:column; align-items:stretch; gap:8px;">
              <div style="display:flex; justify-content:space-between; width:100%; align-items:center; flex-wrap:wrap; gap:6px;">
                <span class="hr-rewards-title">ГАРАНТИРОВАННАЯ НАГРАДА:</span>
                <div class="hr-rewards-list">
                  <span class="rw-rub">+${fmt(activeBoss.rewardRub)} ₽</span>
                  <span class="rw-tok">+${activeBoss.rewardTok} 🎫</span>
                  <span class="rw-rep">+${activeBoss.rewardRep || 0} ⭐</span>
                </div>
              </div>

              ${(activeBoss.drops?.length || activeBoss.equipDrops?.length) ? (() => {
                const allLoot = [
                  ...(activeBoss.drops || []).map(d => ({ ...d, rarity: 'trophy' })),
                  ...(activeBoss.equipDrops || []).map(d => ({ ...d, rarity: 'equip' }))
                ];

                const typeNames = {
                  weapon: 'Оружие',
                  armor: 'Снаряжение / Броня',
                  trophy: 'Редкий трофей',
                  artifact: 'Редкий артефакт',
                  consumable: 'Расходник'
                };

                const tilesHtml = allLoot.map(d => {
                  const it = (typeof ITEMS !== 'undefined') ? ITEMS[d.id] : null;
                  const name = it ? it.name : d.id;
                  const categoryLabel = (it && typeNames[it.type]) ? typeNames[it.type] : 'Редкая добыча';

                  let visualHtml = `<span class="hr-loot-tile__emoji">${it ? it.icon : '📦'}</span>`;
                  if (it && it.img) {
                    const isCropped = it.img.includes('/icons/') || it.img.includes('icon_');
                    const zoom = it.iconZoom || 1.05;
                    const pos = it.iconPos || 'center 32%';
                    const scale = it.iconScale || 1.6;
                    const imgStyle = isCropped
                      ? `transform:scale(${zoom});object-fit:contain;`
                      : `object-position:${pos};transform:scale(${scale});object-fit:cover;`;
                    visualHtml = `<img src="${it.img}" alt="${name}" style="${imgStyle}" draggable="false">`;
                  }

                  return `
                    <div class="hr-loot-tile is-${d.rarity}"
                         data-loot-info="${name} · ${categoryLabel}"
                         title="${name} — ${categoryLabel}">
                      <div class="hr-loot-tile__icon">${visualHtml}</div>
                      <div class="hr-loot-tile__name">${name}</div>
                    </div>
                  `;
                }).join('');

                return `
                  <div class="hr-loot-showcase">
                    <div class="hr-rewards-title" style="margin-bottom:6px;">ВОЗМОЖНАЯ ДОБЫЧА (НАЖМИТЕ ДЛЯ ОСМОТРА):</div>
                    <div class="hr-loot-grid">${tilesHtml}</div>
                    <div class="hr-loot-hint" id="hrLootHint">Наведите или нажмите на плитку трофея, чтобы осмотреть</div>
                  </div>
                `;
              })() : ''}
            </div>

            <div style="display:flex; flex-direction:column; gap:6px; margin-top:auto;" id="hrLobbyActions">
              <button class="hr-start-btn ${canAfford ? '' : 'disabled'}" data-start-raid="${activeBoss.id}" ${canAfford ? '' : 'disabled'}>
                <span id="hrStartBtnLabel">${isOngoing ? '🔥 ВЕРНУТЬСЯ В БОЙ' : '⚔️ НАЧАТЬ ПОШАГОВЫЙ ШТУРМ'}</span>
                <span class="hr-entry-cost" id="hrStartBtnCost">${isOngoing ? 'Без жетонов' : `Допуск: ${activeBoss.entryTokens} 🎫`}</span>
              </button>
              ${isOngoing ? `
                <div style="display:flex; gap:6px;">
                  <button class="btn sm primary" id="hrFastHealBtn" style="flex:1; display:none;">
                    <img src="assets/img/icons/medkit.png" alt="Аптечка" style="width:16px;height:16px;object-fit:contain;vertical-align:middle;margin-right:4px;" onerror="this.replaceWith('💊')"> Перевязаться аптечкой (${medkits})
                  </button>
                  <button class="btn sm danger" id="hrAbortRaidBtn" style="flex:1;">🏳️ Прервать рейд</button>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
    $$('[data-select-hr]', container).forEach(chip => {
      chip.addEventListener('click', () => {
        this.selectedBossId = chip.dataset.selectHr;
        this.renderLobby(container);
      });
    });

    const startBtn = $('[data-start-raid]', container);
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (isOngoing) {
          this.resumeRaid(activeBoss, container);
        } else {
          this.startRaid(activeBoss, container);
        }
      });
    }

    $('#hrFastHealBtn', container)?.addEventListener('click', () => {
      if (!this.activeRaid) return;
      const idx = state.backpack.indexOf('medkit');
      if (idx === -1) return;
      state.backpack.splice(idx, 1);
      this.activeRaid.recoverUntil = 0;
      saveState();
      this.save();
      pushMessage('💊 Перевязка завершена! Можно возвращаться в бой.', 'good');
      this.updateLobbyCooldown(activeBoss);
    });

    $('#hrAbortRaidBtn', container)?.addEventListener('click', () => {
      this.clearTimers();
      this.clearSave();
      pushMessage('Рейд прерван. Прогресс по цели сброшен.', 'info');
      this.renderLobby(container);
    });

    if (isOngoing) {
      this.updateLobbyCooldown(activeBoss);
      this.addTimer(setInterval(() => {
        if (!this.activeRaid || this.activeRaid.finished) {
          this.clearTimers();
          return;
        }
        const nowSec = Math.floor(Date.now() / 1000);
        this.activeRaid.timeLeft = Math.max(0, (this.activeRaid.endAt || nowSec) - nowSec);
        if (this.activeRaid.timeLeft <= 0) {
          this.clearSave();
          this.renderLobby(container);
          return;
        }
        this.updateLobbyCooldown(activeBoss);
      }, 1000));
    }

    const lootHintEl = $('#hrLootHint', container);
    $$('.hr-loot-tile', container).forEach(tile => {
      const showInfo = () => {
        $$('.hr-loot-tile', container).forEach(t => t.classList.remove('active'));
        tile.classList.add('active');
        if (lootHintEl) lootHintEl.textContent = `🔍 ${tile.dataset.lootInfo}`;
      };
      tile.addEventListener('mouseenter', showInfo);
      tile.addEventListener('click', showInfo);
    });
  },

  updateLobbyCooldown(boss) {
    if (!this.activeRaid) return;
    const h = Math.floor(this.activeRaid.timeLeft / 3600);
    const m = Math.floor((this.activeRaid.timeLeft % 3600) / 60);
    const s = this.activeRaid.timeLeft % 60;
    const formatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    const lobbyEl = document.querySelector(`[data-lobby-timer="${boss.id}"]`);
    const ongoingEl = $('#lobbyOngoingTimer');
    if (lobbyEl) lobbyEl.textContent = `⏱ ${formatted}`;
    if (ongoingEl) ongoingEl.textContent = `⏱ ${formatted}`;

    const recoverLeft = Math.max(0, Math.ceil(((this.activeRaid.recoverUntil || 0) - Date.now()) / 1000));
    const startBtn = $('[data-start-raid]');
    const lbl = $('#hrStartBtnLabel');
    const cost = $('#hrStartBtnCost');
    const fastHealBtn = $('#hrFastHealBtn');
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;

    if (startBtn && lbl && cost) {
      if (recoverLeft > 0) {
        startBtn.disabled = true;
        startBtn.classList.add('disabled');
        lbl.textContent = `🩹 ПЕРЕВЯЗКА ПОСЛЕ РАНЕНИЯ (${recoverLeft}с)`;
        cost.textContent = 'Восстановление';
        if (fastHealBtn) {
          fastHealBtn.style.display = 'inline-flex';
          fastHealBtn.disabled = medkits <= 0;
          fastHealBtn.innerHTML = `<img src="assets/img/icons/medkit.png" alt="Аптечка" style="width:16px;height:16px;object-fit:contain;vertical-align:middle;margin-right:4px;" onerror="this.replaceWith('💊')"> Встать за аптечку (${medkits})`;
        }
      } else {
        startBtn.disabled = false;
        startBtn.classList.remove('disabled');
        lbl.textContent = '🔥 ВЕРНУТЬСЯ В БОЙ';
        cost.textContent = 'Без жетонов';
        if (fastHealBtn) fastHealBtn.style.display = 'none';
      }
    }
  },

  resumeRaid(boss, container) {
    if (!this.activeRaid || this.activeRaid.finished) return;
    const recoverLeft = Math.max(0, Math.ceil(((this.activeRaid.recoverUntil || 0) - Date.now()) / 1000));
    if (recoverLeft > 0) {
      pushMessage(`Идёт перевязка! Подождите ${recoverLeft} сек. или используйте аптечку.`, 'bad');
      return;
    }

    const maxPlayerHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
    this.activeRaid.playerMaxHp = maxPlayerHp;
    this.activeRaid.playerHp = maxPlayerHp;
    this.activeRaid.isPlayerTurn = true;
    this.activeRaid.inArena = true;

    this.save();
    this.renderArena(container);
  },

  startRaid(boss, container) {
    const cost = boss.entryTokens || 0;
    if (state.tokens < cost) {
      pushMessage('Недостаточно жетонов для входа в рейд', 'bad');
      return;
    }

    state.tokens -= cost;
    saveState();
    if (typeof UI !== 'undefined') UI.updateResources();

    const maxPlayerHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
    const nowSec = Math.floor(Date.now() / 1000);
    this.squadStats = {};

    this.activeRaid = {
      bossId: boss.id,
      maxHp: boss.hp,
      currentHp: boss.hp,
      playerHp: maxPlayerHp,
      playerMaxHp: maxPlayerHp,
      isPlayerTurn: true,
      inArena: true,
      recoverUntil: 0,
      finished: false,
      grenadeReadyAt: 0,
      stimReadyAt: 0,
      stimTurns: 0,
      timeLeft: HEAVY_RAID_DURATION,
      endAt: nowSec + HEAVY_RAID_DURATION,
      lastTick: nowSec
    };

    this.save();
    this.renderArena(container);
  },
  buildFighterDollHtml(equippedObj = {}) {
    const layers = (typeof DOLL_LAYERS !== 'undefined') ? DOLL_LAYERS : [
      { slot: 'legs', zIndex: 2 },
      { slot: 'chest', zIndex: 3 },
      { slot: 'head', zIndex: 4 },
      { slot: 'weapon', zIndex: 5 }
    ];

    const overlaysHtml = layers.map(layer => {
      const itemId = equippedObj ? equippedObj[layer.slot] : null;
      const item = (typeof ITEMS !== 'undefined' && itemId) ? ITEMS[itemId] : null;
      if (!item || !item.sprite) return '';
      return `<img class="paperdoll-overlay" data-layer="${layer.slot}" src="${item.sprite}" style="z-index:${layer.zIndex};" draggable="false" onerror="this.style.display='none';">`;
    }).join('');

    return `
      <div class="hr-fighter__doll">
        <img class="hr-fighter-base" src="assets/img/chars/gg_base.png" alt="" draggable="false">
        ${overlaysHtml}
      </div>
    `;
  },

  renderSquadLineup() {
    const lineupEl = $('#hrSquadLineup');
    if (!lineupEl || !this.activeRaid) return;

    const myUid = (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) ? ZoneOnline.playerId : 'me';
    const myName = (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Ворон';
    const myDmg = this.squadStats[myUid]?.dmg || 0;

    const meItem = {
      uid: myUid,
      name: myName,
      dmg: myDmg,
      equipped: (typeof state !== 'undefined' && state.equipped) ? state.equipped : {},
      isMe: true
    };

    const friendsList = [];

    if (typeof ZoneOnline !== 'undefined') {
      const activeEntries = typeof ZoneOnline.getActivePlayersEntries === 'function'
        ? ZoneOnline.getActivePlayersEntries()
        : Object.entries(ZoneOnline.onlinePlayers || {});

      activeEntries.forEach(([uid, p]) => {
        if (uid === myUid) return;
        const isMutual = ZoneOnline.isFriend(uid) || Boolean(this.squadStats[uid]);
        const inSameRaid = p && p.inRaid && p.raidBossId === this.activeRaid.bossId;
        if (!isMutual || (!inSameRaid && !this.squadStats[uid])) return;

        friendsList.push({
          uid,
          name: p.name || this.squadStats[uid]?.name || 'Сталкер',
          dmg: this.squadStats[uid]?.dmg || 0,
          equipped: p.equipped || this.squadStats[uid]?.equipped || {},
          isMe: false
        });
      });

      Object.entries(this.squadStats).forEach(([uid, st]) => {
        if (uid === myUid || friendsList.some(f => f.uid === uid)) return;
        friendsList.push({
          uid,
          name: st.name || 'Сталкер',
          dmg: st.dmg || 0,
          equipped: st.equipped || {},
          isMe: false
        });
      });
    }

    friendsList.sort((a, b) => (b.dmg || 0) - (a.dmg || 0));
    const topFriends = friendsList.slice(0, 3).reverse();
    const visibleFighters = [...topFriends, meItem];

    lineupEl.innerHTML = visibleFighters.map((f, idx) => `
      <div class="hr-fighter ${f.isMe ? 'is-me' : 'is-friend'}" data-fighter-uid="${f.uid}" style="z-index:${idx + 2};">
        <div class="hr-fighter__tag">
          <span class="hr-fighter__name">${f.isMe ? '👑 ' : '🤝 '}${f.name}</span>
          <span class="hr-fighter__dmg">${fmt(f.dmg)} ур.</span>
        </div>
        ${this.buildFighterDollHtml(f.equipped)}
      </div>
    `).join('');
  },

  animateFighterAttack(uid) {
    const el = document.querySelector(`.hr-fighter[data-fighter-uid="${uid}"]`);
    const arena = $('#heavyRaidArena');
    const bossHolder = $('#heavyBossHolder');

    if (el) {
      el.classList.remove('attacking');
      void el.offsetWidth;
      el.classList.add('attacking');
      setTimeout(() => el.classList.remove('attacking'), 380);
    }

    if (!el || !arena || !bossHolder) return;

    arena.classList.remove('micro-shake');
    void arena.offsetWidth;
    arena.classList.add('micro-shake');
    setTimeout(() => arena.classList.remove('micro-shake'), 250);

    const aRect = arena.getBoundingClientRect();
    const fRect = el.getBoundingClientRect();
    const bRect = bossHolder.getBoundingClientRect();

    const startX = (fRect.right - aRect.left) - 14;
    const startY = (fRect.top - aRect.top) + fRect.height * 0.41;

    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (!document.body.contains(arena)) return;

        const flash = document.createElement('div');
        flash.className = 'hr-muzzle-flash';
        flash.style.left = `${startX}px`;
        flash.style.top = `${startY + (Math.random() * 6 - 3)}px`;
        arena.appendChild(flash);
        setTimeout(() => flash.remove(), 120);

        const endX = (bRect.left - aRect.left) + bRect.width * (0.32 + Math.random() * 0.14);
        const endY = (bRect.top - aRect.top) + bRect.height * (0.28 + Math.random() * 0.24);

        const dx = endX - startX;
        const dy = endY - startY;
        const dist = Math.max(40, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);

        const tracer = document.createElement('div');
        tracer.className = 'hr-bullet-tracer';
        tracer.style.left = `${startX}px`;
        tracer.style.top = `${startY}px`;
        tracer.style.width = `${dist}px`;
        tracer.style.transform = `rotate(${angle}deg)`;
        arena.appendChild(tracer);
        setTimeout(() => tracer.remove(), 220);

        setTimeout(() => {
          if (!document.body.contains(arena)) return;
          const spark = document.createElement('div');
          spark.className = 'hr-impact-spark';
          spark.style.left = `${endX}px`;
          spark.style.top = `${endY}px`;
          arena.appendChild(spark);
          setTimeout(() => spark.remove(), 190);
        }, 90);
      }, i * 75);
    }
  },

  renderArena(container) {
    const boss = (typeof RAID_BOSSES !== 'undefined')
      ? RAID_BOSSES.find(b => b.id === this.activeRaid.bossId)
      : null;

    if (!boss || !this.activeRaid) {
      this.clearSave();
      this.renderLobby(container);
      return;
    }

    this.activeRaid.inArena = true;
    this.save();

    const def = typeof totalDefense === 'function' ? totalDefense() : 0;
    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;
    const myLvl = typeof playerLevel === 'function' ? playerLevel() : 1;

    container.innerHTML = `
      <div class="hr-arena-screen">
        <div class="hr-duel-hud">
          <div class="hr-duel-side left">
            <div class="hr-duel-meta">
              <span class="hr-duel-lvl">${myLvl} ур.</span>
              <span>${state.nickname || 'СТАЛКЕР'}</span>
              <span style="color:#a3e635; font-size:11px;">(⚔️${fmt(clickDamage())} 🛡${def})</span>
            </div>
            <div class="hr-duel-bar">
              <div class="hr-duel-fill" id="heavyPlayerHpFill" style="width:100%;"></div>
              <div class="hr-duel-bar-txt" id="heavyPlayerHpText">${this.activeRaid.playerHp} / ${this.activeRaid.playerMaxHp}</div>
            </div>
          </div>

          <div class="hr-rec-timer">
            <span class="hr-rec-dot"></span>
            <span id="heavyRaidTimer">06:00:00</span>
          </div>

          <div class="hr-duel-side right">
            <div class="hr-duel-meta">
              <span>${boss.name}</span>
              <span class="hr-duel-lvl">S-КЛАСС</span>
            </div>
            <div class="hr-duel-bar">
              <div class="hr-duel-fill" id="heavyBossHpFill" style="width:100%;"></div>
              <div class="hr-duel-bar-txt" id="heavyBossHpText">${fmt(this.activeRaid.currentHp)} / ${fmt(boss.hp)}</div>
            </div>
          </div>
        </div>

        <div class="hr-combat-zone duel-mode" id="heavyRaidArena">
          <div class="hr-vignette"></div>

          <div class="hr-left-squad" id="hrSquadLineup"></div>

          <div class="hr-right-boss" id="heavyBossWrap">
            <div class="hr-boss-rig" id="heavyBossHolder">
              <img class="boss-part part-body" src="${boss.sprite}" alt="${boss.name}" draggable="false">
              <img class="boss-part part-left-arm" src="${boss.sprite}" alt="" draggable="false">
              <img class="boss-part part-right-arm" src="${boss.sprite}" alt="" draggable="false">
              <img class="boss-part part-head" src="${boss.sprite}" alt="" draggable="false">
            </div>
          </div>
        </div>

        <div class="hr-bottom-console">
          <div class="hr-slots-row">
            <button class="hr-act-btn grenade" id="heavyBtnGrenade">
              <span class="act-ico">💣</span>
              <span class="act-name">ГРАНАТА</span>
              <span class="act-sub" id="heavyGrenadeSub">Готово</span>
            </button>
            <button class="hr-act-btn heal" id="heavyBtnHeal">
              <span class="act-ico"><img src="assets/img/icons/medkit.png" alt="Аптечка" style="width:26px;height:26px;object-fit:contain;" onerror="this.replaceWith('💊')"></span>
              <span class="act-name">АПТЕЧКА</span>
              <span class="act-sub" id="heavyMedkitSub">+45 HP (${medkits})</span>
            </button>
            <button class="hr-act-btn grenade" id="heavyBtnStim" style="border-color:rgba(56,189,248,0.55);">
              <span class="act-ico">⚡</span>
              <span class="act-name">СТИМУЛ</span>
              <span class="act-sub" id="heavyStimSub">+50% урон</span>
            </button>
            <button class="hr-act-btn leave" id="heavyBtnLeave">
              <span class="act-ico">🏕️</span>
              <span class="act-name">ОТХОД</span>
              <span class="act-sub">В лагерь</span>
            </button>
          </div>

                    <div class="combat-log" id="heavyCombatLog" style="max-height:74px; background:rgba(8,10,7,0.92);">
            <div class="log-entry info">🔁 Штурм начался! Отряд открыл огонь по цели.</div>
          </div>
        </div>
      </div>
    `;

    this.renderSquadLineup();

    this.updateUI(boss);
    this.startTimers(boss, container);

    $('#heavyBtnGrenade', container)?.addEventListener('click', () => this.throwGrenade(boss, container));
    $('#heavyBtnHeal', container)?.addEventListener('click', () => this.useMedkit(boss));
    $('#heavyBtnStim', container)?.addEventListener('click', () => this.useStimulator(boss));

    $('#heavyBtnLeave', container)?.addEventListener('click', () => {
      this.clearTimers();
      if (this.activeRaid) {
        this.activeRaid.inArena = false;
        this.save();
      }
      if (typeof UI !== 'undefined') {
        UI.closeOverlay();
      } else {
        const overlay = $('#overlay');
        if (overlay) {
          overlay.classList.remove('show');
          overlay.style.display = 'none';
        }
      }
      pushMessage('Вы отступили в лагерь. Таймер рейда продолжает идти.', 'info');
    });
  },

  startTimers(boss, container) {
    this.clearTimers();

    this.addTimer(setInterval(() => {
      if (!this.activeRaid || this.activeRaid.finished) return;

      const nowSec = Math.floor(Date.now() / 1000);
      if (!this.activeRaid.endAt) {
        this.activeRaid.endAt = nowSec + (this.activeRaid.timeLeft || 0);
      }
      this.activeRaid.timeLeft = Math.max(0, this.activeRaid.endAt - nowSec);
      this.activeRaid.lastTick = nowSec;

      if (this.activeRaid.timeLeft <= 0) {
        this.finishRaid(false, boss, container, 'Время рейда истекло! Босс ушёл.');
        return;
      }

      this.save();
      this.updateUI(boss);
    }, 1000));

    this.addTimer(setInterval(() => {
      if (!this.activeRaid || this.activeRaid.finished) return;
      const arena = $('#heavyRaidArena');
      if (!arena || !document.body.contains(arena)) return;

      if (this.activeRaid.isPlayerTurn) {
        this.autoPlayerTurn(boss, container);
      } else {
        this.autoBossTurn(boss, container);
      }
    }, HEAVY_TURN_DELAY_MS));
  },

  autoPlayerTurn(boss, container) {
    if (!this.activeRaid || this.activeRaid.finished) return;

    let baseDmg = Math.max(1, clickDamage());
    if ((this.activeRaid.stimTurns || 0) > 0) {
      baseDmg = Math.floor(baseDmg * 1.5);
      this.activeRaid.stimTurns -= 1;
    }

    const spread = Math.floor(Math.random() * Math.max(2, Math.round(baseDmg * 0.1)));
    const rawDmg = baseDmg + spread;

    const isCrit = Math.random() < 0.2;
    const totalDmg = isCrit ? rawDmg * 2 : rawDmg;
    const realDmg = Math.min(totalDmg, this.activeRaid.currentHp);

    this.activeRaid.currentHp -= realDmg;

    const myUid = (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) ? ZoneOnline.playerId : 'me';
    this.squadStats[myUid] = {
      name: state.nickname || 'Ворон',
      dmg: (this.squadStats[myUid]?.dmg || 0) + realDmg,
      equipped: state.equipped || {}
    };
    this.renderSquadLineup();
    this.animateFighterAttack(myUid);

    this.playHitEffects(realDmg, isCrit);

    if (typeof RaidSound !== 'undefined') {
      RaidSound.playShot(state.equipped.weapon === 'raid_rife1');
    }

    if (typeof ZoneOnline !== 'undefined' && typeof ZoneOnline.broadcastRaidHit === 'function' && realDmg > 0) {
      ZoneOnline.broadcastRaidHit(boss.id, realDmg, isCrit, false);
    }

    this.addLog(`🔫 Выстрел: -${fmt(realDmg)}${isCrit ? ' x2' : ''}`, isCrit ? 'crit' : 'damage');
    this.updateUI(boss);

    if (this.activeRaid.currentHp <= 0) {
      this.finishRaid(true, boss, container);
      return;
    }

    this.activeRaid.isPlayerTurn = false;
    this.save();
  },

  receiveFriendDamage(hit) {
    if (!this.activeRaid || this.activeRaid.finished) return;
    if (this.activeRaid.bossId !== hit.bossId) return;

    const boss = (typeof RAID_BOSSES !== 'undefined') ? RAID_BOSSES.find(b => b.id === this.activeRaid.bossId) : null;
    const container = document.getElementById('overlayBody');
    if (!boss) return;

    const realDmg = Math.min(Math.max(1, Math.floor(hit.dmg || 0)), this.activeRaid.currentHp);
    if (realDmg <= 0) return;

    this.activeRaid.currentHp = Math.max(0, this.activeRaid.currentHp - realDmg);

    const fUid = hit.fromUid || 'friend';
    const fEquipped = hit.equipped || (typeof ZoneOnline !== 'undefined' && ZoneOnline.onlinePlayers[fUid]?.equipped) || this.squadStats[fUid]?.equipped || {};
    this.squadStats[fUid] = {
      name: hit.fromName || 'Сталкер',
      dmg: (this.squadStats[fUid]?.dmg || 0) + realDmg,
      equipped: fEquipped
    };

    if (this.activeRaid.inArena) {
      this.renderSquadLineup();
      this.animateFighterAttack(fUid);
      this.playHitEffects(realDmg, Boolean(hit.isCrit || hit.isGrenade), hit.fromName || 'Друг');
      const weaponIcon = hit.isGrenade ? '💣' : '🤝';
      const critTag = hit.isCrit ? ' x2' : '';
      this.addLog(`${weaponIcon} ${hit.fromName || 'Друг'}: -${fmt(realDmg)}${critTag}`, 'crit');
      this.updateUI(boss);
    } else {
      const lobbyHpEl = document.querySelector('#hrLobbyActions')?.closest('.hr-boss-card__info')?.querySelector('.hr-stat-val.danger');
      if (lobbyHpEl) lobbyHpEl.textContent = `${fmt(this.activeRaid.currentHp)} HP`;
    }

    if (this.activeRaid.currentHp <= 0) {
      const isLobbyOpen = Boolean(container && container.querySelector('.hr-lobby'));
      this.finishRaid(true, boss, (this.activeRaid.inArena || isLobbyOpen) ? container : null);
    } else {
      this.save();
    }
  },

  autoBossTurn(boss, container) {
    if (!this.activeRaid || this.activeRaid.finished) return;

    const def = typeof totalDefense === 'function' ? totalDefense() : 0;
    const rawBossDmg = Math.floor(boss.dps * (0.85 + Math.random() * 0.3));
    const finalBossDmg = Math.max(1, Math.round(rawBossDmg * (100 / (100 + def * 3))));

    const bossWrap = $('#heavyBossWrap');
    if (bossWrap) {
      bossWrap.classList.remove('boss-lunge-left');
      void bossWrap.offsetWidth;
      bossWrap.classList.add('boss-lunge-left');
      setTimeout(() => bossWrap.classList.remove('boss-lunge-left'), 680);
    }

    const holder = $('#heavyBossHolder');
    if (holder) {
      holder.classList.remove('hit-juicy', 'boss-attacking');
      void holder.offsetWidth;
      holder.classList.add('boss-attacking');
      setTimeout(() => holder.classList.remove('boss-attacking'), 760);
    }

    const arena = $('#heavyRaidArena');
    if (arena) {
      const flash = document.createElement('div');
      flash.className = 'boss-hit-flash';
      arena.appendChild(flash);
      setTimeout(() => flash.remove(), 660);
    }

    this.activeRaid.playerHp = Math.max(0, this.activeRaid.playerHp - finalBossDmg);
    this.playPlayerHitEffect(finalBossDmg);

    this.addLog(`🐾 ${boss.name}: -${fmt(finalBossDmg)} HP`, 'crit');
    this.updateUI(boss);

    if (this.activeRaid.playerHp <= 0) {
      this.activeRaid.playerHp = this.activeRaid.playerMaxHp;
      this.activeRaid.isPlayerTurn = true;
      this.activeRaid.inArena = false;
      this.activeRaid.recoverUntil = Date.now() + HEAVY_DEATH_COOLDOWN_SEC * 1000;
      this.save();
      this.clearTimers();
      pushMessage(`Вы тяжело ранены и эвакуированы! Перевязка займёт ${HEAVY_DEATH_COOLDOWN_SEC} сек.`, 'bad');
      this.renderLobby(container);
      return;
    }

    this.activeRaid.isPlayerTurn = true;
    this.save();
  },
  playPlayerHitEffect(amount) {
    const arena = $('#heavyRaidArena');
    const meEl = document.querySelector('.hr-fighter.is-me');
    if (!arena || !meEl) return;
    const aRect = arena.getBoundingClientRect();
    const mRect = meEl.getBoundingClientRect();
    const dmgEl = document.createElement('div');
    dmgEl.className = 'float-dmg video-crit';
    dmgEl.textContent = `-${fmt(amount)}`;
    dmgEl.style.left = `${(mRect.left - aRect.left) + mRect.width * 0.35}px`;
    dmgEl.style.top = `${(mRect.top - aRect.top) + 12}px`;
    arena.appendChild(dmgEl);
    setTimeout(() => dmgEl.remove(), 1100);
  },

  throwGrenade(boss, container) {
    if (!this.activeRaid || this.activeRaid.finished) return;
    if (Date.now() < (this.activeRaid.grenadeReadyAt || 0)) {
      this.addLog('Граната ещё перезаряжается!', 'info');
      return;
    }

    this.activeRaid.grenadeReadyAt = Date.now() + HEAVY_GRENADE_CD * 1000;
    const grenDmg = 1500 + playerLevel() * 100;
    const realDmg = Math.min(grenDmg, this.activeRaid.currentHp);

    this.activeRaid.currentHp -= realDmg;

    const myUid = (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) ? ZoneOnline.playerId : 'me';
    this.squadStats[myUid] = {
      name: state.nickname || 'Ворон',
      dmg: (this.squadStats[myUid]?.dmg || 0) + realDmg,
      equipped: state.equipped || {}
    };
    this.renderSquadLineup();
    this.animateFighterAttack(myUid);

    if (typeof RaidSound !== 'undefined') {
      RaidSound.playExplosion();
    }

    if (typeof ZoneOnline !== 'undefined' && typeof ZoneOnline.broadcastRaidHit === 'function' && realDmg > 0) {
      ZoneOnline.broadcastRaidHit(boss.id, realDmg, true, true);
    }

    const arena = $('#heavyRaidArena');
    if (arena) {
      arena.classList.add('arena-shake');
      const flash = document.createElement('div');
      flash.className = 'grenade-flash';
      arena.appendChild(flash);
      setTimeout(() => {
        arena.classList.remove('arena-shake');
        flash.remove();
      }, 400);
    }

    this.playHitEffects(realDmg, true);
    this.addLog(`💣 Граната: -${fmt(realDmg)} x2`, 'crit');

    if (this.activeRaid.currentHp <= 0) {
      this.finishRaid(true, boss, container);
      return;
    }

    this.save();
    this.updateUI(boss);
  },

  useStimulator(boss) {
    if (!this.activeRaid || this.activeRaid.finished) return;
    if (Date.now() < (this.activeRaid.stimReadyAt || 0)) {
      this.addLog('Стимулятор ещё перезаряжается!', 'info');
      return;
    }
    this.activeRaid.stimReadyAt = Date.now() + HEAVY_STIM_CD * 1000;
    this.activeRaid.stimTurns = 2;
    this.addLog('⚡ Стимулятор вколот: +50% к урону на 2 выстрела!', 'heal');
    this.save();
    this.updateUI(boss);
  },

  useMedkit(boss) {
    if (!this.activeRaid || this.activeRaid.finished) return;
    const idx = state.backpack.indexOf('medkit');
    if (idx === -1) {
      this.addLog('В рюкзаке нет аптечек!', 'info');
      return;
    }
    if (this.activeRaid.playerHp >= this.activeRaid.playerMaxHp) {
      this.addLog('Здоровье уже полное!', 'info');
      return;
    }

    state.backpack.splice(idx, 1);
    const healAmount = 45;
    this.activeRaid.playerHp = Math.min(this.activeRaid.playerMaxHp, this.activeRaid.playerHp + healAmount);
    this.addLog(`💊 Аптечка: +${healAmount} HP`, 'heal');

    saveState();
    this.save();
    this.updateUI(boss);
  },

  playHitEffects(amount, isCrit, friendName = null) {
    const arena = $('#heavyRaidArena');
    const holder = $('#heavyBossHolder');

    if (holder) {
      holder.classList.remove('hit-juicy');
      void holder.offsetWidth;
      holder.classList.add('hit-juicy');
      setTimeout(() => holder.classList.remove('hit-juicy'), 400);
    }

    if (!arena || !holder) return;
    const arenaRect = arena.getBoundingClientRect();
    const bossRect = holder.getBoundingClientRect();

    const dmgEl = document.createElement('div');
    dmgEl.className = `float-dmg ${isCrit ? 'video-crit' : ''}`;
    if (friendName) {
      dmgEl.style.color = '#7dd3fc';
      dmgEl.textContent = `🤝 ${friendName}: -${fmt(amount)}${isCrit ? ' x2' : ''}`;
    } else {
      dmgEl.textContent = isCrit ? `-${fmt(amount)} x2` : `-${fmt(amount)}`;
    }
    dmgEl.style.left = `${(bossRect.left - arenaRect.left) + bossRect.width * (0.25 + Math.random() * 0.35)}px`;
    dmgEl.style.top = `${(bossRect.top - arenaRect.top) + bossRect.height * 0.18}px`;
    arena.appendChild(dmgEl);
    setTimeout(() => dmgEl.remove(), 1100);
  },

  addLog(message, type = 'info') {
    const log = $('#heavyCombatLog');
    if (!log) return;
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    entry.textContent = `[${time}] ${message}`;
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
    while (log.children.length > 40) log.removeChild(log.firstChild);
  },

  rollBossDrops(boss) {
    const wonItems = [];
    if (!boss) return wonItems;

    if (Array.isArray(boss.drops)) {
      boss.drops.forEach(drop => {
        if (Math.random() < drop.chance) {
          const item = (typeof ITEMS !== 'undefined') ? ITEMS[drop.id] : null;
          if (item) {
            if (typeof addItem === 'function') addItem(item.id);
            else if (Array.isArray(state.backpack)) state.backpack.push(item.id);
            wonItems.push(item);
          }
        }
      });
    }

    if (Array.isArray(boss.equipDrops) && boss.equipDrops.length > 0) {
      const roll = Math.random();
      let cumulative = 0;
      for (const drop of boss.equipDrops) {
        cumulative += drop.chance;
        if (roll < cumulative) {
          const item = (typeof ITEMS !== 'undefined') ? ITEMS[drop.id] : null;
          if (item) {
            if (typeof addItem === 'function') addItem(item.id);
            else if (Array.isArray(state.backpack)) state.backpack.push(item.id);
            wonItems.push(item);
          }
          break;
        }
      }
    }

    return wonItems;
  },

  finishRaid(win, boss, container, customFailMsg) {
    if (!this.activeRaid) return;
    const wasInArena = Boolean(this.activeRaid.inArena);
    const bossMaxHp = this.activeRaid.maxHp || boss.hp || 25000;
    const elapsedSec = Math.max(1, HEAVY_RAID_DURATION - (this.activeRaid.timeLeft || 0));
    const mins = Math.floor(elapsedSec / 60);
    const secs = elapsedSec % 60;
    const durationText = `${String(mins).padStart(2, '0')} мин. ${String(secs).padStart(2, '0')} сек.`;

    const myUid = (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) ? ZoneOnline.playerId : 'me';
    const rawSquad = Object.entries(this.squadStats || {}).map(([uid, st]) => ({
      uid,
      name: st.name || 'Сталкер',
      dmg: Math.max(0, Math.floor(st.dmg || 0)),
      isMe: uid === myUid
    }));

    if (!rawSquad.some(f => f.uid === myUid)) {
      rawSquad.push({ uid: myUid, name: state.nickname || 'Ворон', dmg: bossMaxHp, isMe: true });
    }

    rawSquad.sort((a, b) => b.dmg - a.dmg);
    const totalSquadDmg = Math.max(1, rawSquad.reduce((acc, f) => acc + f.dmg, 0));
    const squadReport = rawSquad.slice(0, 4).map((f, index) => ({
      ...f,
      pct: Math.min(100, Math.max(1, Math.round((f.dmg / totalSquadDmg) * 100))),
      isMvp: index === 0
    }));

    const amIMvp = Boolean(squadReport[0]?.isMe);

    this.activeRaid.finished = true;
    this.activeRaid.inArena = false;
    this.clearTimers();
    this.clearSave();

    let droppedItems = [];
    const xpGain = boss.rewardXp || 500;
    const baseRub = boss.rewardRub || 0;
    const finalRub = amIMvp ? Math.round(baseRub * 1.15) : baseRub;
    const finalTok = boss.rewardTok || 0;
    const finalRep = boss.rewardRep || 0;

    if (win) {
      state.rubles += finalRub;
      state.tokens += finalTok;
      state.reputation += finalRep;
      droppedItems = this.rollBossDrops(boss);

      if (typeof addXp === 'function') addXp(xpGain);
      saveState();
      if (typeof UI !== 'undefined') UI.updateResources();
      pushMessage(`🏆 ${boss.name} уничтожен! +${fmt(finalRub)} ₽${amIMvp ? ' (MVP +15%)' : ''}, +${finalTok} 🎫`, 'good');

      const victoryData = {
        bossName: boss.name,
        bossMaxHp,
        durationText,
        squadReport,
        rewardRub: finalRub,
        rewardTok: finalTok,
        rewardRep: finalRep,
        xpGain,
        droppedItems
      };

      if (!wasInArena) {
        this.pendingVictory = victoryData;
      }

      const arena = $('#heavyRaidArena');
      if (arena) {
        const box = document.createElement('div');
        box.className = 'hr-victory-modal';
        box.innerHTML = this.buildVictoryHtml(victoryData, 'heavyRaidEndBtn');
        arena.appendChild(box);
        $('#heavyRaidEndBtn')?.addEventListener('click', () => this.renderLobby(container));
      } else if (container) {
        this.renderVictorySummary(container);
      }
      return;
    }

    pushMessage(customFailMsg || 'Время рейда истекло! Босс ушёл.', 'bad');
    const arena = $('#heavyRaidArena');
    if (arena) {
      const box = document.createElement('div');
      box.className = 'raid-result bad';
      box.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(340px,88%);text-align:center;padding:16px;';
      box.innerHTML = `
        <div class="bold" style="color:#fca5a5;margin-bottom:6px;font-size:18px;">РЕЙД ПРОВАЛЕН</div>
        <div class="small" style="color:#e7f7c8; margin-bottom:10px;">${customFailMsg || 'Попробуйте снова'}</div>
        <button class="btn sm full primary" id="heavyRaidEndBtn">В лобби рейдов</button>
      `;
      arena.appendChild(box);
      $('#heavyRaidEndBtn')?.addEventListener('click', () => this.renderLobby(container));
    } else if (container) {
      this.renderLobby(container);
    }
  },

  updateUI(boss) {
    if (!this.activeRaid) return;

    const bPct = Math.max(0, Math.round((this.activeRaid.currentHp / this.activeRaid.maxHp) * 100));
    const pPct = Math.max(0, Math.round((this.activeRaid.playerHp / this.activeRaid.playerMaxHp) * 100));

    const bFill = $('#heavyBossHpFill');
    const bText = $('#heavyBossHpText');
    const pFill = $('#heavyPlayerHpFill');
    const pText = $('#heavyPlayerHpText');
    const tEl = $('#heavyRaidTimer');
    const lobbyEl = boss ? document.querySelector(`[data-lobby-timer="${boss.id}"]`) : null;

    if (bFill) bFill.style.width = `${bPct}%`;
    if (bText) bText.textContent = `${fmt(this.activeRaid.currentHp)} / ${fmt(boss.hp)}`;
    if (pFill) pFill.style.width = `${pPct}%`;
    if (pText) pText.textContent = `${this.activeRaid.playerHp} / ${this.activeRaid.playerMaxHp}`;

    const h = Math.floor(this.activeRaid.timeLeft / 3600);
    const m = Math.floor((this.activeRaid.timeLeft % 3600) / 60);
    const s = this.activeRaid.timeLeft % 60;
    const formatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    if (tEl) tEl.textContent = formatted;
    if (lobbyEl) lobbyEl.textContent = `⏱ ${formatted}`;

    const grenBtn = $('#heavyBtnGrenade');
    const grenSub = $('#heavyGrenadeSub');
    if (grenBtn && grenSub) {
      const left = Math.max(0, Math.ceil(((this.activeRaid.grenadeReadyAt || 0) - Date.now()) / 1000));
      grenBtn.disabled = left > 0;
      grenBtn.style.opacity = left > 0 ? '0.5' : '1';
      grenSub.textContent = left > 0 ? `КД: ${left}с` : 'Готово';
    }

    const stimBtn = $('#heavyBtnStim');
    const stimSub = $('#heavyStimSub');
    if (stimBtn && stimSub) {
      const left = Math.max(0, Math.ceil(((this.activeRaid.stimReadyAt || 0) - Date.now()) / 1000));
      stimBtn.disabled = left > 0;
      stimBtn.style.opacity = left > 0 ? '0.5' : '1';
      stimSub.textContent = (this.activeRaid.stimTurns || 0) > 0
        ? `Активно (${this.activeRaid.stimTurns})`
        : (left > 0 ? `КД: ${left}с` : '+50% урон');
    }

    const medkits = (state.backpack || []).filter(id => id === 'medkit').length;
    const healBtn = $('#heavyBtnHeal');
    const healSub = $('#heavyMedkitSub');
    if (healBtn && healSub) {
      healSub.textContent = `+45 HP (${medkits})`;
      const disabled = medkits <= 0 || this.activeRaid.playerHp >= this.activeRaid.playerMaxHp;
      healBtn.disabled = disabled;
      healBtn.style.opacity = disabled ? '0.5' : '1';
    }
  },

  save() {
    if (!this.activeRaid) return;
    localStorage.setItem(HEAVY_RAID_SAVE_KEY, JSON.stringify(this.activeRaid));
  },

  tryRestore() {
    try {
      const raw = localStorage.getItem(HEAVY_RAID_SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      const now = Math.floor(Date.now() / 1000);
      if (saved.endAt) {
        saved.timeLeft = Math.max(0, saved.endAt - now);
      } else {
        const elapsed = now - (saved.lastTick || now);
        saved.timeLeft = Math.max(0, saved.timeLeft - elapsed);
        saved.endAt = now + saved.timeLeft;
      }

      if (saved.timeLeft <= 0 || saved.finished) {
        this.clearSave();
        return false;
      }

      if (typeof saved.isPlayerTurn !== 'boolean') saved.isPlayerTurn = true;
      if (typeof saved.inArena !== 'boolean') saved.inArena = false;
      this.activeRaid = saved;
      return true;
    } catch (e) {
      this.clearSave();
      return false;
    }
  },

  clearSave() {
    this.activeRaid = null;
    this.squadStats = {};
    localStorage.removeItem(HEAVY_RAID_SAVE_KEY);
  }
};
