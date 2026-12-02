import { createPrivateKey, createSign } from 'node:crypto';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_URL = 'https://sheets.googleapis.com/v4/spreadsheets';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const SHEET_READ_TIMEOUT_MS = 3500;

export class MediaCoverageError extends Error {}

let accessToken: { value: string; expiresAt: number } | undefined;
let refresh: Promise<string> | undefined;

async function fetchGoogle(stage: string, url: string | URL, options: RequestInit): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch {
    const reason = options.signal?.aborted ? 'timed out' : 'could not reach Google';
    throw new MediaCoverageError(`${stage} ${reason}.`);
  }
}

function normalizePrivateKey(value: string): string {
  const pem = value.trim()
    .replace(/^(['"])([\s\S]*)\1$/, '$2')
    .replace(/\\+r\\+n|\\+n/g, '\n')
    .trim();

  // Rebuild the PEM line breaks when a deployment flattens the value to one line.
  const match = /^(-----BEGIN (PRIVATE KEY|RSA PRIVATE KEY)-----)([\sA-Za-z0-9+/=]+)(-----END \2-----)$/.exec(pem);
  if (!match) return pem;

  const [, header, , body, footer] = match;
  const lines = body.replace(/\s/g, '').match(/.{1,64}/g) ?? [];
  return [header, ...lines, footer, ''].join('\n');
}

function getGoogleCredentials() {
  const encoded = process.env.MEDIA_COVERAGE_GOOGLE_CREDENTIALS_BASE64?.trim();
  if (encoded) {
    const source = 'MEDIA_COVERAGE_GOOGLE_CREDENTIALS_BASE64';
    try {
      const bytes = Buffer.from(encoded, 'base64');
      if (bytes.toString('base64') !== encoded) throw new Error('Invalid Base64.');
      const account = JSON.parse(bytes.toString('utf8')) as {
        client_email?: unknown;
        private_key?: unknown;
      } | null;
      const email = typeof account?.client_email === 'string' ? account.client_email.trim() : '';
      const privateKey = typeof account?.private_key === 'string' ? account.private_key.trim() : '';
      if (email && privateKey) return { email, privateKey, source };
    } catch {
      // Parsing errors may contain part of the input. Report the configuration error below.
    }
    throw new MediaCoverageError(`${source} must contain Base64-encoded Google service account JSON with client_email and private_key.`);
  }

  const email = process.env.MEDIA_COVERAGE_GOOGLE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.MEDIA_COVERAGE_GOOGLE_PRIVATE_KEY;
  if (!email) throw new MediaCoverageError('MEDIA_COVERAGE_GOOGLE_CLIENT_EMAIL is missing.');
  if (!privateKey?.trim()) throw new MediaCoverageError('MEDIA_COVERAGE_GOOGLE_PRIVATE_KEY is missing.');
  return { email, privateKey, source: 'MEDIA_COVERAGE_GOOGLE_PRIVATE_KEY' };
}

async function requestAccessToken(signal: AbortSignal): Promise<string> {
  const { email, privateKey, source } = getGoogleCredentials();

  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: email,
    scope: SHEETS_SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`;
  let signature: string;
  try {
    const signingKey = createPrivateKey(normalizePrivateKey(privateKey));
    if (signingKey.asymmetricKeyType !== 'rsa') throw new Error('Expected an RSA private key.');
    signature = createSign('RSA-SHA256').update(claims).sign(signingKey, 'base64url');
  } catch {
    throw new MediaCoverageError(`Could not sign with ${source}. Use the complete RSA private_key from the Google service account JSON.`);
  }

  const response = await fetchGoogle('Google authentication', TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${claims}.${signature}`,
    }),
    cache: 'no-store',
    signal,
  });
  if (!response.ok) throw new MediaCoverageError(`Google authentication failed (HTTP ${response.status}).`);

  const payload = await response.json() as { access_token?: unknown; expires_in?: unknown };
  if (typeof payload.access_token !== 'string' || typeof payload.expires_in !== 'number') {
    throw new MediaCoverageError('Google authentication returned an invalid token.');
  }
  accessToken = { value: payload.access_token, expiresAt: now + payload.expires_in - 60 };
  return accessToken.value;
}

function getAccessToken(signal: AbortSignal): Promise<string> {
  if (accessToken && Date.now() / 1000 < accessToken.expiresAt) return Promise.resolve(accessToken.value);
  refresh ??= requestAccessToken(signal).finally(() => { refresh = undefined; });
  return refresh;
}

const pendingReads = new Map<string, Promise<unknown[][]>>();

export async function readCoverageRows(id: string, tab: string): Promise<unknown[][]> {
  const range = `'${tab.replace(/'/g, "''")}'!A:Z`;
  const url = new URL(`${SHEETS_URL}/${encodeURIComponent(id)}/values/${encodeURIComponent(range)}`);
  url.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE');

  const pending = pendingReads.get(url.href);
  if (pending) return pending;

  const read = (async () => {
    const signal = AbortSignal.timeout(SHEET_READ_TIMEOUT_MS);
    const token = await getAccessToken(signal);
    const response = await fetchGoogle('Google Sheet read', url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal,
    });
    if (!response.ok) {
      if (response.status === 401 && accessToken?.value === token) accessToken = undefined;
      throw new MediaCoverageError(`Google Sheet read failed (HTTP ${response.status}).`);
    }

    const { values = [] } = await response.json() as { values?: unknown[][] };
    if (!Array.isArray(values) || values.some((row) => !Array.isArray(row))) {
      throw new MediaCoverageError('Google Sheet returned invalid rows.');
    }
    return values;
  })();
  pendingReads.set(url.href, read);
  try {
    return await read;
  } finally {
    pendingReads.delete(url.href);
  }
}
