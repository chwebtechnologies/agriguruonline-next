'use server';

import { customFetch, customFetchJSON } from '@/lib/api/fetcher';
import { sanitizeDocId } from '@/lib/api/smart-docs.service';
import { getNormalizedUserType, getSafeLang, getTradingApiUrl, sanitizeErrorMessage } from '@/lib/api-utils';
import { getValidAuthToken } from '@/lib/auth-token';
import { getUserProfile } from '@/lib/user-data';

export type FreshInquiryKind = 'product' | 'freight';

export interface FreshInquiryOption {
  id: string;
  name: string;
  countryId: string;
}

export interface FreshInquiryFields {
  product: string;
  countryId: string;
  containerId: string;
  shippingTermId: string;
  loadingPortId: string;
  destinationPortId: string;
  packingType: string;
  linerTerm: string;
  paymentTerm: string;
  quantity: number;
  quantityType: 'MT' | 'FCL';
  price: number | null;
  startDate: string;
  endDate: string;
  comment: string;
}

async function getAccess(lang: string, kind: FreshInquiryKind) {
  const token = await getValidAuthToken();
  if (!token) return { status: 'login' } as const;

  const { userProfile, shouldLogout } = await getUserProfile(token, lang);
  if (shouldLogout) return { status: 'login' } as const;
  if (!userProfile) return { status: 'error' } as const;

  const role = getNormalizedUserType(userProfile.user_type).trim();
  if (role === 'regular' || (kind === 'product' && role !== 'buyer' && role !== 'seller')) {
    return { status: 'membership' } as const;
  }

  return { status: 'ready', token, isSeller: role === 'seller' } as const;
}

function optionRows(result: unknown, keys: string[]) {
  const response = result as { data?: unknown; success?: boolean | number } | null;
  if (!response || response.success === false || response.success === 0) {
    throw new Error('Inquiry options unavailable');
  }
  const data = response.data ?? response;
  const group = data as Record<string, unknown>;
  const rows = Array.isArray(data) ? data : keys.map(key => group[key]).find(Array.isArray);
  if (!rows) throw new Error('Inquiry options unavailable');
  return rows;
}

async function getRows(path: string, keys: string[], token: string, lang: string) {
  const result = await customFetchJSON<unknown>(`${getTradingApiUrl()}/${path}`, {
    token,
    params: { lang_code: lang, source: 'web' },
  });
  return optionRows(result, keys);
}

function getOptions(rows: unknown[], countryIdsByIso = new Map<string, string>(), scopedCountryId = ''): FreshInquiryOption[] {
  const options = new Map<string, FreshInquiryOption>();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const entry = row as Record<string, unknown>;
    const port = entry.port && typeof entry.port === 'object'
      ? entry.port as Record<string, unknown>
      : entry;
    const id = sanitizeDocId(port.id ?? port._id ?? entry.port_id ?? entry.id ?? entry._id);
    const label = port.name ?? port.title ?? port.port_name ?? entry.name;
    const name = typeof label === 'string' ? label.trim() : '';
    if (!id || !name) continue;

    const country = port.country ?? entry.country;
    const countryId = sanitizeDocId(port.country_id ?? entry.country_id) || (typeof country === 'object' ? sanitizeDocId(country) : '');
    const countryIso = country && typeof country === 'object' ? (country as Record<string, unknown>).iso2 : country;
    const locode = typeof port.unlocode === 'string' ? port.unlocode.trim().match(/^([a-z]{2})\s?[a-z0-9]{3}$/i)?.[1] : undefined;
    const iso = [countryIso, countryId, locode].find((value): value is string => typeof value === 'string' && /^[a-z]{2}$/i.test(value));
    const matchedCountryId = iso && countryIdsByIso.get(iso.toUpperCase());
    const normalizedCountryId = countryId && !/^[a-z]{2}$/i.test(countryId) ? countryId : matchedCountryId || countryId || sanitizeDocId(country);
    const option = { id, name, countryId: scopedCountryId || normalizedCountryId };
    if (!options.get(id)?.countryId) options.set(id, option);
  }
  return [...options.values()];
}

export async function loadFreshInquiry(kind: FreshInquiryKind, lang: string) {
  try {
    const safeLang = getSafeLang(lang);
    const access = await getAccess(safeLang, kind);
    if (access.status !== 'ready') return access;

    const { token, isSeller } = access;
    const [containerRows, termRows, portRows, countryRows] = await Promise.all([
      getRows('shipping-container?is_active=true', ['shipping_container', 'shipping_containers'], token, safeLang),
      getRows('shipping-term?is_active=true', ['shipping_term', 'shipping_terms'], token, safeLang),
      getRows('port?is_active=true', ['ports', 'port'], token, safeLang),
      kind === 'product' ? getRows('country', ['countries'], token, safeLang) : [],
    ]);
    const countryIdsByIso = new Map<string, string>();
    for (const country of countryRows) {
      const id = sanitizeDocId(country);
      if (id && typeof country?.iso2 === 'string') countryIdsByIso.set(country.iso2.trim().toUpperCase(), id);
    }
    const containers = getOptions(containerRows);
    const shippingTerms = getOptions(termRows);
    const ports = getOptions(portRows, countryIdsByIso);
    const countries = getOptions(countryRows);
    if (!containers.length || !shippingTerms.length || !ports.length || (kind === 'product' && !countries.length)) {
      return { status: 'error' } as const;
    }

    return { status: 'ready', isSeller, containers, shippingTerms, ports, countries } as const;
  } catch {
    return { status: 'error' } as const;
  }
}

