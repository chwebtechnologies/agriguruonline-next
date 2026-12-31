import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { AIPredictClient } from '@/app/[lang]/ai-predict/AIPredictClient';
import { getDictionary } from '@/app/[lang]/dictionaries';

import { getValidAuthToken } from '@/lib/auth-token';

import { getStandardMetadata, getSafeLanguage } from '@/lib/seo';

export async function generateMetadata(
  props: { params: Promise<{ lang: string }> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'ai_predicts',
    pathname: 'ai-predict',
    lang,
    noIndex: true,
  });
}

export default async function AIPredictPage(props: { params: Promise<{ lang: string }> }) {
  const token = await getValidAuthToken();
  
  const params = await props.params;
  const lang = params.lang || 'en';

  if (!token) {
    redirect(`/${lang}/login?redirectUrl=/${lang}/ai-predict`);
  }

  const dict = await getDictionary(lang);

  return (
    <div className="bg-background text-foreground transition-theme pb-5">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={dict.common?.ai_predict || "AI Predict"} backText={dict.common?.back || "Back"} backHref={`/${lang}`} />

          <AIPredictClient dict={dict.common} lang={lang} />

        </div>
      </div>
    </div>
  );
}
