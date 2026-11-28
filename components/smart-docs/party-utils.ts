/**
 * Shared party instruction and address formatting utilities for Smart Docs forms (Confirmation, Contract, etc.)
 */

/**
 * Formats party address & details into clean multiline text for instruction fields.
 */
export function formatPartyInstructionDetails(data: any, fallbackName: string = ''): string {
  if (!data) return fallbackName;

  const get = (key: string): string => {
    if (typeof data.get === 'function') {
      const v = data.get(key);
      return typeof v === 'string' ? v.trim() : '';
    }
    const v = data[key];
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number') return String(v);
    if (typeof v === 'object' && v !== null) {
      return String(v.name || v.label || v.title || v.code || '').trim();
    }
    return '';
  };

  const compName = get('company_name') || get('companyName') || get('name') || fallbackName;

  const explicit =
    get('details') ||
    get('instruction') ||
    get('instructionText') ||
    get('seller_instruction') ||
    get('buyer_instruction');
  if (explicit && explicit.includes('\n') && explicit.trim() !== compName.trim()) {
    return explicit.trim();
  }

  const street = get('address') || get('street') || get('address_line');
  const city = get('city');
  const state = get('state');
  const country = get('country') || get('country_name');
  const zip = get('zip_code') || get('zipcode') || get('postal_code') || get('pincode');

  const localityParts = [city, state, country, zip].filter(Boolean);
  const locality = localityParts.join(', ');

  const phone = get('contact_number') || get('phone') || get('mobile');
  const phoneCode = get('country_code') || get('phone_country_code');
  const email = get('email');
  const cert =
    get('certificate_name_number') ||
    get('certificate_name_and_number') ||
    get('tax_id') ||
    get('registration_number');

  const contactParts: string[] = [];
  if (phone) {
    const formattedPhone = phoneCode && !phone.startsWith('+') ? `${phoneCode} ${phone}` : phone;
    contactParts.push(`TEL: ${formattedPhone}`);
  }
  if (email) {
    contactParts.push(`EMAIL: ${email}`);
  }
  if (cert) {
    contactParts.push(`TAX/REG ID: ${cert}`);
  }

  const lines: string[] = [];
  if (compName) lines.push(compName);
  if (street) {
    if (compName && street.toLowerCase().startsWith(compName.toLowerCase())) {
      lines[0] = street;
    } else {
      lines.push(street);
    }
  }
  if (locality) lines.push(locality);
  if (contactParts.length > 0) lines.push(contactParts.join('  '));

  const result = lines.join('\n').trim();
  return result || explicit || compName || fallbackName;
}

/**
 * Extracts the most comprehensive multi-line details between user formData and server response.
 */
export function resolvePartyDetailsFromSave(formData: any, resData: any, compName: string): string {
  const formDetails = formatPartyInstructionDetails(formData, compName);
  const resDetails = formatPartyInstructionDetails(resData, compName);

  // Prefer whichever contains multiple lines (company name + street/locality/contacts)
  if (formDetails && formDetails.includes('\n')) return formDetails;
  if (resDetails && resDetails.includes('\n')) return resDetails;
  if (formDetails && formDetails.trim().toLowerCase() !== compName.trim().toLowerCase()) return formDetails;
  if (resDetails && resDetails.trim().toLowerCase() !== compName.trim().toLowerCase()) return resDetails;
  return formDetails || resDetails || compName;
}
