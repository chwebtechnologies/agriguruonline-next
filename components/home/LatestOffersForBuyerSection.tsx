import { OfferCard } from '@/components/shared/OfferCard';
import YouTubeFacade from '@/components/ui/YouTubeFacade';
import { HomeSectionViewAllButton } from '@/components/home/HomeSectionViewAllButton';

interface LatestOffersForBuyerSectionProps {
  offers: any[];
  lang: string;
  imageBaseUrl: string;
  userType?: string | null;
  isLoggedIn?: boolean;
  dict?: any;
}

export default function LatestOffersForBuyerSection({ 
  offers, lang, imageBaseUrl, userType, isLoggedIn, dict = {} 
}: LatestOffersForBuyerSectionProps) {
  const hasListings = offers.length > 0;

  return (
    <section data-analytics-section="buyer_offers" id="buyer-offers-section" aria-labelledby="buyer-offers-section-title" className="w-full pt-6 pb-8 scroll-mt-14 md:scroll-mt-24">
      <div className="w-full bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-col lg:flex-row w-full">
          {/* Left Column: Title, Description, Button, Video */}
          <div className={`w-full p-5 sm:p-8 flex flex-col space-y-6 ${hasListings ? "lg:w-1/2 border-b lg:border-b-0 lg:border-r border-border" : "mx-auto max-w-3xl"}`}>
            <div className="inline-block">
              <h2 id="buyer-offers-section-title" className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground relative pb-3">
                {dict?.common?.latest_offers_for_buyer || 'Latest Offers for Buyer'}
                <span className="absolute bottom-0 left-0 w-16 h-1.5 bg-primary rounded-full"></span>
              </h2>
            </div>
            
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed flex-1">
              {dict?.common?.latest_offers_desc || 'Discover the latest premium offers from trusted international suppliers. Browse through our exclusive selection and find the best deals for your business needs. Connect securely through our platform and secure your commodities today.'}
            </p>
            
            <div>
              <HomeSectionViewAllButton
                href={`/${lang}/latest-offers-for-buyers`}
                sectionId="buyer-offers-section"
                label={dict?.common?.view_all_offers || 'View All Offers'}
                iconClassName="fa-solid fa-arrow-right ml-2"
              />
            </div>
            
            {/* YouTube Video Tutorial */}
            <div className="mt-auto">
              <YouTubeFacade
                videoId="vi0fcb-IjLA"
                title={dict?.common?.agriguru_online_tutorial || "AgriGuru Online Tutorial"}
                poster="/media/tutorial-thumbnail.jpg"
              />
            </div>
          </div>

          {hasListings && (
            <div className="w-full lg:w-1/2 bg-muted/20 relative flex flex-col p-3 sm:p-6 lg:p-8 overflow-hidden h-[440px] sm:h-[480px] lg:h-auto lg:min-h-[500px]">
              {/* Gradient Mask Top */}
              <div className="absolute top-0 left-0 w-full h-10 sm:h-14 z-10 pointer-events-none bg-gradient-to-b from-card via-card/60 to-transparent"></div>

              <div className="w-full h-full relative overflow-hidden flex-1">
                <div
                  className="animate-marquee-vertical flex flex-col gap-3 sm:gap-4 absolute top-0 left-0 w-full"
                  style={{ animationDuration: `${Math.max(offers.length * 6, 25)}s` }}
                >
                  {/* Double the list for seamless looping */}
                  {[...offers, ...offers].map((offer, idx) => (
                    <OfferCard
                      key={`${offer.id}-${idx}`}
                      inquiry={offer}
                      lang={lang}
                      imageBaseUrl={imageBaseUrl}
                      offerType="BUYER"
                      userType={userType}
                      isLoggedIn={isLoggedIn}
                      dict={dict}
                    />
                  ))}
                </div>
              </div>

              {/* Gradient Mask Bottom */}
              <div className="absolute bottom-0 left-0 w-full h-10 sm:h-14 z-10 pointer-events-none bg-gradient-to-t from-card via-card/60 to-transparent"></div>
            </div>
          )}

        </div>
      </div>
    </section>
  );
}
