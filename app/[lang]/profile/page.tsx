import { Metadata } from 'next';
import Link from '@/components/ui/FastLink';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDictionary } from '@/app/[lang]/dictionaries'
import { PageHeader } from '@/components/ui/PageHeader'
import ProfilePictureUpload from '@/components/profile/ProfilePictureUpload';
import ProfileForm from '@/components/profile/ProfileForm';
import KycSection from '@/components/profile/KycSection';
import MembershipCard from '@/components/profile/MembershipCard';
import KycAlertBanner from '@/components/profile/KycAlertBanner';
import { getCategories } from '@/lib/category';
import { ForceLogout } from '@/components/auth/ForceLogout';
import { ServerTimeoutRetry } from '@/components/ui/ServerTimeoutRetry';
import { tradingService } from '@/lib/api/trading.service';
import { userService } from '@/lib/api/user.service';
import { getUserProfile } from '@/lib/user-data';
import { withTimeout } from '@/lib/api-utils';
import { getValidAuthToken } from '@/lib/auth-token';
import { getActiveMembershipPlanName, isRegularAccount, isUserMember } from '@/lib/membership-status';

import { getStandardMetadata, getSafeLanguage } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(
  props: { params: Promise<{ lang: string }> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'profile',
    pathname: 'profile',
    lang,
    noIndex: true,
  });
}



import { Suspense } from 'react';

