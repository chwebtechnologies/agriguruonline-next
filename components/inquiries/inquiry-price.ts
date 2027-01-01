export function parseInquiryPrice(value: string): number | null {
  const amount = value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(amount)) return null;

  const price = Number(amount);
  return Number.isFinite(price) && price > 0 ? price : null;
}

export function getInquiryPriceRangeError(price: number, min: number | null | undefined, max: number | null | undefined, currency: string): string {
  if (min != null && price < min) {
    return max != null
      ? `Price must be between ${currency}${min} and ${currency}${max}`
      : `Price must be at least ${currency}${min}`;
  }
  if (max != null && price > max) {
    return min != null
      ? `Price must be between ${currency}${min} and ${currency}${max}`
      : `Price must be at most ${currency}${max}`;
  }
  return '';
}
