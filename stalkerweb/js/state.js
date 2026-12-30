// =========================================================
// СОСТОЯНИЕ ИГРЫ, СОХРАНЕНИЯ, УТИЛИТЫ
// =========================================================

const GAME_SAVE_KEY = (typeof SAVE_KEY !== 'undefined') ? SAVE_KEY : 'stalker_save_v2';

const defaultState = {
    rubles: 100,
    tokens: 0,
    reputation: 0,
    level: 1,
    xp: 0,
    statPoints: 0,
    skills: { dmg: 0, hp: 0 },
    quests: { blind_dog_tails: 'not_started' },
    backpack: ['ak47'], 
    equipped: { head: null, chest: null, legs: null, weapon: null },
    bossesDefeated: {},
    activeBossId: (typeof BOSSES !== 'undefined' && BOSSES.length > 0) ? BOSSES[0].id : 'blind',
    bossHp: {},
    envCooldowns: {},
    cacheReadyAt: 0,
    nickname: 'Ворон',
    currentLocationId: 'camp',
    activeScreen: 'camp',
    embankmentPassed: false,
    embankmentStormed: false,
    lastSavedAt: 0 // [UPD]
};

let state = loadState();
let saveTimer = null;

function loadState() {
  try {
    const raw = localStorage.getItem(GAME_SAVE_KEY);
    if (!raw) return structuredClone(defaultState);
    
    const saved = JSON.parse(raw);
    const merged = { ...structuredClone(defaultState), ...saved };
    merged.equipped = { ...structuredClone(defaultState.equipped), ...(saved.equipped || {}) };
    merged.skills = { ...structuredClone(defaultState.skills), ...(saved.skills || {}) };
    merged.quests = { ...structuredClone(defaultState.quests), ...(saved.quests || {}) };

    if (typeof ITEMS !== 'undefined') {
      if (Array.isArray(merged.backpack)) {
        merged.backpack = merged.backpack.filter(id => Boolean(ITEMS[id]));
      }
      Object.keys(merged.equipped).forEach(slot => {
        const eqId = merged.equipped[slot];
        if (eqId && !ITEMS[eqId]) {
          merged.equipped[slot] = null;
        }
      });
    }

    if (!merged.level || merged.level < 1) merged.level = 1;
    if (typeof merged.xp !== 'number' || merged.xp < 0) merged.xp = 0;
    if (typeof merged.statPoints !== 'number' || merged.statPoints < 0) merged.statPoints = 0;
    return merged;
  } catch (e) { 
    console.warn('Ошибка загрузки сохранения, сброс к дефолту:', e);
    return structuredClone(defaultState); 
  }
}

function saveState(immediate = false) {
  clearTimeout(saveTimer);
  const write = () => {
    state.lastSavedAt = Date.now(); // [UPD]
    try { 
      localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(state)); 
    } catch (e) {
      console.error('Ошибка сохранения:', e);
    }
    if (typeof ZoneOnline !== 'undefined' && typeof ZoneOnline.scheduleCloudSave === 'function') {
      ZoneOnline.scheduleCloudSave(immediate);
    }
  };

  write();
}

window.addEventListener('beforeunload', () => saveState(true));
window.addEventListener('pagehide', () => saveState(true));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveState(true);
});

// =========================================================
// УТИЛИТЫ DOM И ФОРМАТИРОВАНИЯ
// =========================================================

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function fmt(n) { 
  return Math.floor(n).toLocaleString('ru-RU'); 
}

// =========================================================
// ТОСТЫ (ВСПЛЫВАЮЩИЕ УВЕДОМЛЕНИЯ)
// =========================================================

const messages = []; 
let msgId = 0;

function pushMessage(text, tone = 'info') {
  const id = ++msgId;
  messages.push({ id, text, tone });
  renderToasts();
  setTimeout(() => {
    const idx = messages.findIndex(m => m.id === id);
    if (idx >= 0) messages.splice(idx, 1);
    renderToasts();
  }, 2600);
}

function renderToasts() {
  const container = $('#toasts');
  if (container) {
    container.innerHTML = messages.map(m => `<div class="toast ${m.tone}">${m.text}</div>`).join('');
  }
}

// =========================================================
// ИГРОВЫЕ ВЫЧИСЛЕНИЯ (УРОН, ЗДОРОВЬЕ, ЗАЩИТА, УРОВЕНЬ)
// =========================================================

function clickDamage() { 
  const w = (typeof ITEMS !== 'undefined') ? ITEMS[state.equipped.weapon] : null;
  const lvlBonus = Math.max(0, playerLevel() - 1);
  const skillBonus = (state.skills?.dmg || 0) * 5;
  return (w ? w.dmg : 1) + lvlBonus + skillBonus; 
}

function playerMaxHp() {
  return 100 + (state.skills?.hp || 0) * 20;
}

