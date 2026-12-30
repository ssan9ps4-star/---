// =========================================================
// СИСТЕМА НАВЫКОВ СТАЛКЕРА (js/skills/skills.js)
// =========================================================

const SKILLS_CONFIG = [
  {
    id: 'dmg',
    name: 'Огневая подготовка',
    icon: '⚔️',
    desc: 'Увеличивает базовый урон от любого оружия и атак.',
    bonusPerLvl: '+5 к базовому урону',
    maxLvl: 25,
    getValueText: (lvl) => `+${lvl * 5} Урона`
  },
  {
    id: 'hp',
    name: 'Живучесть',
    icon: '❤️',
    desc: 'Повышает максимальный запас здоровья в боях с мутантами и рейдах.',
    bonusPerLvl: '+20 к макс. HP',
    maxLvl: 25,
    getValueText: (lvl) => `+${lvl * 20} HP`
  }
];

const SkillsSystem = {
  ensureState() {
    if (!state.skills) state.skills = { dmg: 0, hp: 0 };
    if (typeof state.statPoints !== 'number' || state.statPoints < 0) state.statPoints = 0;

    if (state.skills.energy > 0) {
      state.statPoints += state.skills.energy;
      delete state.skills.energy;
      saveState();
    }
  },

  upgrade(skillId) {
    this.ensureState();
    const cfg = SKILLS_CONFIG.find(s => s.id === skillId);
    if (!cfg) return false;
    if (state.statPoints <= 0) return false;

    const curLvl = state.skills[skillId] || 0;
    if (curLvl >= cfg.maxLvl) {
      pushMessage('Достигнут максимальный уровень навыка', 'info');
      return false;
    }

    state.statPoints -= 1;
    state.skills[skillId] = curLvl + 1;

    pushMessage(`${cfg.icon} ${cfg.name}: уровень ${state.skills[skillId]}!`, 'good');
    saveState();

    if (typeof UI !== 'undefined') {
      UI.updateResources();
      UI.bindSideNav();
      const overlay = $('#overlay');
      const title = $('#overlayTitle');
      const body = $('#overlayBody');
      if (overlay && overlay.classList.contains('show') && title && title.textContent === 'Навыки' && body) {
        this.renderPanel(body);
      }
    }

    if (typeof renderLevelUpSkills === 'function') renderLevelUpSkills();
    return true;
  },

  renderPanel(container) {
    if (!container) return;
    this.ensureState();
    const pts = state.statPoints || 0;

    container.innerHTML = `
      <div style="padding:12px; display:flex; flex-direction:column; gap:10px;">
        <div class="panel" style="margin:0; display:flex; justify-content:space-between; align-items:center; border-color:${pts > 0 ? '#84cc16' : 'var(--line)'};">
          <div>
            <div class="bold" style="color:#e7f7c8; font-size:14px;">Доступные очки навыков</div>
            <div class="small muted">Начисляются по +1 за каждый новый уровень</div>
          </div>
          <div style="font-size:20px; font-weight:700; color:${pts > 0 ? '#fde68a' : '#8a8f78'}; background:rgba(0,0,0,0.45); padding:4px 12px; border-radius:8px; border:1px solid ${pts > 0 ? 'rgba(251,191,36,0.45)' : 'var(--line)'};">
            ${pts}
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px;">
          ${SKILLS_CONFIG.map(skill => {
            const lvl = state.skills[skill.id] || 0;
            const isMax = lvl >= skill.maxLvl;
            const canUp = pts > 0 && !isMax;

            return `
              <div class="panel" style="margin:0; display:flex; align-items:center; justify-content:space-between; gap:12px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                  <div style="width:42px; height:42px; border-radius:9px; background:rgba(0,0,0,0.45); border:1px solid rgba(132,204,22,0.3); display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">
                    ${skill.icon}
                  </div>
                  <div style="min-width:0; flex:1;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                      <span class="bold" style="color:#e7f7c8; font-size:14px;">${skill.name}</span>
                      <span style="font-size:10px; font-weight:700; color:#fde68a; background:rgba(251,191,36,0.14); border:1px solid rgba(251,191,36,0.35); padding:1px 6px; border-radius:5px;">
                        Ур. ${lvl}/${skill.maxLvl}
                      </span>
                    </div>
                    <div class="small muted" style="margin-top:2px;">${skill.desc}</div>
                    <div class="small" style="color:#a3e635; margin-top:3px; font-weight:700;">
                      Текущий бонус: ${skill.getValueText(lvl)} <span class="muted">(${skill.bonusPerLvl})</span>
                    </div>
                  </div>
                </div>

                <button class="btn sm ${canUp ? 'primary' : ''}" data-skill-up="${skill.id}" ${canUp ? '' : 'disabled'} style="flex-shrink:0; min-width:74px;">
                  ${isMax ? 'МАКС' : '+1 Ур.'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    $$('[data-skill-up]', container).forEach(btn => {
      btn.addEventListener('click', () => {
        this.upgrade(btn.dataset.skillUp);
      });
    });
  }
};
