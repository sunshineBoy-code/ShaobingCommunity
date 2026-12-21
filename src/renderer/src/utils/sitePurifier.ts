import type { PureSkinId, ThemeMode } from '../../../shared/types'
import pureSbCss from '../assets/puresb-themes.css?raw'
import { getSkinDefinition } from '../data/themes'

export type PurifyPaneMode = 'feed' | 'reader' | 'promos'

const purifyCssCache = new Map<string, string>()

/**
 * Generates the exact CSS injected into embedded linux.sb webviews:
 * 1. If a PureSB skin is selected (`apple`, `paper`, `brutal`, `morandi`, `linear`, `vscode`),
 *    includes the full official PureSB theme stylesheet (`apple-ui.css`).
 * 2. Appends surgical desktop-client layout rules:
 *    - `feed`: pure topic stream (hides duplicate header, sidebar, board strip & sort toolbar)
 *    - `reader`: clean topic reader (hides duplicate header & sidebar)
 *    - `promos`: dedicated promotions/points view (shows ONLY `.sidebar-promotions-card` cleanly centered!)
 */
export function buildPurifyCss(
  pane: PurifyPaneMode,
  theme: ThemeMode,
  skin: PureSkinId
): string {
  const skinDef = getSkinDefinition(skin)
  const resolvedMode: ThemeMode = skinDef.darkOnly ? 'dark' : theme
  const cacheKey = `${pane}:${resolvedMode}:${skin}`
  const cached = purifyCssCache.get(cacheKey)
  if (cached) return cached
  const isDark = resolvedMode === 'dark'

  const commonCss = `
    :root {
      color-scheme: ${isDark ? 'dark' : 'light'};
    }

    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.28); border-radius: 9999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(245,158,11,0.65); }

    /* Always hide duplicate top navbar & wide desktop left fixed nav */
    html body > div.top,
    html.lsb-apple-enabled body > div.top,
    html .forum-enhancements-left-fixed,
    html.lsb-apple-enabled .forum-enhancements-left-fixed,
    html .mobile-forum-strip,
    html.lsb-apple-enabled .mobile-forum-strip {
      display: none !important;
    }

    html, body {
      overflow-x: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    html .forum-enhancements-page-content,
    html.lsb-apple-enabled .forum-enhancements-page-content,
    html .forum-enhancements-left-fixed + .forum-enhancements-page-content,
    html.lsb-apple-enabled .forum-enhancements-left-fixed + .forum-enhancements-page-content {
      margin-left: 0 !important;
    }

    html .forum-layout,
    html .forum-layout-has-sidebar,
    html.lsb-apple-enabled .forum-layout,
    html.lsb-apple-enabled .forum-layout-has-sidebar {
      display: block !important;
      grid-template-columns: 1fr !important;
      gap: 0 !important;
    }
  `

  let paneCss = ''
  if (pane === 'promos') {
    paneCss = `
      /* Dedicated Promotions & Points view: hide main post list, show ONLY .sidebar-promotions-card */
      html .forum-main,
      html.lsb-apple-enabled .forum-main,
      html aside.sidebar > :not(.sidebar-promotions-card),
      html.lsb-apple-enabled aside.sidebar > :not(.sidebar-promotions-card) {
        display: none !important;
      }

      html main.wrap,
      html.lsb-apple-enabled main.wrap {
        max-width: 780px !important;
        width: 100% !important;
        margin: 0 auto !important;
        padding: 20px 24px 40px 24px !important;
        box-sizing: border-box !important;
      }

      html aside.sidebar,
      html.lsb-apple-enabled aside.sidebar {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        position: static !important;
        margin: 0 !important;
      }

      html aside.sidebar .sidebar-promotions-card,
      html.lsb-apple-enabled aside.sidebar .sidebar-promotions-card {
        display: block !important;
        width: 100% !important;
        padding: 18px 20px !important;
        border-radius: 16px !important;
      }

      html aside.sidebar .sidebar-promotions-image-slots,
      html.lsb-apple-enabled aside.sidebar .sidebar-promotions-image-slots {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 12px !important;
        margin-top: 12px !important;
      }

      html aside.sidebar .sidebar-promotions-slot,
      html.lsb-apple-enabled aside.sidebar .sidebar-promotions-slot {
        display: block !important;
        width: 100% !important;
      }

      html aside.sidebar .sidebar-promotions-slot img,
      html.lsb-apple-enabled aside.sidebar .sidebar-promotions-slot img {
        width: 100% !important;
        height: auto !important;
        border-radius: 10px !important;
        display: block !important;
      }
    `
  } else if (pane === 'feed') {
    paneCss = `
      html aside.sidebar,
      html.lsb-apple-enabled aside.sidebar,
      html div.topic-toolbar,
      html.lsb-apple-enabled div.topic-toolbar {
        display: none !important;
      }

      html main.wrap,
      html.lsb-apple-enabled main.wrap {
        max-width: 100% !important;
        width: 100% !important;
        margin: 0 auto !important;
        padding: 6px 10px 24px 10px !important;
        box-sizing: border-box !important;
      }

      html .forum-main,
      html.lsb-apple-enabled .forum-main,
      html .main-panel,
      html.lsb-apple-enabled .main-panel {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
      }

      html .post-item,
      html.lsb-apple-enabled .post-item {
        padding-left: 10px !important;
        padding-right: 10px !important;
      }

      html .post-list-stats {
        flex-shrink: 0 !important;
      }
    `
  } else {
    paneCss = `
      html aside.sidebar,
      html.lsb-apple-enabled aside.sidebar {
        display: none !important;
      }

      html main.wrap,
      html.lsb-apple-enabled main.wrap {
        max-width: 980px !important;
        width: 100% !important;
        margin: 0 auto !important;
        padding: 14px 20px 36px 20px !important;
        box-sizing: border-box !important;
      }

      html .forum-main,
      html.lsb-apple-enabled .forum-main,
      html .main-panel,
      html.lsb-apple-enabled .main-panel {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
      }
    `
  }

  const desktopOverrideCss = `${commonCss}\n${paneCss}`
  const result = skin === 'native' ? desktopOverrideCss : `${pureSbCss}\n\n${desktopOverrideCss}`
  purifyCssCache.set(cacheKey, result)
  return result
}