function totalDefense() {
  const armorSlots = ['head', 'chest', 'legs'];
  return armorSlots.reduce((sum, slot) => {
    const id = state.equipped[slot];
    const item = (typeof ITEMS !== 'undefined' && id) ? ITEMS[id] : null;
    return sum + (item && item.def ? item.def : 0);
  }, 0);
}

function playerLevel() { 
  return state.level || 1; 
}

function xpToNextLevel(lvl = playerLevel()) {
  return lvl * 100;
}

function xpPct() {
  const need = xpToNextLevel();
  return need > 0 ? Math.max(0, Math.min(100, Math.round(((state.xp || 0) / need) * 100))) : 0;
}
// =========================================================
// ПОВЫШЕНИЕ УРОВНЯ И ПРОКАЧКА НАВЫКОВ
// =========================================================

function upgradeSkill(skillKey) {
  if (typeof SkillsSystem !== 'undefined') {
    return SkillsSystem.upgrade(skillKey);
  }
  return false;
}

function renderLevelUpSkills() {
  const box = $('#lvlupSkills');
  if (!box) return;
  const pts = state.statPoints || 0;
  const s = state.skills || { dmg: 0, hp: 0 };

  box.innerHTML = `
    <div style="font-size:11px; color:#fde68a; margin-bottom:6px; text-transform:uppercase; letter-spacing:0.06em;">
      Очки навыков: <span style="font-size:13px; color:#fff;">${pts}</span>
    </div>
    <div style="display:flex; flex-direction:column; gap:5px;">
      <button class="btn sm ${pts > 0 ? 'primary' : ''}" onclick="upgradeSkill('dmg')" ${pts <= 0 ? 'disabled' : ''} style="justify-content:space-between;">
        <span>⚔️ Сила (+5 урон) [${s.dmg}]</span>
        <span>+1</span>
      </button>
      <button class="btn sm ${pts > 0 ? 'primary' : ''}" onclick="upgradeSkill('hp')" ${pts <= 0 ? 'disabled' : ''} style="justify-content:space-between;">
        <span>❤️ Живучесть (+20 HP) [${s.hp}]</span>
        <span>+1</span>
      </button>
    </div>
  `;
}

function showLevelUpModal(newLevel, totalRub, totalTok) {
  const modal = $('#lvlup-modal');
  if (!modal) return;

  const titleEl = $('#lvlupTitle');
  const rewardsEl = $('#lvlupRewards');
  const dollWrap = $('#lvlupDollWrap');

  if (titleEl) titleEl.textContent = `Уровень повышен до ${newLevel}!`;
  if (rewardsEl) {
    rewardsEl.innerHTML = `
      <div>Награда: <span style="color:#fde68a;">+${fmt(totalRub)} ₽</span> · <span style="color:#7dd3fc;">+${totalTok} 🎫</span></div>
      <div style="color:#a3e635; margin-top:2px;">+1 очко навыка · +1 к урону</div>
      <div id="lvlupSkills" style="margin-top:8px; padding-top:8px; border-top:1px dashed rgba(132,204,22,0.3);"></div>
    `;
  }

  renderLevelUpSkills();

  if (dollWrap && typeof renderPaperDoll === 'function') {
    renderPaperDoll(dollWrap);
  }

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');

  const close = () => {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  };

  const closeBtn = $('#lvlupCloseBtn');
  const backdrop = modal.querySelector('.lvlup-modal__backdrop');
  if (closeBtn) closeBtn.onclick = close;
  if (backdrop) backdrop.onclick = close;
}

function addXp(amount) {
  if (!amount || amount <= 0) return;
  state.xp = (state.xp || 0) + Math.floor(amount);
  let leveledUp = false;
  let totalBonusRub = 0;
  let totalBonusTok = 0;

  while (state.xp >= xpToNextLevel(state.level)) {
    state.xp -= xpToNextLevel(state.level);
    state.level = (state.level || 1) + 1;
    state.statPoints = (state.statPoints || 0) + 1;
    leveledUp = true;

    const bonusRub = state.level * 250;
    const bonusTok = 2;
    totalBonusRub += bonusRub;
    totalBonusTok += bonusTok;
    state.rubles += bonusRub;
    state.tokens += bonusTok;
  }

  saveState();
  if (typeof UI !== 'undefined') {
    UI.updateResources();
    if (leveledUp) {
      UI.bindSideNav();
      showLevelUpModal(state.level, totalBonusRub, totalBonusTok);
    }
  }
}

function envReady(envId) { 
  return Date.now() >= (state.envCooldowns[envId] || 0); 
}

