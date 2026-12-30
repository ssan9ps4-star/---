// =========================================================
// МИРОВОЙ СЕРВЕРНЫЙ БОСС ЗИМНЕГО ИВЕНТА: «ХОЗЯИН СТУЖИ»
// Файл: events/winter/winterBoss.js
// =========================================================

window.WinterWorldBoss = {
  bossId: 'winter_world_boss_2026',
  bossName: '❄️ Хозяин Стужи',
  maxHp: 700000,
  dps: 26,
  minLvl: 10,
  sortieSec: 180,
  armorMult: 0.5,
  sprite: 'events/winter/winter_boss.png',
  localSaveKey: 'stalker_winter_wb_state_v1',

  serverState: {
    hp: 700000,
    defeated: false,
    killerName: '',
    leaderboard: {}
  },

  fbRef: null,
  isHooked: false,

  init() {
    if (typeof WinterEvent !== 'undefined' && !WinterEvent.active) return;

    this.registerWinterLoot();
    this.loadLocalFallback();
    this.connectFirebasePool();
    this.hookNavigationAndRaid();
  },

  registerWinterLoot() {
    if (typeof ITEMS === 'undefined') return;
    ITEMS.winter_frost_shard = {
      id: 'winter_frost_shard',
      name: 'Осколок Хозяина Стужи',
      type: 'trophy',
      slot: 'trophy',
      sellPrice: 3500,
      icon: '💠'
    };
    ITEMS.winter_tree_star = {
      id: 'winter_tree_star',
      name: 'Аномальная звезда',
      type: 'trophy',
      slot: 'trophy',
      sellPrice: 2000,
      icon: '🌟'
    };
    ITEMS.winter_ushanka = {
      id: 'winter_ushanka',
      name: 'Ушанка «Буран»',
      type: 'armor',
      slot: 'head',
      def: 12,
      sellPrice: 1100,
      icon: '🧢',
      sprite: 'assets/img/items/shlem_raid1.png'
    };
    ITEMS.winter_suit = {
      id: 'winter_suit',
      name: 'Арктический комбинезон',
      type: 'armor',
      slot: 'chest',
      def: 15,
      sellPrice: 1500,
      icon: '🧥',
      sprite: 'assets/img/items/zary_armor.png'
    };
  },

  loadLocalFallback() {
    try {
      const raw = localStorage.getItem(this.localSaveKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.hp === 'number') this.serverState.hp = Math.max(0, Math.min(this.maxHp, parsed.hp));
        if (parsed.defeated) this.serverState.defeated = true;
        if (parsed.killerName) this.serverState.killerName = parsed.killerName;
        if (parsed.leaderboard && typeof parsed.leaderboard === 'object') {
          this.serverState.leaderboard = parsed.leaderboard;
        }
      }
    } catch (e) {}
  },

  saveLocalFallback() {
    try {
      localStorage.setItem(this.localSaveKey, JSON.stringify(this.serverState));
    } catch (e) {}
  },

  connectFirebasePool() {
    const tryBind = () => {
      if (typeof firebase === 'undefined' || !firebase.apps || !firebase.apps.length) return false;
      try {
        const db = firebase.database();
        this.fbRef = db.ref('events/winter_2026/world_boss');

        this.fbRef.on('value', (snap) => {
          const val = snap.val();
          if (!val) {
            this.fbRef.set({
              hp: this.maxHp,
              defeated: false,
              killerName: '',
              leaderboard: {}
            });
            return;
          }
          this.serverState.hp = typeof val.hp === 'number' ? Math.max(0, val.hp) : this.maxHp;
          this.serverState.defeated = Boolean(val.defeated || this.serverState.hp <= 0);
          this.serverState.killerName = val.killerName || '';
          this.serverState.leaderboard = val.leaderboard || {};
          this.saveLocalFallback();
          this.syncLiveUI();
        });
        return true;
      } catch (e) {
        return false;
      }
    };

    if (!tryBind()) {
      let attempts = 0;
      const timer = setInterval(() => {
        attempts += 1;
        if (tryBind() || attempts >= 15) clearInterval(timer);
      }, 1000);
    }
  },

  getMyUid() {
    if (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) return ZoneOnline.playerId;
    if (typeof state !== 'undefined' && state.playerId) return state.playerId;
    let uid = localStorage.getItem('stalker_local_uid');
    if (!uid) {
      uid = 'local_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('stalker_local_uid', uid);
    }
    return uid;
  },

  getMyName() {
    return (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Сталкер';
  },

  getSortedLeaderboard() {
    const entries = Object.entries(this.serverState.leaderboard || {}).map(([uid, info]) => ({
      uid,
      name: info.name || 'Сталкер',
      dmg: Math.max(0, Math.floor(info.dmg || 0))
    }));
    entries.sort((a, b) => b.dmg - a.dmg);
    return entries;
  },

  applyDamageToWorldBoss(rawDmg) {
    if (this.serverState.defeated || this.serverState.hp <= 0) return 0;

    const reducedDmg = Math.max(1, Math.floor(rawDmg * this.armorMult));
    const actualDmg = Math.min(reducedDmg, this.serverState.hp);
    if (actualDmg <= 0) return 0;

    const myUid = this.getMyUid();
    const myName = this.getMyName();

    if (this.fbRef) {
      this.fbRef.transaction((current) => {
        if (!current) {
          current = { hp: this.maxHp, defeated: false, killerName: '', leaderboard: {} };
        }
        if (current.defeated || current.hp <= 0) return current;

        const dealt = Math.min(reducedDmg, current.hp);
        current.hp = Math.max(0, current.hp - dealt);
        if (!current.leaderboard) current.leaderboard = {};
        const prevDmg = (current.leaderboard[myUid] && current.leaderboard[myUid].dmg) || 0;
        current.leaderboard[myUid] = {
          name: myName,
          dmg: prevDmg + dealt
        };

        if (current.hp <= 0) {
          current.defeated = true;
          current.killerName = myName;
        }
        return current;
      });
    } else {
      this.serverState.hp = Math.max(0, this.serverState.hp - actualDmg);
      if (!this.serverState.leaderboard[myUid]) {
        this.serverState.leaderboard[myUid] = { name: myName, dmg: 0 };
      }
      this.serverState.leaderboard[myUid].name = myName;
      this.serverState.leaderboard[myUid].dmg += actualDmg;

      if (this.serverState.hp <= 0) {
        this.serverState.defeated = true;
        this.serverState.killerName = myName;
      }
      this.saveLocalFallback();
      this.syncLiveUI();
    }

    return actualDmg;
  },
  hookNavigationAndRaid() {
    if (this.isHooked) return;
    this.isHooked = true;

    if (typeof NAV_ITEMS !== 'undefined' && Array.isArray(NAV_ITEMS)) {
      const raidNav = NAV_ITEMS.find(i => i.id === 'raid');
      if (raidNav) raidNav.minLvl = this.minLvl;
    }

    if (typeof UI !== 'undefined') {
      if (typeof UI.bindSideNav === 'function') UI.bindSideNav();

      if (typeof UI.handleNav === 'function') {
        const origHandleNav = UI.handleNav.bind(UI);
        UI.handleNav = (navId) => {
          if (navId === 'raid') {
            const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;
            if (lvl >= this.minLvl && lvl < 25) {
              if (typeof UI.openOverlay === 'function') {
                UI.openOverlay('💀 Рейд (Зимний ивент)', (body) => {
                  RaidBossMode.render(body);
                });
                return;
              }
            }
          }
          origHandleNav(navId);
        };
      }
    }

    if (typeof RaidBossMode === 'undefined') return;

    const origRenderLobby = RaidBossMode.renderLobby.bind(RaidBossMode);
    const origRenderArena = RaidBossMode.renderArena.bind(RaidBossMode);
    const origAutoPlayerTurn = RaidBossMode.autoPlayerTurn.bind(RaidBossMode);
    const origAutoBossTurn = RaidBossMode.autoBossTurn.bind(RaidBossMode);
    const origThrowGrenade = RaidBossMode.throwGrenade.bind(RaidBossMode);
    const origFinishRaid = RaidBossMode.finishRaid.bind(RaidBossMode);
    const origUpdateUI = RaidBossMode.updateUI.bind(RaidBossMode);

    RaidBossMode.renderLobby = (container) => {
      if (typeof RAID_BOSSES !== 'undefined' && Array.isArray(RAID_BOSSES)) {
        const idx = RAID_BOSSES.findIndex(b => b.id === this.bossId);
        if (idx !== -1) RAID_BOSSES.splice(idx, 1);
      }
      if (RaidBossMode.selectedBossId === this.bossId) {
        RaidBossMode.selectedBossId = null;
      }

      origRenderLobby(container);

      const lvl = typeof playerLevel === 'function' ? playerLevel() : 1;
      if (lvl < 25) {
        const firstStartBtn = container.querySelector('[data-start-raid]');
        if (firstStartBtn) {
          firstStartBtn.disabled = true;
          firstStartBtn.classList.add('disabled');
          const lbl = firstStartBtn.querySelector('#hrStartBtnLabel');
          const cost = firstStartBtn.querySelector('#hrStartBtnCost');
          if (lbl) lbl.textContent = '🔒 ДОСТУПНО С 25 УРОВНЯ';
          if (cost) cost.textContent = `Ваш ур.: ${lvl}`;
        }
      }

      this.appendWinterBossCard(container, lvl);
    };

    RaidBossMode.renderArena = (container) => {
      origRenderArena(container);
      if (RaidBossMode.activeRaid && RaidBossMode.activeRaid.bossId === this.bossId) {
        this.applyArenaStageClass();
      }
    };

    RaidBossMode.autoPlayerTurn = (boss, container) => {
      if (!boss || boss.id !== this.bossId) {
        origAutoPlayerTurn(boss, container);
        return;
      }
      this.worldBossPlayerShot(boss, container);
    };

    RaidBossMode.autoBossTurn = (boss, container) => {
      origAutoBossTurn(boss, container);
      if (boss && boss.id === this.bossId) {
        this.spawnClawSlashes();
      }
    };

    RaidBossMode.throwGrenade = (boss, container) => {
      if (!boss || boss.id !== this.bossId) {
        origThrowGrenade(boss, container);
        return;
      }
      this.worldBossGrenade(boss, container);
    };

    RaidBossMode.finishRaid = (win, boss, container, customFailMsg) => {
      if (!boss || boss.id !== this.bossId) {
        origFinishRaid(win, boss, container, customFailMsg);
        return;
      }
      this.finishWorldBossSortie(win, container, customFailMsg);
    };

    RaidBossMode.updateUI = (boss) => {
      if (!boss || boss.id !== this.bossId) {
        origUpdateUI(boss);
        return;
      }
      if (RaidBossMode.activeRaid) {
        RaidBossMode.activeRaid.currentHp = this.serverState.hp;
        RaidBossMode.activeRaid.maxHp = this.maxHp;
      }
      origUpdateUI(boss);
      this.applyArenaStageClass();
    };
  },

  getWorldBossObject() {
    return {
      id: this.bossId,
      name: this.bossName,
      hp: this.maxHp,
      dps: this.dps,
      entryTokens: 0,
      rewardRub: 15000,
      rewardTok: 50,
      rewardRep: 50,
      rewardXp: 1000,
      icon: '❄️',
      sprite: this.sprite,
      drops: [
        { id: 'winter_frost_shard', label: 'Участникам победы' },
        { id: 'winter_tree_star',   label: 'Участникам победы' }
      ],
      equipDrops: [
        { id: 'winter_ushanka', label: 'Топ-10 урона' },
        { id: 'winter_suit',    label: 'Топ-3 урона' }
      ]
    };
  },

  buildLootShowcaseHtml(bossObj) {
    const allLoot = [
      ...(bossObj.drops || []).map(d => ({ ...d, rarity: 'trophy' })),
      ...(bossObj.equipDrops || []).map(d => ({ ...d, rarity: 'equip' }))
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
      const condLabel = d.label ? ` (${d.label})` : '';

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
             data-loot-info="${name} · ${categoryLabel}${condLabel}"
             title="${name} — ${categoryLabel}${condLabel}">
          <div class="hr-loot-tile__icon">${visualHtml}</div>
          <div class="hr-loot-tile__name">${name}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="hr-rewards-bar" style="flex-direction:column; align-items:stretch; gap:8px;">
        <div style="display:flex; justify-content:space-between; width:100%; align-items:center; flex-wrap:wrap; gap:6px;">
          <span class="hr-rewards-title">НАГРАДА ЗА ПОБЕДУ СЕРВЕРА:</span>
          <div class="hr-rewards-list">
            <span class="rw-rub">+${fmt(bossObj.rewardRub)} ₽</span>
            <span class="rw-tok">+${bossObj.rewardTok} 🎫</span>
            <span class="rw-rep">+${bossObj.rewardRep} ⭐</span>
          </div>
        </div>
        <div class="hr-loot-showcase">
          <div class="hr-rewards-title" style="margin-bottom:6px;">ВОЗМОЖНАЯ ДОБЫЧА (НАЖМИТЕ ДЛЯ ОСМОТРА):</div>
          <div class="hr-loot-grid">${tilesHtml}</div>
          <div class="hr-loot-hint" id="wbLootHint">Наведите или нажмите на плитку трофея, чтобы осмотреть</div>
        </div>
      </div>
    `;
  },
  appendWinterBossCard(container, lvl) {
    if (!container) return;
    const lobby = container.querySelector('.hr-lobby');
    if (!lobby || lobby.querySelector('.wb-winter-card')) return;

    const bossObj = this.getWorldBossObject();
    const hp = this.serverState.hp;
    const defeated = this.serverState.defeated || hp <= 0;
    const maxHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
    const def = typeof totalDefense === 'function' ? totalDefense() : 0;
    const lb = this.getSortedLeaderboard();
    const myUid = this.getMyUid();
    const myEntry = lb.find(e => e.uid === myUid);
    const myRank = myEntry ? (lb.findIndex(e => e.uid === myUid) + 1) : 0;
    const rewardClaimed = localStorage.getItem('stalker_winter_wb_claimed_v1') === '1';

    const top10Html = lb.length === 0
      ? `<div class="small muted" style="text-align:center; padding:6px;">Пока никто не открыл огонь. Станьте первым!</div>`
      : lb.slice(0, 10).map((row, idx) => `
          <div class="wb-lb-row ${row.uid === myUid ? 'is-me' : ''} ${idx === 0 ? 'is-top1' : ''}">
            <span>${idx === 0 ? '👑' : `#${idx + 1}`} ${row.name}${row.uid === myUid ? ' (вы)' : ''}</span>
            <span>${fmt(row.dmg)} ур.</span>
          </div>
        `).join('');

    const card = document.createElement('div');
    card.className = 'hr-boss-card wb-winter-card';
    card.innerHTML = `
      <div class="hr-boss-card__visual">
        <div class="hr-danger-tag">${defeated ? 'ПОВЕРЖЕН СЕРВЕРОМ' : 'ЗИМНИЙ ИВЕНТ · 10+ УР.'}</div>
        <img src="${this.sprite}" alt="${this.bossName}" draggable="false"
             onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <div class="hr-boss-fallback" style="display:none;">❄️</div>
      </div>

      <div class="hr-boss-card__info">
        <div class="hr-boss-card__head">
          <div>
            <div class="hr-boss-card__name">${this.bossName}</div>
            <div class="hr-boss-card__subcode">ОБЩИЙ ПУЛ СЕРВЕРА · БЕЗ ВОЗРОЖДЕНИЯ · ВЫЛАЗКА 3 МИН.</div>
          </div>
          <div class="wb-armor-pill">🧊 Броня: урон -50%</div>
        </div>

        <div class="hr-stats-grid">
          <div class="hr-stat-box">
            <span class="hr-stat-lbl">HP СЕРВЕРА</span>
            <span class="hr-stat-val danger" id="wbLobbyHpVal">${fmt(hp)} / ${fmt(this.maxHp)}</span>
          </div>
          <div class="hr-stat-box">
            <span class="hr-stat-lbl">ВАШ ВКЛАД</span>
            <span class="hr-stat-val good">${myEntry ? `${fmt(myEntry.dmg)} (#${myRank})` : '0 ур.'}</span>
          </div>
          <div class="hr-stat-box">
            <span class="hr-stat-lbl">ВАШИ СТАТЫ</span>
            <span class="hr-stat-val good">${maxHp} HP · ${def} 🛡</span>
          </div>
        </div>

        ${this.buildLootShowcaseHtml(bossObj)}

        <div class="wb-leaderboard">
          <div class="wb-leaderboard__head">
            <span>🏆 Топ-10 урона сервера</span>
            <span>Участников: ${lb.length}</span>
          </div>
          <div class="wb-leaderboard__list" id="wbLeaderboardList" style="max-height:76px;">${top10Html}</div>
        </div>

        <div style="display:flex; flex-direction:column; gap:6px; margin-top:auto;">
          ${defeated ? `
            <div style="background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.45); border-radius:8px; padding:7px 10px; font-size:12px; color:#e0f2fe; text-align:center;">
              🏆 <b>Хозяин Стужи повержен!</b> Финальный удар: <b style="color:#fde047;">${this.serverState.killerName || 'Отряд сталкеров'}</b>
            </div>
            ${myEntry && !rewardClaimed ? `
              <button class="hr-start-btn" id="wbClaimServerRewardBtn">
                <span>🎁 ЗАБРАТЬ НАГРАДУ ЗА ПОБЕДУ СЕРВЕРА</span>
                <span class="hr-entry-cost">15 000 ₽ + Лут</span>
              </button>
            ` : `
              <button class="hr-start-btn disabled" disabled>
                <span>${rewardClaimed ? '✅ НАГРАДА ПОЛУЧЕНА' : '❄️ БОСС ПОВЕРЖЕН (ВЫ НЕ УЧАСТВОВАЛИ)'}</span>
                <span class="hr-entry-cost">Ивент завершён</span>
              </button>
            `}
          ` : `
            <button class="hr-start-btn" id="wbStartSortieBtn">
              <span>⚔️ НАЧАТЬ ПОШАГОВЫЙ ШТУРМ (3 МИН.)</span>
              <span class="hr-entry-cost">Бесплатно · Без лимита</span>
            </button>
          `}
        </div>
      </div>
    `;

    lobby.appendChild(card);

    const lootHintEl = card.querySelector('#wbLootHint');
    card.querySelectorAll('.hr-loot-tile').forEach(tile => {
      const showInfo = () => {
        card.querySelectorAll('.hr-loot-tile').forEach(t => t.classList.remove('active'));
        tile.classList.add('active');
        if (lootHintEl) lootHintEl.textContent = `🔍 ${tile.dataset.lootInfo}`;
      };
      tile.addEventListener('mouseenter', showInfo);
      tile.addEventListener('click', showInfo);
    });

    card.querySelector('#wbStartSortieBtn')?.addEventListener('click', () => {
      this.startSortie(container);
    });

    card.querySelector('#wbClaimServerRewardBtn')?.addEventListener('click', () => {
      this.claimFinalServerReward(container, lvl);
    });
  },
  startSortie(container) {
    if (this.serverState.defeated || this.serverState.hp <= 0) return;

    const bossObj = this.getWorldBossObject();
    const maxPlayerHp = typeof playerMaxHp === 'function' ? playerMaxHp() : 100;
    const nowSec = Math.floor(Date.now() / 1000);

    if (!Array.isArray(RAID_BOSSES)) window.RAID_BOSSES = [];
    if (!RAID_BOSSES.some(b => b.id === this.bossId)) {
      RAID_BOSSES.push(bossObj);
    }

    RaidBossMode.squadStats = {};
    RaidBossMode.activeRaid = {
      bossId: this.bossId,
      maxHp: this.maxHp,
      currentHp: this.serverState.hp,
      playerHp: maxPlayerHp,
      playerMaxHp: maxPlayerHp,
      isPlayerTurn: true,
      inArena: true,
      recoverUntil: 0,
      finished: false,
      grenadeReadyAt: 0,
      stimReadyAt: 0,
      stimTurns: 0,
      sortieDealt: 0,
      timeLeft: this.sortieSec,
      endAt: nowSec + this.sortieSec,
      lastTick: nowSec
    };

    RaidBossMode.save();
    RaidBossMode.renderArena(container);
  },

  applyArenaStageClass() {
    const rig = document.getElementById('heavyBossHolder');
    if (!rig) return;
    rig.classList.add('wb-is-winter');
  },

  spawnClawSlashes() {
    const arena = document.getElementById('heavyRaidArena');
    if (!arena) return;

    const old = arena.querySelector('.wb-claw-slashes');
    if (old) old.remove();

    const slashWrap = document.createElement('div');
    slashWrap.className = 'wb-claw-slashes';
    slashWrap.innerHTML = `
      <svg viewBox="0 0 200 200" fill="none" xmlns="http://w3.org">
        <path d="M165 25 C120 65, 80 110, 32 162" stroke="#e0f2fe" stroke-width="7" stroke-linecap="round"/>
        <path d="M182 48 C135 88, 95 132, 48 182" stroke="#7dd3fc" stroke-width="8" stroke-linecap="round"/>
        <path d="M142 15 C98 55, 60 98, 16 146" stroke="#bae6fd" stroke-width="6" stroke-linecap="round"/>
      </svg>
    `;
    arena.appendChild(slashWrap);
    setTimeout(() => slashWrap.remove(), 900);
  },

  worldBossPlayerShot(boss, container) {
    const ar = RaidBossMode.activeRaid;
    if (!ar || ar.finished) return;

    if (this.serverState.defeated || this.serverState.hp <= 0) {
      this.finishWorldBossSortie(true, container);
      return;
    }

    let baseDmg = Math.max(1, clickDamage());
    if ((ar.stimTurns || 0) > 0) {
      baseDmg = Math.floor(baseDmg * 1.5);
      ar.stimTurns -= 1;
    }

    const spread = Math.floor(Math.random() * Math.max(2, Math.round(baseDmg * 0.1)));
    const rawDmg = baseDmg + spread;
    const isCrit = Math.random() < 0.2;
    const totalRaw = isCrit ? rawDmg * 2 : rawDmg;

    const realDmg = this.applyDamageToWorldBoss(totalRaw);
    ar.currentHp = this.serverState.hp;
    ar.sortieDealt = (ar.sortieDealt || 0) + realDmg;

    const myUid = this.getMyUid();
    RaidBossMode.squadStats[myUid] = {
      name: this.getMyName(),
      dmg: ar.sortieDealt,
      equipped: state.equipped || {}
    };
    RaidBossMode.renderSquadLineup();
    RaidBossMode.animateFighterAttack(myUid);
    RaidBossMode.playHitEffects(realDmg, isCrit);

    if (typeof RaidSound !== 'undefined') {
      RaidSound.playShot(state.equipped.weapon === 'raid_rife1');
    }

    RaidBossMode.addLog(`🔫 Выстрел (броня -50%): -${fmt(realDmg)}${isCrit ? ' x2' : ''}`, isCrit ? 'crit' : 'damage');
    RaidBossMode.updateUI(boss);

    if (this.serverState.hp <= 0 || this.serverState.defeated) {
      this.finishWorldBossSortie(true, container);
      return;
    }

    ar.isPlayerTurn = false;
    RaidBossMode.save();
  },

  worldBossGrenade(boss, container) {
    const ar = RaidBossMode.activeRaid;
    if (!ar || ar.finished) return;
    if (Date.now() < (ar.grenadeReadyAt || 0)) {
      RaidBossMode.addLog('Граната ещё перезаряжается!', 'info');
      return;
    }

    ar.grenadeReadyAt = Date.now() + HEAVY_GRENADE_CD * 1000;
    const rawGren = 1500 + playerLevel() * 100;
    const realDmg = this.applyDamageToWorldBoss(rawGren);

    ar.currentHp = this.serverState.hp;
    ar.sortieDealt = (ar.sortieDealt || 0) + realDmg;

    const myUid = this.getMyUid();
    RaidBossMode.squadStats[myUid] = {
      name: this.getMyName(),
      dmg: ar.sortieDealt,
      equipped: state.equipped || {}
    };
    RaidBossMode.renderSquadLineup();
    RaidBossMode.animateFighterAttack(myUid);

    if (typeof RaidSound !== 'undefined') RaidSound.playExplosion();

    const arena = document.getElementById('heavyRaidArena');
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

    RaidBossMode.playHitEffects(realDmg, true);
    RaidBossMode.addLog(`💣 Граната (броня -50%): -${fmt(realDmg)}`, 'crit');

    if (this.serverState.hp <= 0 || this.serverState.defeated) {
      this.finishWorldBossSortie(true, container);
      return;
    }

    RaidBossMode.save();
    RaidBossMode.updateUI(boss);
  },

  finishWorldBossSortie(serverKilled, container, customMsg) {
    const ar = RaidBossMode.activeRaid;
    if (!ar) return;

    const dealt = Math.max(0, Math.floor(ar.sortieDealt || 0));
    const bonusRub = Math.max(50, Math.floor(dealt / 4));
    const bonusXp = Math.max(30, Math.min(250, Math.floor(dealt / 12)));

    ar.finished = true;
    ar.inArena = false;
    RaidBossMode.clearTimers();
    RaidBossMode.clearSave();

    if (typeof state !== 'undefined') {
      state.rubles = (state.rubles || 0) + bonusRub;
      if (typeof addXp === 'function') addXp(bonusXp);
      if (typeof saveState === 'function') saveState(true);
      if (typeof UI !== 'undefined') UI.updateResources();
    }

    const title = serverKilled
      ? '🏆 ХОЗЯИН СТУЖИ ПОВЕРЖЕН СЕРВЕРОМ!'
      : (customMsg ? '❄️ ВЫЛАЗКА ЗАВЕРШЕНА' : '⏱ ВРЕМЯ ВЫЛАЗКИ ВЫШЛО');

    const arena = document.getElementById('heavyRaidArena');
    if (arena) {
      const box = document.createElement('div');
      box.className = 'raid-result good';
      box.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:25;width:min(360px,90%);text-align:center;padding:18px;border-color:rgba(56,189,248,0.65);';
      box.innerHTML = `
        <div class="bold" style="color:#7dd3fc;margin-bottom:6px;font-size:18px;">${title}</div>
        <div class="small" style="color:#e0f2fe;margin-bottom:10px;line-height:1.45;">
          Урон за вылазку: <b style="color:#fde047;">${fmt(dealt)}</b> (зачислен в общий рейтинг)<br>
          Расчёт за вылазку: <b style="color:#bef264;">+${fmt(bonusRub)} ₽</b> и <b style="color:#7dd3fc;">+${bonusXp} XP</b>
        </div>
        <button class="btn sm full primary" id="wbSortieDoneBtn">В лобби рейдов</button>
      `;
      arena.appendChild(box);
      document.getElementById('wbSortieDoneBtn')?.addEventListener('click', () => {
        RaidBossMode.renderLobby(container);
      });
    } else if (container) {
      RaidBossMode.renderLobby(container);
    }
  },

  claimFinalServerReward(container, lvl) {
    if (localStorage.getItem('stalker_winter_wb_claimed_v1') === '1') return;

    const lb = this.getSortedLeaderboard();
    const myUid = this.getMyUid();
    const rank = lb.findIndex(e => e.uid === myUid) + 1;
    if (rank <= 0) return;

    let rub = 15000;
    let tok = 50;
    const itemsToGive = ['winter_frost_shard', 'winter_tree_star'];

    if (rank === 1) {
      rub += 50000;
      tok += 150;
      itemsToGive.push('winter_suit', 'winter_ushanka');
    } else if (rank <= 3) {
      rub += 30000;
      tok += 100;
      itemsToGive.push('winter_suit');
    } else if (rank <= 10) {
      rub += 15000;
      tok += 50;
      itemsToGive.push('winter_ushanka');
    }

    if (typeof state !== 'undefined') {
      state.rubles = (state.rubles || 0) + rub;
      state.tokens = (state.tokens || 0) + tok;
      state.reputation = (state.reputation || 0) + 50;
      itemsToGive.forEach(id => {
        if (typeof addItem === 'function') addItem(id);
        else if (Array.isArray(state.backpack)) state.backpack.push(id);
      });
      if (typeof addXp === 'function') addXp(1000);
      if (typeof saveState === 'function') saveState(true);
      if (typeof UI !== 'undefined') UI.updateResources();
    }

    localStorage.setItem('stalker_winter_wb_claimed_v1', '1');
    if (typeof pushMessage === 'function') {
      pushMessage(`🏆 Награда за Хозяина Стужи (#${rank} место): +${fmt(rub)} ₽, +${tok} 🎫 и зимний лут!`, 'good');
    }
    RaidBossMode.renderLobby(container);
  },

  syncLiveUI() {
    const hpEl = document.getElementById('wbLobbyHpVal');
    if (hpEl) {
      hpEl.textContent = `${fmt(this.serverState.hp)} / ${fmt(this.maxHp)}`;
    }
    if (RaidBossMode.activeRaid && RaidBossMode.activeRaid.bossId === this.bossId) {
      RaidBossMode.activeRaid.currentHp = this.serverState.hp;
      RaidBossMode.updateUI(this.getWorldBossObject());
    }
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => WinterWorldBoss.init());
} else {
  WinterWorldBoss.init();
}
