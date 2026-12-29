import FastLink from '@/components/ui/FastLink'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import type { MarketUpdateItem } from '@/types/marketUpdates'
import { getAssetsUrl } from '@/lib/api-utils';

interface MarketUpdateCardProps {
  update: MarketUpdateItem
  lang: string
  dict?: any
  priority?: boolean;
}

export default function MarketUpdateCard({ update, lang, dict = {}, priority = false }: MarketUpdateCardProps) {
  const assetsUrl = getAssetsUrl()
  const sourceImage = update.image?.trim() || update.thumbnail?.trim()
  const imageUrl = sourceImage?.startsWith('http')
    ? sourceImage
    : sourceImage
      ? `${assetsUrl}/${sourceImage.replace(/^\/+/, '')}`
      : '/logo.webp'

  // Use title directly since translations object is removed from API
  const title = update.title

  // Strip HTML from description for the summary
  const rawDesc = update.description || ''
  const cleanDesc = rawDesc.replace(/<[^>]*>?/gm, '')
  const description = cleanDesc.length > 100 ? `${cleanDesc.substring(0, 100)}...` : cleanDesc

  return (
    <FastLink 
      href={`/${lang}/market-updates/${update.slug}`}
      aria-label={title}
      className="group flex flex-col rounded-2xl bg-card border border-border overflow-hidden h-full shadow-xs hover:shadow-lg hover:border-primary/40 transition-all duration-300"
    >
      <div className="relative w-full aspect-[794/1120] bg-muted/60 overflow-hidden border-b border-border">
        <ImageWithSkeleton
          src={imageUrl}
          alt={title}
          title={title}
          fill
          priority={priority}
          optimizeEditorialMedia
          className="object-contain"
          style={{ objectFit: 'contain' }}
          sizes="(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 92vw"
        />
      </div>
      
      <div className="px-3 py-3 sm:px-4 sm:py-4 flex flex-col flex-1 justify-between">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-foreground mb-2 group-hover:text-primary transition-colors leading-snug h-[40px] sm:h-[48px] flex items-center">
            <span className="line-clamp-2 break-words">{title}</span>
          </h2>
          
          <p className="text-xs sm:text-sm text-foreground/80 line-clamp-2 break-words mb-4 h-[34px] sm:h-[40px] overflow-hidden leading-snug">
            {description || '\u00A0'}
          </p>
        </div>
        
        <div className="flex items-center justify-between mt-auto border-t border-border pt-3">
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">{dict?.common?.read_more || 'Read More'}</span>
          <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-sky-700 dark:text-sky-400 group-hover:bg-primary group-hover:text-white transition-colors">
            <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </div>
        </div>
      </div>
    </FastLink>
  )
}
