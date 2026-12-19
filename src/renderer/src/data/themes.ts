import type { PureSkinId, ThemeMode } from '../../../shared/types'

export interface SkinPalette {
  bg: string
  rail: string
  panel: string
  card: string
  hover: string
  border: string
  accent: string
  accentSoft: string
  accentFg: string
}

export interface SkinDefinition {
  id: PureSkinId
  name: string
  desc: string
  darkOnly?: boolean
  swatch: string
  light: SkinPalette
  dark: SkinPalette
}

export const PURESB_SKINS: SkinDefinition[] = [
  {
    id: 'native',
    name: '原生主题',
    desc: 'linux.sb 原汁原味默认外观',
    swatch: 'linear-gradient(135deg, #f59e0b 0%, #171b27 100%)',
    light: {
      bg: '#ffffff',
      rail: '#f8fafc',
      panel: '#f8fafc',
      card: '#ffffff',
      hover: '#f1f5f9',
      border: '#e2e8f0',
      accent: '#f59e0b',
      accentSoft: 'rgba(245, 158, 11, 0.14)',
      accentFg: '#09090b'
    },
    dark: {
      bg: '#0f121a',
      rail: '#121621',
      panel: '#171b27',
      card: '#1c2130',
      hover: '#22283a',
      border: '#262b3b',
      accent: '#f59e0b',
      accentSoft: 'rgba(245, 158, 11, 0.15)',
      accentFg: '#09090b'
    }
  },
  {
    id: 'apple',
    name: 'Apple 极简',
    desc: '清透毛玻璃 · 苹果蓝精致圆角',
    swatch: 'linear-gradient(135deg, #0071e3 0%, #64d2ff 100%)',
    light: {
      bg: '#f5f5f7',
      rail: '#fbfbfd',
      panel: '#f5f5f7',
      card: '#ffffff',
      hover: '#ebebf0',
      border: '#e5e5ea',
      accent: '#0071e3',
      accentSoft: 'rgba(0, 113, 227, 0.12)',
      accentFg: '#ffffff'
    },
    dark: {
      bg: '#000000',
      rail: '#141416',
      panel: '#1c1c1e',
      card: '#242426',
      hover: '#2c2c2e',
      border: '#2f2f32',
      accent: '#0a84ff',
      accentSoft: 'rgba(10, 132, 255, 0.18)',
      accentFg: '#ffffff'
    }
  },
  {
    id: 'paper',
    name: '纸墨护眼',
    desc: '米白宣纸画布 · 朱砂暖红点缀',
    swatch: 'linear-gradient(135deg, #f7f3e8 0%, #b83b2a 100%)',
    light: {
      bg: '#f7f3e8',
      rail: '#f2ece0',
      panel: '#f7f3e8',
      card: '#fcfaf2',
      hover: '#ebe4d5',
      border: '#dfd6c5',
      accent: '#b83b2a',
      accentSoft: 'rgba(184, 59, 42, 0.12)',
      accentFg: '#ffffff'
    },
    dark: {
      bg: '#1c1915',
      rail: '#181511',
      panel: '#221e19',
      card: '#29241e',
      hover: '#322c25',
      border: '#383129',
      accent: '#d95b48',
      accentSoft: 'rgba(217, 91, 72, 0.18)',
      accentFg: '#ffffff'
    }
  },
  {
    id: 'brutal',
    name: '新粗野潮玩',
    desc: '烧饼暖黄撞色 · 粗黑硬朗描边',
    swatch: 'linear-gradient(135deg, #ffd43b 0%, #20c997 100%)',
    light: {
      bg: '#fffdf2',
      rail: '#fff4cc',
      panel: '#fffdf2',
      card: '#ffffff',
      hover: '#ffec99',
      border: '#18181b',
      accent: '#f59f00',
      accentSoft: 'rgba(245, 159, 0, 0.22)',
      accentFg: '#111111'
    },
    dark: {
      bg: '#121216',
      rail: '#18181e',
      panel: '#16161c',
      card: '#1f1f27',
      hover: '#2a2a35',
      border: '#3b3b4a',
      accent: '#ffd43b',
      accentSoft: 'rgba(255, 212, 59, 0.18)',
      accentFg: '#111111'
    }
  },
  {
    id: 'morandi',
    name: '莫兰迪 M3',
    desc: '鼠尾草灰绿 · 圆润柔和松林绿',
    swatch: 'linear-gradient(135deg, #a3b9a8 0%, #3d6b52 100%)',
    light: {
      bg: '#eef2ee',
      rail: '#e6ece7',
      panel: '#eef2ee',
      card: '#f8faf8',
      hover: '#dce5dd',
      border: '#cfd9d1',
      accent: '#3d6b52',
      accentSoft: 'rgba(61, 107, 82, 0.14)',
      accentFg: '#ffffff'
    },
    dark: {
      bg: '#141916',
      rail: '#181e1a',
      panel: '#1b221e',
      card: '#222b26',
      hover: '#2a352f',
      border: '#2f3b34',
      accent: '#78b091',
      accentSoft: 'rgba(120, 176, 145, 0.18)',
      accentFg: '#0f1411'
    }
  },
  {
    id: 'linear',
    name: '极客暗黑',
    desc: '深邃碳黑 · 靛紫极光 1px 描边',
    darkOnly: true,
    swatch: 'linear-gradient(135deg, #0b0c10 0%, #6366f1 100%)',
    light: {
      bg: '#0b0c10',
      rail: '#0f1016',
      panel: '#11131a',
      card: '#161822',
      hover: '#1e2130',
      border: '#242838',
      accent: '#6366f1',
      accentSoft: 'rgba(99, 102, 241, 0.2)',
      accentFg: '#ffffff'
    },
    dark: {
      bg: '#0b0c10',
      rail: '#0f1016',
      panel: '#11131a',
      card: '#161822',
      hover: '#1e2130',
      border: '#242838',
      accent: '#818cf8',
      accentSoft: 'rgba(129, 140, 248, 0.18)',
      accentFg: '#0b0c10'
    }
  },
  {
    id: 'vscode',
    name: 'VS Code 终端',
    desc: 'Catppuccin Mocha · 冰蓝薄荷绿',
    darkOnly: true,
    swatch: 'linear-gradient(135deg, #1e1e2e 0%, #89b4fa 100%)',
    light: {
      bg: '#1e1e2e',
      rail: '#181825',
      panel: '#1e1e2e',
      card: '#26263a',
      hover: '#313244',
      border: '#313244',
      accent: '#89b4fa',
      accentSoft: 'rgba(137, 180, 250, 0.18)',
      accentFg: '#11111b'
    },
    dark: {
      bg: '#1e1e2e',
      rail: '#181825',
      panel: '#1e1e2e',
      card: '#26263a',
      hover: '#313244',
      border: '#313244',
      accent: '#89b4fa',
      accentSoft: 'rgba(137, 180, 250, 0.18)',
      accentFg: '#11111b'
    }
  }
]

export function getSkinDefinition(id: PureSkinId): SkinDefinition {
  return PURESB_SKINS.find((s) => s.id === id) || PURESB_SKINS[0]
}

export function getSkinPalette(id: PureSkinId, mode: ThemeMode): SkinPalette {
  const skin = getSkinDefinition(id)
  if (skin.darkOnly) return skin.dark
  return mode === 'dark' ? skin.dark : skin.light
}
