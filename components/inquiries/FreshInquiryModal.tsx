'use client';

import { useInquiryAnalytics } from '@/components/analytics/useInquiryAnalytics';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { loadFreshInquiry, loadFreshInquiryLoadingPorts, submitFreshInquiry, type FreshInquiryKind, type FreshInquiryOption } from '@/app/actions/fresh-inquiry';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { ActionIndicationModal } from '@/components/ui/charts/ActionIndicationModal';
import { InquiryDialog } from './InquiryDialog';
import { parseInquiryPrice } from './inquiry-price';

const inputClass = 'w-full min-w-0 bg-card border border-border px-4 py-2.5 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground outline-none transition-colors hover:border-brand-blue/50 focus:border-brand-blue focus:ring-1 focus:ring-brand-blue disabled:bg-muted disabled:cursor-not-allowed';
const cancelClass = 'px-6 py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-foreground font-semibold text-[15px] shadow-sm transition-colors disabled:opacity-50';
const submitClass = 'px-8 py-2.5 rounded-xl text-white font-semibold text-[15px] shadow-sm bg-gradient-to-r from-brand-blue to-brand-green hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed';
const emptyForm = { countryId: '', containerId: '', shippingTermId: '', loadingPortId: '', destinationPortId: '', quantityType: 'MT' as 'MT' | 'FCL' };
const units = [{ id: 'MT', name: 'MT' }, { id: 'FCL', name: 'FCL' }];

function Field({ label, required, children }: { label: string; required?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}{required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
      </label>
      {children(id)}
    </div>
  );
}

function TextField({ name, label, required }: { name: string; label: string; required?: boolean }) {
  return (
    <Field label={label} required={required}>
      {id => <input id={id} name={name} type="text" required={required} data-inquiry-input className={`${inputClass} rounded-xl`} placeholder={`Enter ${label.toLowerCase()}`} />}
    </Field>
  );
}

interface FreshInquiryModalProps {
  kind: FreshInquiryKind;
  lang: string;
  isSeller: boolean;
  onClose: () => void;
  onSubmitResult?: (outcome: 'success' | 'failure' | 'blocked') => void;
}

