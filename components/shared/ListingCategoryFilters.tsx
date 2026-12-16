import ListingFilters from '@/components/shared/ListingFilters'
import type { Category } from '@/lib/category'

export default async function ListingCategoryFilters({ categories, lang }: {
  categories: Promise<Category[]>
  lang?: string
}) {
  const options = (await categories)
    .filter(category => category.is_active !== false)
    .map(category => ({
      slug: category.slug,
      name: category.translations?.find(translation => translation.lang_code === lang)?.name || category.name,
    }))

  return <ListingFilters categories={options} />
}
