// =========================================================
// АВТОМАТИЧЕСКАЯ АДАПТАЦИЯ ИНТЕРФЕЙСА И СЦЕН (js/responsive.js)
// =========================================================

const ZoneResponsive = {
  init() {
    this.ensureViewportMeta();
    this.injectAdaptiveStyles();
    this.applyViewportScale();

    window.addEventListener('resize', () => this.applyViewportScale(), { passive: true });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.applyViewportScale(), 120);
    }, { passive: true });
  },

  // 1. Настройка корректного масштабирования на iOS и Android
  ensureViewportMeta() {
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'viewport';
      document.head.appendChild(meta);
    }
    meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  },

  // 2. Динамический расчёт пропорций для сцен с точными координатами (Блокпост, Тоннель, Карта)
  applyViewportScale() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const root = document.documentElement;

    const isLandscapeMobile = w > h && h <= 540;
    const isPortraitMobile = h >= w && w <= 768;

    root.classList.toggle('dev-mobile-landscape', isLandscapeMobile);
    root.classList.toggle('dev-mobile-portrait', isPortraitMobile);

    // Сохраняем пропорции фона 16:9 на сценах с кликабельными НПС, чтобы хитбоксы не съезжали
    const scene = document.getElementById('sceneWrap');
    if (scene && (scene.classList.contains('is-outpost') || scene.classList.contains('is-tunnel'))) {
      const screenRatio = w / Math.max(1, h);
      const targetRatio = 16 / 9;
      scene.style.backgroundSize = Math.abs(screenRatio - targetRatio) > 0.45 ? '100% 100%' : 'cover';
    }
  },

  // 3. Автоматические адаптивные стили для всех экранов
  injectAdaptiveStyles() {
    if (document.getElementById('zoneAdaptiveCss')) return;
    const style = document.createElement('style');
    style.id = 'zoneAdaptiveCss';
    style.textContent = `
      /* Плавное масштабирование рации на узких и низких экранах */
      #zoneRadioWidget {
        left: max(10px, env(safe-area-inset-left)) !important;
        bottom: max(10px, env(safe-area-inset-bottom)) !important;
        max-width: calc(100vw - 95px);
      }

      /* Смартфон в горизонтальном положении (малая высота экрана) */
      html.dev-mobile-landscape .topbar {
        padding: 6px max(10px, env(safe-area-inset-right)) 6px max(10px, env(safe-area-inset-left));
        gap: 6px;
      }
      html.dev-mobile-landscape .hud-left-col { min-width: 170px; max-width: 220px; }
      html.dev-mobile-landscape .hud-profile { padding: 4px 8px 4px 4px; gap: 7px; border-radius: 9px; }
      html.dev-mobile-landscape .avatar { width: 34px; height: 34px; border-radius: 7px; }
      html.dev-mobile-landscape .avatar-lvl-badge { min-width: 17px; height: 15px; font-size: 9px; line-height: 13px; }
      html.dev-mobile-landscape .profile-name { font-size: 13px; }
      html.dev-mobile-landscape .res-pill { padding: 4px 8px; font-size: 11px; border-radius: 7px; }

      html.dev-mobile-landscape .sidenav {
        top: 46px;
        right: max(8px, env(safe-area-inset-right));
        padding: 4px;
        gap: 4px;
      }
      html.dev-mobile-landscape .side-btn { width: 48px; padding: 4px 2px; border-radius: 8px; }
      html.dev-mobile-landscape .side-btn span:first-of-type { font-size: 15px !important; line-height: 1.1; }
      html.dev-mobile-landscape .side-btn span:last-of-type { font-size: 7.5px; }

      html.dev-mobile-landscape .hero-doll-wrap { bottom: 14%; height: 68vh; }
      html.dev-mobile-landscape .quest-npc-wrap { bottom: 16%; height: 58vh; }
      html.dev-mobile-landscape .quest-npc-wrap.in-dialog { left: 75%; bottom: 2%; height: 86vh; }
      html.dev-mobile-landscape .npc-dialog-box {
        left: max(12px, env(safe-area-inset-left));
        top: 46%;
        width: min(390px, 52vw);
        padding: 9px 11px;
        gap: 6px;
      }
      html.dev-mobile-landscape .npc-dialog-box__text { font-size: 12.5px; min-height: 32px; }

      html.dev-mobile-landscape #zoneRadioWidget {
        width: min(270px, 46vw) !important;
        padding: 5px 7px !important;
      }
      html.dev-mobile-landscape #radioChatList,
      html.dev-mobile-landscape #radioFriendsList { height: 52px !important; }
      html.dev-mobile-landscape #radioPanePlayers { height: 82px !important; }

      /* Блокпост и Тоннель на низком экране */
      html.dev-mobile-landscape .outpost-bottom-bar {
        bottom: 8px;
        left: 285px;
        right: 66px;
        padding: 5px 9px;
      }
      html.dev-mobile-landscape .outpost-bar-hint { display: none; }
      html.dev-mobile-landscape .outpost-dialog {
        bottom: 48px;
        width: min(440px, 74vw);
        max-height: 76vh;
        overflow-y: auto;
        padding: 9px 11px;
      }

      /* Бункер Сидоровича */
      html.dev-mobile-landscape .trader-modal__header { padding: 6px 46px 6px 14px; font-size: 11px; }
      html.dev-mobile-landscape .trader-modal__body { flex-direction: row !important; }
      html.dev-mobile-landscape .trader-col--left { width: 42% !important; flex: none !important; padding: 8px 12px; }
      html.dev-mobile-landscape .trader-portrait img { width: 145px; height: 170px; bottom: -4%; left: 78%; }
      html.dev-mobile-landscape .trader-col--right { width: 55% !important; flex: none !important; margin: 8px 10px 8px auto !important; }
      html.dev-mobile-landscape .shop-shelf { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 6px; padding: 8px; }

      /* Окно персонажа (3 колонки в ряд) */
      html.dev-mobile-landscape .char-modal { padding: 6px; }
      html.dev-mobile-landscape .char-modal__window--wide { height: 95dvh; max-height: 95dvh; }
      html.dev-mobile-landscape .char-modal__body--three { flex-direction: row !important; overflow: hidden !important; }
      html.dev-mobile-landscape .char-modal__body--three .char-col-left { width: 35% !important; border-right: 1px solid rgba(107,142,58,0.35); border-bottom: none; padding: 6px; }
      html.dev-mobile-landscape .char-col-center { width: 39% !important; min-height: 0; border-right: 1px solid rgba(107,142,58,0.35); border-bottom: none; }
      html.dev-mobile-landscape .char-modal__body--three .char-col-right { width: 26% !important; min-height: 0; }
      html.dev-mobile-landscape .char-modal__body--three .char-slot-zone { width: 44px; height: 44px; }
      html.dev-mobile-landscape .char-slots-col { gap: 15px; }

      /* Карта, Охота и Рейды */
      html.dev-mobile-landscape .scout-folder__body { flex-direction: row !important; }
      html.dev-mobile-landscape .scout-map-pane { width: 65% !important; height: 100% !important; border-right: 2px solid #3a2e1b; border-bottom: none; padding: 6px; }
      html.dev-mobile-landscape .scout-dossier-pane { width: 35% !important; height: 100% !important; padding: 6px; }
      html.dev-mobile-landscape .scout-photo-frame { height: 62px !important; }
      html.dev-mobile-landscape .hunt-hub { flex-direction: row !important; height: 86dvh; }
      html.dev-mobile-landscape .hunt-roster { width: 45% !important; height: 100% !important; border-right: 1px solid rgba(107,142,58,0.35); border-bottom: none; }
      html.dev-mobile-landscape .hunt-dossier { width: 55% !important; padding: 8px; gap: 4px; }
      html.dev-mobile-landscape .hunt-dossier__visual { min-height: 56px; max-height: 90px; }
      html.dev-mobile-landscape .arena-console { grid-template-columns: 1.15fr 1fr !important; padding: 6px; }
      html.dev-mobile-landscape .arena-telemetry { height: 72px !important; }
      html.dev-mobile-landscape .hr-boss-rig { width: 42vh; height: 42vh; }

      /* Смартфон в вертикальном положении */
      html.dev-mobile-portrait .hero-doll-wrap { left: 26%; bottom: 28%; height: 44vh; }
      html.dev-mobile-portrait .quest-npc-wrap { left: 68%; bottom: 30%; height: 38vh; }
      html.dev-mobile-portrait .sidenav { top: 68px; right: 8px; padding: 4px; gap: 4px; }
      html.dev-mobile-portrait .side-btn { width: 50px; padding: 5px 2px; }
      html.dev-mobile-portrait .outpost-bottom-bar { bottom: 152px; left: 10px; right: 66px; }
    `;
    document.head.appendChild(style);
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => ZoneResponsive.init());
} else {
  ZoneResponsive.init();
}
