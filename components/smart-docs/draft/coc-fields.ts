export type CocFields = {
  enabled?: boolean;
  value?: string;
};

export function readCocFields(data: any, fallback?: CocFields): CocFields {
  const shipment = data?.shipment_instruction ?? data?.shipmentInstruction;
  const contract = data?.contract ?? shipment?.contract;
  const flags = [data, shipment, contract].map((source) =>
    source?.coc_field ?? source?.coc_fields ?? source?.cocField ?? source?.cocFields ?? source?.coc
  );
  const flag = flags.find((value) => value != null && value !== '');
  const value = [data, shipment, contract]
    .map((source) => source?.coc_fields_value ?? source?.cocFieldsValue ?? source?.coc_value)
    .find((value) => value != null);

  return {
    enabled: flag == null ? fallback?.enabled : /^(true|1|allowed|yes)$/i.test(String(flag).trim()),
    value: value == null
      ? fallback?.value
      : String(value).replace(/\\r\\n|\\n|\r\n?/g, '\n'),
  };
}

