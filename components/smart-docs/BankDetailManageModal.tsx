'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { quickSaveBankDetailAction } from '@/app/actions/smart-docs';
import { generateSmartDocsCuid, isValidCuidOrId } from '@/lib/api/smart-docs.service';
import {
  DEFAULT_BANK_DETAILS_TEMPLATE,
  isBankDetailsTemplateEmpty,
} from '@/components/smart-docs/SellerManageModal';

export interface BankDetailModalItem {
  id: string;
  name: string;
  account_details: string;
}

interface BankDetailManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  sellerId: string;
  sellerName?: string;
  lang?: string;
  mode: 'add' | 'edit';
  initialBank?: any | null;
  existingBanks?: any[];
  onSaved?: (savedBank: BankDetailModalItem, allBanks: any[]) => void;
}

function normalizeBankItem(b: any): BankDetailModalItem {
  const rawId = String(b?.bank_details_id || b?.id || b?._id || '').trim();
  const id = isValidCuidOrId(rawId) ? rawId : generateSmartDocsCuid();
  const name = String(b?.name || b?.bank_name || b?.bankName || b?.account_name || '').trim();
  const account_details = String(b?.account_details || b?.bank_details || b?.details || '').trim();
  return { id, name, account_details };
}

export default function BankDetailManageModal({
  isOpen,
  onClose,
  sellerId,
  sellerName,
  lang = 'en',
  mode,
  initialBank,
  existingBanks = [],
  onSaved,
}: BankDetailManageModalProps) {
  const [mounted, setMounted] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountDetails, setAccountDetails] = useState(DEFAULT_BANK_DETAILS_TEMPLATE);
  const [editingId, setEditingId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; account_details?: string; general?: string }>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (mode === 'edit' && initialBank) {
      const normalized = normalizeBankItem(initialBank);
      setEditingId(normalized.id);
      setBankName(normalized.name);
      setAccountDetails(normalized.account_details || DEFAULT_BANK_DETAILS_TEMPLATE);
    } else {
      setEditingId(generateSmartDocsCuid());
      setBankName('');
      setAccountDetails(DEFAULT_BANK_DETAILS_TEMPLATE);
    }
  }, [isOpen, mode, initialBank]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const trimmedName = bankName.trim();

    if (!sellerId) {
      toast.error('Please select an Exporter (Seller) first');
      return;
    }

    setIsSaving(true);
    setErrors({});

    const rawDetails = accountDetails.trim();
    const targetItem: BankDetailModalItem = {
      id: isValidCuidOrId(editingId) ? editingId : generateSmartDocsCuid(),
      name: trimmedName,
      account_details: rawDetails,
    };

    // Merge with existing banks so we don't overwrite other bank accounts for this seller
    const normalizedExisting = existingBanks
      .map(normalizeBankItem)
      .filter((b) => b.name.length > 0);

    let updatedItems: BankDetailModalItem[];
    if (mode === 'edit') {
      const idx = normalizedExisting.findIndex((b) => b.id === targetItem.id);
      if (idx >= 0) {
        updatedItems = normalizedExisting.map((b, i) => (i === idx ? targetItem : b));
      } else {
        updatedItems = [...normalizedExisting, targetItem];
      }
    } else {
      updatedItems = [...normalizedExisting, targetItem];
    }

    try {
      const res = await quickSaveBankDetailAction(
        sellerId,
        {
          name: targetItem.name,
          account_details: targetItem.account_details,
        },
        mode === 'edit' ? targetItem.id : null,
        { lang, source: 'web' }
      );

      if (res && res.success) {
        toast.success(
          res.message ||
            (mode === 'edit' ? 'Bank details updated successfully!' : 'Bank details added successfully!')
        );
        const savedRecord = res.data?.bank_detail || res.data || targetItem;
        const resolvedId = String(
          savedRecord?.bank_details_id || savedRecord?.id || savedRecord?._id || targetItem.id
        ).trim();
        const finalSaved: BankDetailModalItem = {
          id: resolvedId,
          name: String(savedRecord?.name || targetItem.name).trim(),
          account_details: String(savedRecord?.account_details ?? targetItem.account_details).trim(),
        };

        const mergedList =
          mode === 'edit'
            ? existingBanks.map((b) => {
                const bId = String(b?.bank_details_id || b?.id || b?._id || '').trim();
                return bId === resolvedId ? { ...b, ...savedRecord, ...finalSaved } : b;
              })
            : [...existingBanks, { ...savedRecord, ...finalSaved }];

        onSaved?.(finalSaved, mergedList);
        onClose();
      } else {
        setErrors({
          general: res?.message || 'Failed to save bank details. Please try again.',
        });
      }
    } catch (err: any) {
      setErrors({
        general: err?.message || 'An unexpected error occurred while saving bank details.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg bg-background text-foreground border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90%] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{ transform: 'translate3d(0, 0, 0)', backfaceVisibility: 'hidden' }}
          className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-card shrink-0 transform-gpu"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8.5 h-8.5 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm shrink-0">
              <i className={`fa-solid ${mode === 'edit' ? 'fa-pen-to-square' : 'fa-building-columns'}`} />
            </span>
            <h3 className="text-sm sm:text-base font-bold text-foreground leading-tight truncate">
              {mode === 'edit' ? 'Edit Bank Details' : 'Add Bank Details'}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => !isSaving && onClose()}
            disabled={isSaving}
            className="w-8 h-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Close"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {/* General Error Banner */}
        {errors.general && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2 shrink-0">
            <i className="fa-solid fa-circle-exclamation shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        {/* Modal Body (Seller Bank Details Tab UI) */}
        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar p-5 space-y-3 text-xs sm:text-sm">
          <div className="rounded-xl border border-border bg-muted/20 dark:bg-muted/15 p-3.5 sm:p-4 space-y-3">
            {/* Top Bar inside the container matching SellerManageModal */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center text-xs shrink-0">
                  <i className="fa-solid fa-building-columns" />
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs sm:text-sm font-bold text-foreground">
                    Bank Details
                  </h4>
                  {sellerName && (
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <span>•</span>
                      <span>Linked with:</span>
                      <strong className="text-foreground font-semibold">{sellerName}</strong>
                    </span>
                  )}
                </div>
              </div>

              <span className="self-start sm:self-auto px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 shrink-0">
                1 Bank Account
              </span>
            </div>

            <hr className="border-t border-border/70" />
            {/* Bank Name* */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="proforma_bank_name_input"
                className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1"
              >
                <span>Bank Name</span>
                <span className="text-destructive">*</span>
              </label>
              <input
                id="proforma_bank_name_input"
                type="text"
                value={bankName}
                onChange={(e) => {
                  setBankName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g. HDFC Bank, State Bank of India, HSBC, Citibank, etc."
                autoFocus
                className={`w-full h-10 px-3.5 text-xs sm:text-sm bg-background text-foreground border rounded-lg outline-none transition-colors ${
                  errors.name
                    ? 'border-destructive ring-1 ring-destructive'
                    : 'border-border focus:border-primary focus:ring-1 focus:ring-primary'
                }`}
              />
              {errors.name && (
                <span className="text-[11px] text-destructive font-medium flex items-center gap-1 mt-0.5">
                  <i className="fa-solid fa-circle-exclamation text-[10px]" />
                  <span>{errors.name}</span>
                </span>
              )}
            </div>

            {/* Account Details Textarea */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="proforma_bank_details_input"
                className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center justify-between"
              >
                <span>Account Details</span>
                <span className="text-[10px] lowercase text-muted-foreground/70 font-normal">
                  holder name, a/c no, address, email, contact
                </span>
              </label>
              <textarea
                id="proforma_bank_details_input"
                rows={5}
                value={accountDetails}
                onChange={(e) => {
                  setAccountDetails(e.target.value);
                  if (errors.account_details) {
                    setErrors((prev) => ({ ...prev, account_details: undefined }));
                  }
                }}
                placeholder={DEFAULT_BANK_DETAILS_TEMPLATE}
                className={`w-full px-3.5 py-2.5 text-xs sm:text-sm bg-background text-foreground border rounded-lg outline-none transition-colors resize-y min-h-[110px] font-mono leading-relaxed ${
                  errors.account_details
                    ? 'border-destructive ring-1 ring-destructive'
                    : 'border-border focus:border-primary focus:ring-1 focus:ring-primary'
                }`}
              />
              {errors.account_details && (
                <span className="text-[11px] text-destructive font-medium flex items-center gap-1 mt-0.5">
                  <i className="fa-solid fa-circle-exclamation text-[10px]" />
                  <span>{errors.account_details}</span>
                </span>
              )}
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-border bg-card shrink-0">
          <button
            type="button"
            onClick={() => !isSaving && onClose()}
            disabled={isSaving}
            className="h-9.5 px-4 text-xs font-semibold rounded-lg border border-border bg-background text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSaving}
            className="h-9.5 px-5 text-xs font-bold rounded-lg bg-brand-green hover:bg-brand-green-hover text-white shadow-xs flex items-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <i className="fa-solid fa-circle-notch fa-spin text-xs" />
            ) : (
              <i className="fa-solid fa-check text-xs" />
            )}
            <span>{mode === 'edit' ? 'Update Bank Details' : 'Save Bank Details'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
