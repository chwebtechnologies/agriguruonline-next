import Image from 'next/image'
import { formatSeoDescription, formatSeoTitle } from '@/lib/seo-text'
import { cache, Suspense } from 'react'
import { notFound } from 'next/navigation'
import Link from '@/components/ui/FastLink'
import { sanitizePageContent } from '@/lib/content-html'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import { PageHeader } from '@/components/ui/PageHeader'
import { getDictionary } from '@/app/[lang]/dictionaries'
import type { Metadata } from 'next'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { tradingService, type ProductDetail } from '@/lib/api/trading.service'
import { ProductActionButtons } from '@/components/marketed-products/ProductActionButtons'

import { cookies } from 'next/headers'
import { getUserProfile } from '@/lib/user-data'
import { getValidAuthToken } from '@/lib/auth-token'

import { getAlternates, getSafeLanguage, getSiteUrl, serializeJsonLd, type SupportedLanguage } from '@/lib/seo'
import { getProductDescriptionText, normalizeProductPackingTypes, parseProductSpecifications } from '@/lib/product-content'

const getProduct = cache((slug: string, lang: SupportedLanguage) =>
  tradingService.getProduct(slug, lang, 60, true),
)

const getProductDescription = cache((
  source: string,
  name: string,
  lang: SupportedLanguage,
  category?: string,
  origin?: string,
) => {
  const html = sanitizePageContent(source, name)
  const text = getProductDescriptionText(html)
  if (Array.from(text).length >= (lang === 'zh' ? 48 : 115)) return { html, summary: '' }

  const intro = {
    en: `Explore ${name} on AgriGuru Online and submit a buying or selling inquiry.`,
    ar: `تعرّف على ${name} عبر AgriGuru Online وقدّم استفسارًا للشراء أو البيع.`,
    zh: `在 AgriGuru Online 上了解${name}，并提交采购或销售询盘。`,
    fr: `Découvrez ${name} sur AgriGuru Online et envoyez une demande d’achat ou de vente.`,
  }
  const categoryText = category && {
    en: `Category: ${category}.`,
    ar: `الفئة: ${category}.`,
    zh: `类别：${category}。`,
    fr: `Catégorie : ${category}.`,
  }[lang]
  const originText = origin && {
    en: `Country of origin: ${origin}.`,
    ar: `بلد المنشأ: ${origin}.`,
    zh: `原产国：${origin}。`,
    fr: `Pays d’origine : ${origin}.`,
  }[lang]
  return { html, summary: [intro[lang], categoryText, originText].filter(Boolean).join(' ') }
})

export async function generateMetadata(
  props: { params: Promise<{ lang: string; slug: string }> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);
  const slug = params?.slug || '';

  const data = await getProduct(slug, lang)
  if (!data) notFound()

  const siteUrl = getSiteUrl()
  const alternates = getAlternates(`product/${encodeURIComponent(data.slug || slug)}`, lang)

  const productName = data?.name || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  const origin = data.country?.name
  const nameWithOrigin = origin && !productName.toLowerCase().includes(origin.toLowerCase())
    ? `${productName} (${origin})`
    : productName
  const fullTitle = formatSeoTitle(nameWithOrigin, lang)
  const fallback = {
    en: `Explore ${nameWithOrigin} on AgriGuru Online. View product specifications and send a buying or selling inquiry for this commodity.`,
    ar: `تعرّف على ${nameWithOrigin} عبر AgriGuru Online. راجع مواصفات المنتج وقدّم طلب شراء أو عرض بيع لهذه السلعة الزراعية.`,
    zh: `在 AgriGuru Online 查看${nameWithOrigin}的产品详情和技术规格，并提交这类农产品的采购或销售询盘。`,
    fr: `Découvrez ${nameWithOrigin} sur AgriGuru Online. Consultez la fiche produit et déposez une demande d’achat ou une offre de vente.`,
  }[lang]
  const description = formatSeoDescription(lang, {
    content: data.description,
    fallback,
    subject: nameWithOrigin,
  })

  const rawImage = data?.thumbnail || data?.image
  const imageUrl = rawImage 
    ? (rawImage.startsWith('http') ? rawImage : `${getAssetsUrl()}/${rawImage.replace(/^\/+/, '')}`) 
    : `${siteUrl}/social-preview/marketed-products.png`

  return {
    title: { absolute: fullTitle },
    description,
    keywords: [
      productName,
      `${productName} Price`,
      `${productName} Export Import`,
      'AgriGuru Online',
      'Agricultural Commodities'
    ],
    openGraph: {
      title: fullTitle,
      description,
      url: alternates.canonical,
      siteName: 'AgriGuru Online',
      images: [
        { 
          url: imageUrl, 
          width: rawImage ? 800 : 1200, 
          height: rawImage ? 800 : 630, 
          alt: productName 
        }
      ],
      locale: lang,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [imageUrl],
      site: '@AgriGuruOnline',
      creator: '@AgriGuruOnline',
    },
    alternates,
  }
}

