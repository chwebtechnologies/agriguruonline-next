'use client'

import { useEffect, useState } from 'react'
import { useNotification } from '@/components/providers/NotificationProvider'
import { canUseWebPush, deferPushInvite } from './pushInvite'

const translations = {
  en: {
    title: 'Catch what’s new on AgriGuru',
    description: 'Get market highlights, new reports and important updates on this device.',
    enable: 'Enable updates',
    connecting: 'Connecting…',
    retry: 'Try again',
    blocked: 'To get updates, open this site’s browser settings and set Notifications to Allow.',
    enabled: 'Updates are on for this device.',
    error: 'Couldn’t turn on updates. Please try again.',
  },
  ar: {
    title: 'تابع جديد AgriGuru',
    description: 'تلقَّ أبرز أخبار السوق والتقارير الجديدة والتحديثات المهمة على هذا الجهاز.',
    enable: 'تفعيل التحديثات',
    connecting: 'جارٍ الاتصال…',
    retry: 'إعادة المحاولة',
    blocked: 'لتلقّي التحديثات، افتح إعدادات هذا الموقع في المتصفح واختر «سماح» للإشعارات.',
    enabled: 'التحديثات مفعّلة على هذا الجهاز.',
    error: 'تعذّر تفعيل التحديثات. يُرجى إعادة المحاولة.',
  },
  fr: {
    title: 'Suivez les nouveautés d’AgriGuru',
    description: 'Recevez les faits marquants du marché, les nouveaux rapports et les mises à jour importantes sur cet appareil.',
    enable: 'Activer les notifications',
    connecting: 'Connexion…',
    retry: 'Réessayer',
    blocked: 'Pour recevoir les nouveautés, ouvrez les paramètres de ce site dans le navigateur et autorisez les notifications.',
    enabled: 'Les notifications sont actives sur cet appareil.',
    error: 'Impossible d’activer les notifications. Réessayez.',
  },
  zh: {
    title: '掌握 AgriGuru 最新动态',
    description: '在此设备上接收市场要闻、最新报告和重要更新。',
    enable: '开启通知',
    connecting: '正在连接…',
    retry: '重试',
    blocked: '如需接收更新，请打开浏览器中此网站的设置，并将通知设为允许。',
    enabled: '此设备已开启通知。',
    error: '无法开启通知，请重试。',
  },
}

export function PushEnableCard({ lang }: { lang: string }) {
  const copy = translations[lang as keyof typeof translations] ?? translations.en
  const { pushRegistered, registerPush } = useNotification()
  const [permission, setPermission] = useState<NotificationPermission | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!canUseWebPush()) return

    let mounted = true
    let status: PermissionStatus | undefined
    const refresh = () => setPermission(Notification.permission)
    const frame = requestAnimationFrame(refresh)
    window.addEventListener('focus', refresh)
    navigator.permissions?.query({ name: 'notifications' }).then(result => {
      if (!mounted) return
      status = result
      status.addEventListener('change', refresh)
      refresh()
    }).catch(() => {})

    return () => {
      mounted = false
      cancelAnimationFrame(frame)
      window.removeEventListener('focus', refresh)
      status?.removeEventListener('change', refresh)
    }
  }, [])

  async function enable() {
    setPending(true)
    setError(false)
    try {
      const result = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission
      setPermission(result)

      if (result === 'default') deferPushInvite()
      if (result === 'granted' && !await registerPush()) setError(true)
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  if (permission === null) return null

  const enabled = permission === 'granted' && pushRegistered
  if (enabled) {
    return (
      <p role="status" className="mb-2 px-2 text-xs text-muted-foreground">
        <i aria-hidden="true" className="fa-solid fa-circle-check me-1.5 text-primary" />
        {copy.enabled}
      </p>
    )
  }

  return (
    <div className="mb-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <i aria-hidden="true" className="fa-solid fa-bell" />
        </span>
        <div>
          <p className="text-sm font-semibold text-foreground">{copy.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {permission === 'denied' ? copy.blocked : copy.description}
          </p>
          {permission !== 'denied' && (
            <button
              type="button"
              disabled={pending}
              onClick={enable}
              className="mt-2 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
              {pending ? copy.connecting : error ? copy.retry : copy.enable}
            </button>
          )}
          {error && <p role="status" className="mt-1.5 text-xs text-muted-foreground">{copy.error}</p>}
        </div>
      </div>
    </div>
  )
}
