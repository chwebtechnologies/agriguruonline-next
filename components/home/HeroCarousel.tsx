'use client';

import { useState, useEffect } from 'react';
import Link from '@/components/ui/FastLink';
import { homeHeroFrame } from './HomeHeroSkeleton';

import type { HomeHeroSlide } from './home-hero-slides';

export default function HeroCarousel({ slides, dict }: { slides: HomeHeroSlide[]; dict: { header: { market_reports: string; alerts: string } } }) {
  const [{ currentSlide, previousSlide }, setSlide] = useState({ currentSlide: 0, previousSlide: -1 });
  const selectSlide = (index: number) => setSlide((state) => (
    index === state.currentSlide ? state : { currentSlide: index, previousSlide: state.currentSlide }
  ));
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;

    const timer = setInterval(() => {
      if (document.readyState !== 'complete' || document.hidden || motion.matches ||
          connection?.saveData || connection?.effectiveType?.endsWith('2g')) return;
      setSlide(({ currentSlide }) => ({ currentSlide: (currentSlide + 1) % slides.length, previousSlide: currentSlide }));
    }, 10000);
    
    return () => clearInterval(timer);
  }, [slides.length, isPaused]);

  return (
    <div
      id="homepage-banners"
      data-analytics-section="home_banners"
      className={`${homeHeroFrame} grid md:block`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {slides.map((slide, index) => {
        if (index !== currentSlide && index !== previousSlide) return null;
        const isActive = index === currentSlide;
        
        return (
          <div
            key={slide.id}
            id={slide.id}
            className={`relative col-start-1 row-start-1 min-w-0 w-full md:absolute md:inset-0 transition-opacity duration-1000 ease-in-out ${isActive ? 'z-10' : 'z-0 pointer-events-none'} ${isActive && previousSlide !== -1 ? 'motion-safe:animate-[home-hero-enter_1s_ease-in-out]' : ''}`}
            aria-hidden={!isActive}
          >
            <div className="w-full min-h-[280px] h-full flex items-center justify-center relative">
              {/* Background Gradient */}
              <div 
                className="absolute inset-0 w-full h-full opacity-100 dark:opacity-80 transition-opacity duration-300"
                style={{ background: slide.gradientLight }}
              />
              <div 
                className="absolute inset-0 w-full h-full opacity-0 dark:opacity-100 transition-opacity duration-300"
                style={{ background: slide.gradientDark }}
              />
              
              {/* Decorative Pattern / Texture */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/20 to-transparent pointer-events-none"></div>

              {/* Content */}
              <div className="relative z-10 w-full px-4 pt-5 pb-12 md:py-0 sm:pl-12 md:pr-16 lg:pl-10 lg:pr-10 xl:pl-16 xl:pr-16 flex items-center justify-between h-full text-white">
                
                {/* Left Side: Text Content */}
                <div className="flex flex-col items-start justify-center flex-1 min-w-0 max-w-2xl lg:max-w-xl xl:max-w-2xl 2xl:max-w-4xl pr-4 lg:pr-8 xl:pr-10">
                  <span className="inline-block px-2.5 py-1 mb-2 sm:mb-2 text-[10px] sm:text-xs font-bold tracking-wider uppercase rounded-full bg-white/20 backdrop-blur-md border border-white/30 shadow-sm text-white">
                    {slide.tag}
                  </span>
                  <h2 className="text-lg sm:text-xl md:text-2xl lg:text-[26px] xl:text-[34px] font-black mb-1 sm:mb-1.5 drop-shadow-lg tracking-tight leading-tight">
                    {slide.title}
                  </h2>
                  {slide.subtitle && (
                    <h3 className="text-[10px] sm:text-sm md:text-sm lg:text-base font-bold mb-1.5 sm:mb-2 text-cyan-100 drop-shadow-md tracking-wide">
                      {slide.subtitle}
                    </h3>
                  )}
                  <p className="text-[10px] sm:text-xs md:text-xs lg:text-sm xl:text-sm mb-3 sm:mb-4 max-w-2xl text-white/95 drop-shadow-md font-medium leading-relaxed">
                    {slide.description}
                  </p>
                  <Link 
                    href={slide.link}
                    prefetch={isActive ? 'auto' : false}
                    data-analytics-action={`open_banner_${slide.id}`}
                    className="group/btn inline-flex items-center justify-center px-3 py-1.5 sm:px-4 sm:py-2 md:px-4 md:py-2 xl:px-5 xl:py-2 text-[10px] sm:text-[11px] md:text-xs xl:text-sm font-bold rounded-lg bg-white text-gray-900 hover:bg-gray-50 transition-all duration-300 shadow-[0_4px_14px_0_rgba(0,0,0,0.1)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.15)] hover:-translate-y-0.5"
                    tabIndex={isActive ? 0 : -1}
                  >
                    {slide.linkText}
                    <i className="fa-solid fa-arrow-right ml-2 text-[8px] sm:text-[10px] transition-transform group-hover/btn:translate-x-1" />
                  </Link>
                </div>

                {/* Right Side: Abstract App Mockup / Illustrations */}
                {slide.id === 'marketing-1' && (
                  <div className="hidden lg:flex justify-end pl-4 lg:pl-6 xl:pl-8 lg:pr-8 xl:pr-14 relative h-full items-center shrink-0">
                    {/* Glassmorphic App Mockup */}
                    <div className="relative w-48 lg:w-48 xl:w-60 h-[240px] lg:h-[240px] xl:h-[290px] shrink-0 bg-white/10 backdrop-blur-xl border border-white/30 rounded-3xl shadow-2xl p-3 xl:p-4 flex flex-col gap-2.5 xl:gap-3 transform -rotate-3 hover:rotate-0 transition-transform duration-700 ease-out mt-2 xl:mt-4 lg:scale-[0.80] xl:scale-90 origin-center lg:origin-right">
                      {/* App Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-500 shadow-inner"></div>
                          <div className="w-14 xl:w-16 h-2 xl:h-3 rounded-full bg-white/30"></div>
                        </div>
                        <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                          <i className="fa-solid fa-bell text-[8px] text-white"></i>
                        </div>
                      </div>
                      
                      {/* Price Chart Area */}
                      <div className="w-full h-20 xl:h-24 rounded-xl bg-gradient-to-br from-white/20 to-white/5 border border-white/10 p-2 xl:p-3 flex flex-col justify-between relative overflow-hidden">
                        <div className="w-12 xl:w-14 h-2 xl:h-2.5 rounded-full bg-white/40 mb-1"></div>
                        <div className="text-base xl:text-lg font-bold text-white">$3XX.00</div>
                        <div className="text-[8px] xl:text-[9px] text-emerald-300 flex items-center gap-1"><i className="fa-solid fa-arrow-trend-up"></i> + $2.X today</div>
                        {/* Fake chart line */}
                        <svg className="absolute bottom-0 left-0 w-full h-8 xl:h-10 opacity-50" viewBox="0 0 100 30" preserveAspectRatio="none">
                          <path d="M0,30 L10,20 L30,25 L50,10 L70,15 L90,5 L100,0 L100,30 Z" fill="rgba(255,255,255,0.2)" />
                          <path d="M0,30 L10,20 L30,25 L50,10 L70,15 L90,5 L100,0" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" />
                        </svg>
                      </div>

                      {/* Info Cards */}
                      <div className="flex gap-2">
                        <div className="flex-1 h-14 xl:h-16 rounded-xl bg-white/10 border border-white/10 p-2 flex flex-col justify-center items-center">
                           <i className="fa-solid fa-ship text-cyan-200 mb-1 text-xs xl:text-sm"></i>
                           <div className="w-6 xl:w-8 h-1 xl:h-1.5 rounded-full bg-white/40 mt-1"></div>
                        </div>
                        <div className="flex-1 h-14 xl:h-16 rounded-xl bg-white/10 border border-white/10 p-2 flex flex-col justify-center items-center">
                           <i className="fa-solid fa-file-invoice text-blue-200 mb-1 text-xs xl:text-sm"></i>
                           <div className="w-6 xl:w-8 h-1 xl:h-1.5 rounded-full bg-white/40 mt-1"></div>
                        </div>
                      </div>

                      {/* Floating Badges */}
                      <div className="absolute -left-6 xl:-left-10 top-4 xl:top-8 bg-blue-600/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '1.5s' }}>
                        <i className="fa-solid fa-chart-pie text-cyan-200"></i> {dict?.header?.market_reports || 'Market Reports'}
                      </div>
                      <div className="absolute -right-6 xl:-right-10 top-4 xl:top-8 bg-teal-500/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '0.5s' }}>
                        <i className="fa-solid fa-robot text-yellow-300"></i> AI Predict
                      </div>
                      <div className="absolute -left-10 xl:-left-14 top-1/2 -translate-y-1/2 bg-indigo-600/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '1.0s' }}>
                        <i className="fa-solid fa-earth-americas text-cyan-200"></i> Global Agri Trade
                      </div>
                      <div className="absolute -right-10 xl:-right-14 top-1/2 -translate-y-1/2 bg-rose-500/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '1.8s' }}>
                        <i className="fa-solid fa-bell text-yellow-300"></i> {dict?.header?.alerts || 'Alert Setups'}
                      </div>
                      <div className="absolute -left-6 xl:-left-10 bottom-4 xl:bottom-8 bg-orange-500/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '1.2s' }}>
                        <i className="fa-solid fa-bolt text-yellow-300"></i> Daily Updates
                      </div>
                      <div className="absolute -right-6 xl:-right-10 bottom-4 xl:bottom-8 bg-purple-600/90 backdrop-blur-md text-white text-[8px] xl:text-[9px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5 animate-bounce-slow" style={{ animationDelay: '0.8s' }}>
                        <i className="fa-solid fa-handshake text-emerald-300"></i> Negotiation
                      </div>
                    </div>
                  </div>
                )}

                {slide.id === 'trust-1' && (
                  <div className="hidden lg:flex justify-end pl-4 lg:pl-6 xl:pl-8 lg:pr-8 xl:pr-14 relative h-full items-center shrink-0">
                    {/* Glassmorphic Trust Mockup - Redesigned & Fully Visible */}
                    <div className="relative w-52 lg:w-52 xl:w-64 h-[250px] lg:h-[250px] xl:h-[300px] shrink-0 transform transition-transform duration-700 ease-out mt-2 xl:mt-4 lg:scale-[0.80] xl:scale-90 origin-center lg:origin-right flex flex-col group/trust">
                      
                      {/* Background decorative ring/globe effect */}
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 xl:w-52 xl:h-52 bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 rounded-full blur-2xl"></div>
                      
                      {/* Top Card - Countries */}
                      <div className="absolute top-0 right-0 w-44 xl:w-52 bg-white/10 backdrop-blur-xl border border-white/30 rounded-2xl p-2.5 xl:p-3 shadow-lg transform hover:-translate-y-1 transition-all duration-300 z-10 flex items-center justify-between">
                        <div>
                          <div className="text-xl xl:text-2xl font-black text-white drop-shadow-sm leading-none">90+</div>
                          <div className="text-[9px] xl:text-[10px] text-cyan-100 uppercase tracking-widest font-bold mt-1">Countries</div>
                        </div>
                        <div className="w-8 h-8 xl:w-10 xl:h-10 rounded-full bg-cyan-400/20 border border-cyan-400/30 flex items-center justify-center shadow-inner shrink-0">
                          <i className="fa-solid fa-earth-americas text-cyan-300 text-sm xl:text-base"></i>
                        </div>
                      </div>

                      {/* Center Prominent Card - Clients */}
                      <div className="absolute top-1/2 left-0 -translate-y-1/2 w-48 xl:w-56 bg-gradient-to-br from-white/20 to-white/5 backdrop-blur-2xl border border-white/40 rounded-2xl p-3 xl:p-4 shadow-[0_8px_32px_rgba(0,0,0,0.25)] transform hover:scale-105 transition-all duration-300 z-20">
                        <div className="flex justify-between items-center mb-1.5 xl:mb-2">
                          <div className="flex items-center gap-2">
                             <div className="w-8 h-8 xl:w-10 xl:h-10 rounded-full bg-gradient-to-tr from-emerald-400 to-teal-500 flex items-center justify-center shadow-lg border border-white/20 shrink-0">
                              <i className="fa-solid fa-users text-white text-sm xl:text-base"></i>
                            </div>
                            <span className="text-[10px] xl:text-[11px] font-bold text-white/90">Global Network</span>
                          </div>
                          <div className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/40 rounded shadow-inner text-[8px] xl:text-[9px] text-emerald-200 font-black tracking-widest uppercase">
                            TRUSTED
                          </div>
                        </div>
                        <div className="flex items-end gap-2 mt-2">
                          <div className="text-2xl xl:text-3xl font-black text-white drop-shadow-md leading-none">10K+</div>
                          <div className="text-[9px] xl:text-[10px] text-white/90 uppercase tracking-widest font-bold pb-0.5">Active Clients</div>
                        </div>
                      </div>

                      {/* Bottom Card - Experience */}
                      <div className="absolute bottom-0 right-0 w-44 xl:w-52 bg-white/10 backdrop-blur-xl border border-white/30 rounded-2xl p-2.5 xl:p-3 shadow-lg transform hover:translate-y-1 transition-all duration-300 z-10 flex items-center justify-between">
                        <div>
                          <div className="text-xl xl:text-2xl font-black text-white drop-shadow-sm leading-none">20+</div>
                          <div className="text-[9px] xl:text-[10px] text-purple-100 uppercase tracking-widest font-bold mt-1">Years Exp.</div>
                        </div>
                        <div className="w-8 h-8 xl:w-10 xl:h-10 rounded-full bg-purple-400/20 border border-purple-400/30 flex items-center justify-center shadow-inner shrink-0">
                          <i className="fa-solid fa-trophy text-purple-300 text-sm xl:text-base"></i>
                        </div>
                      </div>

                    </div>
                  </div>
                )}

                {slide.id === 'membership-1' && (
                  <div className="hidden lg:flex justify-end pl-4 lg:pl-6 xl:pl-8 lg:pr-8 xl:pr-14 relative h-full items-center shrink-0">
                    <div className="relative w-44 lg:w-44 xl:w-56 h-60 lg:h-60 xl:h-72 shrink-0 bg-white/10 backdrop-blur-xl border border-white/30 rounded-2xl shadow-2xl flex flex-col items-center justify-start pt-5 xl:pt-6 transform -rotate-3 hover:rotate-0 transition-transform duration-700 mt-2 xl:mt-4 lg:scale-[0.80] xl:scale-90 origin-center lg:origin-right">
                      <div className="w-14 h-14 xl:w-16 xl:h-16 rounded-full bg-gradient-to-tr from-slate-200 to-slate-400 shadow-[0_0_30px_rgba(203,213,225,0.4)] flex items-center justify-center border-4 border-white/20 mb-3 xl:mb-4">
                        <i className="fa-solid fa-medal text-xl xl:text-2xl text-slate-700"></i>
                      </div>
                      <h4 className="text-xl xl:text-2xl font-black text-white tracking-widest mb-1">SILVER</h4>
                      <div className="text-[10px] xl:text-xs text-slate-300 font-medium mb-3 xl:mb-4 uppercase tracking-widest">Membership</div>
                      
                      <div className="w-3/4 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent mb-3 xl:mb-4"></div>
                      
                      <div className="flex items-center gap-1.5 text-white/90 text-xs font-bold bg-white/10 px-3 py-1.5 xl:px-4 xl:py-2 rounded-full border border-white/10">
                        <i className="fa-solid fa-gift text-emerald-400"></i> 90 Days Free
                      </div>
                      
                      <div className="absolute -right-2 -bottom-3 xl:-right-4 xl:-bottom-4 bg-emerald-500 text-white text-[8px] xl:text-[10px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5">
                        <i className="fa-solid fa-check"></i> No Credit Card
                      </div>
                    </div>
                  </div>

                )}

                {slide.id === 'app-1' && (
                  <div className="hidden lg:flex justify-end pl-4 lg:pl-6 xl:pl-8 lg:pr-8 xl:pr-14 relative h-full items-center shrink-0">
                    <div className="relative w-48 lg:w-48 xl:w-60 h-[240px] lg:h-[240px] xl:h-[280px] shrink-0 bg-white/10 backdrop-blur-xl border border-white/30 rounded-3xl shadow-2xl p-3 flex flex-col gap-3 transform rotate-2 hover:rotate-0 transition-transform duration-700 ease-out mt-2 xl:mt-4 lg:scale-[0.80] xl:scale-90 origin-center lg:origin-right">
                       <div className="w-full flex-1 bg-gradient-to-b from-white/20 to-transparent rounded-2xl flex flex-col items-center justify-center gap-3 xl:gap-4 border border-white/10 p-3 xl:p-4">
                         {/* QR Code abstraction */}
                         <div className="w-20 h-20 xl:w-24 xl:h-24 bg-white p-1.5 rounded-xl shadow-inner flex items-center justify-center">
                            <img src="/apple-qr.svg" alt="App QR Code" width={96} height={96} loading="lazy" className="w-full h-full object-contain" />
                         </div>
                         <div className="text-center flex flex-col items-center">
                           <span className="text-[9px] xl:text-[10px] font-bold text-white/90 mb-1.5 leading-tight">Available on App Store <br/> & Google Play</span>
                           <div className="flex gap-3 text-white">
                             <i className="fa-brands fa-apple text-xl xl:text-2xl opacity-90"></i>
                             <i className="fa-brands fa-google-play text-xl xl:text-2xl opacity-90"></i>
                           </div>
                         </div>
                       </div>
                       
                       <div className="absolute -left-4 xl:-left-6 top-6 xl:top-8 bg-blue-500/90 backdrop-blur-md text-white text-[8px] xl:text-[10px] font-bold px-2 py-1.5 xl:px-3 xl:py-2 rounded-lg shadow-xl border border-white/20 flex items-center gap-1.5">
                        <i className="fa-solid fa-mobile-screen"></i> iOS & Android
                      </div>
                    </div>
                  </div>

                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Navigation Dots */}
      <div className="absolute bottom-3 sm:bottom-6 left-0 right-0 z-20 flex justify-center space-x-1 sm:space-x-1.5">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            data-analytics-action={`select_banner_${slide.id}`}
            onClick={() => selectSlide(index)}
            className="min-w-[32px] min-h-[32px] p-2 flex items-center justify-center cursor-pointer focus:outline-none -m-1"
            aria-label={slide.title}
            aria-controls={index === currentSlide || index === previousSlide ? slide.id : undefined}
            aria-current={index === currentSlide}
          >
            <span
              className={`h-1.5 sm:h-2 rounded-full transition-all duration-500 ease-out block ${
                index === currentSlide 
                  ? 'bg-white w-6 sm:w-8 shadow-[0_0_10px_rgba(255,255,255,0.8)]' 
                  : 'bg-white/50 hover:bg-white/80 w-1.5 sm:w-2 hover:scale-110'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