export function FreshInquiryModal({ kind, lang, isSeller, onClose, onSubmitResult }: FreshInquiryModalProps) {
  const router = useRouter();
  const [options, setOptions] = useState<Awaited<ReturnType<typeof loadFreshInquiry>> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [fields, setFields] = useState(emptyForm);
  const [portAttempt, setPortAttempt] = useState(0);
  const [countryPorts, setCountryPorts] = useState<{ countryId: string; result: Awaited<ReturnType<typeof loadFreshInquiryLoadingPorts>> } | null>(null);
  const [dates, setDates] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState('');
  const [priceError, setPriceError] = useState('');
  const formId = useId();
  const isProduct = kind === 'product';
  const isOffer = isProduct && (options?.status === 'ready' ? options.isSeller : isSeller);
  const title = isProduct ? (isOffer ? 'Product Offer' : 'Product Inquiry') : 'Freight Inquiry';
  const action = isOffer ? 'offer' : 'inquiry';
  const ready = options?.status === 'ready';
  const beginSubmit = useInquiryAnalytics(ready, 'home_watchlist', kind, isOffer);
  const catalogPorts = ready ? options.ports : [];
  const matchingPorts = isProduct
    ? catalogPorts.filter(port => fields.countryId && port.countryId === fields.countryId)
    : catalogPorts;
  const lookupCountryId = ready && isProduct && !matchingPorts.length ? fields.countryId : '';
  const portResult = countryPorts?.countryId === lookupCountryId ? countryPorts.result : null;
  const loadingPorts = lookupCountryId ? (portResult?.status === 'ready' ? portResult.ports : []) : matchingPorts;

  useEffect(() => {
    let active = true;
    loadFreshInquiry(kind, lang).then(result => {
      if (active) setOptions(result);
    }).catch(() => {
      if (active) setOptions({ status: 'error' });
    });
    return () => { active = false; };
  }, [attempt, kind, lang]);

  useEffect(() => {
    if (!lookupCountryId) return;
    let active = true;
    loadFreshInquiryLoadingPorts(lookupCountryId, lang).then(result => {
      if (active) setCountryPorts({ countryId: lookupCountryId, result });
    }).catch(() => {
      if (active) setCountryPorts({ countryId: lookupCountryId, result: { status: 'error' } });
    });
    return () => { active = false; };
  }, [lang, lookupCountryId, portAttempt]);

  useEffect(() => {
    if (options?.status === 'login' || portResult?.status === 'login') router.push(`/${lang}/login`);
  }, [lang, options, portResult, router]);

  if (options?.status === 'membership') {
    return (
      <ActionIndicationModal
        isOpen
        onClose={onClose}
        onConfirm={() => {
          onClose();
          router.push(`/${lang}/membership`);
        }}
        title="Membership Required"
        description="Choose a membership plan to submit a product inquiry, offer, or freight inquiry."
        indicationText="View Membership Plans"
      />
    );
  }

  const selectedPort = loadingPorts.find(port => port.id === fields.loadingPortId);
  const selectedTerm = ready ? options.shippingTerms.find(term => term.id === fields.shippingTermId) : undefined;
  const selectedContainer = ready ? options.containers.find(container => container.id === fields.containerId) : undefined;
  const isFob = isProduct && /\bFOB\b/i.test(selectedTerm?.name || '');
  const isBulk = /vessel|bulk|break/i.test(selectedContainer?.name || '');
  const routeComplete = fields.containerId && fields.shippingTermId && selectedPort && (isFob || fields.destinationPortId);
  const canSubmit = ready && routeComplete && dates.start && dates.end && !submitting;

  function selectField(label: string, field: Exclude<keyof typeof emptyForm, 'quantityType'>, choices: FreshInquiryOption[], disabled = false, placeholder = `Select ${label.toLowerCase()}`) {
    return (
      <Field label={label} required={!disabled || field !== 'destinationPortId' || !isFob}>
        {id => (
          <SearchableSelect
            id={id}
            ariaLabel={label}
            value={fields[field]}
            options={choices}
            placeholder={field === 'destinationPortId' && isFob ? 'Not Applicable (FOB)' : placeholder}
            onChange={value => {
              if (field === 'countryId') setCountryPorts(null);
              setFields(previous => {
                const updated = { ...previous, [field]: value };
                if (field === 'countryId') {
                  updated.loadingPortId = '';
                  updated.destinationPortId = '';
                }
                if (field === 'loadingPortId' || field === 'shippingTermId') updated.destinationPortId = '';
                if (field === 'containerId') updated.quantityType = 'MT';
                return updated;
              });
            }}
            disabled={disabled}
            variant="mobile"
          />
        )}
      </Field>
    );
  }

  let loadingPortPlaceholder = 'Select port of loading';
  if (isProduct && !fields.countryId) loadingPortPlaceholder = 'Select country first';
  else if (lookupCountryId && !portResult) loadingPortPlaceholder = 'Loading ports...';
  else if (portResult?.status === 'ready' && !loadingPorts.length) loadingPortPlaceholder = 'No loading ports for this country';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !dates.start || !dates.end || submittingRef.current) return;
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? '').trim();
    const priceInput = read('price');
    const price = parseInquiryPrice(priceInput);
    if (priceInput && price === null) {
      setPriceError('Please enter a valid amount greater than zero.');
      return;
    }

    submittingRef.current = true;
    const finish = beginSubmit();
    setSubmitting(true);
    setError('');
    try {
      const result = await submitFreshInquiry(kind, {
        ...fields,
        product: read('product'),
        destinationPortId: isFob ? '' : fields.destinationPortId,
        packingType: read('packingType'),
        linerTerm: read('linerTerm'),
        paymentTerm: read('paymentTerm'),
        quantity: Number(read('quantity')),
        price,
        startDate: format(dates.start, 'yyyy-MM-dd'),
        endDate: format(dates.end, 'yyyy-MM-dd'),
        comment: read('comment'),
      }, lang);
      finish(result.success ? 'success' : result.status === 'login' ? 'blocked' : 'failure');
      if (result.success) {
        onSubmitResult?.('success');
        toast.success(result.message);
        onClose();
        const page = result.isSeller ? 'my-offers' : 'my-inquiries';
        router.push(`/${lang}/${page}?tab=${kind}`);
      } else {
        onSubmitResult?.(result.status === 'login' ? 'blocked' : 'failure');
        setError(result.message);
        if (result.status === 'login') router.push(`/${lang}/login`);
      }
    } catch {
      finish('failure', true);
      onSubmitResult?.('failure');
      setError(`Could not submit your ${action}. Please try again.`);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <InquiryDialog
      title={title}
      description={`Submit your ${kind === 'freight' ? 'freight inquiry' : action} details below`}
      icon={isProduct ? 'fa-paper-plane' : 'fa-ship'}
      onClose={onClose}
      closeDisabled={submitting}
      footer={
        <>
          <button type="button" className={cancelClass} onClick={onClose} disabled={submitting}>Cancel</button>
          {options?.status === 'error' ? (
            <button type="button" className={submitClass} onClick={() => {
              setOptions(null);
              setAttempt(previous => previous + 1);
            }}>Try Again</button>
          ) : (
            <button type="submit" form={formId} className={submitClass} disabled={!canSubmit}>
              {submitting ? 'Submitting...' : isOffer ? 'Submit Offer' : 'Submit Inquiry'}
            </button>
          )}
        </>
      }
    >
      {options?.status === 'error' && (
        <p role="alert" className="py-3 text-sm text-brand-red">Could not load inquiry options. Please try again.</p>
      )}
      {(!options || options.status === 'login') && (
        <p role="status" className="py-3 text-sm text-muted-foreground">
          {options?.status === 'login' ? 'Opening login...' : 'Loading inquiry options...'}
        </p>
      )}
      {ready && (
        <form data-clarity-mask="true" data-analytics-section="inquiry_form" data-analytics-action="submit_inquiry_form" id={formId} onSubmit={handleSubmit}>
          {error && <p role="alert" className="mb-3 rounded-xl border border-brand-red/30 bg-brand-red/10 p-3 text-sm text-brand-red">{error}</p>}
          <fieldset disabled={submitting} className="grid min-w-0 grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
            {isProduct && <TextField name="product" label="Product Name" required />}
            {isProduct && selectField('Country', 'countryId', options.countries)}
            {selectField('Ship By', 'containerId', options.containers)}
            {selectField('Shipping Term', 'shippingTermId', options.shippingTerms)}
            <div className="min-w-0 space-y-1">
              {selectField('Port of Loading', 'loadingPortId', loadingPorts, !loadingPorts.length, loadingPortPlaceholder)}
              {(portResult?.status === 'error' || portResult?.status === 'membership') && (
                <p role="status" className="text-xs text-muted-foreground">
                  Could not load ports.{' '}
                  <button type="button" className="font-semibold text-foreground underline" onClick={() => {
                    setCountryPorts(null);
                    setPortAttempt(previous => previous + 1);
                  }}>Retry loading ports</button>
                </p>
              )}
            </div>
            {selectField('Port of Destination', 'destinationPortId', selectedPort
              ? options.ports.filter(port => port.id !== selectedPort.id && (!selectedPort.countryId || port.countryId !== selectedPort.countryId))
              : [], isFob || !selectedPort)}
            {isProduct && <TextField name="packingType" label="Packing Type" required />}
            <Field label="Shipment Period" required>
              {id => (
                <DateRangePicker
                  id={id}
                  ariaLabel="Shipment Period"
                  startDate={dates.start}
                  endDate={dates.end}
                  onChange={(start, end) => setDates({ start, end })}
                  placeholder="Select Shipment Period"
                  disabled={submitting}
                />
              )}
            </Field>
            <Field label="Quantity" required>
              {id => (
                <div className="flex">
                  <div className="w-24 shrink-0">
                    <SearchableSelect
                      ariaLabel="Quantity unit"
                      value={fields.quantityType}
                      options={units}
                      placeholder="Unit"
                      onChange={value => {
                        if (value === 'MT' || value === 'FCL') setFields(previous => ({ ...previous, quantityType: value }));
                      }}
                      disabled={isBulk || submitting}
                      clearable={false}
                      variant="mobile"
                      triggerClassName="rounded-l-xl rounded-r-none"
                    />
                  </div>
                  <input id={id} name="quantity" type="number" step="any" min="0" required placeholder="Enter Quantity" data-inquiry-input className={`${inputClass} rounded-r-xl`} />
                </div>
              )}
            </Field>
            {!isProduct && <TextField name="product" label="Product Name" required />}
            {!isProduct && <TextField name="linerTerm" label="Liner Term" required />}
            <TextField name="paymentTerm" label="Payment Term" required />
            <Field label={isProduct ? 'Asking Price ($)' : 'Asking Freight Rate ($)'}>
              {id => (
                <>
                  <input
                    id={id}
                    name="price"
                    type="text"
                    inputMode="decimal"
                    placeholder="Enter amount"
                    onChange={() => setPriceError('')}
                    aria-invalid={!!priceError}
                    aria-describedby={priceError ? `${id}-error` : undefined}
                    data-inquiry-input
                    className={`${inputClass} rounded-xl aria-invalid:border-destructive`}
                  />
                  {priceError && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{priceError}</p>}
                </>
              )}
            </Field>
            <div className="md:col-span-2">
              <Field label="Additional Comment">
                {id => <textarea id={id} name="comment" rows={3} placeholder="Add a comment" data-inquiry-input className={`${inputClass} rounded-xl`} />}
              </Field>
            </div>
          </fieldset>
        </form>
      )}
    </InquiryDialog>
  );
}
