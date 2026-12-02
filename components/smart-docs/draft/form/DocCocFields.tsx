import { readCocFields, type CocFields } from '../coc-fields';

interface DocCocFieldsProps {
  data: unknown;
  shipmentCocFields?: CocFields;
  inline?: boolean;
}

export default function DocCocFields({ data, shipmentCocFields, inline }: DocCocFieldsProps) {
  const { enabled, value = '' } = readCocFields(data, shipmentCocFields);
  if (!enabled) return null;

  if (inline) {
    const lines = value.split('\n').map((line) => line.trim()).filter(Boolean);

    return (
      <div data-field="coc_fields_value" className="flex flex-col gap-1.5">
        {lines.map((line, index) => {
          const separator = line.indexOf(':');
          const label = separator > 0 ? line.slice(0, separator).trim() : '';
          const detail = label ? line.slice(separator + 1).trim() : line;

          return (
            <div key={index} className="wrap-break-word">
              {label && (
                <span className="font-bold text-muted-foreground/85 uppercase tracking-wider">{label}: </span>
              )}
              <span className={`text-foreground whitespace-pre-wrap ${label ? 'font-normal' : 'font-bold'}`}>{detail}</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div data-field="coc_fields_value" className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-border min-h-[42px]">
      <div className="w-full sm:w-64 md:w-72 shrink-0 p-2.5 sm:p-3 flex items-center font-bold text-muted-foreground/85 uppercase text-[14px] tracking-wider">
        COC Title
      </div>
      <div className="flex-1 p-2.5 sm:p-3 flex items-center min-w-0">
        <span className="min-w-0 text-[14px] tracking-wide whitespace-pre-wrap wrap-break-word text-foreground select-all">
          {value}
        </span>
      </div>
    </div>
  );
}
