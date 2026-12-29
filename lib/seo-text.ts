import { defaultTreeAdapter, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { SupportedLanguage } from './seo-policy'

const TITLE_LIMIT = 65
const DESCRIPTION_LIMIT = 160
const BRAND = 'AgriGuru Online'

function readText(node: DefaultTreeAdapterTypes.Node): string {
  if (defaultTreeAdapter.isTextNode(node)) return node.value
  if (!('childNodes' in node)) return ''
  const tag = defaultTreeAdapter.isElementNode(node) ? node.tagName : ''
  if (['script', 'style', 'noscript'].includes(tag)) return ''
  const text = node.childNodes.map(readText).join('')
  return /^(?:address|article|br|div|h[1-6]|li|p|section|t[dh])$/.test(tag) ? ` ${text} ` : text
}

export function getMetadataText(value?: string | null): string {
  return typeof value === 'string' ? readText(parseFragment(value)).replace(/\s+/gu, ' ').trim() : ''
}

function limitText(text: string, limit: number, language: SupportedLanguage): string {
  const characters = Array.from(text)
  if (characters.length <= limit) return text

  const start = characters.slice(0, limit - 1).join('')
  if (language === 'zh') return `${start.trimEnd()}…`
  const wordBoundary = start.lastIndexOf(' ')
  return `${(wordBoundary >= limit * 0.75 ? start.slice(0, wordBoundary) : start).trimEnd()}…`
}

export function formatSeoTitle(value: string, language: SupportedLanguage, withBrand = true): string {
  const text = getMetadataText(value)
  const title = text.replace(/(?:\s+[-–—|]\s*AgriGuru Online)+$/iu, '').trim()
  if (!title) return BRAND

  const branded = `${title} | ${BRAND}`
  if (withBrand && !title.toLowerCase().includes(BRAND.toLowerCase()) &&
      Array.from(branded).length <= TITLE_LIMIT) return branded

  return limitText(title, TITLE_LIMIT, language)
}

export function formatSeoDescription(
  language: SupportedLanguage,
  { preferred, content, fallback, subject }: {
    preferred?: string | null
    content?: string | null
    fallback: string
    subject?: string
  },
): string {
  const summary = getMetadataText(preferred)
  const body = getMetadataText(content)
  const base = getMetadataText(fallback)
  const target = language === 'zh' ? 48 : 115
  const topic = getMetadataText(subject)
  const discussesSubject = (text: string) => !topic || text.toLowerCase().includes(topic.toLowerCase())

  if (Array.from(summary).length >= target && discussesSubject(summary)) {
    return limitText(summary, DESCRIPTION_LIMIT, language)
  }
  if (Array.from(body).length >= target && discussesSubject(body)) {
    return limitText(body, DESCRIPTION_LIMIT, language)
  }

  const detail = summary && !body.startsWith(summary) ? summary : body
  const description = detail && !base.includes(detail) ? `${base} ${detail}` : base
  return limitText(description || detail, DESCRIPTION_LIMIT, language)
}
