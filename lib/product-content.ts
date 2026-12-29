import { defaultTreeAdapter, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { PackingType, ProductSpecification } from './api/trading.service'

const blockTags = new Set([
  'address', 'article', 'blockquote', 'br', 'dd', 'div', 'dl', 'dt', 'h1', 'h2', 'h3',
  'h4', 'h5', 'h6', 'hr', 'li', 'ol', 'p', 'section', 'table', 'td', 'th', 'tr', 'ul',
])

type HtmlNode = DefaultTreeAdapterTypes.Node

function readText(node: HtmlNode, formatRow?: (cells: string[]) => string): string {
  if (defaultTreeAdapter.isTextNode(node)) return node.value
  if (!('childNodes' in node)) return ''

  const tag = defaultTreeAdapter.isElementNode(node) ? node.tagName : ''
  if (tag === 'script' || tag === 'style' || tag === 'noscript') return ''

  if (tag === 'tr' && formatRow) {
    const cells = node.childNodes.filter(
      (child): child is DefaultTreeAdapterTypes.Element =>
        defaultTreeAdapter.isElementNode(child) && (child.tagName === 'th' || child.tagName === 'td'),
    )
    if (cells.length >= 2 && cells.some((cell) => cell.tagName === 'td')) {
      return `\n${formatRow(cells.map((cell) => cleanText(readText(cell))))}\n`
    }
  }

  const content = node.childNodes.map((child) => readText(child, formatRow)).join('')
  return blockTags.has(tag) ? `\n${content}\n` : content
}

function cleanText(text: string) {
  return text.replace(/\s+/g, ' ').trim()
}

export function getProductDescriptionText(html: string) {
  return cleanText(readText(parseFragment(html)))
}

export function parseProductSpecifications(html?: string, specifications?: ProductSpecification[]) {
  const rows: { name: string; value: string }[] = []
  const notes: string[] = []
  const seen = new Set<string>()

  const addRow = (name: string, value: string) => {
    if (!name || !value) return
    const key = JSON.stringify([name.toLowerCase(), value.toLowerCase()])
    if (seen.has(key)) return
    seen.add(key)
    rows.push({ name, value })
  }

  if (typeof html === 'string' && html.trim()) {
    let fragment = parseFragment(html)
    // Some catalog records store an entire HTML fragment as escaped text.
    if (/^\s*&lt;[a-z][\w-]*(?:\s|&gt;)/i.test(html)) {
      fragment = parseFragment(readText(fragment))
    }

    const lines = readText(fragment, ([name, ...values]) => {
      addRow(name.replace(/[:：]$/, '').trim(), values.filter(Boolean).join(' '))
      return name && values.some(Boolean) ? '' : [name, ...values].join(' ')
    })
    for (const line of lines.split(/\r?\n/)) {
      const text = cleanText(line).replace(/^\s*[-•]\s+|,$/g, '')
      if (!text) continue
      const match = text.match(/^([^:：]+)[:：]\s*(.+)$/)
      if (match && match[1].trim().length < 50) {
        addRow(match[1].trim(), match[2].trim())
      } else {
        notes.push(text)
      }
    }
  }

  if (Array.isArray(specifications)) {
    for (const spec of specifications) {
      if (typeof spec?.name !== 'string' || spec.value == null) continue
      if (typeof spec.value !== 'string' && typeof spec.value !== 'number') continue
      addRow(getProductDescriptionText(spec.name), getProductDescriptionText(String(spec.value)))
    }
  }

  return { rows, notes }
}

export interface NormalizedPackingType {
  id: string
  name: string
  isDefault: boolean
}

export function normalizeProductPackingTypes(packingTypes?: Array<PackingType | string>): NormalizedPackingType[] {
  if (!Array.isArray(packingTypes) || packingTypes.length === 0) return []

  const byKey = new Map<string, NormalizedPackingType>()

  for (const item of packingTypes) {
    if (!item) continue

    if (typeof item === 'string') {
      const name = cleanText(item)
      if (!name) continue
      const key = name.toLowerCase()
      if (!byKey.has(key)) {
        byKey.set(key, { id: name, name, isDefault: false })
      }
      continue
    }

    const nested = typeof item.packing_type === 'object' && item.packing_type !== null ? item.packing_type : null
    const rawName =
      nested?.title ||
      nested?.name ||
      item.title ||
      item.name ||
      item.label ||
      (typeof item.packing_type === 'string' ? item.packing_type : '')
    const name = typeof rawName === 'string' ? cleanText(rawName) : ''
    if (!name) continue

    const rawId = nested?.id || item.packing_type_id || item.id || item.value || name
    const id = String(rawId)
    const isDefault = Boolean(
      item.is_default === true ||
      item.is_default === 1 ||
      item.is_default === 'true' ||
      item.is_default === '1' ||
      nested?.is_default === true ||
      nested?.is_default === 1 ||
      item.isDefault === true,
    )

    const key = name.toLowerCase()
    const existing = byKey.get(key)
    if (existing) {
      if (isDefault && !existing.isDefault) existing.isDefault = true
    } else {
      byKey.set(key, { id, name, isDefault })
    }
  }

  return Array.from(byKey.values()).sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
}
