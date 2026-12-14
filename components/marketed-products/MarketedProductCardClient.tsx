'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import Link from '@/components/ui/FastLink'
import { useRouter } from 'next/navigation'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import { ActionButton } from '@/components/ui/ActionButton'
import { ProductActionButtons } from './ProductActionButtons'
import { useScrollLock } from '@/lib/scroll-lock'

interface MarketedProductCardClientProps {
  product: any
  lang: string
  common: any
  imageUrl: string
  flagUrl: string | null
  tableData: { key: string, value: string }[]
  otherData: string[]
  userType?: string | null
  hideInfoIcon?: boolean
}

export function MarketedProductCardClient({ 
  product, 
  lang, 
  common, 
  imageUrl, 
  flagUrl, 
  tableData, 
  otherData,
  userType,
  hideInfoIcon = false
}: MarketedProductCardClientProps) {
  const router = useRouter()
  const [showSpecs, setShowSpecs] = useState(false)
  const [isSubModalOpen, setIsSubModalOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useScrollLock(showSpecs && !isSubModalOpen)

  useEffect(() => {
    if (!showSpecs || isSubModalOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSpecs(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [showSpecs, isSubModalOpen])

  const specsModal = showSpecs && mounted && typeof document !== 'undefined' ? createPortal(
    <div 
      className={`fixed inset-0 z-[1000000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-hidden overscroll-contain transition-opacity duration-200 ${isSubModalOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      onClick={() => setShowSpecs(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-background text-foreground rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-border flex flex-col max-h-[92vh] sm:max-h-[85vh] my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-4 border-b border-border flex items-center justify-between bg-card shrink-0">
          <h2 className="font-bold text-base sm:text-lg text-brand-blue flex items-center gap-2">
            <i className="fa-solid fa-file-lines"></i>
            Specifications
          </h2>
          <button
            type="button"
            onClick={() => setShowSpecs(false)}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-foreground focus:outline-none cursor-pointer"
            aria-label="Close specifications modal"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-3.5 py-3 sm:px-5 sm:py-4 overflow-y-auto bg-[#fdfdfd] dark:bg-background">
          <div className="mb-3.5 sm:mb-5 flex flex-row items-center gap-3 sm:gap-4">
            <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-lg overflow-hidden border border-brand-blue/20 shadow-sm relative flex-shrink-0">
              <ImageWithSkeleton
                src={imageUrl}
                alt={product.name}
                title={product.name}
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>
            <div className="flex flex-col flex-1 text-left justify-center min-w-0 py-0.5">
              {/* Top Row: Title + FOB word */}
              <div className="flex items-end justify-between gap-3 mb-1.5">
                <h2 className="font-bold text-lg sm:text-xl leading-tight text-foreground/90 truncate">
                  {product.name}
                </h2>
                {product.loading_ports && product.loading_ports.length > 0 && product.loading_ports[0].price > 0 && (
                  <span className="font-bold text-lg sm:text-xl text-foreground/50 uppercase whitespace-nowrap leading-tight">
                    FOB
                  </span>
                )}
              </div>

              {/* Bottom Row: Tags + Price */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-blue bg-brand-blue/10 px-2 py-0.5 rounded border border-brand-blue/20 whitespace-nowrap">
                    {flagUrl && (
                      <div className="w-5 h-3.5 rounded-[2px] overflow-hidden flex-shrink-0 border border-black/10 flex items-center justify-center bg-card relative">
                        <Image src={flagUrl} alt={product.country?.name || 'Country'} title={product.country?.name || 'Country'} fill sizes="20px" className="object-cover" />
                      </div>
                    )}
                    <span>{product.category?.name} {product.country?.name ? `• ${product.country.name}` : ''}</span>
                  </div>
                  {product.loading_ports && product.loading_ports.length > 0 && product.loading_ports[0].port?.name && (
                    <span className="text-[11px] font-bold text-brand-blue bg-brand-blue/10 px-2 py-0.5 rounded border border-brand-blue/20 whitespace-nowrap">
                      POL: {product.loading_ports[0].port.name}
                    </span>
                  )}
                </div>

                {product.loading_ports && product.loading_ports.length > 0 && product.loading_ports[0].price > 0 && (
                  <div className="flex items-baseline gap-1 whitespace-nowrap pl-2 flex-shrink-0">
                    <span className="text-[16px] sm:text-[18px] font-black text-emerald-700 dark:text-brand-green leading-none">
                      ${product.loading_ports[0].price}
                    </span>
                    <span className="text-[9px] font-bold text-foreground/40 uppercase leading-none">/ MT</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="w-full">
            {tableData.length === 0 && otherData.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-foreground/50 gap-3 bg-card/30 rounded-xl border border-dashed border-border">
                <i className="fa-solid fa-box-open text-4xl mb-2 text-foreground/30"></i>
                <p className="font-medium">No specifications available.</p>
              </div>
            ) : (
              <>
                {tableData.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-border bg-background shadow-sm mb-5">
                    <table className="w-full text-sm text-left">
                      <tbody className="divide-y divide-border">
                        {tableData.map((row, i) => (
                          <tr key={i} className="hover:bg-card/40 transition-colors">
                            <td className="px-4 py-3 font-bold text-foreground/90 bg-card/40 w-1/2 border-r border-border align-top">
                              {row.key}
                            </td>
                            <td className="px-4 py-3 text-foreground font-normal align-top">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {otherData.length > 0 && (
                  <div className="bg-card/30 rounded-xl p-4 border border-border">
                    {tableData.length > 0 && (
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground/50 mb-3 border-b border-border pb-2">
                        Additional Details
                      </h4>
                    )}
                    <div className="space-y-2 text-[14px] text-foreground/80">
                      {otherData.map((text, i) => (
                        <p key={i} className="flex items-start gap-2.5 leading-relaxed">
                          <span className="text-brand-blue mt-[5px] text-[8px]"><i className="fa-solid fa-circle"></i></span>
                          <span>{text}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-3 py-2.5 sm:px-4 sm:py-3.5 border-t border-border bg-card/50 shrink-0">
          <ProductActionButtons 
            productSlugOrId={product.slug || product.id}
            lang={lang}
            common={common}
            userType={userType}
            layout="grid"
            size="md"
            productName={product.name}
            countryName={product.country?.name || 'Unknown'}
            price={product.loading_ports && product.loading_ports.length > 0 && product.loading_ports[0].price > 0 ? product.loading_ports[0].price : '0.00'}
            onActionSuccess={() => {
              setShowSpecs(false);
              setIsSubModalOpen(false);
            }}
            onModalOpenChange={(isOpen) => setIsSubModalOpen(isOpen)}
          />
        </div>
      </div>
    </div>,
    document.body
  ) : null

  return (
    <>
      {!hideInfoIcon && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setShowSpecs(true);
          }}
          className="absolute top-2 right-2 flex items-center justify-center w-8 h-8 sm:w-8 sm:h-8 rounded-full bg-white/90 shadow-sm border border-black/10 text-brand-blue hover:scale-110 hover:bg-white transition-all z-10 focus:outline-none cursor-pointer"
          aria-label={`View specifications for ${product?.name || 'product'}`}
        >
          <i className="fa-solid fa-info text-[11px] sm:text-xs"></i>
        </button>
      )}

      {specsModal}
    </>
  )
}
