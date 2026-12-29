import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDictionary } from '@/app/[lang]/dictionaries';
import { PageHeader } from '@/components/ui/PageHeader';
import { getValidAuthToken } from '@/lib/auth-token';
import { getSafeLanguage, getStandardMetadata } from '@/lib/seo';
import { getUserProfile } from '@/lib/user-data';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(props: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);
  const dict = await getDictionary(lang);
  const contractsDict = dict.my_contracts;

  return getStandardMetadata({
    pathname: 'my-contracts',
    lang,
    noIndex: true,
    overrideTitle: contractsDict?.title || 'My Contracts',
    overrideDescription:
      contractsDict?.empty_description ||
      'View and manage your contracts with AgriGuru Online.',
  });
}

export default async function MyContractsPage(props: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);
  const token = await getValidAuthToken();

  if (!token) {
    const sp = await props.searchParams;
    const query = new URLSearchParams(
      Object.entries(sp).flatMap(([key, value]) =>
        Array.isArray(value)
          ? value.map((v) => [key, v] as [string, string])
          : value !== undefined
            ? [[key, value] as [string, string]]
            : []
      )
    ).toString();
    redirect(`/${lang}/login?redirectUrl=/${lang}/my-contracts${query ? `?${query}` : ''}`);
  }

  const [dict, profileResult] = await Promise.all([
    getDictionary(lang),
    getUserProfile(token, lang).catch(() => ({ userProfile: null, shouldLogout: false })),
  ]);

  let profileData: any = profileResult?.userProfile || null;
  if (!profileData) {
    try {
      const cookieStore = await cookies();
      const userInfoStr = cookieStore.get('user_info')?.value;
      if (userInfoStr) {
        profileData = JSON.parse(userInfoStr);
      }
    } catch {}
  }

  const getNormalizedType = (typeData: any) => {
    if (!typeData) return '';
    if (typeof typeData === 'string') return typeData.toLowerCase();
    if (typeof typeData === 'object') return String(typeData.name || typeData.title || '').toLowerCase();
    return String(typeData).toLowerCase();
  };

  const isSeller =
    getNormalizedType(profileData?.user_type) === 'seller' ||
    getNormalizedType(profileData?.role) === 'seller';

  const common = dict.common || { back: 'Back' };
  const headerDict = dict.header || {};
  const contractsDict = dict.my_contracts || {};

  const pageTitle = contractsDict.title || 'My Contracts';
  const emptyTitle = contractsDict.empty_title || 'No contracts found with AgriGuru Online';
  const emptyDescription =
    contractsDict.empty_description ||
    "You don't have any active or past contracts with AgriGuru Online yet. Once a trade agreement is confirmed, your contracts will appear here.";
  const exploreProductsLabel = contractsDict.explore_products || 'Explore Products';
  const secondaryLabel = isSeller
    ? headerDict.my_offers || 'My Offers'
    : headerDict.my_inquiries || 'My Inquiries';
  const secondaryHref = isSeller ? `/${lang}/my-offers` : `/${lang}/my-inquiries`;

  return (
    <div className="bg-background text-foreground transition-theme">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader
            title={pageTitle}
            backText={common.back || 'Back'}
            backHref={`/${lang}/dashboard`}
          />

          <div className="flex items-center justify-center min-h-[58vh] py-10 px-4">
            <div className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-xs p-8 sm:p-10 text-center">
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-muted border border-border flex items-center justify-center mb-5">
                  <i
                    className="fa-solid fa-file-signature text-2xl sm:text-3xl text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight mb-2.5">
                  {emptyTitle}
                </h2>

                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md mb-7">
                  {emptyDescription}
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                  <Link
                    href={`/${lang}/marketed-products`}
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    <span>{exploreProductsLabel}</span>
                  </Link>
                  <Link
                    href={secondaryHref}
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-background border border-border text-foreground text-sm font-semibold hover:border-brand-blue hover:text-brand-blue transition-colors"
                  >
                    <span>{secondaryLabel}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
