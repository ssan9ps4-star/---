// =========================================================
// ДИАЛОГИ И ВЗАИМОДЕЙСТВИЕ С КВЕСТОВЫМ НПС (КОРШУН)
// =========================================================

window.NPC_DIALOG_TREE = {
  start: {
    text: "Здорово, бродяга. Вижу, ты тут недавно. Костёр у нас тихий, но за периметром сейчас неспокойно — твари совсем страх потеряли.",
    options: [
      { label: "Что это за место?", next: "camp" },
      { label: "Что за твари вокруг?", next: "mutants" },
      { label: "Где разжиться снаряжением?", next: "gear" },
      { label: "Бывай", action: "close" }
    ]
  },
  camp: {
    text: "Обычный привал на краю Кордона. Тут можно перевести дух, подлатать броню и переждать ночь. Если прижмёт — загляни к Сидоровичу, он неподалёку сидит.",
    options: [
      { label: "Понятно. Ещё вопрос...", next: "start_short" },
      { label: "Спасибо, бывай", action: "close" }
    ]
  },
  mutants: {
    text: "В основном слепые псы да снорки шастают. Но по ночам из низины лезет дрянь похуже. Без ствола и пары аптечек туда лучше не соваться.",
    options: [
      { label: "Учту. Ещё вопрос...", next: "start_short" },
      { label: "Пойду проверю ствол", action: "close" }
    ]
  },
  gear: {
    text: "Свой хабар держи в рюкзаке, а перед вылазкой обязательно проверь экипировку. Всё, что нужно для выживания, есть у торговца — но за спасибо он даже бинт не даст.",
    options: [
      { label: "Ясно. Ещё вопрос...", next: "start_short" },
      { label: "Бывай", action: "close" }
    ]
  },
  start_short: {
    text: "Спрашивай, пока время есть.",
    options: [
      { label: "Что это за место?", next: "camp" },
      { label: "Что за твари вокруг?", next: "mutants" },
      { label: "Где разжиться снаряжением?", next: "gear" },
      { label: "Всё ясно, бывай", action: "close" }
    ]
  }
};

window.NpcDialog = {
  npcEl: null,
  backdropEl: null,
  boxEl: null,
  activeStoryChapter: null,
  _nickPromptShown: false, // [UPD]

  init() {
    this.npcEl = $('#questNpcWrap');
    this.backdropEl = $('#npcDialogBackdrop');
    this.boxEl = $('#npcDialogBox');

    if (!this.npcEl || !this.boxEl) return;

    this.npcEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.npcEl.classList.contains('in-dialog')) {
        const storyCh = typeof StoryEngine !== 'undefined' ? StoryEngine.getCurrentChapter() : null;
        if (storyCh) {
          this.openStory(storyCh);
        } else {
          this.open('start');
        }
      }
    });

    $('#npcDialogClose')?.addEventListener('click', () => this.close());
    this.backdropEl?.addEventListener('click', () => {
      if (this.activeStoryChapter) return;
      this.close();
    });

    if (typeof StoryEngine !== 'undefined') {
      StoryEngine.init();
    }
  },

  openStory(chapter) {
    if (!chapter || !chapter.nodes) return;
    this.activeStoryChapter = chapter;
    this.open('start', chapter.nodes);
  },

  open(startNode = 'start', customNodes = null) {
    if (!this.npcEl || !this.boxEl) return;

    const tooltipName = this.npcEl.querySelector('.quest-npc-tooltip')?.textContent;
    const nameEl = $('#npcDialogName');
    if (tooltipName && nameEl) nameEl.textContent = tooltipName;

    this.npcEl.classList.add('in-dialog');
    this.backdropEl?.classList.remove('hidden');
    this.boxEl.classList.remove('hidden');
    this.boxEl.setAttribute('aria-hidden', 'false');

    this.renderNode(startNode, customNodes || (this.activeStoryChapter ? this.activeStoryChapter.nodes : NPC_DIALOG_TREE));
  },

  renderNode(nodeKey, tree = NPC_DIALOG_TREE) {
    const node = tree[nodeKey];
    const textEl = $('#npcDialogText');
    const actionsEl = $('#npcDialogActions');
    if (!node || !textEl || !actionsEl) return;

    textEl.textContent = node.text;
    actionsEl.innerHTML = '';

    node.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      const isCloseAction = opt.action === 'close' || opt.action === 'finish_ch1';
      btn.className = idx === 0 && !isCloseAction ? 'btn sm primary' : 'btn sm';
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        if (opt.action && typeof StoryEngine !== 'undefined' && StoryEngine.handleAction(opt.action, this.activeStoryChapter)) {
          return;
        }
        if (opt.action === 'close') {
          this.close();
        } else if (opt.next) {
          this.renderNode(opt.next, tree);
        }
      });
      actionsEl.appendChild(btn);
    });
  },

  close() {
    if (!this.npcEl || !this.boxEl) return;
    const closedChapterId = this.activeStoryChapter?.id; // [UPD]
    if (this.activeStoryChapter && this.activeStoryChapter.autoTrigger && typeof StoryEngine !== 'undefined') {
      StoryEngine.completeChapter(this.activeStoryChapter.id);
    }
    this.activeStoryChapter = null;
    this.npcEl.classList.remove('in-dialog');
    this.backdropEl?.classList.add('hidden');
    this.boxEl.classList.add('hidden');
    this.boxEl.setAttribute('aria-hidden', 'true');
    if (closedChapterId === 'ch1_awakening' && !this._nickPromptShown && typeof NicknameModal !== 'undefined') { // [UPD]
      this._nickPromptShown = true; // [UPD]
      setTimeout(() => NicknameModal.open(), 250); // [UPD]
    } // [UPD]
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (typeof NpcDialog !== 'undefined') NpcDialog.init();
  });
} else {
  if (typeof NpcDialog !== 'undefined') NpcDialog.init();
}
