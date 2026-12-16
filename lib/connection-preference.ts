type Connection = EventTarget & { saveData?: boolean; effectiveType?: string }

function getConnection() {
  return (navigator as Navigator & { connection?: Connection }).connection
}

export function shouldReduceBackgroundTraffic() {
  const connection = getConnection()
  return Boolean(connection?.saveData || connection?.effectiveType?.endsWith('2g'))
}

const subscribers = new Set<() => void>()

function notifySubscribers() {
  subscribers.forEach(notify => notify())
}

export function subscribeToConnectionPreference(notify: () => void) {
  const connection = getConnection()
  if (subscribers.size === 0) connection?.addEventListener('change', notifySubscribers)
  subscribers.add(notify)
  return () => {
    subscribers.delete(notify)
    if (subscribers.size === 0) connection?.removeEventListener('change', notifySubscribers)
  }
}

export function reduceTrafficBeforeHydration() {
  return true
}
