// =========================================================
// ГЛАВНЫЙ ЗАПУСК И ИНИЦИАЛИЗАЦИЯ (js/main.js)
// =========================================================

// Восстановление последнего открытого экрана после обновления страницы (F5)
function restoreLastScreen() {
  const screen = state.activeScreen || 'camp';
  const locId = state.currentLocationId || 'camp';

  if (locId === 'cordon_dogs' && typeof OutpostScene !== 'undefined') {
    OutpostScene.open(true);
  } else if (locId === 'metro_tunnel' && typeof TunnelScene !== 'undefined') {
    TunnelScene.open();
  }

  if (screen === 'camp' || screen === 'outpost' || screen === 'tunnel' || !screen) return;

  if (typeof UI !== 'undefined') {
    UI.handleNav(screen);
  }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof NicknameModal !== 'undefined') NicknameModal.init();
    if (typeof TraderModal !== 'undefined') TraderModal.init();
    if (typeof CharacterModal !== 'undefined') CharacterModal.init();
    if (typeof RaidBossMode !== 'undefined' && typeof RaidBossMode.init === 'function') RaidBossMode.init();
    if (typeof UI !== 'undefined') UI.init();
    
    if (typeof updateAllPaperDolls === 'function') {
        updateAllPaperDolls();
    }

    initCampfire();
    restoreLastScreen();
});

// =========================================================
// РЕАЛИСТИЧНЫЙ КОСТЁР НА CANVAS (ПЛАМЯ, ДЫМ И ИСКРЫ)
// =========================================================
function initCampfire() {
  const canvas = document.getElementById('campfireCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  canvas.width = 260;
  canvas.height = 320;

  const baseX = 130;
  const baseY = 268;
  const flames = [];
  const sparks = [];
  const smokes = [];

  for (let i = 0; i < 42; i++) {
    flames.push({
      x: baseX + (Math.random() - 0.5) * 26,
      y: baseY - Math.random() * 20,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(1.1 + Math.random() * 1.4),
      size: 10 + Math.random() * 14,
      life: Math.random(),
      decay: 0.016 + Math.random() * 0.015,
      wobble: Math.random() * Math.PI * 2
    });
  }

  for (let i = 0; i < 24; i++) {
    sparks.push({
      x: baseX + (Math.random() - 0.5) * 28,
      y: baseY - 10 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -(0.7 + Math.random() * 1.3),
      size: 1 + Math.random() * 1.8,
      life: Math.random(),
      decay: 0.006 + Math.random() * 0.008,
      phase: Math.random() * Math.PI * 2
    });
  }

  for (let i = 0; i < 14; i++) {
    smokes.push({
      x: baseX + (Math.random() - 0.5) * 18,
      y: baseY - 60 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.35 + Math.random() * 0.45),
      size: 16 + Math.random() * 20,
      life: Math.random(),
      decay: 0.004 + Math.random() * 0.004
    });
  }

  let t = 0;

  function resetFlame(p) {
    p.x = baseX + (Math.random() - 0.5) * 26;
    p.y = baseY - Math.random() * 6;
    p.vx = (Math.random() - 0.5) * 0.45;
    p.vy = -(1.1 + Math.random() * 1.4);
    p.size = 10 + Math.random() * 14;
    p.life = 0;
    p.decay = 0.016 + Math.random() * 0.015;
    p.wobble = Math.random() * Math.PI * 2;
  }

  function resetSpark(p) {
    p.x = baseX + (Math.random() - 0.5) * 24;
    p.y = baseY - 14 - Math.random() * 16;
    p.vx = (Math.random() - 0.5) * 0.85;
    p.vy = -(0.75 + Math.random() * 1.35);
    p.size = 1 + Math.random() * 1.7;
    p.life = 0;
    p.decay = 0.006 + Math.random() * 0.008;
    p.phase = Math.random() * Math.PI * 2;
  }

  function resetSmoke(p) {
    p.x = baseX + (Math.random() - 0.5) * 16;
    p.y = baseY - 58 - Math.random() * 15;
    p.vx = (Math.random() - 0.5) * 0.3;
    p.vy = -(0.35 + Math.random() * 0.45);
    p.size = 14 + Math.random() * 14;
    p.life = 0;
    p.decay = 0.004 + Math.random() * 0.004;
  }

  function loop() {
    if (document.hidden || canvas.offsetParent === null) {
      requestAnimationFrame(loop);
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    t += 0.05;

    ctx.globalCompositeOperation = 'source-over';
    for (const s of smokes) {
      s.life += s.decay;
      if (s.life >= 1) resetSmoke(s);
      s.x += s.vx + Math.sin(t * 0.6 + s.y * 0.02) * 0.25;
      s.y += s.vy;
      s.size += 0.14;

      const alpha = Math.sin(s.life * Math.PI) * 0.09;
      const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.size);
      g.addColorStop(0, `rgba(170, 175, 180, ${alpha})`);
      g.addColorStop(1, 'rgba(120, 125, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';

    const glowRadius = 68 + Math.sin(t * 3.1) * 5;
    const groundGlow = ctx.createRadialGradient(baseX, baseY - 12, 4, baseX, baseY - 12, glowRadius);
    groundGlow.addColorStop(0, 'rgba(255, 160, 40, 0.35)');
    groundGlow.addColorStop(0.5, 'rgba(255, 80, 10, 0.14)');
    groundGlow.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = groundGlow;
    ctx.beginPath();
    ctx.arc(baseX, baseY - 12, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    for (const f of flames) {
      f.life += f.decay;
      if (f.life >= 1) resetFlame(f);

      const pullToCenter = (baseX - f.x) * 0.022;
      f.x += f.vx + pullToCenter + Math.sin(t * 2.4 + f.wobble) * 0.45;
      f.y += f.vy;

      const progress = f.life;
      const r = f.size * (1 - progress * 0.72);
      const alpha = Math.sin(progress * Math.PI) * 0.68;

      const grad = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, Math.max(2, r));
      if (progress < 0.25) {
        grad.addColorStop(0, `rgba(255, 245, 190, ${alpha})`);
        grad.addColorStop(0.5, `rgba(255, 175, 45, ${alpha * 0.8})`);
        grad.addColorStop(1, 'rgba(255, 90, 0, 0)');
      } else if (progress < 0.65) {
        grad.addColorStop(0, `rgba(255, 155, 30, ${alpha})`);
        grad.addColorStop(0.6, `rgba(235, 65, 10, ${alpha * 0.7})`);
        grad.addColorStop(1, 'rgba(180, 20, 0, 0)');
      } else {
        grad.addColorStop(0, `rgba(220, 60, 10, ${alpha * 0.8})`);
        grad.addColorStop(1, 'rgba(120, 10, 0, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, Math.max(2, r), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const sp of sparks) {
      sp.life += sp.decay;
      if (sp.life >= 1) resetSpark(sp);

      sp.x += sp.vx + Math.sin(t * 2 + sp.phase) * 0.45;
      sp.y += sp.vy;

      const alpha = (1 - sp.life) * (0.6 + 0.4 * Math.sin(t * 8 + sp.phase));
      ctx.fillStyle = `rgba(255, 210, 100, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}