function envCooldownLeft(envId) {
  const until = state.envCooldowns[envId] || 0;
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

// =========================================================
// МНОГОСЛОЙНАЯ БУМАЖНАЯ КУКЛА (КАК В ТЮРЯГЕ)
// =========================================================

const DOLL_LAYERS = [
  { slot: 'legs',   zIndex: 2 },
  { slot: 'chest',  zIndex: 3 },
  { slot: 'head',   zIndex: 4 },
  { slot: 'weapon', zIndex: 5 }
];

function renderPaperDoll(wrapperEl, previewItemId = null) {
  if (!wrapperEl) return;

  wrapperEl.querySelectorAll('.paperdoll-overlay').forEach(el => el.remove());

  const baseImg = wrapperEl.querySelector('img');
  if (baseImg && !baseImg.src.endsWith('assets/img/chars/gg_base.png')) {
    baseImg.src = 'assets/img/chars/gg_base.png';
  }

  const previewItem = (typeof ITEMS !== 'undefined' && previewItemId) ? ITEMS[previewItemId] : null;
  const previewSlot = (previewItem && (previewItem.type === 'weapon' || previewItem.type === 'armor'))
    ? previewItem.slot
    : null;

  DOLL_LAYERS.forEach(layer => {
    const isPreviewLayer = previewSlot === layer.slot;
    const itemId = isPreviewLayer ? previewItemId : state.equipped[layer.slot];
    const item = (typeof ITEMS !== 'undefined' && itemId) ? ITEMS[itemId] : null;
    
    if (item && item.sprite) {
      const overlay = document.createElement('img');
      overlay.className = 'paperdoll-overlay' + (isPreviewLayer ? ' is-preview' : '');
      overlay.dataset.layer = layer.slot;
      overlay.src = item.sprite;
      overlay.style.zIndex = layer.zIndex;
      overlay.draggable = false;
      overlay.onerror = function() { this.style.display = 'none'; };
      wrapperEl.appendChild(overlay);
    }
  });
}

function updateAllPaperDolls() {
  renderPaperDoll($('.hero-doll-wrap'));
  renderPaperDoll($('.char-sprite-wrap'));

  const avatarWrap = $('#avatarDollWrap');
  if (avatarWrap) {
    const baseImg = avatarWrap.querySelector('.avatar-base-img');
    avatarWrap.querySelectorAll('.paperdoll-overlay, .avatar-item-icon').forEach(el => el.remove());

    const headId = state.equipped?.head;
    const headItem = (typeof ITEMS !== 'undefined' && headId) ? ITEMS[headId] : null;

    if (headItem && (headItem.img || headItem.sprite)) {
      if (baseImg) baseImg.style.display = 'none';
      const iconImg = document.createElement('img');
      iconImg.className = 'avatar-item-icon';
      iconImg.src = headItem.img || headItem.sprite;
      iconImg.alt = headItem.name;
      iconImg.draggable = false;
      avatarWrap.appendChild(iconImg);
    } else {
      if (baseImg) baseImg.style.display = '';
    }
  }
}

// =========================================================
// ИНВЕНТАРЬ И ЭКИПИРОВКА
// =========================================================

function addItem(id) {
  if ((typeof ITEMS === 'undefined') || !ITEMS[id]) return;
  state.backpack.push(id);
  saveState();
}

function equipItem(id) {
  const item = (typeof ITEMS !== 'undefined') ? ITEMS[id] : null; 
  if (!item) return;

  if (item.type === 'trophy' || item.type === 'artifact') {
    pushMessage(`${item.name} — трофей для задания или продажи`, 'info');
    return;
  }
  
  if (item.slot === 'consumable' || item.type === 'consumable') {
    if (id === 'medkit') {
      pushMessage('Аптечка использована', 'good');
    }
    const idx = state.backpack.indexOf(id);
    if (idx > -1) state.backpack.splice(idx, 1);
    saveState(); 
    return;
  }
  
  const old = state.equipped[item.slot];
  if (old) state.backpack.push(old);
  
  state.equipped[item.slot] = id;
  const bagIdx = state.backpack.indexOf(id);
  if (bagIdx > -1) state.backpack.splice(bagIdx, 1);
  
  pushMessage(`${item.name} экипировано`, 'good');
  updateAllPaperDolls();
  saveState();
  
  if ((typeof CharacterModal !== 'undefined') && CharacterModal.el && !CharacterModal.el.classList.contains('hidden')) {
    CharacterModal.render();
  }
}

function unequipItem(slot) {
  const id = state.equipped[slot]; 
  if (!id) return;
  
  state.backpack.push(id);
  state.equipped[slot] = null;
  
  const itemName = (typeof ITEMS !== 'undefined' && ITEMS[id]) ? ITEMS[id].name : slot;
  pushMessage(`${itemName} снято`, 'info');
  updateAllPaperDolls();
  saveState();
  
  if ((typeof CharacterModal !== 'undefined') && CharacterModal.el && !CharacterModal.el.classList.contains('hidden')) {
    CharacterModal.render();
  }
}
