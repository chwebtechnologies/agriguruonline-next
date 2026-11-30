type NotifyPartyFields = Record<string, unknown>;

type CertificateNotifyPartyData = NotifyPartyFields & {
  packing_list?: NotifyPartyFields;
  shipment_instruction?: NotifyPartyFields;
  shipment?: NotifyPartyFields;
  bill_of_lading?: NotifyPartyFields;
};

const partyNumbers = [4, 5, 6];

function parsePartyList(value: unknown): { value: unknown; number?: number }[] {
  if (typeof value === 'string' && value.trimStart().startsWith('[')) {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];

  return value.map((party: unknown) => ({
    value: party,
    number: typeof party === 'object' && party !== null && 'party_number' in party
      ? Number(party.party_number) || undefined
      : undefined,
  }));
}

export default function CertificateNotifyPartiesRow({
  data,
  formatParty,
}: {
  data?: CertificateNotifyPartyData | null;
  formatParty: (value: unknown) => string;
}) {
  const sources = [data, data?.packing_list, data?.shipment_instruction, data?.shipment, data?.bill_of_lading]
    .filter((source) => source != null)
    .map((fields) => ({
      fields,
      lists: [fields.notify_parties, fields.notify_party_details, fields.notify_party, fields.notify_parties_json]
        .map(parsePartyList),
    }));

  const parties = partyNumbers.map((number) => {
    const key = `notify_party_${number}`;
    for (const { fields, lists } of sources) {
      const candidates = [
        fields[key],
        fields[`${key}_details`],
        fields[`${key}_text`],
        ...lists.map((list) => {
          const indexed = list[number - 1];
          return list.find((party) => party.number === number)?.value ??
            (indexed?.number === undefined ? indexed?.value : undefined);
        }),
      ];
      for (const candidate of candidates) {
        const text = formatParty(candidate);
        if (text && text !== '-') return text;
      }
    }
    return '';
  });

  if (!parties.some(Boolean)) return null;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border bg-muted/20">
        {partyNumbers.map((number) => (
          <div key={number} className="p-2 sm:p-2.5 text-left font-bold text-muted-foreground/85 uppercase text-[14px] tracking-wider px-2.5 sm:px-3">
            NOTIFY PARTY {number}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
        {partyNumbers.map((number, index) => (
          <div key={number} className="p-2.5 sm:p-3 min-h-[56px]">
            <div className="text-[14px] font-normal text-foreground tracking-wide whitespace-pre-line leading-relaxed select-all">
              {parties[index] || '-'}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
