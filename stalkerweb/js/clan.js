// =========================================================
// КЛАНОВАЯ СИСТЕМА (ГРУППИРОВКИ, КАЗНА И СОСТАВ)
// =========================================================

const CLAN_CREATE_COST_RUB = 10000;
const CLAN_CREATE_COST_TOK = 25;
const CLAN_MAX_MEMBERS = 10;
const CLAN_SAVE_KEY = 'stalker_clan_id_v1';

const ZoneClan = {
  db: null,
  clanId: null,
  clanData: null,
  allClans: {},
  _clanListener: null,
  _listListener: null,

  init() {
    const savedId = localStorage.getItem(CLAN_SAVE_KEY);
    if (savedId && !this.clanId) {
      this.clanId = savedId;
    }

    if (this.db) return;
    if (typeof firebase === 'undefined' || !firebase.apps || !firebase.apps.length) return;
    this.db = firebase.database();

    if (this.clanId) {
      this.subscribeToClan(this.clanId);
    }
    this.subscribeToClansList();
  },

  getMyUid() {
    if (typeof ZoneOnline !== 'undefined' && ZoneOnline.playerId) return ZoneOnline.playerId;
    return localStorage.getItem('stalker_online_uid_v1') || 'guest';
  },

  getMyName() {
    return (typeof state !== 'undefined' && state.nickname) ? state.nickname : 'Сталкер';
  },

  getTagPrefix(uid) {
    const targetUid = uid || this.getMyUid();
    if (this.clanData && this.clanData.members && this.clanData.members[targetUid] && this.clanData.tag) {
      return `[${this.clanData.tag}] `;
    }
    for (const cdata of Object.values(this.allClans || {})) {
      if (cdata && cdata.members && cdata.members[targetUid] && cdata.tag) {
        return `[${cdata.tag}] `;
      }
    }
    return '';
  },

  // Безопасная заглушка для совместимости с расчётом статов в state.js
  getBuffs() {
    return {
      dmgMult: 1,
      bonusHp: 0,
      bonusDef: 0,
      xpMult: 1,
      medCdReduce: 0,
      hasClan: Boolean(this.clanId && this.clanData)
    };
  },

  // --- СИНХРОНИЗАЦИЯ С FIREBASE ---
  subscribeToClansList() {
    if (!this.db || this._listListener) return;
    const ref = this.db.ref('clans');
    this._listListener = ref.on('value', (snap) => {
      this.allClans = snap.val() || {};
      const myUid = this.getMyUid();
      if (!this.clanId) {
        for (const [cid, cdata] of Object.entries(this.allClans)) {
          if (cdata && cdata.members && cdata.members[myUid]) {
            this.clanId = cid;
            localStorage.setItem(CLAN_SAVE_KEY, cid);
            this.subscribeToClan(cid);
            break;
          }
        }
      }
      if (this.isOverlayOpen()) {
        const body = document.getElementById('overlayBody');
        if (body) this.render(body);
      }
    });
  },

  subscribeToClan(cid) {
    if (!this.db || !cid) return;
    if (this._clanListener) {
      this.db.ref(`clans/${this._clanListener.cid}`).off('value', this._clanListener.fn);
    }
    const ref = this.db.ref(`clans/${cid}`);
    const fn = ref.on('value', (snap) => {
      const val = snap.val();
      const myUid = this.getMyUid();
      if (!val || !val.members || !val.members[myUid]) {
        this.clanId = null;
        this.clanData = null;
        localStorage.removeItem(CLAN_SAVE_KEY);
        if (typeof UI !== 'undefined') UI.updateResources();
      } else {
        this.clanData = val;
        if (typeof UI !== 'undefined') UI.updateResources();
      }
      if (this.isOverlayOpen()) {
        const body = document.getElementById('overlayBody');
        if (body) this.render(body);
      }
    });
    this._clanListener = { cid, fn };
  },

  isOverlayOpen() {
    const ov = document.getElementById('overlay');
    const title = document.getElementById('overlayTitle');
    const txt = title ? title.textContent : '';
    return Boolean(ov && ov.classList.contains('show') && (txt.includes('Клан') || txt.includes('Группировка')));
  },
  // --- ДЕЙСТВИЯ: СОЗДАНИЕ, ВСТУПЛЕНИЕ, КАЗНА, УПРАВЛЕНИЕ ---
  async createClan(name, tag, motto) {
    this.init();
    if (!this.db) {
      pushMessage('Нет связи с сервером группировок', 'bad');
      return;
    }
    if (this.clanId) {
      pushMessage('Вы уже состоите в клане', 'bad');
      return;
    }

    const cleanName = String(name || '').trim().slice(0, 22);
    const cleanTag = String(tag || '').trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '').slice(0, 4);
    const cleanMotto = String(motto || '').trim().slice(0, 60) || 'Свобода и братство в Зоне.';

    if (cleanName.length < 3) {
      pushMessage('Название клана должно быть от 3 символов', 'bad');
      return;
    }
    if (cleanTag.length < 2) {
      pushMessage('Тег клана должен быть от 2 до 4 символов', 'bad');
      return;
    }
    if ((state.rubles || 0) < CLAN_CREATE_COST_RUB || (state.tokens || 0) < CLAN_CREATE_COST_TOK) {
      pushMessage(`Нужно ${fmt(CLAN_CREATE_COST_RUB)} ₽ и ${CLAN_CREATE_COST_TOK} 🎫`, 'bad');
      return;
    }

    const duplicate = Object.values(this.allClans).some(c =>
      c && (String(c.name).toLowerCase() === cleanName.toLowerCase() || String(c.tag).toUpperCase() === cleanTag)
    );
    if (duplicate) {
      pushMessage('Клан с таким названием или тегом уже существует', 'bad');
      return;
    }

    state.rubles -= CLAN_CREATE_COST_RUB;
    state.tokens -= CLAN_CREATE_COST_TOK;
    if (typeof saveState === 'function') saveState();
    if (typeof UI !== 'undefined') UI.updateResources();

    const myUid = this.getMyUid();
    const newRef = this.db.ref('clans').push();
    const cid = newRef.key;

    const initialData = {
      id: cid,
      name: cleanName,
      tag: cleanTag,
      motto: cleanMotto,
      leaderUid: myUid,
      treasury: 0,
      createdAt: Date.now(),
      members: {
        [myUid]: {
          name: this.getMyName(),
          role: 'leader',
          lvl: typeof playerLevel === 'function' ? playerLevel() : 1,
          joinedAt: Date.now(),
          treasuryContrib: 0
        }
      }
    };

    await newRef.set(initialData);
    this.clanId = cid;
    this.clanData = initialData;
    localStorage.setItem(CLAN_SAVE_KEY, cid);
    this.subscribeToClan(cid);

    pushMessage(`🛡️ Группировка [${cleanTag}] «${cleanName}» основана!`, 'good');
  },

  async joinClan(cid) {
    this.init();
    if (!this.db || this.clanId) return;
    const target = this.allClans[cid];
    if (!target) {
      pushMessage('Клан не найден', 'bad');
      return;
    }
    const membersCount = Object.keys(target.members || {}).length;
    if (membersCount >= CLAN_MAX_MEMBERS) {
      pushMessage('В этом клане уже максимум бойцов (10/10)', 'bad');
      return;
    }

    const myUid = this.getMyUid();
    const memberObj = {
      name: this.getMyName(),
      role: 'member',
      lvl: typeof playerLevel === 'function' ? playerLevel() : 1,
      joinedAt: Date.now(),
      treasuryContrib: 0
    };

    await this.db.ref(`clans/${cid}/members/${myUid}`).set(memberObj);
    this.clanId = cid;
    localStorage.setItem(CLAN_SAVE_KEY, cid);
    this.subscribeToClan(cid);

    pushMessage(`🤝 Вы вступили в клан [${target.tag}] «${target.name}»!`, 'good');
  },

  async donateTreasury(amount) {
    if (!this.db || !this.clanId || !this.clanData) return;
    const val = Math.floor(Number(amount) || 0);
    if (val <= 0) return;
    if ((state.rubles || 0) < val) {
      pushMessage('Недостаточно рублей для взноса', 'bad');
      return;
    }

    state.rubles -= val;
    if (typeof saveState === 'function') saveState();
    if (typeof UI !== 'undefined') UI.updateResources();

    const myUid = this.getMyUid();
    await this.db.ref(`clans/${this.clanId}/treasury`).transaction(cur => (cur || 0) + val);
    await this.db.ref(`clans/${this.clanId}/members/${myUid}/treasuryContrib`).transaction(cur => (cur || 0) + val);

    pushMessage(`💰 Внесено в казну клана: +${fmt(val)} ₽`, 'good');
  },

  async kickMember(targetUid) {
    if (!this.db || !this.clanId || !this.clanData) return;
    const myUid = this.getMyUid();
    if (this.clanData.leaderUid !== myUid || targetUid === myUid) return;

    const targetName = this.clanData.members?.[targetUid]?.name || 'Боец';
    await this.db.ref(`clans/${this.clanId}/members/${targetUid}`).remove();
    pushMessage(`${targetName} исключён из клана`, 'info');
  },

  async leaveOrDisbandClan() {
    if (!this.db || !this.clanId || !this.clanData) return;
    const myUid = this.getMyUid();
    const isLeader = this.clanData.leaderUid === myUid;

    if (isLeader) {
      await this.db.ref(`clans/${this.clanId}`).remove();
      pushMessage('Вы распустили группировку', 'info');
    } else {
      await this.db.ref(`clans/${this.clanId}/members/${myUid}`).remove();
      pushMessage('Вы покинули клан', 'info');
    }

    this.clanId = null;
    this.clanData = null;
    localStorage.removeItem(CLAN_SAVE_KEY);
    if (typeof UI !== 'undefined') UI.updateResources();
    const body = document.getElementById('overlayBody');
    if (body && this.isOverlayOpen()) this.render(body);
  },
  // --- ОТРИСОВКА ИНТЕРФЕЙСА ВКЛАДКИ КЛАНА ---
  render(container) {
    if (!container) return;
    this.init();

    const effectiveClanId = this.clanId || localStorage.getItem(CLAN_SAVE_KEY);

    if (effectiveClanId && this.clanData) {
      this.renderClanDashboard(container);
    } else if (effectiveClanId && !this.clanData) {
      container.innerHTML = `<div class="clan-wrap"><div class="panel small muted" style="text-align:center; padding:24px;">📡 Синхронизация данных группировки...</div></div>`;
    } else {
      this.renderNoClanLobby(container);
    }
  },

  buildMemberDollHtml(equippedObj = {}) {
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
      <div class="clan-scene-actor__doll">
        <img class="clan-scene-actor__base" src="assets/img/chars/gg_base.png" alt="" draggable="false">
        ${overlaysHtml}
      </div>
    `;
  },

  renderTopSquadScene(clan) {
    const myUid = this.getMyUid();
    const membersEntries = Object.entries(clan.members || {});
    if (membersEntries.length === 0) return '';

    const ranked = membersEntries.map(([uid, m]) => {
      const onlineData = (typeof ZoneOnline !== 'undefined' && ZoneOnline.onlinePlayers)
        ? ZoneOnline.onlinePlayers[uid]
        : null;
      const equipped = (uid === myUid)
        ? ((typeof state !== 'undefined' && state.equipped) ? state.equipped : {})
        : (onlineData?.equipped || m.equipped || {});

      return {
        uid,
        name: (uid === myUid && typeof state !== 'undefined' && state.nickname) ? state.nickname : (m.name || 'Сталкер'),
        role: m.role || 'member',
        contrib: m.treasuryContrib || 0,
        equipped,
        isMe: uid === myUid
      };
    });

    ranked.sort((a, b) => (b.contrib - a.contrib) || (a.role === 'leader' ? -1 : 1));
    const top4 = ranked.slice(0, 4);

    const spots = [
      { left: '31%', bottom: '10%', scale: 1.00, flip: false, z: 6, depth: 'front' },
      { left: '69%', bottom: '11%', scale: 1.00, flip: true,  z: 6, depth: 'front' },
      { left: '43%', bottom: '33%', scale: 0.76, flip: false, z: 4, depth: 'back'  },
      { left: '78%', bottom: '27%', scale: 0.82, flip: true,  z: 5, depth: 'back'  }
    ];

    const actorsHtml = top4.map((m, idx) => {
      const sp = spots[idx];
      const badge = m.role === 'leader' ? '👑' : `#${idx + 1}`;
      return `
        <div class="clan-scene-actor is-${sp.depth} ${m.isMe ? 'is-me' : ''}"
             style="left:${sp.left}; bottom:${sp.bottom}; z-index:${sp.z}; --actor-scale:${sp.scale}; --actor-flip:${sp.flip ? -1 : 1}; animation-delay:${-(idx * 1.1)}s;">
          <div class="clan-scene-actor__tag">
            <span class="clan-scene-actor__name">${badge} ${m.name}</span>
            <span class="clan-scene-actor__sub">${fmt(m.contrib)} ₽</span>
          </div>
          ${this.buildMemberDollHtml(m.equipped)}
          <div class="clan-scene-actor__shadow"></div>
        </div>
      `;
    }).join('');

    return `
      <div class="clan-base-stage">
        <div class="clan-base-stage__badge">⚔️ ТОП-${top4.length} БОЙЦОВ ГРУППИРОВКИ НА БАЗЕ</div>
        ${actorsHtml}
      </div>
    `;
  },

  renderClanDashboard(container) {
    const clan = this.clanData;
    const myUid = this.getMyUid();
    const isLeader = clan.leaderUid === myUid;
    const membersEntries = Object.entries(clan.members || {});

    const membersHtml = membersEntries.map(([uid, m]) => {
      const online = typeof ZoneOnline !== 'undefined' && ZoneOnline.onlinePlayers && ZoneOnline.onlinePlayers[uid];
      const mIsLeader = uid === clan.leaderUid;
      return `
        <div class="clan-member-row">
          <div class="clan-member-row__left">
            <span class="clan-dot ${online ? 'on' : ''}"></span>
            <div>
              <div class="bold" style="color:${mIsLeader ? '#fde68a' : '#e7f7c8'};">
                ${mIsLeader ? '👑 ' : ''}${m.name || 'Сталкер'} ${uid === myUid ? '(вы)' : ''}
              </div>
              <div class="small muted">Вклад в казну: ${fmt(m.treasuryContrib || 0)} ₽</div>
            </div>
          </div>
          ${(isLeader && !mIsLeader) ? `
            <button class="btn sm danger" data-kick-uid="${uid}">Исключить</button>
          ` : `<span class="small muted">${mIsLeader ? 'Лидер' : 'Участник'}</span>`}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="clan-wrap">
        <!-- Шапка клана -->
        <div class="clan-header-card">
          <div>
            <div class="clan-title">
              <span class="clan-tag-badge">[${clan.tag}]</span>
              <span>${clan.name}</span>
            </div>
            <div class="clan-motto">«${clan.motto || 'Вместе выживем в Зоне'}»</div>
          </div>
          <div class="clan-header-meta">
            <span>👥 ${membersEntries.length} / ${CLAN_MAX_MEMBERS}</span>
            <button class="btn sm danger" id="btnLeaveClan">${isLeader ? '💥 Распустить' : '🚪 Выйти'}</button>
          </div>
        </div>

        <!-- Панорамная сцена базы с топ-4 бойцами -->
        ${this.renderTopSquadScene(clan)}

        <!-- Нижний командный блок: Казна и Состав -->
        <div class="clan-bottom-grid">
          <div class="clan-treasury-card">
            <div>
              <div class="clan-box-lbl">💰 КАЗНА ГРУППИРОВКИ</div>
              <div class="clan-treasury-val">${fmt(clan.treasury || 0)} ₽</div>
            </div>
            <div class="clan-donate-btns">
              <button class="btn sm amber" data-donate="500">+500 ₽</button>
              <button class="btn sm amber" data-donate="2500">+2 500 ₽</button>
              <button class="btn sm primary" data-donate="10000">+10 000 ₽</button>
            </div>
          </div>

          <div class="clan-members-panel">
            <div class="clan-box-lbl">👥 БОЙЦЫ КЛАНА (${membersEntries.length} / ${CLAN_MAX_MEMBERS})</div>
            <div class="clan-members-list">${membersHtml}</div>
          </div>
        </div>
      </div>
    `;

    $$('[data-donate]', container).forEach(btn => {
      btn.addEventListener('click', () => this.donateTreasury(Number(btn.dataset.donate)));
    });

    $$('[data-kick-uid]', container).forEach(btn => {
      btn.addEventListener('click', () => this.kickMember(btn.dataset.kickUid));
    });

    $('#btnLeaveClan', container)?.addEventListener('click', () => {
      if (confirm(isLeader ? 'Точно распустить клан? Казна сгорит!' : 'Покинуть клан?')) {
        this.leaveOrDisbandClan();
      }
    });
  },

  renderNoClanLobby(container) {
    const clansArr = Object.values(this.allClans || {}).filter(c => c && c.name);
    const canCreate = (state.rubles || 0) >= CLAN_CREATE_COST_RUB && (state.tokens || 0) >= CLAN_CREATE_COST_TOK;

    const listHtml = clansArr.length
      ? clansArr.map(c => {
          const cnt = Object.keys(c.members || {}).length;
          const full = cnt >= CLAN_MAX_MEMBERS;
          return `
            <div class="clan-join-card">
              <div class="grow">
                <div class="bold" style="color:#fde68a; font-size:14px;">
                  <span class="clan-tag-badge">[${c.tag}]</span> ${c.name}
                </div>
                <div class="small muted" style="margin-top:2px;">«${c.motto || ''}»</div>
                <div class="small" style="color:#a3e635; margin-top:4px;">👥 ${cnt}/${CLAN_MAX_MEMBERS}</div>
              </div>
              <button class="btn sm ${full ? '' : 'primary'}" data-join-clan="${c.id}" ${full ? 'disabled' : ''}>
                ${full ? 'Мест нет' : 'Вступить'}
              </button>
            </div>
          `;
        }).join('')
      : `<div class="panel small muted" style="text-align:center;">В секторе пока нет активных группировок. Станьте первым лидером!</div>`;

    container.innerHTML = `
      <div class="clan-wrap">
        <div class="clan-create-card">
          <div class="bold" style="color:#fde68a; font-size:15px; margin-bottom:4px;">🛡️ ОСНОВАТЬ СВОЮ ГРУППИРОВКУ</div>
          <div class="small muted" style="margin-bottom:10px;">Создайте клан, собирайте отряд друзей и пополняйте общую казну группировки.</div>
          <div class="clan-form-grid">
            <input type="text" id="clanNameInput" class="nickname-modal__input" placeholder="Название клана (3–22 симв.)" maxlength="22">
            <input type="text" id="clanTagInput" class="nickname-modal__input" placeholder="Тег (2–4 симв.)" maxlength="4" style="text-transform:uppercase;">
          </div>
          <input type="text" id="clanMottoInput" class="nickname-modal__input" placeholder="Девиз группировки (необязательно)" maxlength="60" style="margin-top:8px;">
          <button class="btn full ${canCreate ? 'primary' : ''}" id="btnCreateClan" style="margin-top:10px;" ${canCreate ? '' : 'disabled'}>
            ⚔️ Основать клан (${fmt(CLAN_CREATE_COST_RUB)} ₽ + ${CLAN_CREATE_COST_TOK} 🎫)
          </button>
        </div>

        <div class="section-title">ОТКРЫТЫЕ ГРУППИРОВКИ СЕКТОРА (${clansArr.length})</div>
        <div class="clan-list-wrap">${listHtml}</div>
      </div>
    `;

    $('#btnCreateClan', container)?.addEventListener('click', () => {
      const name = $('#clanNameInput', container)?.value;
const tag = $('#clanTagInput', container)?.value;
const motto = $('#clanMottoInput', container)?.value;
this.createClan(name, tag, motto);
});
$$('[data-join-clan]', container).forEach(btn => {
btn.addEventListener('click', () => this.joinClan(btn.dataset.joinClan));
});
}
};