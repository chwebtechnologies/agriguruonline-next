import DOMPurify from 'isomorphic-dompurify'

/** Render CMS content beneath the page's own heading and supply missing image alternatives. */
export function sanitizePageContent(html: string, context: string, headingTag: 'h2' | 'h3' = 'h2') {
  const body = DOMPurify.sanitize(html, { RETURN_DOM: true }) as HTMLBodyElement

  for (const heading of body.querySelectorAll('h1')) {
    const subheading = body.ownerDocument.createElement(headingTag)
    for (const attribute of heading.attributes) subheading.setAttribute(attribute.name, attribute.value)
    subheading.append(...heading.childNodes)
    heading.replaceWith(subheading)
  }

  for (const image of body.querySelectorAll('img:not([alt])')) {
    const caption = image.closest('figure')?.querySelector('figcaption')?.textContent?.trim()
    const link = image.closest('a')
    const linkHasLabel = link?.textContent?.trim() || link?.getAttribute('aria-label') ||
      link?.hasAttribute('aria-labelledby') || link?.querySelector('img[alt]:not([alt=""])')
    const alternative = image.getAttribute('title')?.trim() || caption || (link && !linkHasLabel ? context : '')
    image.setAttribute('alt', alternative)
  }

  return body.innerHTML
}
