'use client'

import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useScrollLock } from '@/lib/scroll-lock'

const DOUBLE_TAP_DELAY = 220

function canUseDeviceShare() {
  return window.isSecureContext && typeof navigator.share === 'function'
}

function shareWithDevice(title: string, url: string) {
  const shareData = { title: title || 'AgriGuru Online', url }
  return navigator.share(navigator.canShare?.(shareData) === false ? { url } : shareData)
}

export function ShareButton({
  title,
  url,
  label,
  className,
  dialogTitle = 'Share this article',
}: {
  title: string
  url: string
  label?: string
  className?: string
  dialogTitle?: string
}) {
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const shareHintId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const pendingShare = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (pendingShare.current !== null) clearTimeout(pendingShare.current)
  }, [])

  async function openDeviceShare(absoluteUrl: string) {
    try {
      await shareWithDevice(title, absoluteUrl)
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      if (triggerRef.current?.isConnected) setShareUrl(absoluteUrl)
    }
  }

  function handleShare(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    const absoluteUrl = new URL(url, window.location.href).href

    if (pendingShare.current !== null) {
      clearTimeout(pendingShare.current)
      pendingShare.current = null
      setShareUrl(absoluteUrl)
      return
    }

    if (!canUseDeviceShare()) {
      setShareUrl(absoluteUrl)
      return
    }

    // Once the system sheet opens, it can intercept the second tap.
    pendingShare.current = setTimeout(() => {
      pendingShare.current = null
      void openDeviceShare(absoluteUrl)
    }, DOUBLE_TAP_DELAY)
  }

  const defaultClasses = "inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 min-w-[32px] min-h-[32px] rounded-full bg-transparent hover:bg-muted text-foreground hover:text-brand-blue transition-colors cursor-pointer"

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleShare}
        className={`touch-manipulation active:text-brand-blue ${className || defaultClasses}`}
        title="Share · Press twice for more options"
        aria-label={title ? `Share ${title}` : 'Share article'}
        aria-describedby={shareHintId}
        aria-haspopup="dialog"
      >
        {label && <span>{label}</span>}
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="size-3 shrink-0 sm:size-3.5">
          <path d="m7 12 10-6M7 12l10 6" stroke="currentColor" strokeWidth="2" />
          <circle cx="6" cy="12" r="3.5" fill="currentColor" />
          <circle cx="18" cy="5" r="3.5" fill="currentColor" />
          <circle cx="18" cy="19" r="3.5" fill="currentColor" />
        </svg>
      </button>
      <span id={shareHintId} className="sr-only">Press twice for more sharing options.</span>
      {shareUrl && createPortal(
        <ShareDialog
          title={title}
          shareUrl={shareUrl}
          dialogTitle={dialogTitle}
          onClose={() => {
            setShareUrl(null)
            triggerRef.current?.focus()
          }}
        />,
        document.body
      )}
    </>
  )
}

function ShareDialog({ title, shareUrl, dialogTitle, onClose }: {
  title: string
  shareUrl: string
  dialogTitle: string
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [deviceShareFailed, setDeviceShareFailed] = useState(false)
  const dialogTitleId = useId()

  useScrollLock(true)

  const showDialog = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  async function handleDeviceShare(event: MouseEvent<HTMLButtonElement>) {
    const dialog = event.currentTarget.closest('dialog')

    try {
      await shareWithDevice(title, shareUrl)
      if (dialog?.open) dialog.close()
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError') && dialog?.open) {
        setDeviceShareFailed(true)
      }
    }
  }

  async function copyLink(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget
    const dialog = button.closest('dialog')
    if (!dialog) return

    try {
      await navigator.clipboard.writeText(shareUrl)
      if (dialog.open) setCopied(true)
      return
    } catch {
      if (!dialog.open) return
    }

    const input = document.createElement('textarea')
    input.value = shareUrl
    input.readOnly = true
    input.style.position = 'fixed'
    input.style.opacity = '0'
    dialog.appendChild(input)
    input.focus()
    input.select()

    try {
      if (document.execCommand('copy')) {
        setCopied(true)
        return
      }
    } catch {
      // The prompt below also works when clipboard access is unavailable.
    } finally {
      input.remove()
      button.focus()
    }
    window.prompt('Copy article link:', shareUrl)
  }

  const encodedUrl = encodeURIComponent(shareUrl)
  const shareLinks = [
    { label: 'WhatsApp', href: `https://api.whatsapp.com/send?text=${encodedUrl}`, icon: 'fa-whatsapp', color: 'bg-[#25D366]/10 text-[#25D366] group-hover:bg-[#25D366] group-hover:text-white' },
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, icon: 'fa-facebook-f', color: 'bg-[#1877F2]/10 text-[#1877F2] group-hover:bg-[#1877F2] group-hover:text-white' },
    { label: 'X', href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodeURIComponent(title)}`, icon: 'fa-x-twitter', color: 'bg-black/5 dark:bg-white/10 text-black dark:text-white group-hover:bg-black group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-black' },
    { label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, icon: 'fa-linkedin-in', color: 'bg-[#0A66C2]/10 text-[#0A66C2] group-hover:bg-[#0A66C2] group-hover:text-white' },
  ]

  return (
    <dialog
      ref={showDialog}
      aria-labelledby={dialogTitleId}
      onClose={onClose}
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[100dvh] w-full max-w-none overflow-auto overscroll-contain bg-transparent backdrop:bg-black/80 sm:inset-0 sm:m-auto sm:h-fit sm:max-w-sm"
    >
      <div className="rounded-t-[32px] border-t border-border bg-card p-6 text-foreground shadow-2xl sm:rounded-3xl sm:border sm:p-7">
        <div className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-border/60 sm:hidden" />
        <div className="mb-6 flex items-center justify-between">
          <h3 id={dialogTitleId} className="text-xl font-bold tracking-tight">{dialogTitle}</h3>
          <button
            type="button"
            onClick={(event) => event.currentTarget.closest('dialog')?.close()}
            aria-label="Close share dialog"
            className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-muted transition-colors hover:bg-border"
          >
            <i aria-hidden="true" className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="mb-8 grid grid-cols-4 gap-2">
          {shareLinks.map(({ label, href, icon, color }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Share on ${label}`}
              onClick={(event) => event.currentTarget.closest('dialog')?.close()}
              className="group flex flex-col items-center gap-2.5"
            >
              <span className={`flex size-12 items-center justify-center rounded-full text-2xl shadow-sm transition-colors min-[360px]:size-[52px] ${color}`}>
                <i aria-hidden="true" className={`fa-brands ${icon}`} />
              </span>
              <span className="text-[11px] font-semibold text-foreground/80">{label}</span>
            </a>
          ))}
        </div>

        <button type="button" onClick={copyLink} className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-muted py-4 text-[15px] font-bold transition-colors hover:bg-border">
          <i aria-hidden="true" className={`fa-solid ${copied ? 'fa-check text-brand-green' : 'fa-link'}`} />
          <span aria-live="polite">{copied ? 'Link Copied to Clipboard!' : 'Copy Link'}</span>
        </button>
        {canUseDeviceShare() && (
          <button type="button" onClick={handleDeviceShare} className="mt-2 w-full cursor-pointer rounded-xl py-2 text-sm font-semibold hover:bg-muted">
            More sharing options
          </button>
        )}
        {deviceShareFailed && <p role="status" className="mt-2 text-center text-sm">Device sharing is unavailable. Choose a service above or copy the link.</p>}
        <div className="h-4 sm:h-0" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} />
      </div>
    </dialog>
  )
}