export async function loadFreshInquiryLoadingPorts(countryId: string, lang: string) {
  try {
    const id = sanitizeDocId(countryId);
    if (!id) return { status: 'error' } as const;
    const safeLang = getSafeLang(lang);
    const access = await getAccess(safeLang, 'product');
    if (access.status !== 'ready') return access;

    const rows = await getRows(`dms/loading-ports/${encodeURIComponent(id)}`, ['ports', 'loading_ports', 'loading_port'], access.token, safeLang);
    const ports = getOptions(rows, undefined, id);
    if (rows.length && !ports.length) return { status: 'error' } as const;
    return { status: 'ready', ports } as const;
  } catch {
    return { status: 'error' } as const;
  }
}

export async function submitFreshInquiry(kind: FreshInquiryKind, fields: FreshInquiryFields, lang: string) {
  const failure = 'Could not submit your inquiry. Please try again.';
  try {
    if (kind !== 'product' && kind !== 'freight') return { success: false, message: failure };
    const safeLang = getSafeLang(lang);
    const access = await getAccess(safeLang, kind);
    if (access.status !== 'ready') {
      const message = access.status === 'login'
        ? 'Your session has expired. Please log in.'
        : access.status === 'membership' ? 'A Buyer or Seller account is required to submit an inquiry.' : failure;
      return { success: false, status: access.status, message };
    }

    const isProduct = kind === 'product';
    const requiredText = [fields.product, fields.containerId, fields.shippingTermId, fields.loadingPortId, fields.paymentTerm];
    requiredText.push(...(isProduct ? [fields.countryId, fields.packingType] : [fields.destinationPortId, fields.linerTerm]));
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (requiredText.some(value => typeof value !== 'string' || !value.trim()) ||
      !Number.isFinite(fields.quantity) || fields.quantity <= 0 ||
      (fields.quantityType !== 'MT' && fields.quantityType !== 'FCL') ||
      (fields.price !== null && (!Number.isFinite(fields.price) || fields.price <= 0)) ||
      !datePattern.test(fields.startDate) || !datePattern.test(fields.endDate) || fields.endDate < fields.startDate) {
      return { success: false, message: 'Please check the required fields, quantity, price and shipment dates.' };
    }

    const payload = {
      product: fields.product.trim(),
      shipping_container_id: fields.containerId,
      shipping_term_id: fields.shippingTermId,
      loading_port_id: fields.loadingPortId,
      destination_port_id: fields.destinationPortId || undefined,
      payment_term: fields.paymentTerm.trim(),
      price_bid: fields.price,
      quantity_type: fields.quantityType,
      ...(fields.quantityType === 'MT' ? { quantity: fields.quantity } : { fcl: fields.quantity }),
      ...(isProduct ? {
        type: access.isSeller ? 'SELLER' : 'BUYER',
        country_id: fields.countryId,
        shipment_start_date: fields.startDate,
        shipment_end_date: fields.endDate,
        packing_type: fields.packingType.trim(),
        description: fields.comment.trim(),
      } : {
        shipping_start_date: fields.startDate,
        shipping_end_date: fields.endDate,
        liner_term: fields.linerTerm.trim(),
        comment: fields.comment.trim(),
      }),
    };

    const endpoint = isProduct ? 'fresh-trading-inquiry' : 'fresh-freight-inquiry';
    const response = await customFetch(`${getTradingApiUrl()}/${endpoint}`, {
      method: 'POST',
      token: access.token,
      params: { lang_code: safeLang, source: 'web' },
      headers: { 'Content-Type': 'application/json' },
      retryTransientErrors: false,
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null);
    const message = Array.isArray(result?.message) ? result.message.join(', ') : result?.message || result?.error;
    if (!response.ok || result?.success === false || result?.success === 0 || result?.status === false || result?.status === 0) {
      return { success: false, message: sanitizeErrorMessage(message, failure) };
    }

    return {
      success: true,
      isSeller: access.isSeller,
      message: sanitizeErrorMessage(message, isProduct && access.isSeller ? 'Offer submitted successfully.' : 'Inquiry submitted successfully.'),
    };
  } catch {
    return { success: false, message: failure };
  }
}