export default async function ProfilePage(props: { params: Promise<{ lang: string }> }) {
  const token = await getValidAuthToken();
  
  const params = await props.params;
  const lang = params.lang || 'en';

  if (!token) {
    redirect(`/${lang}/login?redirectUrl=/${lang}/profile`);
  }

  return (
    <div className="bg-background text-foreground transition-theme">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <Suspense fallback={<ProfilePageSkeleton lang={lang} />}>
            <ProfilePageContent lang={lang} token={token} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

function ProfilePageSkeleton({ lang = 'en' }: { lang?: string }) {
  return (
    <>
      <PageHeader title="My Profile" backText="Back" backHref={`/${lang}`} />
      <div className="mt-1 sm:mt-1.5">
        {/* Banner Skeleton */}
        <div className="w-full h-12 bg-muted rounded-xl animate-pulse mb-4"></div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 lg:gap-6 items-start">
          {/* Left Column (Main Content) */}
          <div className="lg:col-span-8 flex flex-col gap-2 lg:gap-6">
            <div className="w-full h-[600px] bg-card border border-border rounded-2xl animate-pulse"></div>
          </div>
          {/* Right Column (Sidebar Widgets) */}
          <div className="lg:col-span-4 flex flex-col gap-2 lg:gap-6">
            <div className="w-full h-[200px] bg-card border border-border rounded-2xl animate-pulse"></div>
            <div className="w-full h-[400px] bg-card border border-border rounded-2xl animate-pulse"></div>
          </div>
        </div>
      </div>
    </>
  )
}

async function ProfilePageContent({ lang, token }: { lang: string; token: string }) {
  // Parallel Fetching for Dictionary and Profile (bypassCache = true guarantees 100% fresh data on profile view/refresh)
  const [dict, userResult] = await Promise.all([
    getDictionary(lang),
    withTimeout(getUserProfile(token, lang, true), 8000, { userProfile: null, shouldLogout: false }),
  ]);
  const common = dict.common || { back: 'Back', profile: 'My Profile' };

  if (userResult.shouldLogout) {
    return <ForceLogout key={token} lang={lang} token={token} loginUrl={`/${lang}/login?redirectUrl=/${lang}/profile`} />;
  }

  let { userProfile: profileData } = userResult;

  // Graceful fallback to user_info cookie if external profile API had a temporary network glitch
  if (!profileData) {
    try {
      const cookieStore = await cookies();
      const userInfoStr = cookieStore.get('user_info')?.value;
      if (userInfoStr) {
        profileData = JSON.parse(userInfoStr);
      }
    } catch (e) {}
  }

  // Keep the session when the profile service is temporarily unavailable.
  if (!profileData || (!profileData.id && !profileData._id && !profileData.customer_id)) {
    return <ServerTimeoutRetry lang={lang} />;
  }

  // Regular users cannot access the trader profile page -> Redirect to membership
  // Onboarded members (Buyer/Seller) always retain access even if their membership plan expired
  const isRegular = isRegularAccount(profileData);

  if (isRegular) {
    redirect(`/${lang}/membership?notice=become_member`);
  }

  const isGuestPlan =
    String(profileData.plan_name || '').trim().toLowerCase() === 'guest' ||
    getActiveMembershipPlanName(profileData).toLowerCase() === 'guest' ||
    !isUserMember(profileData);

  // Parallel Fetching for Categories, Countries, and KYC using Centralized Services with timeout protection
  const userId = profileData.id || profileData._id || profileData.customer_id;

  const [categoriesResult, countriesResult, kycResult] = await Promise.allSettled([
    withTimeout(getCategories(lang), 2500, []),
    withTimeout(tradingService.getCountries(lang), 2500, []),
    withTimeout(userService.getRequiredDocuments(userId, token, lang), 2500, null)
  ]);

  const apiCategories = categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
  const apiCountries = countriesResult.status === 'fulfilled' ? countriesResult.value : [];

  let isKycVerified = profileData?.is_kyc_verified || false;
  let kycStatus = "MISSING";
  let rawKycDocs: any[] = [];
  
  if (kycResult.status === 'fulfilled') {
    const kycData = kycResult.value;
    if (kycData.success && Array.isArray(kycData.data)) {
      rawKycDocs = kycData.data.map((doc: any) => ({
        document_id: doc.document_id,
        document_name: doc.document_name,
        is_uploaded: doc.is_uploaded,
        url: doc.url,
        user_document_id: doc.user_document_id,
        status: doc.status,
        reject_reason: doc.reject_reason
      }));
      const hasActive = rawKycDocs.some((item: any) => {
        if (!item.is_uploaded) return false;
        const status = item.status?.toUpperCase();
        return status !== "REJECTED" && status !== "EXPIRED";
      });
      
      const hasRejected = kycData.data.some((item: any) => {
        if (!item.is_uploaded) return false;
        return item.status?.toUpperCase() === "REJECTED";
      });

      const hasExpired = kycData.data.some((item: any) => {
        if (!item.is_uploaded) return false;
        return item.status?.toUpperCase() === "EXPIRED";
      });

      const hasApproved = kycData.data.some((item: any) => {
        if (!item.is_uploaded) return false;
        return item.status?.toUpperCase() === "APPROVED" || item.status?.toUpperCase() === "VERIFIED";
      });

      if (hasRejected) {
        kycStatus = "REJECTED";
      } else if (hasExpired) {
        kycStatus = "EXPIRED";
      } else if (hasApproved) {
        kycStatus = "APPROVED";
      } else if (hasActive) {
        kycStatus = "PROCESSING";
      } else {
        kycStatus = "MISSING";
      }
    }
  } else {
    console.error("Failed to fetch KYC status on server", kycResult.reason);
  }

  if (kycStatus === "REJECTED" || kycStatus === "MISSING" || kycStatus === "EXPIRED") {
    isKycVerified = false;
  }

  const sanitizedProfileData = profileData ? JSON.parse(JSON.stringify({
    id: profileData.id || profileData._id || profileData.customer_id,
    customer_id: profileData.customer_id || profileData.id,
    first_name: profileData.first_name,
    last_name: profileData.last_name,
    name: profileData.name,
    email: profileData.email,
    mobile_no: profileData.mobile_no,
    phone: profileData.phone,
    country_code: profileData.country_code,
    role: profileData.role ? { name: profileData.role.name } : undefined,
    user_type: typeof profileData.user_type === 'object' && profileData.user_type !== null ? { name: profileData.user_type.name, title: profileData.user_type.title } : profileData.user_type,
    company_name: profileData.company_name,
    business_name: profileData.business_name,
    country: (profileData.country && typeof profileData.country === 'object')
      ? { iso2: profileData.country.iso2 || '', id: profileData.country.id || '' }
      : (typeof profileData.country === 'string' ? { iso2: profileData.country, id: '' } : undefined),
    country_id: profileData.country_id,
    profile_image: profileData.profile_image,
    profile_picture: profileData.profile_picture,
    avatar: profileData.avatar,
    plan_name: profileData.plan_name,
    plan_type: profileData.plan_type,
    created_at: profileData.created_at,
    membership_expiry_date: profileData.membership_expiry_date,
    membership: profileData.membership ? { 
      plan_name: profileData.membership.plan_name,
      status: profileData.membership.status,
      plan_type: profileData.membership.plan_type,
      membership_expiry_date: profileData.membership.membership_expiry_date
    } : undefined,
    is_kyc_verified: profileData.is_kyc_verified,
    // Ensure all categories, contacts, and business fields are preserved
    category: profileData.category,
    categories: profileData.categories,
    user_category: profileData.user_category,
    user_categories: profileData.user_categories,
    other_country_code: profileData.other_country_code,
    other_numer: profileData.other_numer,
    other_number: profileData.other_number,
    other_email: profileData.other_email,
    alternate_email: profileData.alternate_email,
    alternate_mobile_no: profileData.alternate_mobile_no,
    alternate_phone: profileData.alternate_phone,
    business_address: profileData.business_address,
    address: profileData.address,
    website: profileData.website,
    registration_type: profileData.registration_type,
    registration_number: profileData.registration_number
  })) : null;

  return (
    <>
      <PageHeader title={(common as any).profile || 'My Profile'} backText={common.back || 'Back'} backHref={`/${lang}`} />

      <div className="mt-1 sm:mt-1.5">
        
        {/* Dynamic KYC Alert Banner */}
        <KycAlertBanner initialIsKycVerified={isKycVerified} initialKycStatus={kycStatus} userId={userId} lang={lang} />

        {/* Mobile-only Membership Card (Shows above the form on smaller screens) */}
        <div className="block lg:hidden mb-3">
          <MembershipCard profileData={sanitizedProfileData} dict={dict} isGuestPlan={isGuestPlan} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 lg:gap-6 items-start">
          
          {/* Left Column (Main Content) */}
          <div className="lg:col-span-8 flex flex-col gap-2 lg:gap-6">
            
            <ProfileForm 
              categories={apiCategories.map((c: any) => ({
                id: c.id,
                name: c.name,
                slug: c.slug,
                is_active: c.is_active,
                translations: c.translations ? c.translations.map((t: any) => ({
                  lang_code: t.lang_code,
                  name: t.name
                })) : []
              }))} 
              countries={apiCountries.map((c: any) => ({
                id: c.id,
                iso2: c.iso2,
                name: c.name,
                phonecode: c.phonecode,
                emoji: c.emoji,
                flag: c.flag
              }))} 
              lang={lang} 
              common={common}
              profileData={sanitizedProfileData} 
            />
          </div>

          {/* Right Column (Sidebar Widgets) */}
          <div className="lg:col-span-4 flex flex-col gap-2 lg:gap-6">
            
            {/* Desktop-only Membership Card (Shows in sidebar on large screens) */}
            <div className="hidden lg:block">
              <MembershipCard profileData={sanitizedProfileData} dict={dict} isGuestPlan={isGuestPlan} />
            </div>

            <div id="kyc-section" className="scroll-mt-24">
              <KycSection profileData={sanitizedProfileData} lang={lang} initialKycDocs={rawKycDocs} />
            </div>
            
            {/* Mobile-only Membership / Upgrade Plan Link */}
            <Link
              href={`/${lang}/membership`}
              className="lg:hidden w-[60%] mx-auto mt-2 mb-2 sm:mb-0 bg-plan-platinum p-3.5 sm:p-4 rounded-full text-white font-black flex items-center justify-center gap-2.5 shadow-xl shadow-sky-900/20 active:scale-[0.98] transition-all relative overflow-hidden"
            >
              <div className="absolute inset-0 opacity-[0.08] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] mix-blend-overlay pointer-events-none z-0"></div>
              <i className="fa-solid fa-crown text-white drop-shadow-md relative z-10 text-[15px]"></i>
              <span className="tracking-widest uppercase text-sm sm:text-base relative z-10 drop-shadow-md">
                {isUserMember(profileData) ? (dict?.header?.upgrade_plan || 'Upgrade Plan') : (dict?.header?.free_trial || 'Free Trial')}
              </span>
              <i className="fa-solid fa-award text-white drop-shadow-md relative z-10 text-lg"></i>
            </Link>
            
          </div>

        </div>
      </div>
    </>
  );
}
