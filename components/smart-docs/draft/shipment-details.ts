interface ShipmentFields {
  quantity_mt?: unknown;
  mt_quantity?: unknown;
  mt_qty?: unknown;
  mtQty?: unknown;
  quantity?: unknown;
  net_weight?: unknown;
  fcl_type?: unknown;
  ship_by?: unknown;
  shipBy?: unknown;
  fcl_quantity?: unknown;
  fcl_qty?: unknown;
  fcl_count?: unknown;
  fcl?: unknown;
  container_count?: unknown;
  no_of_containers?: unknown;
  total_fcl?: unknown;
  count_vessel?: unknown;
}

function textValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

interface ShippingModeFields extends Pick<ShipmentFields, 'ship_by' | 'shipBy' | 'fcl_type'> {
  fclType?: unknown;
}

export function readShipBy(...sources: (ShippingModeFields | null | undefined)[]): string {
  const values = [
    ...sources.flatMap((source) => [source?.ship_by, source?.shipBy]),
    ...sources.flatMap((source) => [source?.fcl_type, source?.fclType]),
  ];
  return values.map(textValue).find(Boolean) ?? '';
}

export const VESSEL_IMO_LABEL = 'VESSEL / IMO NUMBER';

function readNumber(pattern: RegExp, ...values: unknown[]): string {
  return values.map((value) => textValue(value).replace(/,/g, ''))
    .find((value) => pattern.test(value)) ?? '';
}

export function getShipmentDetails(data?: ShipmentFields | null) {
  const netWeight = textValue(data?.net_weight);
  const quantityMt = readNumber(
    /^\d+(?:\.\d*)?(?:\s*MTS?)?$/i,
    data?.quantity_mt, data?.mt_quantity, data?.mt_qty, data?.mtQty, data?.quantity, netWeight,
  );
  const legacyCount = textValue(data?.count_vessel);
  const fclType = textValue(data?.fcl_type);
  const type = fclType || textValue(data?.ship_by) || textValue(data?.shipBy) || legacyCount;
  const fclCount = readNumber(
    /^\d+(?:\.\d*)?$/,
    data?.fcl_quantity, data?.fcl_qty, data?.fcl_count, data?.fcl,
    data?.container_count, data?.no_of_containers, data?.total_fcl,
  );

  let containerVessel = '';
  if (/^VESSEL$/i.test(type)) {
    containerVessel = 'VESSEL';
  } else if (Number(fclCount) > 0) {
    const size = fclType.replace(/_/g, ' ');
    containerVessel = !size || /^FCLS?$/i.test(size)
      ? `${fclCount} FCLs`
      : `${fclCount} ${size} FCLs`;
  } else if (parseFloat(legacyCount) > 0 && !/(?:\d|\b)(?:MTS?|METRIC|TONS?|TONNES?|VESSEL)\b/i.test(legacyCount)) {
    containerVessel = `${legacyCount.replace(/\s*\bFCLS?$/i, '').trim()} FCLs`;
  }

  return { quantityMt, netWeight, containerVessel };
}

export type ShipmentDetails = ReturnType<typeof getShipmentDetails>;

export function formatFclTypeDisplay(value: string): string {
  const text = value.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  const containerSize = text.match(/^FCL (20|40) ?FT$/) ?? text.match(/^(20|40) ?FT(?: FCL)?$/);
  if (containerSize) return `${containerSize[1]} FT FCL`;
  return text || '-';
}

export function formatQuantityMt(quantity: string): string {
  if (!quantity) return '';
  return /MTS?$/i.test(quantity) ? quantity : `${quantity} MT`;
}
