import type { PureSkinId, ThemeMode } from '../../../shared/types'
import pureSbCss from '../assets/puresb-themes.css?raw'
import { getSkinDefinition } from '../data/themes'

/**
 * Generates the exact CSS injected into embedded linux.sb webviews:
 * 1. If a PureSB skin is selected (`apple`, `paper`, `brutal`, `morandi`, `linear`, `vscode`),
 *    includes the full official PureSB theme stylesheet (`apple-ui.css`).
 * 2. Appends our surgical desktop-client layout rules with higher specificity so duplicate
 *    website headers, sidebars, and feed toolbars stay cleanly hidden across ALL skins!
 */
export function buildPurifyCss(
  pane: 'feed' | 'reader',
  theme: ThemeMode,
  skin: PureSkinId
): string {
  const skinDef = getSkinDefinition(skin)
  const resolvedMode: ThemeMode = skinDef.darkOnly ? 'dark' : theme
  const isDark = resolvedMode === 'dark'

  const desktopOverrideCss = `
    :root {
      color-scheme: ${isDark ? 'dark' : 'light'};
    }

    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.28); border-radius: 9999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(245,158,11,0.65); }

    /* Always hide duplicate top navbar, wide desktop left fixed nav, and right sidebar/ads */
    html body > div.top,
    html.lsb-apple-enabled body > div.top,
    html aside.sidebar,
    html.lsb-apple-enabled aside.sidebar,
    html .forum-enhancements-left-fixed,
    html.lsb-apple-enabled .forum-enhancements-left-fixed {
      display: none !important;
    }

    html, body {
      overflow-x: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    /* Expand main forum container seamlessly */
    html main.wrap,
    html.lsb-apple-enabled main.wrap {
      max-width: ${pane === 'reader' ? '980px' : '100%'} !important;
      width: 100% !important;
      margin: 0 auto !important;
      padding: ${pane === 'feed' ? '6px 10px 24px 10px' : '14px 20px 36px 20px'} !important;
      box-sizing: border-box !important;
    }

    html .forum-layout,
    html.lsb-apple-enabled .forum-layout {
      display: block !important;
      grid-template-columns: 1fr !important;
      gap: 0 !important;
    }

    html .forum-main,
    html.lsb-apple-enabled .forum-main,
    html .main-panel,
    html.lsb-apple-enabled .main-panel {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
    }

    ${
      pane === 'feed'
        ? `
      /* Hide redundant webpage board bar & sort/post toolbar (replaced by native EXE sidebar & tabs) */
      html .mobile-forum-strip,
      html.lsb-apple-enabled .mobile-forum-strip,
      html div.topic-toolbar,
      html.lsb-apple-enabled div.topic-toolbar {
        display: none !important;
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
        : `
      html .mobile-forum-strip,
      html.lsb-apple-enabled .mobile-forum-strip {
        display: none !important;
      }
    `
    }
  `

  if (skin === 'native') {
    return desktopOverrideCss
  }

  return `${pureSbCss}\n\n${desktopOverrideCss}`
}

/**
 * Syncs both linux.sb's built-in dark mode API AND PureSB's theme attributes
 * (`lsb-apple-enabled`, `data-lsb-theme`, `data-lsb-appearance`) live with zero reload.
 */
export function buildPurifyScript(
  _pane: 'feed' | 'reader',
  theme: ThemeMode,
  skin: PureSkinId
): string {
  const skinDef = getSkinDefinition(skin)
  const mode: ThemeMode = skinDef.darkOnly ? 'dark' : theme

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
        html.setAttribute('data-lsb-hide-promo', 'on');
        html.setAttribute('data-lsb-focus', 'on');
      }
    })();
  `
}
