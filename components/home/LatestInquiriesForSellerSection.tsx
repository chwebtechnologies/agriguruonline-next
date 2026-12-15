import { OfferCard } from '@/components/shared/OfferCard';
import YouTubeFacade from '@/components/ui/YouTubeFacade';
import { HomeSectionViewAllButton } from '@/components/home/HomeSectionViewAllButton';

interface LatestInquiriesForSellerSectionProps {
  inquiries: any[];
  lang: string;
  imageBaseUrl: string;
  userType?: string | null;
  isLoggedIn?: boolean;
  dict?: any;
}

export default function LatestInquiriesForSellerSection({ 
  inquiries, lang, imageBaseUrl, userType, isLoggedIn, dict = {} 
}: LatestInquiriesForSellerSectionProps) {
  const hasListings = inquiries.length > 0;

  return (
    <section data-analytics-section="seller_inquiries" id="seller-inquiries-section" aria-labelledby="seller-inquiries-section-title" className="w-full pt-6 pb-8 scroll-mt-14 md:scroll-mt-24">
      <div className="w-full bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-col lg:flex-row-reverse w-full">
          
          {/* Right Column: Title, Description, Button, Video (Shown first on mobile) */}
          <div className={`w-full p-5 sm:p-8 flex flex-col space-y-6 ${hasListings ? "lg:w-1/2 border-b lg:border-b-0 lg:border-l border-border" : "mx-auto max-w-3xl"}`}>
            <div className="inline-block">
              <h2 id="seller-inquiries-section-title" className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground relative pb-3">
                {dict?.common?.latest_inquiries_for_seller || 'Latest Inquiries for Seller'}
                <span className="absolute bottom-0 left-0 w-16 h-1.5 bg-primary rounded-full"></span>
              </h2>
            </div>
            
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed flex-1">
              {dict?.common?.latest_inquiries_desc || 'Explore the latest buying inquiries from verified global buyers. Review their requirements, match them with your premium commodities, and start trading today. Connect securely through our platform and expand your business globally.'}
            </p>
            
            <div className="flex justify-end">
              <HomeSectionViewAllButton
                href={`/${lang}/latest-inquiries-for-sellers`}
                sectionId="seller-inquiries-section"
                label={dict?.common?.view_all_inquiries || 'View All Inquiries'}
                iconClassName="fa-solid fa-arrow-right ml-2"
              />
            </div>
            
            {/* YouTube Video Tutorial */}
            <div className="mt-auto">
              <YouTubeFacade
                videoId="neEQrat8yuU"
                title={dict?.common?.agriguru_online_tutorial || "AgriGuru Online Tutorial"}
                poster="/media/seller-tutorial-thumbnail.jpg"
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
                  style={{ animationDuration: `${Math.max(inquiries.length * 6, 25)}s` }}
                >
                  {/* Double the list for seamless looping */}
                  {[...inquiries, ...inquiries].map((inquiry, idx) => (
                    <OfferCard
                      key={`${inquiry.id}-${idx}`}
                      inquiry={inquiry}
                      lang={lang}
                      imageBaseUrl={imageBaseUrl}
                      offerType="SELLER"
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
