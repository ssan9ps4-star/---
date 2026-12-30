// =========================================================
// ГЛАВНЫЙ МОДУЛЬ ВРЕМЕННОГО ЗИМНЕГО ИВЕНТА (events/winter/winter.js)
// =========================================================

window.WinterEvent = {
  active: true,
  visualsEnabled: localStorage.getItem('stalker_winter_off') !== '1',
  introSaveKey: 'stalker_winter_intro_seen_v1',
  giftSaveKey: 'stalker_winter_gift_next_v1',
  giftCooldownMs: 24 * 60 * 60 * 1000,
  canvas: null,
  ctx: null,
  flakes: [],
  animId: null,
  windAngle: 0,

  init() {
    if (!this.active) return;

    this.applyThemeClass();
    this.mountToggleButton();
    this.mountCampTree();
    this.mountGiftUnderTree();
    this.mountTreeModal();
    this.mountSnowCanvas();
    this.hookKorshunIntroDialog();
  },

  applyThemeClass() {
    document.body.classList.toggle('winter-mode', this.visualsEnabled);
  },

  toggleVisuals() {
    this.visualsEnabled = !this.visualsEnabled;
    localStorage.setItem('stalker_winter_off', this.visualsEnabled ? '0' : '1');
    this.applyThemeClass();
    this.updateToggleButton();

    if (typeof pushMessage === 'function') {
      pushMessage(
        this.visualsEnabled ? '❄️ Включена зимняя атмосфера Зоны' : '☀️ Зимний визуал отключён',
        'info'
      );
    }
  },

  mountToggleButton() {
    const soundBtn = document.getElementById('soundToggleBtn');
    if (!soundBtn || document.getElementById('winterToggleBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'winterToggleBtn';
    btn.className = soundBtn.className || 'res-pill';
    btn.style.cursor = 'pointer';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleVisuals();
    });

    soundBtn.parentNode.insertBefore(btn, soundBtn);
    this.updateToggleButton();
  },

  updateToggleButton() {
    const btn = document.getElementById('winterToggleBtn');
    if (!btn) return;
    btn.textContent = this.visualsEnabled ? '❄️' : '☀️';
    btn.title = this.visualsEnabled ? 'Выключить зимний визуал' : 'Включить зимний визуал';
  },

  // =========================================================
  // ЕЖЕДНЕВНЫЙ ПОДАРОК ПОД ЁЛКОЙ
  // =========================================================
  isGiftReady() {
    const nextAt = Number(localStorage.getItem(this.giftSaveKey) || 0);
    return Date.now() >= nextAt;
  },

  getGiftTimeLeftText() {
    const nextAt = Number(localStorage.getItem(this.giftSaveKey) || 0);
    const diff = Math.max(0, nextAt - Date.now());
    if (diff <= 0) return 'Готов к получению!';
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `Через ${String(h).padStart(2, '0')}ч ${String(m).padStart(2, '0')}м`;
  },

  mountGiftUnderTree() {
    const scene = document.getElementById('sceneWrap');
    if (!scene || document.getElementById('campWinterGift')) return;

    const gift = document.createElement('div');
    gift.id = 'campWinterGift';
    gift.className = 'camp-winter-gift';
    gift.innerHTML = `
      <span class="camp-winter-gift__badge">🎁 ПОДАРОК</span>      
	  <svg viewBox="0 0 80 80" width="48" height="48" style="width:100%; height:100%; display:block;" overflow="visible">
        <!-- Тень на снегу -->
        <ellipse cx="40" cy="72" rx="30" ry="6" fill="rgba(0,0,0,0.65)" />
        <!-- Коробка в сталкерском рисованном стиле -->
        <rect x="14" y="32" width="52" height="38" rx="4" fill="#1e3a2f" stroke="#090d0a" stroke-width="3.2" />
        <rect x="18" y="36" width="44" height="30" rx="2" fill="#264b3c" />
        <!-- Вертикальная красная лента -->
        <rect x="35" y="32" width="10" height="38" fill="#dc2626" stroke="#090d0a" stroke-width="2.5" />
        <!-- Крышка коробки -->
        <rect x="10" y="22" width="60" height="12" rx="3" fill="#2d5a48" stroke="#090d0a" stroke-width="3.2" />
        <rect x="35" y="22" width="10" height="12" fill="#ef4444" stroke="#090d0a" stroke-width="2.5" />
        <!-- Бант сверху -->
        <path d="M40,22 C28,8 16,14 24,22 Z" fill="#ef4444" stroke="#090d0a" stroke-width="2.8" />
        <path d="M40,22 C52,8 64,14 56,22 Z" fill="#ef4444" stroke="#090d0a" stroke-width="2.8" />
        <circle cx="40" cy="21" r="4.5" fill="#facc15" stroke="#090d0a" stroke-width="2.4" />
      </svg>
    `;

    gift.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.isGiftReady()) {
        this.claimDailyGift();
      } else {
        this.openTreeModal();
      }
    });

    scene.appendChild(gift);
    this.updateGiftVisuals();
  },

  updateGiftVisuals() {
    const ready = this.isGiftReady();
    const giftEl = document.getElementById('campWinterGift');
    if (giftEl) {
      giftEl.classList.toggle('is-ready', ready);
      giftEl.classList.toggle('is-claimed', !ready);
      giftEl.title = ready
        ? '🎁 Новогодний хабар под ёлкой! Нажмите, чтобы забрать'
        : `Следующий подарок: ${this.getGiftTimeLeftText()}`;
    }

    const modalBtn = document.getElementById('winterClaimGiftBtn');
    const modalSub = document.getElementById('winterGiftStatusText');
    if (modalBtn && modalSub) {
      modalBtn.disabled = !ready;
      modalBtn.textContent = ready ? '🎁 Забрать подарок' : '⏳ Забрано';
      modalSub.textContent = ready
        ? 'Под ёлкой лежит свежий новогодний хабар!'
        : `Следующий подарок: ${this.getGiftTimeLeftText()}`;
    }
  },

  claimDailyGift() {
    if (typeof GameGuards !== 'undefined' && !GameGuards.canOpenModal()) return;
    if (!this.isGiftReady()) {
      if (typeof pushMessage === 'function') {
        pushMessage(`Подарок уже забран. Новый появится: ${this.getGiftTimeLeftText()}`, 'info');
      }
      return;
    }

    const rub = 450 + Math.floor(Math.random() * 351);
    const tok = 3 + Math.floor(Math.random() * 4);
    const medkits = Math.random() < 0.5 ? 2 : 1;
    const xp = 75;

    if (typeof state !== 'undefined') {
      state.rubles = (state.rubles || 0) + rub;
      state.tokens = (state.tokens || 0) + tok;
      for (let i = 0; i < medkits; i++) {
        if (typeof addItem === 'function') addItem('medkit');
        else if (Array.isArray(state.backpack)) state.backpack.push('medkit');
      }
      if (typeof addXp === 'function') addXp(xp);
      if (typeof saveState === 'function') saveState(true);
      if (typeof UI !== 'undefined') UI.updateResources();
    }

    localStorage.setItem(this.giftSaveKey, String(Date.now() + this.giftCooldownMs));
    this.updateGiftVisuals();

    if (typeof pushMessage === 'function') {
      pushMessage(`🎁 Подарок из-под ёлки: +${fmt(rub)} ₽, +${tok} 🎫, +${medkits} 💊 и +${xp} XP!`, 'good');
    }
  },

  // =========================================================
  // СТАРТОВЫЙ ДИАЛОГ С КОРШУНОМ ПРИ ВХОДЕ В ЗИМНИЙ ИВЕНТ
  // =========================================================
  hookKorshunIntroDialog() {
    if (typeof NPC_DIALOG_TREE !== 'undefined' && NPC_DIALOG_TREE.start && !NPC_DIALOG_TREE.winter_event) {
      NPC_DIALOG_TREE.winter_event = {
        text: 'Зима в Зону пришла лютая, бродяга. Ребята ель из-за периметра приволокли, поставили у костра — хоть какая-то отдушина в этом морозе. Загляни под неё, там для тебя подарок припрятан.',
        options: [
          { label: '🎄 Осмотреть ёлку', action: 'winter_open_tree' },
          { label: 'Понятно, бывай', action: 'close' }
        ]
      };
      NPC_DIALOG_TREE.start.options.splice(
        Math.max(0, NPC_DIALOG_TREE.start.options.length - 1),
        0,
        { label: '❄️ Откуда здесь ёлка?', next: 'winter_event' }
      );
    }

    if (typeof NpcDialog !== 'undefined' && !NpcDialog._winterHooked) {
      NpcDialog._winterHooked = true;

      const origClose = NpcDialog.close.bind(NpcDialog);
      NpcDialog.close = () => {
        origClose();
        this.scheduleIntroCheck(900);
      };

      const origRenderNode = NpcDialog.renderNode.bind(NpcDialog);
      NpcDialog.renderNode = (nodeKey, tree) => {
        origRenderNode(nodeKey, tree);
        const actionsEl = document.getElementById('npcDialogActions');
        if (!actionsEl || !tree || !tree[nodeKey]) return;

        const buttons = actionsEl.querySelectorAll('button');
        tree[nodeKey].options.forEach((opt, idx) => {
          const btn = buttons[idx];
          if (!btn || !opt.action) return;

          if (opt.action === 'winter_finish_intro') {
            btn.onclick = () => {
              this.markIntroSeen();
              NpcDialog.close();
            };
          } else if (opt.action === 'winter_open_tree') {
            btn.onclick = () => {
              this.markIntroSeen();
              NpcDialog.close();
              setTimeout(() => this.openTreeModal(), 200);
            };
          }
        });
      };
    }

    this.scheduleIntroCheck(1100);
  },

  markIntroSeen() {
    localStorage.setItem(this.introSaveKey, '1');
  },

  scheduleIntroCheck(delay = 900) {
    if (!this.active) return;
    if (localStorage.getItem(this.introSaveKey) === '1') return;

    setTimeout(() => {
      if (localStorage.getItem(this.introSaveKey) === '1') return;
      if (typeof NpcDialog === 'undefined') return;

      const atCamp = typeof GameGuards !== 'undefined' ? GameGuards.isAtCamp() : true;
      const inCombat = typeof GameGuards !== 'undefined' ? GameGuards.isInAnyCombat() : false;
      const dialogOpen = NpcDialog.npcEl && NpcDialog.npcEl.classList.contains('in-dialog');
      const hasFirstStory = typeof StoryEngine !== 'undefined' && StoryEngine.getCurrentChapter()?.id === 'ch1_awakening';
      const nickModalOpen = document.getElementById('nicknameModal') && !document.getElementById('nicknameModal').classList.contains('hidden');

      if (!atCamp || inCombat || dialogOpen || hasFirstStory || nickModalOpen) {
        return;
      }

      this.openKorshunWinterIntro();
    }, delay);
  },

  openKorshunWinterIntro() {
    const winterNodes = {
      start: {
        text: 'О, гляди кто заглянул! Припорошило наш привал, бродяга — в Зону настоящая зима пришла. Пацаны с утра ель из-за периметра притащили, поставили прямо у костра, чтобы хоть немного дух поднять.',
        options: [
          { label: 'Неожиданно. И что с ней делать?', next: 'step2' },
          { label: '🎄 Подойти к ёлке', action: 'winter_open_tree' }
        ]
      },
      step2: {
        text: 'Пока стоит почти голая, но скоро пойдём на вылазки за старыми игрушками и гирляндами. Да и под ветками мы для тебя коробку с хабаром оставили — загляни, не стесняйся.',
        options: [
          { label: '🎄 Осмотреть ёлку и подарок', action: 'winter_open_tree' },
          { label: 'Добро, Коршун. Бывай', action: 'winter_finish_intro' }
        ]
      }
    };

    NpcDialog.open('start', winterNodes);
  },

  // Картинка новогодней ёлки с сугробом у костра (кликабельная)
  mountCampTree() {
    const scene = document.getElementById('sceneWrap');
    if (!scene || document.getElementById('campWinterTree')) return;

    const tree = document.createElement('div');
    tree.id = 'campWinterTree';
    tree.className = 'camp-winter-tree';
    tree.title = 'Новогодняя ёлка привала (нажмите, чтобы осмотреть)';
    tree.innerHTML = `
      <div class="camp-winter-tree__tag">🎄 Новогодняя ёлка</div>
      <div class="camp-winter-tree__snow"></div>
      <img src="events/winter/winter_tree.png" alt="Новогодняя ёлка" draggable="false" style="position:relative; z-index:2; width:100%; height:100%; object-fit:contain; display:block;">
    `;

    tree.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openTreeModal();
    });

    scene.appendChild(tree);
  },

  // Модальное окно ёлки
  mountTreeModal() {
    if (document.getElementById('winterTreeModal')) return;

    const modal = document.createElement('div');
    modal.id = 'winterTreeModal';
    modal.className = 'winter-tree-modal hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <div class="winter-tree-modal__backdrop" id="winterTreeBackdrop"></div>
      <div class="winter-tree-modal__box">
        <div class="winter-tree-modal__head">
          <div class="winter-tree-modal__title">🎄 НОВОГОДНЯЯ ЁЛКА ПРИВАЛА</div>
          <button class="btn sm" id="winterTreeCloseBtn">✕</button>
        </div>

        <div class="winter-tree-modal__preview">
          <img src="events/winter/winter_tree.png" alt="Ёлка" draggable="false">
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="font-size:13.5px; font-weight:700; color:#e0f2fe;">Сталкерская ель на «Огоньке»</div>
            <div style="font-size:12px; color:#94a3b8; line-height:1.4;">
              Бродяги притащили эту ель из-за периметра. Скоро здесь можно будет вешать найденные игрушки и получать праздничные бонусы отряда.
            </div>
          </div>
        </div>

        <div class="winter-tree-gift-card">
          <div>
            <div style="font-size:12.5px; font-weight:700; color:#fde047;">🎁 Новогодний схрон под ёлкой</div>
            <div id="winterGiftStatusText" style="font-size:11px; color:#cbd5e1;">Под ёлкой лежит свежий новогодний хабар!</div>
          </div>
          <button class="btn sm primary" id="winterClaimGiftBtn">🎁 Забрать подарок</button>
        </div>

        <div style="font-size:11px; font-weight:700; color:#7dd3fc; text-transform:uppercase; letter-spacing:0.05em;">
          Слоты украшений:
        </div>
        <div class="winter-tree-slots" id="winterTreeSlots">
          <div class="winter-tree-slot">
            <span class="winter-tree-slot__ico">🔮</span>
            <span class="winter-tree-slot__lbl">Старые шары</span>
            <span class="winter-tree-slot__status">Пусто</span>
          </div>
          <div class="winter-tree-slot">
            <span class="winter-tree-slot__ico">💡</span>
            <span class="winter-tree-slot__lbl">Гирлянда</span>
            <span class="winter-tree-slot__status">Пусто</span>
          </div>
          <div class="winter-tree-slot">
            <span class="winter-tree-slot__ico">⭐</span>
            <span class="winter-tree-slot__lbl">Верхушка</span>
            <span class="winter-tree-slot__status">Пусто</span>
          </div>
        </div>

        <button class="btn sm full" id="winterTreeOkBtn">Закрыть</button>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('winterTreeCloseBtn')?.addEventListener('click', () => this.closeTreeModal());
    document.getElementById('winterTreeOkBtn')?.addEventListener('click', () => this.closeTreeModal());
    document.getElementById('winterTreeBackdrop')?.addEventListener('click', () => this.closeTreeModal());
    document.getElementById('winterClaimGiftBtn')?.addEventListener('click', () => this.claimDailyGift());
  },

  openTreeModal() {
    if (typeof GameGuards !== 'undefined' && !GameGuards.canOpenModal()) return;
    const modal = document.getElementById('winterTreeModal');
    if (!modal) return;
    this.updateGiftVisuals();
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
  },

  closeTreeModal() {
    const modal = document.getElementById('winterTreeModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  },

  // Снегопад на Canvas поверх сцены
  mountSnowCanvas() {
    const scene = document.getElementById('sceneWrap');
    if (!scene || document.getElementById('snowCanvas')) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'snowCanvas';
    canvas.className = 'snow-canvas';
    scene.appendChild(canvas);

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = scene.clientWidth || window.innerWidth;
      canvas.height = scene.clientHeight || window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = 95;
    this.flakes = Array.from({ length: count }, () => this.createFlake(canvas.width, canvas.height, true));

    const loop = () => {
      this.animId = requestAnimationFrame(loop);

      const isUnderground = scene.classList.contains('is-tunnel');
      if (!this.visualsEnabled || isUnderground || document.hidden) {
        this.ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      this.windAngle += 0.008;
      const wind = Math.sin(this.windAngle) * 0.65;

      this.ctx.clearRect(0, 0, canvas.width, canvas.height);

for (const f of this.flakes) {
f.y += f.vy;
f.x += f.vx + wind * f.depth;
if (f.y > canvas.height + 6) {
Object.assign(f, this.createFlake(canvas.width, canvas.height, false));
}
if (f.x > canvas.width + 8) f.x = -8;
if (f.x < -8) f.x = canvas.width + 8;
this.ctx.beginPath();
this.ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
this.ctx.fillStyle = `rgba(224, 242, 254, ${f.alpha})`;
this.ctx.fill();
}
};
loop();
},
createFlake(w, h, randomY) {
const depth = 0.4 + Math.random() * 0.8;
return {
x: Math.random() * w,
y: randomY ? Math.random() * h : -10,
r: (1.1 + Math.random() * 2.4) * depth,
vy: (0.65 + Math.random() * 1.15) * depth,
vx: (Math.random() - 0.5) * 0.35,
alpha: 0.35 + Math.random() * 0.5,
depth
};
}
};
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', () => WinterEvent.init());
} else {
WinterEvent.init();
}