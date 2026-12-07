'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { clearRejectedSession } from '@/app/actions/auth'
import { ServerTimeoutRetry } from '@/components/ui/ServerTimeoutRetry'

export function ForceLogout({ lang, token, loginUrl }: { lang: string; token: string; loginUrl: string }) {
  const router = useRouter()
  const attempted = useRef(false)
  const [failure, setFailure] = useState<'changed' | 'request'>()

  const endSession = useCallback(async () => {
    try {
      if (!await clearRejectedSession(token)) {
        setFailure('changed')
        return
      }
    } catch {
      setFailure('request')
      return
    }

    try {
      localStorage.removeItem('auth_token')
      sessionStorage.removeItem('ag_just_logged_in')
    } catch {
      // Browser storage can be disabled.
    }

    window.dispatchEvent(new Event('auth-state-change'))
    router.replace(loginUrl)
  }, [loginUrl, router, token])

  useEffect(() => {
    if (attempted.current) return
    attempted.current = true
    void endSession()
  }, [endSession])

  return failure ? (
    <ServerTimeoutRetry lang={lang} onRetry={failure === 'request' ? endSession : undefined} />
  ) : null
}
