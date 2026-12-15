import { revalidatePath } from 'next/cache'

export function revalidateWatchlist(lang: string, chart: 'product-charts' | 'freight-charts') {
  revalidatePath(`/${lang}`)
  revalidatePath(`/${lang}/${chart}`)
  revalidatePath(`/${lang}/dashboard`)
  if (chart === 'product-charts') revalidatePath('/[lang]/product-charts/[id]', 'page')
}
