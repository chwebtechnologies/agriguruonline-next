import type { getDictionary } from '@/app/[lang]/dictionaries';

type HomeDictionary = Awaited<ReturnType<typeof getDictionary>>;

export interface HomeHeroSlide {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  tag: string;
  link: string;
  linkText: string;
  gradientLight: string;
  gradientDark: string;
}

export const getHomeHeroSlides = (lang: string, dict: HomeDictionary): HomeHeroSlide[] => [
  {
    id: 'marketing-1',
    title: dict?.home?.hero_slide1_title || 'World’s 1st Smart AI Powered B2B Trade Platform',
    subtitle: dict?.home?.hero_slide1_subtitle || 'Live 24/7 Commodity Prices | OCEAN FREIGHTS | AI Predict',
    description: dict?.home?.hero_slide1_desc || 'Discover global agri-commodity trade intelligence with FOB, CNF and CIF prices, freight rates, historical price charts, AI-powered price predictions, market reports, price alerts, trade opportunities, smart import - export documentation and many more powerful features in one platform.',
    tag: dict?.home?.hero_slide1_tag || 'Platform Feature',
    link: `/${lang}/about-us`,
    linkText: dict?.home?.hero_slide1_btn || 'Explore Features',
    gradientLight: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
    gradientDark: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)',
  },
  {
    id: 'trust-1',
    title: dict?.home?.hero_slide2_title || 'Trusted by Global Traders',
    subtitle: dict?.home?.hero_slide2_subtitle || '90+ Global Countries | 20+ Years Experience | 10K+ Clients',
    description: dict?.home?.hero_slide2_desc || 'Backed by over two decades of practical market experience, AgriGuru Online is the reliable partner for your international trading needs. Join our rapidly growing network of over 10,000 trusted clients and industry experts actively trading across 90+ countries worldwide today.',
    tag: dict?.home?.hero_slide2_tag || 'Global Trust & Network',
    link: `/${lang}/about-us`,
    linkText: dict?.home?.hero_slide2_btn || 'Read Our Story',
    gradientLight: 'linear-gradient(135deg, #14b8a6 0%, #0369a1 100%)',
    gradientDark: 'linear-gradient(135deg, #0f766e 0%, #075985 100%)',
  },
  {
    id: 'membership-1',
    title: dict?.home?.hero_slide3_title || 'Try It Risk-Free for 90 Days',
    subtitle: dict?.home?.hero_slide3_subtitle || 'Exclusive Silver Plan Trial | Completely Free To Access',
    description: dict?.home?.hero_slide3_desc || 'The Silver Plan trial costs absolutely nothing. No credit card or any bank details required, no banking details, and no catch. Just sign up today and gain instant access to explore all our powerful premium features, advanced market insights, and exclusive global trade tools for yourself for a full 90 days.',
    tag: dict?.home?.hero_slide3_tag || 'Membership Plan',
    link: `/${lang}/register`,
    linkText: dict?.home?.hero_slide3_btn || 'Start Free Trial Now',
    gradientLight: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)',
    gradientDark: 'linear-gradient(135deg, #9333ea 0%, #6b21a8 100%)',
  },
  {
    id: 'app-1',
    title: dict?.home?.hero_slide4_title || 'Download AgriGuru Online App',
    subtitle: dict?.home?.hero_slide4_subtitle || 'Seamless Global Market Access | Trade Right In Your Pocket',
    description: dict?.home?.hero_slide4_desc || 'Get live market prices, instant ocean freight rates, custom price alerts, and powerful AI-driven insights on the go. Our mobile application is available for both iOS and Android. Simply scan the QR code or download directly from the App Store or Google Play to start trading from anywhere.',
    tag: dict?.home?.hero_slide4_tag || 'Mobile App',
    link: `/${lang}/download-application`,
    linkText: dict?.home?.hero_slide4_btn || 'Download Now',
    gradientLight: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
    gradientDark: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
  }
];
