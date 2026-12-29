const endpoint = 'https://api.indexnow.org/indexnow'
const origin = new URL(process.env.INDEXNOW_SITE_URL || 'https://www.agriguruonline.com')
const key = process.env.INDEXNOW_KEY?.trim()
const keyLocation = new URL('/indexnow-key.txt', origin).href

async function submit() {
  if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) {
    throw new Error('INDEXNOW_SITE_URL must be the canonical HTTPS origin.')
  }
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING && process.env.NEXT_PUBLIC_ALLOW_INDEXING.trim().toLowerCase() !== 'true') {
    throw new Error('Indexing is disabled by NEXT_PUBLIC_ALLOW_INDEXING.')
  }
  if (!key || !/^[a-z0-9-]{8,128}$/i.test(key)) {
    throw new Error('Set INDEXNOW_KEY to the key configured on the deployed site.')
  }

  const inputs = process.argv.slice(2)
  if (!inputs.length) throw new Error('Provide the canonical paths or URLs that were added, updated, or removed.')

  const urlList = [...new Set(inputs.map((input) => {
    if (!input.startsWith('/') && !input.startsWith('https://')) throw new Error(`Expected a path or HTTPS URL: ${input}`)
    const url = new URL(input, origin)
    if (url.origin !== origin.origin || url.username || url.password || url.hash ||
        !/^\/(?:en|ar|zh|fr)(?:\/|$)/.test(url.pathname)) {
      throw new Error(`Expected a canonical localized URL on ${origin.host}: ${input}`)
    }
    return url.href
  }))]

  if (urlList.length > 10000) throw new Error('Provide at most 10,000 unique URLs per submission.')

  const verification = await fetch(keyLocation, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  if (!verification.ok || (await verification.text()).trim() !== key) {
    throw new Error(`The deployed site did not verify the key at ${keyLocation} (HTTP ${verification.status}).`)
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ host: origin.host, key, keyLocation, urlList }),
  })

  if (response.status !== 200 && response.status !== 202) {
    const retryAfter = response.headers.get('Retry-After')
    throw new Error(`IndexNow returned HTTP ${response.status}.${retryAfter ? ` Retry-After: ${retryAfter}.` : ''}`)
  }

  console.log(`IndexNow received ${urlList.length} URL(s) (HTTP ${response.status}${response.status === 202 ? ', key validation pending' : ''}).`)
}

submit().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
