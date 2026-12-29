import type { CmsPageData } from '@/types/cms'
import { SEO_DICTIONARY } from './seo'
import type { SupportedLanguage } from './seo-policy'
import { formatSeoDescription } from './seo-text'

export function getCmsMetadata(data: CmsPageData | null, slug: string, lang: SupportedLanguage) {
  const pageTitle = data?.page_title || data?.title || data?.meta_title || data?.name || SEO_DICTIONARY[slug]?.[lang].title
    || slug.replace(/-/g, ' ')
  const copy = SEO_DICTIONARY[slug]?.[lang]
  const title = copy?.title || data?.meta_title || pageTitle
  const summary = data?.meta_description || data?.meta_desc
  const sections = [...(data?.page_description || [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  const content = [data?.description, ...sections.map((section) => section.text_content)].filter(Boolean).join(' ')
  const fallbacks = {
    en: `Read about ${title} on AgriGuru Online and access the information provided for users of the agricultural trading platform.`,
    ar: `اطّلع على ${title} عبر AgriGuru Online واقرأ المعلومات المتاحة لمستخدمي منصة التجارة الزراعية الدولية.`,
    zh: `在 AgriGuru Online 查看${title}，了解面向全球农业贸易平台用户的详细资料和相关信息。`,
    fr: `Consultez la page « ${title} » d’AgriGuru Online et retrouvez les informations destinées aux utilisateurs de la plateforme de négoce agricole.`,
  }
  const description = formatSeoDescription(lang, {
    preferred: copy?.description || summary,
    content: copy ? undefined : content,
    fallback: copy?.description || fallbacks[lang],
  })

  return { pageTitle, title, description }
}