/**
 * Syncs both linux.sb's built-in dark mode API AND PureSB's theme attributes live with zero reload.
 */
export function buildPurifyScript(
  pane: PurifyPaneMode,
  theme: ThemeMode,
  skin: PureSkinId
): string {
  const skinDef = getSkinDefinition(skin)
  const mode: ThemeMode = skinDef.darkOnly ? 'dark' : theme
  const hidePromoAttr = pane === 'promos' ? 'off' : 'on'

  return `
    (function() {
      const mode = '${mode}';
      const skin = '${skin}';

      try {
        localStorage.setItem('dark_mode_theme', mode);
        localStorage.setItem('color_scheme_dark_mode_theme', mode);
        document.cookie = 'dark_mode_theme=' + mode + ';path=/;max-age=15552000;samesite=lax';
      } catch {}

      const html = document.documentElement;
      html.setAttribute('data-color-scheme-mode', mode);
      html.setAttribute('data-color-scheme-dark-mode-theme', mode);
      html.setAttribute('data-dark-mode-theme', mode);

      if (typeof window.__colorSchemeApplyDarkMode === 'function') {
        try {
          window.__colorSchemeApplyDarkMode(mode);
        } catch {}
      }

      if (skin === 'native') {
        html.classList.remove('lsb-apple-enabled');
        html.removeAttribute('data-lsb-theme');
        html.removeAttribute('data-lsb-appearance');
      } else {
        html.classList.add('lsb-apple-enabled');
        html.setAttribute('data-lsb-theme', skin);
        html.setAttribute('data-lsb-appearance', mode);
        html.setAttribute('data-lsb-glass', 'on');
        html.setAttribute('data-lsb-width', 'wide');
        html.setAttribute('data-lsb-hide-promo', '${hidePromoAttr}');
        html.setAttribute('data-lsb-focus', 'on');
      }
    })();
  `
}