export default async function ProductDetailPage(props: { params: Promise<{ lang: string; slug: string }> }) {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang)
  const slug = params?.slug || ''
  const product = await getProduct(slug, lang)
  if (!product) notFound()

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <Suspense fallback={<ProductDetailSkeleton slug={slug} lang={lang} />}>
            <ProductDetailContent product={product} lang={lang} slug={slug} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}

function ProductDetailSkeleton({ slug, lang = 'en' }: { slug: string, lang?: string }) {
  const productName = slug ? slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'Loading...';

  return (
    <>
      <PageHeader title={productName} backText="Back" backHref={`/${lang}/marketed-products`} headingTag="div" />
      <div className="mt-1 sm:mt-1.5 bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 p-4 sm:p-5 md:p-6">
          <div className="flex flex-row md:flex-col gap-4 md:gap-0 md:space-y-4 md:col-span-5 lg:col-span-4">
            <div className="relative w-2/5 md:w-full aspect-square bg-muted animate-pulse rounded-xl border border-border flex-shrink-0"></div>
            <div className="flex flex-col md:hidden justify-start pt-1 flex-1 space-y-2.5">
               <div className="h-6 bg-muted animate-pulse rounded w-3/4"></div>
               <div className="h-4 bg-muted animate-pulse rounded w-1/2"></div>
            </div>
            <div className="hidden md:flex flex-col gap-2 mt-2">
               <div className="h-12 w-full bg-muted animate-pulse rounded-xl"></div>
               <div className="grid grid-cols-2 gap-2">
                 <div className="h-12 bg-muted animate-pulse rounded-xl"></div>
                 <div className="h-12 bg-muted animate-pulse rounded-xl"></div>
               </div>
            </div>
          </div>
          <div className="flex flex-col space-y-6 md:col-span-7 lg:col-span-8">
            <div className="hidden md:block">
              <div className="h-8 bg-muted animate-pulse rounded w-2/3 mb-4"></div>
              <div className="h-5 bg-muted animate-pulse rounded w-1/3 mb-4"></div>
              <div className="flex gap-2">
                <div className="h-8 w-24 bg-muted animate-pulse rounded-full"></div>
                <div className="h-8 w-32 bg-muted animate-pulse rounded-full"></div>
              </div>
            </div>
            <hr className="border-border" />
            <div className="space-y-4">
              <div className="h-6 w-48 bg-muted animate-pulse rounded mb-4"></div>
              <div className="h-4 w-full bg-muted animate-pulse rounded"></div>
              <div className="h-4 w-5/6 bg-muted animate-pulse rounded"></div>
              <div className="h-4 w-4/6 bg-muted animate-pulse rounded"></div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

async function ProductDetailContent({ product, lang, slug }: { product: ProductDetail; lang: SupportedLanguage; slug: string }) {
  const dict = await getDictionary(lang).catch(() => ({}))
  
  let userType: string | null = null;
  try {
    const cookieStore = await cookies();
    const token = await getValidAuthToken();
    if (token) {
      const userResult = await withTimeout(getUserProfile(token, lang), 2000, { userProfile: null, shouldLogout: false });
      if (userResult.userProfile) {
        const u = userResult.userProfile;
        const rawUserType = typeof u.user_type === 'object' && u.user_type !== null ? (u.user_type.name || u.user_type.title) : u.user_type;
        const rawRole = typeof u.role === 'object' && u.role !== null ? u.role.name : u.role;
        const normUT = String(rawUserType || '').toLowerCase();
        const normR = String(rawRole || '').toLowerCase();
        if (normUT === 'buyer' || normR === 'buyer') userType = 'buyer';
        else if (normUT === 'seller' || normR === 'seller') userType = 'seller';
        else userType = normUT || normR || null;
      }
    }
    if (!userType) {
      const userInfoCookie = cookieStore.get('user_info')?.value;
      if (userInfoCookie) {
        const u = JSON.parse(decodeURIComponent(userInfoCookie));
        const rawType = String(u.user_type || u.role || '').toLowerCase();
        if (rawType.includes('buyer')) userType = 'buyer';
        else if (rawType.includes('seller')) userType = 'seller';
      }
    }
  } catch {}
  
  const commonDict = (dict as Record<string, any>)?.common || {}
  const common = {
    back: commonDict.back || "Back",
    addProduct: commonDict.add_product || "Add Product",
    buy: commonDict.buy || "Buy",
    sell: commonDict.sell || "Sell",
    specifications: commonDict.specifications || "Specifications",
    description: commonDict.description || "Description",
    category: commonDict.category || "Category",
    origin: commonDict.origin || "Origin",
    availablePackingTypes: commonDict.available_packing_types || "Available Packing Types",
    relatedProducts: commonDict.related_products || "Similar Products",
    viewDetails: commonDict.view_details || "View Details",
  }

  const assetsUrl = getAssetsUrl(); 
  const imageBaseUrl = assetsUrl.endsWith('/') ? assetsUrl : `${assetsUrl}/`

  const productName = product.name || 'Product Detail'
  const description = getProductDescription(product.description || '', productName, lang, product.category?.name, product.country?.name)
  const { rows, notes } = parseProductSpecifications(product.quality_specification, product.specifications)
  const packingTypes = normalizeProductPackingTypes(product.packing_types)
  const hasPackingTypes = packingTypes.length > 0
  const fobPrice = product.loading_ports
    ?.map(({ price }) => typeof price === 'number' || typeof price === 'string' ? Number(price) : NaN)
    .find((price) => Number.isFinite(price) && price > 0)
  const fobCurrency = 'USD'
  const siteUrl = getSiteUrl()
  const productUrl = getAlternates(`product/${encodeURIComponent(product.slug || slug)}`, lang).canonical
  const rawImg = product.image || product.thumbnail;
  const productImage = rawImg
    ? (rawImg.startsWith('http') ? rawImg : `${imageBaseUrl}${rawImg.replace(/^\/+/, '')}`)
    : undefined
  const imageUrl = productImage || `${siteUrl}/logo.png`

  const productBackHref = product?.category?.slug
    ? `/${lang}/category/${product.category.slug}`
    : `/${lang}/marketed-products`

  return (
    <>
      <PageHeader title={productName} backText={common.back} backHref={productBackHref} />

      <div className="mt-1 sm:mt-1.5 bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 p-4 sm:p-5 md:p-6">
          
          {/* Product Image Section (Side-by-side with title on mobile) */}
          <div className="flex flex-row md:flex-col gap-4 md:gap-0 md:space-y-4 md:col-span-5 lg:col-span-4">
            <div className="relative w-2/5 md:w-full aspect-square bg-muted rounded-xl overflow-hidden border border-border flex-shrink-0">
              <ImageWithSkeleton
                src={imageUrl}
                alt={productName}
                title={productName}
                fill
                className="object-cover"
                priority={true}
                optimizeEditorialMedia
                sizes="(max-width: 768px) 40vw, (max-width: 1200px) 33vw, 420px"
              />
            </div>
            
            {/* Mobile Title & Tags */}
            <div className="flex flex-col md:hidden justify-start pt-1 flex-1 space-y-2.5">
              <p className="text-lg sm:text-xl font-bold text-foreground leading-tight">{productName}</p>
              <p className="text-muted-foreground text-sm font-semibold">Product Code: {product.product_code}</p>
              
              <div className="flex flex-col gap-1.5 pt-1">
                {product.category && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-brand-blue/10 text-brand-blue text-sm font-medium w-max">
                    {product.category.name}
                  </span>
                )}
                {product.country && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted text-foreground text-sm font-medium border border-border w-max">
                    {product.country.flag && (
                      <Image
                        src={product.country.flag.startsWith('http') ? product.country.flag : `${imageBaseUrl}${product.country.flag}`} 
                        alt=""
                        width={16}
                        height={16}
                        unoptimized
                        className="w-4 h-4 object-cover rounded-full shadow-sm"
                      />
                    )}
                    {product.country.name}
                  </span>
                )}
                {product.hsn_sac_code && (
                   <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-muted text-foreground text-sm font-medium border border-border w-max">
                   HSN: {product.hsn_sac_code}
                 </span>
                )}
              </div>
            </div>

            {/* Action Buttons (Desktop) */}
            <ProductActionButtons 
              productSlugOrId={slug}
              lang={lang}
              common={common}
              userType={userType}
              layout="stacked"
              className="hidden md:flex mt-2"
              size="md"
              productName={productName}
              countryName={product.country?.name || 'Unknown'}
              price={fobPrice ?? '0.00'}
            />
          </div>

          {/* Product Info Section */}
          <div className="flex flex-col space-y-6 md:col-span-7 lg:col-span-8">
            {/* Desktop Title & Tags */}
            <div className="hidden md:block">
              <p className="text-2xl md:text-3xl font-bold text-foreground mb-2">{productName}</p>
              <p className="text-muted-foreground text-sm mb-4 font-semibold">Product Code: {product.product_code}</p>
              
              <div className="flex flex-wrap gap-2 mb-4">
                {product.category && (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-brand-blue/10 text-brand-blue text-sm font-medium">
                    {product.category.name}
                  </span>
                )}
                {product.country && (
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted text-foreground text-sm font-medium border border-border">
                    {product.country.flag && (
                      <Image
                        src={product.country.flag.startsWith('http') ? product.country.flag : `${imageBaseUrl}${product.country.flag}`} 
                        alt=""
                        width={16}
                        height={16}
                        unoptimized
                        className="w-5 h-5 object-cover rounded-full shadow-sm"
                      />
                    )}
                    {product.country.name}
                  </span>
                )}
                {product.hsn_sac_code && (
                   <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-muted text-foreground text-sm font-medium border border-border">
                   HSN: {product.hsn_sac_code}
                 </span>
                )}
              </div>
              {hasPackingTypes && (
                <p className="text-muted-foreground text-sm font-semibold flex flex-wrap items-center gap-1.5">
                  <i className="fa-solid fa-box-open text-brand-blue text-xs shrink-0" aria-hidden="true"></i>
                  <span>{common.availablePackingTypes}:</span>
                  <span className="text-foreground">{packingTypes.map((pt) => pt.name).join(', ')}</span>
                </p>
              )}
            </div>

            {hasPackingTypes && (
              <p className="md:hidden text-muted-foreground text-sm font-semibold flex flex-wrap items-center gap-1.5">
                <i className="fa-solid fa-box-open text-brand-blue text-xs shrink-0" aria-hidden="true"></i>
                <span>{common.availablePackingTypes}:</span>
                <span className="text-foreground">{packingTypes.map((pt) => pt.name).join(', ')}</span>
              </p>
            )}

            {fobPrice !== undefined && (
              <p className="flex flex-wrap items-baseline gap-x-2 text-foreground">
                <span className="text-sm font-semibold">FOB</span>
                <bdi className="text-lg font-extrabold">
                  {fobPrice} <span className="text-sm font-semibold">{`${fobCurrency} / MT`}</span>
                </bdi>
              </p>
            )}

            {(rows.length > 0 || notes.length > 0) && (
              <>
                <hr className="border-border" />
                <section aria-labelledby="product-specifications-heading">
                  <h2 id="product-specifications-heading" className="text-base sm:text-lg font-bold text-foreground mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-list-check text-brand-green" aria-hidden="true"></i>
                    {common.specifications}
                  </h2>
                  <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                    {rows.length > 0 && (
                      <table aria-labelledby="product-specifications-heading" className="w-full text-sm text-start">
                        <tbody className="divide-y divide-border/60">
                          {rows.map(({ name, value }, i) => (
                            <tr key={i} className="hover:bg-muted/50 transition-colors">
                              <th scope="row" className="text-start px-3.5 py-2.5 font-bold text-foreground/80 bg-background/40 w-[40%] sm:w-1/3 border-e border-border align-top">
                                {name}
                              </th>
                              <td className="px-3.5 py-2.5 text-foreground font-semibold align-top">
                                {value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {notes.length > 0 && (
                      <ul className={`list-disc ps-8 pe-3.5 py-3.5 bg-background/50 text-sm text-foreground/80 leading-relaxed ${rows.length > 0 ? 'border-t border-border' : ''}`}>
                        {notes.map((note, i) => <li key={i}>{note}</li>)}
                      </ul>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Action Buttons (Mobile) */}
          <ProductActionButtons
            productSlugOrId={slug}
            lang={lang}
            common={common}
            userType={userType}
            layout="stacked"
            className="md:hidden"
            size="md"
            productName={productName}
            countryName={product.country?.name || 'Unknown'}
            price={fobPrice ?? '0.00'}
          />
        </div>
      </div>

      {/* Similar Products Section */}
      {product.category?.id && (
        <Suspense fallback={null}>
          <SimilarProducts
            categoryId={product.category.id}
            lang={lang}
            slug={slug}
            imageBaseUrl={imageBaseUrl}
            common={common}
            userType={userType}
            siteUrl={siteUrl}
          />
        </Suspense>
      )}

      {/* Product Description Card (SEO / Reference) */}
      <article
        aria-labelledby="product-description-heading"
        className="mt-8 bg-card border border-border rounded-2xl shadow-sm p-4 sm:p-5 md:p-6"
      >
        <h2
          id="product-description-heading"
          className="mb-3 text-base sm:text-lg font-bold text-foreground flex items-center gap-2"
        >
          <i className="fa-regular fa-file-lines text-brand-blue" aria-hidden="true"></i>
          {common.description}
        </h2>
        {description.summary && (
          <p className="mb-2 text-sm text-muted-foreground leading-relaxed last:mb-0">{description.summary}</p>
        )}
        {description.html && (
          <div
            className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground leading-relaxed"
            dangerouslySetInnerHTML={{ __html: description.html }}
          />
        )}
      </article>
      
      {/* Catalog pages accept inquiries. Google Product snippets require a real offer, review, or aggregate rating. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              "itemListElement": [
                {
                  "@type": "ListItem",
                  "position": 1,
                  "name": (dict as Record<string, any>)?.navigation?.home || "Home",
                  "item": `${siteUrl}/${lang}`
                },
                {
                  "@type": "ListItem",
                  "position": 2,
                  "name": (dict as Record<string, any>)?.navigation?.products || "Products",
                  "item": `${siteUrl}/${lang}/products`
                },
                {
                  "@type": "ListItem",
                  "position": 3,
                  "name": product.category?.name || "Category",
                  "item": product.category?.slug
                    ? `${siteUrl}/${lang}/category/${product.category.slug}`
                    : `${siteUrl}/${lang}/products`
                },
                {
                  "@type": "ListItem",
                  "position": 4,
                  "name": productName,
                  "item": productUrl
                }
              ]
            }
          ])
        }}
      />
    </>
  )
}

async function SimilarProducts({
  categoryId,
  lang,
  slug,
  imageBaseUrl,
  common,
  userType,
  siteUrl,
}: {
  categoryId: string
  lang: SupportedLanguage
  slug: string
  imageBaseUrl: string
  common: {
    back: string
    addProduct: string
    buy: string
    sell: string
    specifications: string
    description: string
    category: string
    origin: string
    relatedProducts: string
    viewDetails: string
  }
  userType: string | null
  siteUrl: string
}) {
  const similarProducts = await withTimeout(
    tradingService.getSimilarProducts(categoryId, lang, slug).catch(() => []),
    3000,
    [],
  )
  if (similarProducts.length === 0) return null

  return (
    <div className="mt-8">
      <h2 className="text-xl font-bold text-foreground mb-4">{common.relatedProducts}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 lg:gap-4">
        {similarProducts.map((simProduct) => {
          const simProductName = simProduct.name || simProduct.slug || 'Agricultural Commodity'
          const simRawImg = simProduct.thumbnail || simProduct.image
          const simImageUrl = simRawImg
            ? (simRawImg.startsWith('http') ? simRawImg : `${imageBaseUrl}${simRawImg}`)
            : `${siteUrl}/logo.png`

          return (
            <div
              key={simProduct.id}
              title={simProductName}
              className="group flex flex-col h-full rounded-2xl bg-card border border-border overflow-hidden hover:shadow-lg transition-all duration-300 shadow-xs"
            >
              <Link href={`/${lang}/product/${simProduct.slug}`} className="relative w-full aspect-square bg-muted overflow-hidden border-b border-border block" title={simProductName} tabIndex={-1} aria-hidden="true">
                <ImageWithSkeleton
                  src={simImageUrl}
                  alt={simProductName}
                  title={simProductName}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw"
                  className="object-cover"
                />
              </Link>

              <div className="p-2 sm:p-3 flex flex-col flex-1 justify-between">
                <div>
                  <h3 className="text-[14px] sm:text-[16px] font-bold text-center text-foreground mb-2 leading-snug h-[38px] sm:h-[44px] flex items-center justify-center">
                    <Link href={`/${lang}/product/${simProduct.slug}`} title={simProductName} className="hover:text-brand-blue transition-colors line-clamp-2 break-words text-center">
                      {simProduct.name}
                    </Link>
                  </h3>
                </div>

                <div className="mt-auto space-y-1.5">
                  <ProductActionButtons
                    productSlugOrId={simProduct.slug || simProduct.id}
                    lang={lang}
                    common={common}
                    userType={userType}
                    layout="stacked"
                    className="gap-1.5"
                    size="sm"
                    productName={simProductName}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
