import FastLink from '@/components/ui/FastLink'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import { ShareButton } from '@/components/ui/ShareButton'
import type { NewsArticle } from '@/types/news'
import { getAssetsUrl } from '@/lib/api-utils';
import { getSafeLanguage, getTextExcerpt } from '@/lib/seo'

export type NewsCardArticle = Pick<NewsArticle, 'id' | 'slug' | 'thumbnail' | 'posting_date' | 'title' | 'description' | 'translations'>

interface NewsCardProps {
  article: NewsCardArticle
  lang: string
  dict?: any
  priority?: boolean;
}

export default function NewsCard({ article, lang, dict = {}, priority = false }: NewsCardProps) {
  const activeLang = getSafeLanguage(lang)
  const newsHref = `/${activeLang}/news/${article.slug}`
  const translation = article.translations?.find(t => t.lang_code === activeLang)
  const title = translation?.title || article.title || ''
  const description = translation?.description || article.description || ''
  
  const assetsUrl = getAssetsUrl();
  const imageBaseUrl = assetsUrl.endsWith('/') ? assetsUrl : `${assetsUrl}/`;
  const thumbnail = article?.thumbnail || '';
  const imageUrl = thumbnail.startsWith('http') ? thumbnail : (thumbnail ? `${imageBaseUrl}${thumbnail}` : '');

  const postingDate = article.posting_date ? new Date(article.posting_date) : null
  const formattedDate = postingDate && Number.isFinite(postingDate.getTime())
    ? new Intl.DateTimeFormat(activeLang, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(postingDate)
    : null

  const excerpt = getTextExcerpt(description, 150)

  return (
    <article className="group flex flex-col rounded-2xl bg-card border border-border overflow-hidden hover:shadow-lg transition-all duration-300 shadow-xs h-full">
      <FastLink href={newsHref} aria-label={title} className="relative w-full aspect-[3/2] bg-card/30 overflow-hidden border-b border-border block">
        <ImageWithSkeleton
          src={imageUrl}
          alt={title}
          title={title}
          fill
          sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
          priority={priority}
          optimizeEditorialMedia
        />
      </FastLink>
      
      <div className="px-3.5 py-3 sm:px-4 sm:py-4 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-center text-xs text-foreground/80 font-medium mb-1.5 sm:mb-2 h-4">
            {formattedDate && (
              <>
                <i className="fa-regular fa-calendar mr-1.5 text-foreground/70"></i>
                <time dateTime={article.posting_date}>{formattedDate}</time>
              </>
            )}
          </div>
          
          <h2 className="text-[15px] sm:text-[18px] font-semibold text-foreground mb-1.5 sm:mb-2 leading-snug h-[42px] sm:h-[50px] flex items-center">
            <FastLink 
              href={newsHref}
              title={title}
              className="hover:text-brand-blue transition-colors line-clamp-2 break-words"
            >
              {title}
            </FastLink>
          </h2>
          
          <p className="text-[13px] text-foreground/80 mb-3 sm:mb-4 line-clamp-2 break-words leading-relaxed h-[38px] sm:h-[40px] overflow-hidden">
            {excerpt}
          </p>
        </div>
        
        <div className="flex items-center justify-between mt-auto border-t border-border pt-2">
          <FastLink 
            href={newsHref}
            aria-label={`Read more: ${title}`}
            className="text-[12px] uppercase tracking-wide font-bold text-sky-700 dark:text-sky-400 hover:opacity-80 transition-opacity inline-flex items-center gap-1.5 group/link min-h-[36px] py-1.5"
          >
            <span>{dict?.common?.read_more || 'Read More'}<span className="sr-only">: {title}</span></span>
            <i className="fa-solid fa-arrow-right text-[10px] group-hover/link:translate-x-1 transition-transform" aria-hidden="true"></i>
          </FastLink>
          
          <ShareButton 
            title={title} 
            url={newsHref}
          />
        </div>
      </div>
    </article>
  )
}
