// =========================================================
// ОНЛАЙН-СЕТЬ: РАЦИЯ, ДРУЗЬЯ, ОБЛАЧНОЕ СОХРАНЕНИЕ И РЕЙДЫ (js/online.js)
// =========================================================

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBA40cVPYmFB-s8iVoHg_2W1x0w-MMYV_w",
  authDomain: ["stalketonnelzone", "firebaseapp", "com"].join("."),
  databaseURL: "https://" + ["stalketonnelzone-default-rtdb", "firebaseio", "com"].join("."),
  projectId: "stalketonnelzone",
  storageBucket: ["stalketonnelzone", "firebasestorage", "app"].join("."),
  messagingSenderId: "242567451794",
  appId: "1:242567451794:web:0ad8520daaaa3131fd424b"
};

const ONLINE_LOC_NAMES = {
  camp: '🔥 Привал',
  cordon_dogs: '🚧 Ржавая насыпь',
  metro_tunnel: '🚇 Сырой тупик',
  collectors: '🌊 Затопленный шлюз',
  dead_avenue: '🌉 Разбитый виадук',
  anomalous_park: '🌀 Пепельный разлом',
  great_library: '🏛️ Старый архив',
  chimera_lair: '💀 Гнездо Альфы'
};

const FRIENDS_SAVE_KEY = 'stalker_friends_v1';

