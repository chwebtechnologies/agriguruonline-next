'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useScrollLock } from '@/lib/scroll-lock';
import styles from './InquiryDialog.module.css';

interface InquiryDialogProps {
  title: string;
  description: string;
  icon: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  closeDisabled?: boolean;
}

export function InquiryDialog({ title, description, icon, onClose, children, footer, closeDisabled }: InquiryDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useScrollLock(mounted);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const trigger = document.activeElement;
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <div
      ref={dialogRef}
      data-inquiry-dialog
      data-clarity-mask="true"
      data-analytics-section="inquiry_form"
      className={`${styles.dialog} fixed inset-0 z-[1000001] isolate flex items-center justify-center px-4 py-6 outline-none`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      onKeyDown={event => {
        if (event.key === 'Escape' && !closeDisabled) {
          event.stopPropagation();
          onClose();
        }
        if (event.key !== 'Tab') return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]'
        )].filter(control => control.tabIndex >= 0 && control.getAttribute('aria-disabled') !== 'true' && control.getClientRects().length > 0);
        const target = event.shiftKey ? controls.at(-1) : controls[0];
        const boundary = event.shiftKey ? controls[0] : controls.at(-1);
        if (target && (document.activeElement === boundary || document.activeElement === event.currentTarget)) {
          event.preventDefault();
          target.focus();
        }
      }}
    >
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        aria-hidden="true"
        onClick={closeDisabled ? undefined : onClose}
      />
      <div data-inquiry-panel className="relative bg-card rounded-2xl w-full max-w-[800px] shadow-2xl border border-border flex flex-col max-h-[min(90dvh,100%)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-blue/10 rounded-full flex items-center justify-center text-brand-blue shrink-0">
              <i className={`fa-solid ${icon}`} aria-hidden="true" />
            </div>
            <div>
              <h3 id={titleId} className="text-lg font-bold text-foreground leading-none mb-1">{title}</h3>
              <p id={descriptionId} className="text-muted-foreground text-sm leading-none">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="w-8 h-8 rounded-full bg-muted hover:bg-muted-foreground/20 text-foreground flex items-center justify-center transition-colors shrink-0 disabled:opacity-50"
            aria-label="Close dialog"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        <div data-inquiry-scroll className="min-h-0 px-5 sm:px-6 pt-3 pb-5 sm:pb-6 overflow-y-auto overscroll-contain custom-scrollbar flex-1">
          {children}
        </div>
        <div className="p-5 border-t border-border bg-muted/20 shrink-0 flex gap-3 justify-end rounded-b-2xl">
          {footer}
        </div>
      </div>
    </div>,
    document.body
  );
}
