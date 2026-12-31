const INVITE_KEY = 'ag_push_invite'
const LOGIN_PROMPT_KEY = 'ag_push_prompt_after_login'
const RETRY_DELAY = 7 * 24 * 60 * 60 * 1000

type Invite = { shown: 0 | 1 | 2; nextAt: number }

export function canUseWebPush() {
  return window.isSecureContext && 'Notification' in window &&
    'serviceWorker' in navigator && 'PushManager' in window
}

function readInvite(): Invite | null {
  try {
    const invite = JSON.parse(localStorage.getItem(INVITE_KEY) ?? 'null')
    if (invite && [0, 1, 2].includes(invite.shown) && Number.isFinite(invite.nextAt)) {
      return invite
    }
  } catch {
    // With storage disabled, the bell remains available for manual opt-in.
  }
  return null
}

function saveInvite(invite: Invite) {
  try {
    localStorage.setItem(INVITE_KEY, JSON.stringify(invite))
    return true
  } catch {
    return false
  }
}

export function queuePushInviteAfterAppDismissal() {
  if (canUseWebPush() && Notification.permission === 'default' && !readInvite()) {
    saveInvite({ shown: 0, nextAt: Date.now() })
  }
}

export function takeDuePushInvite() {
  if (!canUseWebPush() || Notification.permission !== 'default') return false

  const invite = readInvite()
  if (!invite || invite.shown === 2 || invite.nextAt > Date.now()) return false

  return saveInvite({ shown: invite.shown === 0 ? 1 : 2, nextAt: Date.now() + RETRY_DELAY })
}

export function deferPushInvite() {
  const invite = readInvite()
  if (invite?.shown === 2) return
  saveInvite({ shown: 1, nextAt: Date.now() + RETRY_DELAY })
}

export function queuePushInviteAfterLogin() {
  try {
    if (canUseWebPush() && Notification.permission === 'default') {
      sessionStorage.setItem(LOGIN_PROMPT_KEY, 'request')
    }
  } catch {
    // The bell remains available if session storage is disabled.
  }
}

export function takeLoginPushInvite() {
  try {
    const invite = sessionStorage.getItem(LOGIN_PROMPT_KEY)
    if (!invite) return false
    sessionStorage.removeItem(LOGIN_PROMPT_KEY)
    return canUseWebPush() && Notification.permission === 'default'
  } catch {
    return false
  }
}