const ZoneOnline = {
  db: null,
  playerId: null,
  roomCode: 'sector_main',
  chatMessages: [],
  onlinePlayers: {},
  friends: {},
  _hitsRef: null,
  _processedHitIds: new Set(),
  activeTab: 'chat',
  _cloudSaveTimer: null,
  _cloudReady: false,

  loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  },

  loadFriends() {
    try {
      this.friends = JSON.parse(localStorage.getItem(FRIENDS_SAVE_KEY) || '{}');
    } catch (e) {
      this.friends = {};
    }
  },

  saveFriends() {
    localStorage.setItem(FRIENDS_SAVE_KEY, JSON.stringify(this.friends));
    this.scheduleCloudSave(true);
  },

  addFriend(uid, name = '') {
    const cleanId = (uid || '').trim();
    if (!cleanId || cleanId === this.playerId) {
      if (typeof pushMessage === 'function') pushMessage('Некорректный ID КПК', 'bad');
      return;
    }
    const onlineInfo = this.onlinePlayers[cleanId];
    this.friends[cleanId] = {
      name: (onlineInfo && onlineInfo.name) || name || cleanId,
      addedAt: Date.now()
    };
    this.saveFriends();
    this.updateRadioUI();
    if (typeof pushMessage === 'function') {
      pushMessage(`🤝 ${this.friends[cleanId].name} добавлен в друзья!`, 'good');
    }
  },

  removeFriend(uid) {
    if (!this.friends[uid]) return;
    const name = this.friends[uid].name;
    delete this.friends[uid];
    this.saveFriends();
    this.updateRadioUI();
    if (typeof pushMessage === 'function') {
      pushMessage(`Удалён из друзей: ${name}`, 'info');
    }
  },

  isFriend(uid) {
    return Boolean(this.friends && this.friends[uid]);
  },

  // === ОБЛАЧНОЕ СОХРАНЕНИЕ В FIREBASE ===
  scheduleCloudSave(immediate = false) {
    if (!this.db || !this.playerId || !this._cloudReady || typeof state === 'undefined') return;
    clearTimeout(this._cloudSaveTimer);

    const pushToCloud = () => {
      const savedAt = state.lastSavedAt || Date.now();
      const payload = {
        state: JSON.parse(JSON.stringify(state)),
        friends: this.friends || {},
        updatedAt: savedAt
      };
      this.db.ref(`saves/${this.playerId}`).set(payload).catch(err => {
        console.warn('Ошибка облачного сохранения:', err);
      });
    };

    if (immediate) {
      pushToCloud();
    } else {
      this._cloudSaveTimer = setTimeout(pushToCloud, 600);
    }
  },
  async syncCloudSaveOnStart() {
    if (!this.db || !this.playerId || typeof state === 'undefined') return;
    try {
      const snap = await this.db.ref(`saves/${this.playerId}`).once('value');
      const cloud = snap.val();

      if (cloud && cloud.state) {
        const localTime = state.lastSavedAt || 0;
        const cloudTime = cloud.state.lastSavedAt || cloud.updatedAt || 0;

        if (cloudTime > localTime) {
          Object.assign(state, structuredClone(defaultState), cloud.state);
          state.equipped = { ...structuredClone(defaultState.equipped), ...(cloud.state.equipped || {}) };
          state.skills = { ...structuredClone(defaultState.skills), ...(cloud.state.skills || {}) };
          state.quests = { ...structuredClone(defaultState.quests), ...(cloud.state.quests || {}) };

          if (cloud.friends && typeof cloud.friends === 'object') {
            this.friends = { ...this.friends, ...cloud.friends };
            localStorage.setItem(FRIENDS_SAVE_KEY, JSON.stringify(this.friends));
          }

          localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(state));
          if (typeof UI !== 'undefined') {
            UI.updateResources();
            UI.bindSideNav();
            const nickEl = document.getElementById('nicknameDisplay');
            if (nickEl) nickEl.textContent = state.nickname || 'Ворон';
          }
          if (typeof updateAllPaperDolls === 'function') updateAllPaperDolls();
          if (typeof restoreLastScreen === 'function') restoreLastScreen();
          if (typeof pushMessage === 'function') pushMessage('☁️ Прогресс восстановлен из облака!', 'good');
        }
      }
    } catch (e) {
      console.warn('Ошибка чтения облачного сохранения:', e);
    } finally {
      this._cloudReady = true;
      this.scheduleCloudSave(true);
    }
  },
  async init() {
    this.loadFriends();

    if (typeof firebase === 'undefined') {
      try {
        const host = ["www", "gstatic", "com"].join(".");
        const base = `https://${host}/firebasejs/10.12.2`;
        await this.loadScript(`${base}/firebase-app-compat.js`);
        await this.loadScript(`${base}/firebase-database-compat.js`);
      } catch (e) {
        console.error('Не удалось загрузить Firebase SDK:', e);
        return;
      }
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }

    this.db = firebase.database();
    this.playerId = localStorage.getItem('stalker_uid') || ('st_' + Math.random().toString(36).slice(2, 8));
    localStorage.setItem('stalker_uid', this.playerId);

    await this.syncCloudSaveOnStart();
    if (typeof ZoneClan !== 'undefined') ZoneClan.init(this.db); // [UPD]
    this.registerPresence();
    this.listenChat();
    this.startListeningFriendHits();
    this.renderRadioWidget();
  },

  getActivePlayersEntries() {
    const now = Date.now();
    const TIMEOUT_MS = 25000;
    return Object.entries(this.onlinePlayers || {}).filter(([uid, p]) => {
      if (uid === this.playerId) return true;
      if (!p || typeof p.lastSeen !== 'number') return false;
      return (now - p.lastSeen) <= TIMEOUT_MS;
    });
  },

  registerPresence() {
    const myRef = this.db.ref(`rooms/${this.roomCode}/players/${this.playerId}`);
    const getLocId = () => {
      if (typeof OutpostScene !== 'undefined' && OutpostScene.isOpen) return 'cordon_dogs';
      if (typeof TunnelScene !== 'undefined' && TunnelScene.isOpen) return 'metro_tunnel';
      return (typeof state !== 'undefined' && state.currentLocationId) ? state.currentLocationId : 'camp';
    };

    const updateData = () => {
      const inRaid = typeof RaidBossMode !== 'undefined' && Boolean(RaidBossMode.activeRaid && !RaidBossMode.activeRaid.finished && RaidBossMode.activeRaid.inArena);
      return {
        name: (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Ворон',
        lvl: typeof playerLevel === 'function' ? playerLevel() : 1,
        loc: getLocId(),
        inRaid,
        raidBossId: inRaid ? RaidBossMode.activeRaid.bossId : null,
        equipped: (typeof state !== 'undefined' && state.equipped) ? state.equipped : {},
        lastSeen: firebase.database.ServerValue.TIMESTAMP
      };
    };

    myRef.set(updateData());
    myRef.onDisconnect().remove();
    setInterval(() => myRef.update(updateData()), 8000);

    this.db.ref(`rooms/${this.roomCode}/players`).on('value', snap => {
      this.onlinePlayers = snap.val() || {};
      let namesUpdated = false;
      Object.keys(this.friends).forEach(fId => {
        if (this.onlinePlayers[fId]?.name && this.friends[fId].name !== this.onlinePlayers[fId].name) {
          this.friends[fId].name = this.onlinePlayers[fId].name;
          namesUpdated = true;
        }
      });
      if (namesUpdated) this.saveFriends();
      this.updateRadioUI();
      if (typeof RaidBossMode !== 'undefined' && typeof RaidBossMode.renderSquadLineup === 'function') {
        RaidBossMode.renderSquadLineup();
      }
    });
  },
  listenChat() {
    const CHAT_TTL_MS = 5 * 60 * 1000;
    const chatRef = this.db.ref(`rooms/${this.roomCode}/chat`).limitToLast(25);
    chatRef.on('value', snap => {
      const data = snap.val() || {};
      const now = Date.now();
      const fresh = [];

      Object.entries(data).forEach(([key, msg]) => {
        if (!msg) return;
        const msgTs = typeof msg.ts === 'number' ? msg.ts : null;
        if (msgTs && (now - msgTs) >= CHAT_TTL_MS) {
          this.db.ref(`rooms/${this.roomCode}/chat/${key}`).remove().catch(() => {});
        } else {
          fresh.push(msg);
        }
      });

      this.chatMessages = fresh;
      this.updateRadioUI();
    });

    if (!this._chatCleanupTimer) {
      this._chatCleanupTimer = setInterval(() => {
        const now = Date.now();
        const beforeCount = this.chatMessages.length;
        this.chatMessages = this.chatMessages.filter(m => typeof m.ts !== 'number' || (now - m.ts) < CHAT_TTL_MS);
        if (this.chatMessages.length !== beforeCount) {
          this.updateRadioUI();
        }
      }, 10000);
    }
  },

  sendChatMessage(text) {
    const clean = (text || '').trim().slice(0, 120);
    if (!clean || !this.db) return;

    this.db.ref(`rooms/${this.roomCode}/chat`).push({
      uid: this.playerId,
      name: (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Ворон',
      lvl: typeof playerLevel === 'function' ? playerLevel() : 1,
      text: clean,
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      ts: firebase.database.ServerValue.TIMESTAMP
    });
  },

  // === ПЕРЕКРЁСТНЫЙ УРОН ДРУЗЕЙ В ТЯЖЁЛОМ РЕЙДЕ ===
  broadcastRaidHit(bossId, dmg, isCrit = false, isGrenade = false) {
    if (!this.db || !bossId || !dmg || dmg <= 0) return;
    const playerName = (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Ворон';
    const hitRef = this.db.ref(`rooms/${this.roomCode}/raid_hits`).push();
    hitRef.set({
      fromUid: this.playerId,
      fromName: playerName,
      fromLvl: typeof playerLevel === 'function' ? playerLevel() : 1,
      equipped: (typeof state !== 'undefined' && state.equipped) ? state.equipped : {},
      bossId,
      dmg: Math.floor(dmg),
      isCrit: Boolean(isCrit),
      isGrenade: Boolean(isGrenade),
      targetFriends: Object.keys(this.friends || {}),
      ts: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
      setTimeout(() => hitRef.remove().catch(() => {}), 15000);
    }).catch(() => {});
  },

  startListeningFriendHits() {
    if (!this.db) return;
    if (this._hitsRef) this._hitsRef.off();

    const startTime = Date.now() - 2000;
    this._hitsRef = this.db.ref(`rooms/${this.roomCode}/raid_hits`).limitToLast(30);
    this._hitsRef.on('child_added', snap => {
      const hitId = snap.key;
      if (!hitId || this._processedHitIds.has(hitId)) return;
      this._processedHitIds.add(hitId);
      if (this._processedHitIds.size > 100) {
        const first = this._processedHitIds.values().next().value;
        this._processedHitIds.delete(first);
      }

      const hit = snap.val();
      if (!hit || hit.fromUid === this.playerId) return;
      if (typeof hit.ts === 'number' && hit.ts < startTime) return;

      const mutualFriend = this.isFriend(hit.fromUid) || (Array.isArray(hit.targetFriends) && hit.targetFriends.includes(this.playerId));
      if (!mutualFriend) return;

      if (typeof RaidBossMode !== 'undefined' && typeof RaidBossMode.receiveFriendDamage === 'function') {
        RaidBossMode.receiveFriendDamage(hit);
      }
    });
  },
  renderRadioWidget() {
    if (document.getElementById('zoneRadioWidget')) return;
    const widget = document.createElement('div');
    widget.id = 'zoneRadioWidget';
    widget.style.cssText = `
      position: fixed; left: 12px; bottom: 12px; z-index: 55;
      width: min(335px, 88vw); background: rgba(11, 14, 8, 0.92);
      border: 1px solid rgba(132, 204, 22, 0.45); border-radius: 10px;
      padding: 8px 10px; font-family: 'Rajdhani', sans-serif; color: #e7f7c8;
      box-shadow: 0 8px 24px rgba(0,0,0,0.75);
    `;
    widget.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:6px; font-size:11px; font-weight:700;">
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <button id="radioTabChat" class="btn sm primary" style="padding:2px 7px; font-size:10.5px;">💬 Эфир</button>
          <button id="radioTabFriends" class="btn sm" style="padding:2px 7px; font-size:10.5px;">🤝 Друзья (<span id="radioFriendsCount">0</span>)</button>
          <button id="radioTabPlayers" class="btn sm" style="padding:2px 7px; font-size:10.5px;">👥 Сеть (<span id="radioOnlineCount">1</span>)</button>
        </div>
        <button id="radioToggleBtn" class="btn sm" style="padding:2px 6px; font-size:10px;">—</button>
      </div>

      <div id="radioBody">
        <div id="radioPaneChat">
          <div id="radioChatList" style="height:88px; overflow-y:auto; font-size:11.5px; line-height:1.35; margin-bottom:6px; background:rgba(0,0,0,0.45); padding:5px 7px; border-radius:6px;"></div>
          <div style="display:flex; gap:5px;">
            <input id="radioInput" type="text" placeholder="Сообщение в эфир..." style="flex:1; min-width:0; padding:5px 8px; background:#090c07; border:1px solid #3d4a24; border-radius:6px; color:#fff; font-size:12px;">
            <button id="radioSendBtn" class="btn sm primary">▶</button>
          </div>
        </div>

        <div id="radioPaneFriends" style="display:none;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:10.5px; color:#a3b18a; margin-bottom:5px; background:rgba(0,0,0,0.45); padding:4px 7px; border-radius:5px;">
            <span>☁️ ID для друзей: <b id="myStalkerUid" style="color:#fde68a;">...</b></span>
            <button id="copyMyUidBtn" class="btn sm" style="padding:1px 6px; font-size:9.5px;">Копировать</button>
          </div>
          <div id="radioFriendsList" style="height:74px; overflow-y:auto; font-size:11.5px; background:rgba(0,0,0,0.45); padding:5px 7px; border-radius:6px; margin-bottom:5px;"></div>
          <div style="display:flex; gap:5px;">
            <input id="friendIdInput" type="text" placeholder="ID КПК друга (st_...)..." style="flex:1; min-width:0; padding:4px 7px; background:#090c07; border:1px solid #3d4a24; border-radius:6px; color:#fff; font-size:11.5px;">
            <button id="addFriendByIdBtn" class="btn sm primary" style="padding:4px 8px;">+ Друг</button>
          </div>
        </div>

        <div id="radioPanePlayers" style="display:none; flex-direction:column; gap:4px; height:128px; overflow-y:auto; font-size:11.5px; background:rgba(0,0,0,0.45); padding:6px 8px; border-radius:6px;"></div>
      </div>
    `;
    document.body.appendChild(widget);

    const myIdEl = document.getElementById('myStalkerUid');
    if (myIdEl) myIdEl.textContent = this.playerId;

    document.getElementById('copyMyUidBtn')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(this.playerId);
      if (typeof pushMessage === 'function') pushMessage(`ID КПК скопирован: ${this.playerId}`, 'good');
    });

    document.getElementById('addFriendByIdBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('friendIdInput');
      if (inp && inp.value.trim()) {
        this.addFriend(inp.value.trim());
        inp.value = '';
      }
    });

    document.getElementById('radioTabChat')?.addEventListener('click', () => { this.activeTab = 'chat'; this.switchRadioTab(); });
    document.getElementById('radioTabFriends')?.addEventListener('click', () => { this.activeTab = 'friends'; this.switchRadioTab(); });
    document.getElementById('radioTabPlayers')?.addEventListener('click', () => { this.activeTab = 'players'; this.switchRadioTab(); });

    document.getElementById('radioSendBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('radioInput');
      if (inp && inp.value.trim()) {
        this.sendChatMessage(inp.value);
        inp.value = '';
      }
    });

    document.getElementById('radioInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('radioSendBtn')?.click();
    });

    document.getElementById('radioToggleBtn')?.addEventListener('click', (e) => {
      const body = document.getElementById('radioBody');
      if (!body) return;
      const hidden = body.style.display === 'none';
      body.style.display = hidden ? 'block' : 'none';
      e.target.textContent = hidden ? '—' : '+';
    });
  },
  switchRadioTab() {
    const tabs = {
      chat: [document.getElementById('radioTabChat'), document.getElementById('radioPaneChat'), 'block'],
      friends: [document.getElementById('radioTabFriends'), document.getElementById('radioPaneFriends'), 'block'],
      players: [document.getElementById('radioTabPlayers'), document.getElementById('radioPanePlayers'), 'flex']
    };
    Object.entries(tabs).forEach(([key, [btn, pane, displayMode]]) => {
      if (btn) btn.classList.toggle('primary', this.activeTab === key);
      if (pane) pane.style.display = this.activeTab === key ? displayMode : 'none';
    });
    this.updateRadioUI();
  },

  updateRadioUI() {
    const entries = this.getActivePlayersEntries();
    const friendEntries = Object.entries(this.friends || {});

    const countEl = document.getElementById('radioOnlineCount');
    if (countEl) countEl.textContent = Math.max(1, entries.length);

    const fCountEl = document.getElementById('radioFriendsCount');
    if (fCountEl) fCountEl.textContent = friendEntries.length;

    const listEl = document.getElementById('radioChatList');
    if (listEl) {
      const now = Date.now();
      const visibleMessages = this.chatMessages.filter(m => typeof m.ts !== 'number' || (now - m.ts) < 5 * 60 * 1000);
      listEl.innerHTML = visibleMessages.map(m => {
        const clanTag = (typeof ZoneClan !== 'undefined') ? ZoneClan.getTagPrefix(m.uid) : ''; // [UPD]
        const friendMark = this.isFriend(m.uid) ? '🤝 ' : '';
        return `<div><span style="color:#8a8f78;">[${m.time}]</span> <b style="color:${this.isFriend(m.uid) ? '#a3e635' : '#fde68a'};">${friendMark}${clanTag}${m.name} (${m.lvl} ур.):</b> ${m.text}</div>`;
      }).join('') || '<div style="color:#8a8f78;">Эфир чист. Напишите первым...</div>';
      listEl.scrollTop = listEl.scrollHeight;
    }

    const fListEl = document.getElementById('radioFriendsList');
    if (fListEl) {
      if (friendEntries.length === 0) {
        fListEl.innerHTML = '<div style="color:#8a8f78;">Список друзей пуст. Добавьте во вкладке «Сеть» или по ID.</div>';
      } else {
        const activeIds = new Set(entries.map(([uid]) => uid));
        fListEl.innerHTML = friendEntries.map(([uid, f]) => {
          const online = activeIds.has(uid) ? this.onlinePlayers[uid] : null;
          const clanTag = (typeof ZoneClan !== 'undefined') ? ZoneClan.getTagPrefix(uid) : '';
          const status = online
            ? (online.inRaid ? '<span style="color:#f87171;">💀 В рейде</span>' : `<span style="color:#84cc16;">● ${online.lvl} ур.</span>`)
            : '<span style="color:#6b7280;">○ оффлайн</span>';
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:3px 0; border-bottom:1px dashed rgba(132,204,22,0.18);">
              <span style="color:#fde68a; font-weight:700;">🤝 ${clanTag}${f.name}</span>
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:10px;">${status}</span>
                <button class="btn sm danger" data-del-friend="${uid}" style="padding:1px 5px; font-size:9px;">✕</button>
              </div>
            </div>
          `;
        }).join('');

        fListEl.querySelectorAll('[data-del-friend]').forEach(btn => {
          btn.addEventListener('click', () => this.removeFriend(btn.dataset.delFriend));
        });
      }
    }

    const plPane = document.getElementById('radioPanePlayers');
    if (plPane) {
      plPane.innerHTML = entries.map(([uid, p]) => {
        const isMe = uid === this.playerId;
        const friend = this.isFriend(uid);
        const clanTag = (typeof ZoneClan !== 'undefined') ? ZoneClan.getTagPrefix(uid) : '';
        const locLabel = p.inRaid ? '💀 В рейде' : (ONLINE_LOC_NAMES[p.loc] || '🔥 Привал');
        const actionBtn = isMe
          ? '<span style="color:#8a8f78; font-size:10px;">(вы)</span>'
          : friend
            ? '<span style="color:#a3e635; font-size:10px;">🤝 Друг</span>'
            : `<button class="btn sm primary" data-add-friend="${uid}" style="padding:1px 6px; font-size:9.5px;">+ Друг</button>`;

        return `
          <div style="display:flex; flex-direction:column; gap:3px; width:100%; flex-shrink:0; padding:5px 7px; background:rgba(16,20,12,0.85); border:1px solid rgba(132,204,22,0.2); border-radius:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <div style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                <span style="color:#84cc16;">●</span>
                <b style="color:${isMe ? '#bef264' : '#fde68a'};">${clanTag}${p.name || 'Ворон'}</b>
                <span style="color:#7dd3fc; font-size:10px;">${p.lvl || 1} ур.</span>
              </div>
              <div style="flex-shrink:0;">${actionBtn}</div>
            </div>
            <div style="font-size:10.5px; color:#a3b18a; padding-left:11px;">
              ${locLabel}
            </div>
          </div>
        `;
      }).join('') || '<div style="color:#8a8f78;">Поиск сигналов КПК...</div>';

      plPane.querySelectorAll('[data-add-friend]').forEach(btn => {
        btn.addEventListener('click', () => this.addFriend(btn.dataset.addFriend));
      });
    }
  }
};

document.addEventListener('DOMContentLoaded', () => ZoneOnline.init());
