import { getAlternates } from './seo'
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from './seo-policy'
import { formatSeoDescription, getMetadataText } from './seo-text'

type EditorialFields = {
  title?: string
  description?: string
  location?: string
}

type TranslatableEditorial = EditorialFields & {
  translations?: (EditorialFields & { lang_code: string })[]
}

export function getEditorialVariant(content: TranslatableEditorial, lang: SupportedLanguage) {
  const translation = content.translations?.find((entry) => entry.lang_code === lang)
  return {
    title: translation?.title?.trim() || content.title?.trim(),
    description: translation?.description?.trim() || content.description?.trim(),
    location: translation?.location?.trim() || content.location?.trim(),
  }
}

export function hasEditorialTranslation(
  content: TranslatableEditorial,
  english: TranslatableEditorial,
  lang: SupportedLanguage,
) {
  const original = getEditorialVariant(english, 'en')
  const variant = getEditorialVariant(content, lang)
  return (['title', 'description', 'location'] as const).some((field) => {
    const value = getMetadataText(variant[field])
    return value && value !== getMetadataText(original[field])
  })
}

export function getEditorialLanguages(content: TranslatableEditorial) {
  return SUPPORTED_LANGUAGES.filter((lang) => lang === 'en' || hasEditorialTranslation(content, content, lang))
}

export function getEditorialAlternates(path: string, lang: SupportedLanguage, languages: readonly SupportedLanguage[]) {
  const { canonical, languages: alternates } = getAlternates(path, languages.includes(lang) ? lang : 'en')
  return {
    canonical,
    languages: Object.fromEntries([...languages, 'x-default' as const].map((language) => [language, alternates[language]])),
  }
}

type EditorialSection = 'news' | 'events' | 'market-updates' | 'video-gallery' | 'market-reports'

export function getEditorialDescription(
  section: EditorialSection,
  lang: SupportedLanguage,
  title: string,
  content?: string,
  preferred?: string | null,
  location?: string,
) {
  const topic = getMetadataText(title).replace(/\s+[-–—|]\s*AgriGuru Online$/iu, '')
  const labels = {
    news: {
      en: 'Read the agricultural trade story, with context on commodity markets and developments affecting buyers and sellers.',
      ar: 'اقرأ الخبر الزراعي وتعرّف على مستجدات أسواق السلع والتجارة التي تهم المشترين والبائعين.',
      zh: '阅读这则农业贸易新闻，了解大宗农产品市场动态以及对采购商和供应商的影响。',
      fr: 'Lisez cette actualité agricole et découvrez les évolutions des marchés qui concernent les acheteurs et les vendeurs.',
    },
    events: {
      en: 'See the event details and plan your visit with AgriGuru Online’s calendar for agricultural trade shows and industry conferences.',
      ar: 'اطّلع على تفاصيل الفعالية وخطّط لزيارتك مع تقويم المعارض التجارية والمؤتمرات الزراعية على AgriGuru Online.',
      zh: '查阅活动详情，通过 AgriGuru Online 的农业展会与行业会议日历安排参会行程。',
      fr: 'Consultez les détails de l’événement et préparez votre visite avec le calendrier des salons et conférences agricoles.',
    },
    'market-updates': {
      en: 'Read the AgriGuru Online market update for the latest commentary on agricultural commodity prices, supply and global trade.',
      ar: 'اقرأ موجز AgriGuru Online لمتابعة مستجدات أسعار السلع الزراعية والإمدادات والتجارة العالمية.',
      zh: '阅读 AgriGuru Online 的市场简报，了解农产品价格、市场供应和全球贸易的最新动态。',
      fr: 'Lisez le point de marché d’AgriGuru Online sur les cours des produits agricoles, l’offre et le commerce mondial.',
    },
    'video-gallery': {
      en: 'Watch this video from AgriGuru Online and explore more coverage of agricultural markets and international commodity trade.',
      ar: 'شاهد هذا الفيديو من AgriGuru Online وتابع تغطية أسواق السلع الزراعية والتجارة الدولية.',
      zh: '观看 AgriGuru Online 的这段视频，了解更多农业市场和国际大宗农产品贸易资讯。',
      fr: 'Regardez cette vidéo d’AgriGuru Online et découvrez nos contenus sur les marchés agricoles et le négoce international.',
    },
    'market-reports': {
      en: 'Explore this agricultural market report from AgriGuru Online and find out how to access the full research publication.',
      ar: 'تعرّف على هذا التقرير عن الأسواق الزراعية من AgriGuru Online واطّلع على طريقة الوصول إلى الدراسة الكاملة.',
      zh: '查看 AgriGuru Online 发布的这份农业市场报告，了解如何获取完整的市场研究资料。',
      fr: 'Découvrez ce rapport sur les marchés agricoles d’AgriGuru Online et consultez les modalités d’accès à l’étude complète.',
    },
  }

  const place = getMetadataText(location)
  const heading = place && !topic.toLowerCase().includes(place.toLowerCase()) ? `${topic} (${place})` : topic
  const summary = getMetadataText(preferred)
  const distinctSummary = summary.toLowerCase() !== topic.toLowerCase() ? summary : ''
  return formatSeoDescription(lang, {
    preferred: distinctSummary,
    content,
    fallback: [heading, labels[section][lang]].filter(Boolean).join(lang === 'zh' ? '。' : '. '),
  })
}
