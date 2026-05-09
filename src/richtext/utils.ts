// RichText 工具函数

import type { IFontWeightString } from './types'

/** 所有命名字重（下拉、校验用） */
export const FONT_WEIGHT_STRING_VALUES: readonly IFontWeightString[] = [
  'thin',
  'extra-light',
  'light',
  'normal',
  'medium',
  'semi-bold',
  'bold',
  'extra-bold',
  'black'
] as const

// 与 Leafer TextData 内置的 fontWeightMap 保持一致
const NAMED_TO_CANVAS: Record<IFontWeightString, number> = {
  thin: 100,
  'extra-light': 200,
  light: 300,
  normal: 400,
  medium: 500,
  'semi-bold': 600,
  bold: 700,
  'extra-bold': 800,
  black: 900
}

const NUMERIC_TO_NAMED: Record<number, IFontWeightString> = {
  100: 'thin',
  200: 'extra-light',
  300: 'light',
  400: 'normal',
  500: 'medium',
  600: 'semi-bold',
  700: 'bold',
  800: 'extra-bold',
  900: 'black'
}

/**
 * 将存储的字重转为 Canvas font 可用的值
 * 命名字重严格对齐 Leafer 的 fontWeightMap（thin→100, bold→700 等）
 */
export function resolveFontWeightForCanvas(
  fontWeight: string | number | undefined | null
): string | number | undefined {
  if (fontWeight == null || fontWeight === '') return undefined
  if (typeof fontWeight === 'number') {
    return Number.isFinite(fontWeight) ? fontWeight : undefined
  }

  const raw = String(fontWeight).trim()
  if (raw === 'inherit') return undefined

  if (raw in NAMED_TO_CANVAS) {
    return NAMED_TO_CANVAS[raw as IFontWeightString]
  }

  if (raw === 'bolder' || raw === 'lighter') return raw

  if (/^\d+$/.test(raw)) {
    const n = parseInt(raw, 10)
    if (n >= 1 && n <= 1000) return n
  }

  return raw
}

/** 数值字重 → 命名字符串（用于面板回显，仅标准 100 步进） */
export function numericFontWeightToNamed(n: number): IFontWeightString | null {
  return NUMERIC_TO_NAMED[n] ?? null
}

/** 任意字重 → 面板下拉 value（命名字符串或数字字符串） */
export function fontWeightToPanelValue(
  fontWeight: string | number | undefined | null
): string {
  if (fontWeight == null || fontWeight === '') return 'normal'
  if (typeof fontWeight === 'number') {
    const named = numericFontWeightToNamed(fontWeight)
    return named ?? String(fontWeight)
  }
  const s = String(fontWeight).trim()
  if ((FONT_WEIGHT_STRING_VALUES as readonly string[]).includes(s)) return s
  if (/^\d+$/.test(s)) return s
  return 'normal'
}

/**
 * 将字符串分割为 grapheme 数组（处理表情等复杂字符）
 */
export function graphemeSplit(text: string): string[] {
  if (!text) return []
  
  // 使用 Intl.Segmenter (现代浏览器) 或 fallback
  if (typeof Intl !== 'undefined' && (Intl as any).Segmenter) {
    const segmenter = new (Intl as any).Segmenter('en', { granularity: 'grapheme' })
    return Array.from(segmenter.segment(text), (s: any) => s.segment)
  }
  
  // Fallback: 简单分割
  return Array.from(text)
}

const GENERIC_FONT_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'emoji',
  'math',
  'fangsong',
  'caption',
  'icon'
])

function quoteFontFamilyToken(token: string): string {
  const trimmed = token.trim()
  if (!trimmed) return ''
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed
  }

  const lower = trimmed.toLowerCase()
  if (GENERIC_FONT_FAMILIES.has(lower)) return trimmed

  // Canvas font shorthand requires quoting family names with spaces,
  // punctuation, leading digits, or non-identifier characters.
  if (/^[A-Za-z_-][A-Za-z0-9_-]*$/.test(trimmed)) return trimmed

  return `"${trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

export function normalizeFontFamilyForCanvas(fontFamily?: string): string {
  const raw = (fontFamily || '').trim()
  if (!raw) return 'sans-serif'

  const families = raw
    .split(',')
    .map(quoteFontFamilyToken)
    .filter(Boolean)

  const hasGeneric = families.some(item =>
    GENERIC_FONT_FAMILIES.has(item.replace(/^['"]|['"]$/g, '').toLowerCase())
  )

  if (!hasGeneric) families.push('sans-serif')

  return families.join(', ')
}

// 与 Leafer TextConvert 的 After 类标点保持一致，用于中文排版避免闭合标点出现在行首。
const LANG_AFTER_CHARS = '》）」〉』〗】〕｝┐＞’”！？，、。：；‰'
const AFTER_CHARS = `>)]}%!?,.:;'"${LANG_AFTER_CHARS}`
const AFTER_CHAR_SET = new Set(Array.from(AFTER_CHARS))

export function isLeaferAfterChar(char: string): boolean {
  return AFTER_CHAR_SET.has(char)
}

/**
 * 构建字体字符串
 */
export function buildFontString(
  fontSize: number,
  fontFamily: string,
  fontWeight: string | number | undefined = 'normal',
  italic: boolean = false
): string {
  const resolved = resolveFontWeightForCanvas(fontWeight)
  const weight =
    resolved === undefined ? '' : `${resolved} `
  const style = italic ? 'italic ' : ''
  const family = normalizeFontFamilyForCanvas(fontFamily)
  return `${style}${weight}${fontSize}px ${family}`
}

/**
 * 测量文本宽度
 */
export function measureTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  fontFamily: string,
  fontWeight: string | number | undefined = 'normal',
  italic: boolean = false
): number {
  ctx.font = buildFontString(fontSize, fontFamily, fontWeight, italic)
  return ctx.measureText(text).width
}
