// =========================================================
// ДВИЖОК СЮЖЕТНОЙ ЛИНИИ (js/story/storyEngine.js)
// =========================================================

window.StoryEngine = {
  init() {
    if (!state.story || typeof state.story !== 'object') {
      state.story = {
        step: state.introSeen ? 2 : 1,
        completed: state.introSeen ? { ch1_awakening: true } : {}
      };
      saveState(true);
    }

    this.checkAutoEvents();
  },

  getCurrentChapter() {
    if (!Array.isArray(STORY_CHAPTERS)) return null;
    const completed = state.story?.completed || {};
    return STORY_CHAPTERS.find(ch => !completed[ch.id]) || null;
  },

  checkAutoEvents() {
    const ch = this.getCurrentChapter();
    if (!ch || !ch.autoTrigger) return;

    setTimeout(() => {
      const atCamp = typeof GameGuards !== 'undefined' ? GameGuards.isAtCamp() : true;
      const inCombat = typeof GameGuards !== 'undefined' ? GameGuards.isInAnyCombat() : false;
      const current = this.getCurrentChapter();

      if (current && current.id === ch.id && atCamp && !inCombat && typeof NpcDialog !== 'undefined') {
        NpcDialog.openStory(current);
      }
    }, 600);
  },

  completeChapter(chapterId) {
    if (!state.story) state.story = { step: 1, completed: {} };
    state.story.completed[chapterId] = true;
    state.story.step = (state.story.step || 1) + 1;
    state.introSeen = true;
    saveState(true);
  },

  handleAction(action, chapter) {
    if (action === 'finish_ch1') {
      if (chapter) this.completeChapter(chapter.id);
      NpcDialog.close();
      return true;
    }

    if (action === 'finish_ch1_and_trader') {
      if (chapter) this.completeChapter(chapter.id);
      NpcDialog.close();
      if (typeof TraderModal !== 'undefined') {
        TraderModal.open('contracts');
      }
      return true;
    }

    return false;
  }
};
