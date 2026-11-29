'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  type StepperDocumentItem,
  type InstructionPartyOption,
  type SmartDocsProductOption,
  type SmartDocsSelectionDocumentOption,
  extractContractData,
  extractConfirmationData,
  extractProformaData,
  normalizeStepStatus,
  extractStepRedirectId,
  getStepSelfId,
  extractLinkedConfirmationId,
  extractLinkedContractId,
  extractLinkedProformaId,
  extractLinkedShipmentInstructionId,
  isConfirmationStep,
  isContractStep,
  isProformaStep,
  isShipmentInstructionStep,
  isBillOfLadingStep,
  isCustomInvoiceStep,
  isCommercialInvoiceStep,
  isPackingListStep,
  isPhytoCertificateStep,
  isFumigationCertificateStep,
  isCertificateOfOriginStep,
  isWqCertificateStep,
  getContractStep,
  getProformaStep,
  getShipmentInstructionStep,
  getBillOfLadingStep,
  getCustomInvoiceStep,
  getCommercialInvoiceStep,
  getPackingListStep,
  getPhytoCertificateStep,
  getFumigationCertificateStep,
  getCertificateOfOriginStep,
  getWqCertificateStep,
  getContractIdFromStepper,
  getProformaIdFromStepper,
  getConfirmationIdFromStepper,
  getShipmentInstructionIdFromStepper,
  getBillOfLadingIdFromStepper,
  getCustomInvoiceIdFromStepper,
  getCommercialInvoiceIdFromStepper,
  getPackingListIdFromStepper,
  getPhytoCertificateIdFromStepper,
  getFumigationCertificateIdFromStepper,
  getCertificateOfOriginIdFromStepper,
  getWqCertificateIdFromStepper,
  extractShipmentInstructionData,
  extractBillOfLadingData,
  isCompleteBillOfLadingData,
  extractLinkedBillOfLadingId,
  extractCustomInvoiceData,
  isCompleteCustomInvoiceData,
  extractLinkedCustomInvoiceId,
  extractCommercialInvoiceData,
  isCompleteCommercialInvoiceData,
  extractLinkedCommercialInvoiceId,
  extractPackingListData,
  isCompletePackingListData,
  extractLinkedPackingListId,
  extractPhytoCertificateData,
  isCompletePhytoCertificateData,
  extractLinkedPhytoCertificateId,
  extractFumigationCertificateData,
  isCompleteFumigationCertificateData,
  extractLinkedFumigationCertificateId,
  extractCertificateOfOriginData,
  isCompleteCertificateOfOriginData,
  extractLinkedCertificateOfOriginId,
  extractWqCertificateData,
  isCompleteWqCertificateData,
  extractLinkedWqCertificateId,
  sanitizeDocId,
  isPlaceholder,
  isRealStepperList,
  isStatusCompleted,
  DEFAULT_WORKFLOW_STEPPER_ITEMS,
  isVisibleWorkflowStep,
  isSameWorkflowStep,
  mergeStepperWithHidden,
  getWorkflowSubmitButtonInfo,
  isStepEnabled,
} from '@/lib/api/smart-docs.service';
import DocumentStatusStepper, { cleanDocNumber, isPureDbId, isPlaceholderDocNumber, isLikelyInvoiceNumber, cleanBaseContractNumber } from './DocumentStatusStepper';
import ConfirmationDocumentForm, { FormOptionItem } from './form/ConfirmationDocumentForm';
import ContractDocumentForm from './form/ContractDocumentForm';
import ProformaDocumentForm from './form/ProformaDocumentForm';
import ShipmentInstructionDocumentForm from './form/ShipmentInstructionDocumentForm';
import BillOfLadingDocumentForm from './form/BillOfLadingDocumentForm';
import CustomInvoiceDocumentForm from './form/CustomInvoiceDocumentForm';
import CommercialInvoiceDocumentForm from './form/CommercialInvoiceDocumentForm';
import PackingListDocumentForm from './form/PackingListDocumentForm';
import PhytoCertificateDocumentForm from './form/PhytoCertificateDocumentForm';
import FumigationCertificateDocumentForm from './form/FumigationCertificateDocumentForm';
import CertificateOfOriginDocumentForm from './form/CertificateOfOriginDocumentForm';
import WqCertificateDocumentForm from './form/WqCertificateDocumentForm';
import DocumentDraftSkeleton from './DocumentDraftSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  saveConfirmationDraftAction,
  submitConfirmationAction,
  saveContractDraftAction,
  submitContractAction,
  getContractAction,
  getConfirmationAction,
  getStepperListAction,
  getProformaAction,
  saveProformaDraftAction,
  submitProformaAction,
  getShipmentInstructionAction,
  saveShipmentInstructionDraftAction,
  submitShipmentInstructionAction,
  getBillOfLadingAction,
  saveBillOfLadingDraftAction,
  submitBillOfLadingAction,
  getCustomInvoiceAction,
  saveCustomInvoiceDraftAction,
  submitCustomInvoiceAction,
  getCommercialInvoiceAction,
  saveCommercialInvoiceDraftAction,
  submitCommercialInvoiceAction,
  getPackingListAction,
  savePackingListDraftAction,
  submitPackingListAction,
  getPhytoCertificateAction,
  savePhytoCertificateDraftAction,
  submitPhytoCertificateAction,
  getFumigationCertificateAction,
  saveFumigationCertificateDraftAction,
  submitFumigationCertificateAction,
  getCertificateOfOriginAction,
  saveCertificateOfOriginDraftAction,
  submitCertificateOfOriginAction,
  getWqCertificateAction,
  saveWqCertificateDraftAction,
  submitWqCertificateAction,
} from '@/app/actions/smart-docs';

export function getSafeDisplayString(val: any, fallback = 'N/A'): string {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '[object Object]' || trimmed === 'undefined' || trimmed === 'null') {
      return fallback;
    }
    return trimmed;
  }
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    const text =
      val.name ||
      val.product_name ||
      val.commodity ||
      val.title ||
      val.label ||
      val.port_name ||
      val.portName ||
      val.company_name ||
      val.instruction ||
      val.instructionText ||
      val.details ||
      val.code ||
      val.incoterm ||
      val.payment_term ||
      val.text ||
      '';
    if (typeof text === 'string' && text.trim()) {
      return text.trim();
    }
    if (typeof text === 'object' && text !== null) {
      return getSafeDisplayString(text, fallback);
    }
    return fallback;
  }
  return String(val) || fallback;
}

export function safeString(val: any, fallback = ''): string {
  return getSafeDisplayString(val, fallback);
}

export function getSafeInstructionString(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '[object Object]' || trimmed === 'undefined' || trimmed === 'null') return '';
    return trimmed;
  }
  if (typeof val === 'object') {
    const text = val.instruction || val.instructionText || val.details || val.text || val.description || '';
    if (typeof text === 'string') return text.trim();
  }
  return '';
}

export { isPureDbId, isPlaceholderDocNumber, isLikelyInvoiceNumber, cleanBaseContractNumber };

export function isInvalidPlaceholder(val?: string | null): boolean {
  if (!val) return true;
  const clean = String(val).trim().toLowerCase();
  return (
    clean === '' ||
    /^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(
      clean
    )
  );
}

/**
 * Extracts contract number or contract_id from Shipment Instruction response.
 * "also SI ka form open hua to uske resposnse me contract_id mile vo dikhani hai"
 */
export function extractContractFromSiResponse(data: any): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data.data && typeof data.data === 'object' && !Array.isArray(data.data) ? data.data : data;
  const rawSub = d.shipment_instruction || d.shipmentInstruction || d.document || d.details;

  const rawSplit =
    d.split_number ??
    d.splitNumber ??
    d.split_code ??
    d.splitCode ??
    d.partial_number ??
    d.partialNumber ??
    d.partial_code ??
    d.split_letter ??
    d.splitLetter ??
    d.partial ??
    d.split ??
    (typeof rawSub === 'object' && rawSub !== null ? rawSub.split_number ?? rawSub.partial_number ?? rawSub.split : undefined) ??
    data.split_number ??
    data.split;

  const formatWithSplit = (candidate: any): string | null => {
    if (!candidate) return null;
    const clean = cleanDocNumber(candidate);
    if (!clean || isPlaceholderDocNumber(clean) || isLikelyInvoiceNumber(clean)) return null;
    if (rawSplit !== undefined && rawSplit !== null && String(rawSplit).trim()) {
      const splitStr = String(rawSplit).trim();
      const splitLetter = /^\d+$/.test(splitStr)
        ? String.fromCharCode(65 + (parseInt(splitStr, 10) - 1))
        : splitStr.toUpperCase();
      // Strip any existing trailing split suffix(es) so we never get /A/A or /A/B
      const baseClean = clean.replace(/(\s*[\/\-][A-Za-z]{1,2})+$/, '');
      return `${baseClean}/${splitLetter}`;
    }
    // If no split is active, clean any repeated split suffixes like /A/A
    return clean.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
  };

  // 1. Explicit partial
  const explicitPartial =
    d.partial_contract_number ||
    d.partial_contract_no ||
    d.partialContractNumber ||
    d.split_contract_number ||
    (typeof rawSub === 'object' && rawSub !== null ? rawSub.partial_contract_number || rawSub.partial_contract_no : undefined) ||
    data.partial_contract_number ||
    data.partial_contract_no;
  if (explicitPartial) {
    const formatted = formatWithSplit(explicitPartial);
    if (formatted) return formatted;
  }

  // 2. Direct contract number fields
  const directNum =
    d.contract_number ||
    d.contract_no ||
    d.contractNumber ||
    d.contractNo ||
    d.sales_contract_number ||
    d.contract?.contract_number ||
    d.contract?.contract_no ||
    d.contract?.contractNumber ||
    (typeof rawSub === 'object' && rawSub !== null ? rawSub.contract_number || rawSub.contract_no || rawSub.contract?.contract_number : undefined) ||
    data.contract_number ||
    data.contract_no;
  if (directNum) {
    const formatted = formatWithSplit(directNum);
    if (formatted) return formatted;
  }

  // 3. Response contract_id: "also SI ka form open hua to uske resposnse me contract_id mile vo dikhani hai"
  const contractIdVal =
    d.contract_id ||
    d.contractId ||
    d.contract?.contract_id ||
    d.contract?.id ||
    d.contract?._id ||
    (typeof rawSub === 'object' && rawSub !== null ? rawSub.contract_id || rawSub.contractId || rawSub.contract?.id : undefined) ||
    data.contract_id ||
    data.contractId;
  if (contractIdVal) {
    const formatted = formatWithSplit(contractIdVal);
    if (formatted) return formatted;
  }

  return null;
}

/**
 * Checks if a contract number is a partial contract number with split letter suffix (e.g. CONT/00001/A, PO-100/B).
 * Strictly requires alphabetic split letter (/A, /B, -A, -B) so main contracts ending in numbers (/00142) are NOT mistaken for partials.
 */
export function isPartialContractNumber(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (isPureDbId(trimmed)) return false;
  if (isLikelyInvoiceNumber(trimmed)) return false;
  return (
    /\/[A-Za-z]{1,2}$/i.test(trimmed) ||
    /-[A-Za-z]{1,2}$/i.test(trimmed) ||
    /\/(?:partial|split)[ -]?[A-Za-z0-9]+$/i.test(trimmed)
  );
}

/**
 * Extracts the contract number from any Smart Docs document API response.
 * Follows backend property patterns across SI, BL, Custom Invoice, Commercial Invoice, Packing List, Contract, Confirmation.
 */
export function extractDocContractNumber(data: any): string | null {
  if (!data || typeof data !== 'object') return null;

  // Support both raw response ({ success: true, data: { ... } }) and extracted payload
  const d =
    data.data && typeof data.data === 'object' && !Array.isArray(data.data)
      ? data.data
      : data;

  const rawSub =
    d.shipment_instruction ||
    d.shipmentInstruction ||
    d.bill_of_lading ||
    d.billOfLading ||
    d.custom_invoice ||
    d.customInvoice ||
    d.commercial_invoice ||
    d.commercialInvoice ||
    d.packing_list ||
    d.packingList ||
    d.document ||
    d.details;

  // Split indicator (e.g. 'A', 'B', '1', '2')
  const rawSplit =
    d.split_number ??
    d.splitNumber ??
    d.split_code ??
    d.splitCode ??
    d.partial_number ??
    d.partialNumber ??
    d.partial_code ??
    d.partialCode ??
    d.split_letter ??
    d.splitLetter ??
    d.partial ??
    d.split ??
    (typeof rawSub === 'object' && rawSub !== null
      ? rawSub.split_number ?? rawSub.split ?? rawSub.partial_number
      : undefined) ??
    data.split_number ??
    data.split;

  const formatWithSplit = (candidate: any): string | null => {
    if (!candidate) return null;
    const clean = cleanDocNumber(candidate);
    if (!clean || isPureDbId(clean) || isLikelyInvoiceNumber(clean)) return null;

    if (rawSplit !== undefined && rawSplit !== null && String(rawSplit).trim()) {
      const splitStr = String(rawSplit).trim();
      const splitLetter = /^\d+$/.test(splitStr)
        ? String.fromCharCode(65 + (parseInt(splitStr, 10) - 1))
        : splitStr.toUpperCase();
      // Strip any existing trailing split suffix(es) so we never get /A/A or /A/B
      const baseClean = clean.replace(/(\s*[\/\-][A-Za-z]{1,2})+$/, '');
      return `${baseClean}/${splitLetter}`;
    }

    // If no split is active, clean any repeated split suffixes like /A/A
    return clean.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
  };

  // 1. Explicit partial contract number fields:
  const explicitPartial =
    d.partial_contract_number ||
    d.partial_contract_no ||
    d.partialContractNumber ||
    d.partialContractNo ||
    d.split_contract_number ||
    d.split_contract_no ||
    d.contract_split_number ||
    d.contract_split_no ||
    (typeof rawSub === 'object' && rawSub !== null
      ? rawSub.partial_contract_number || rawSub.partial_contract_no || rawSub.split_contract_number
      : undefined) ||
    data.partial_contract_number ||
    data.partial_contract_no;

  if (explicitPartial) {
    const formatted = formatWithSplit(explicitPartial);
    if (formatted) return formatted;
  }

  // 2. Direct document-level contract number fields:
  const directContract =
    d.contract_number ||
    d.contract_no ||
    d.contractNumber ||
    d.contractNo ||
    d.sales_contract_number ||
    d.sales_contract_no ||
    (typeof rawSub === 'object' && rawSub !== null
      ? rawSub.contract_number || rawSub.contract_no || rawSub.contractNumber || rawSub.sales_contract_number
      : undefined) ||
    data.contract_number ||
    data.contract_no ||
    data.contractNumber;

  if (directContract) {
    const cleanCand = cleanDocNumber(directContract);
    const parentId = String(d.contract_id || d.contract?.id || data.contract_id || '').trim();
    if (cleanCand && !isPureDbId(cleanCand) && !isLikelyInvoiceNumber(cleanCand) && (!parentId || cleanCand !== parentId)) {
      const formatted = formatWithSplit(cleanCand);
      if (formatted) return formatted;
    }
  }

  // 3. Nested contract entity
  const nestedContractPartial =
    d.contract?.partial_contract_number ||
    d.contract?.partial_contract_no ||
    d.contract?.split_contract_number ||
    (typeof rawSub === 'object' && rawSub !== null && rawSub.contract
      ? rawSub.contract.partial_contract_number || rawSub.contract.partial_contract_no
      : undefined);

  if (nestedContractPartial) {
    const formatted = formatWithSplit(nestedContractPartial);
    if (formatted) return formatted;
  }

  const nestedContractDirect =
    d.contract?.contract_number ||
    d.contract?.contractNumber ||
    d.contract?.contract_no ||
    d.contract?.sales_contract_number ||
    (typeof rawSub === 'object' && rawSub !== null && rawSub.contract
      ? rawSub.contract.contract_number || rawSub.contract.contract_no
      : undefined);

  if (nestedContractDirect) {
    const cleanCand = cleanDocNumber(nestedContractDirect);
    const parentId = String(d.contract_id || d.contract?.id || data.contract_id || '').trim();
    if (cleanCand && !isPureDbId(cleanCand) && !isLikelyInvoiceNumber(cleanCand) && (!parentId || cleanCand !== parentId)) {
      const formatted = formatWithSplit(cleanCand);
      if (formatted) return formatted;
    }
  }

  // 4. Confirmation-level fallback
  const confirmationContract =
    d.confirmation?.contract_number ||
    d.confirmation?.contract_no ||
    data.confirmation?.contract_number;

  if (confirmationContract) {
    const cleanCand = cleanDocNumber(confirmationContract);
    const parentId = String(d.contract_id || d.contract?.id || data.contract_id || '').trim();
    if (cleanCand && !isPureDbId(cleanCand) && !isLikelyInvoiceNumber(cleanCand) && (!parentId || cleanCand !== parentId)) {
      return formatWithSplit(cleanCand);
    }
  }

  // 5. Response contract_id / contractId fallback
  const fallbackContractId =
    d.contract_id ||
    d.contractId ||
    d.contract?.contract_id ||
    d.contract?.id ||
    d.contract?._id ||
    data.contract_id ||
    data.contractId;

  if (fallbackContractId) {
    const cleanCand = cleanDocNumber(fallbackContractId);
    if (cleanCand && !isPureDbId(cleanCand) && !isLikelyInvoiceNumber(cleanCand)) {
      return formatWithSplit(cleanCand);
    }
  }

  return null;
}

export function isCompleteProformaData(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    data.invoice_number ||
    data.invoice_no ||
    data.invoice_date ||
    data.proforma_invoice_number ||
    data.proforma_number ||
    data.proforma_status ||
    data.proforma_invoice_id ||
    data._is_proforma_loaded ||
    (data.proforma && typeof data.proforma === 'object' && (data.proforma.invoice_number || data.proforma.id))
  );
}

export function isCompleteContractData(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    data.contract_number ||
    data.contractNumber ||
    data.contract_no ||
    data.contract_date ||
    data.contractDate ||
    data.contract_status ||
    data.sales_contract_id ||
    data._is_contract_loaded ||
    (data.contract && typeof data.contract === 'object' && (data.contract.contract_number || data.contract.id))
  );
}

export function isCompleteConfirmationData(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  return Boolean(
    data.confirmation_number ||
    data.confirmationNumber ||
    data.confirmation_date ||
    data.confirmationDate ||
    data.confirmation_status ||
    data.trade_confirmation_number ||
    data._is_confirmation_loaded ||
    (data.confirmation && typeof data.confirmation === 'object' && (data.confirmation.confirmation_number || data.confirmation.id))
  );
}

export function isCompleteShipmentInstructionData(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  // If object is a contract or confirmation without shipment instruction markers, it is NOT shipment data
  if (data.contract_number && !data.shipment_instruction_number && !data.booking_no && !data.booking_number) {
    return false;
  }
  if (data.confirmation_number && !data.shipment_instruction_number && !data.booking_no && !data.booking_number) {
    return false;
  }
  return Boolean(
    data.shipment_instruction_number ||
    data.booking_no ||
    data.booking_number ||
    data.shipping_bill_number ||
    data.shipping_bill_no ||
    data.sb_no ||
    data.shipment_instruction_status ||
    data.shipment_status ||
    data._is_shipment_loaded ||
    data.shipment_instruction_id ||
    (data.shipment_instruction && typeof data.shipment_instruction === 'object' && (data.shipment_instruction.shipment_instruction_number || data.shipment_instruction.booking_no || data.shipment_instruction.id || data.shipment_instruction.shipment_instruction_id))
  );
}

export interface DocumentDraftWorkspaceProps {
  lang?: string;
  dict?: any;
  initialSteps?: StepperDocumentItem[];
  initialSellers?: InstructionPartyOption[];
  initialBuyers?: InstructionPartyOption[];
  initialProducts?: SmartDocsProductOption[];
  initialPaymentTerms?: FormOptionItem[];
  initialCurrencies?: FormOptionItem[];
  shippingTerms?: FormOptionItem[];
  initialDocumentList?: SmartDocsSelectionDocumentOption[];
  initialCountries?: any[];
  initialData?: any;
  initialContractData?: any;
  initialProformaData?: any;
  initialShipmentInstructionData?: any;
  initialBillOfLadingData?: any;
  initialCustomInvoiceData?: any;
  initialCommercialInvoiceData?: any;
  initialPackingListData?: any;
  initialPhytoCertificateData?: any;
  initialFumigationCertificateData?: any;
  initialCertificateOfOriginData?: any;
  initialWqCertificateData?: any;
  initialConsignees?: any[];
  initialNotifyParties?: any[];
  initialConsigneesBuyerId?: string;
  initialId?: string;
  initialStepParam?: string;
}

function getSubmittedNextDocument(response: {
  next_doc?: unknown;
  data?: any;
  raw?: any;
}): { id: string; prefix: string } | null {
  const next = response.next_doc ?? response.data?.next_doc ?? response.data?.data?.next_doc ??
    response.raw?.next_doc ?? response.raw?.data?.next_doc ?? response.raw?.data?.data?.next_doc;
  const id = sanitizeDocId(next?.id || next?._id || next?.document_id);
  const rawPrefix = next?.prefix || next?.document_prefix;
  const prefix = typeof rawPrefix === 'string' ? rawPrefix.trim() : '';
  return !isPlaceholder(id) && prefix ? { id, prefix } : null;
}

function resolveSubmittedNextStep(
  visibleSteps: StepperDocumentItem[],
  nextDocument: ReturnType<typeof getSubmittedNextDocument>,
  isCurrentStep: (step: StepperDocumentItem) => boolean,
  allowLinkedNext = false
): { nextStepToSelect: StepperDocumentItem | null; targetIdx: number } {
  const prefixStep = nextDocument ? { document_prefix: nextDocument.prefix } : null;
  const currentIndex = visibleSteps.findIndex(isCurrentStep);
  const targetIdx = prefixStep
    ? visibleSteps.findIndex((step) => !isCurrentStep(step) && isSameWorkflowStep(step, prefixStep))
    : currentIndex < 0 ? -1 : currentIndex + 1;
  const step = visibleSteps[targetIdx];
  if (!step) return { nextStepToSelect: null, targetIdx: -1 };
  if (!nextDocument) {
    const enabled = isStepEnabled(step, targetIdx, visibleSteps, currentIndex);
    const hasNextId = Boolean(extractStepRedirectId(step));
    const canLoadLinked = allowLinkedNext && (isContractStep(step) || isProformaStep(step));
    return { nextStepToSelect: enabled && (hasNextId || canLoadLinked) ? step : null, targetIdx };
  }
  return {
    nextStepToSelect: {
      ...step,
      redirect_id: nextDocument.id,
      redirectId: nextDocument.id,
      is_enabled: true,
      isEnabled: true,
      is_locked: false,
      locked: false,
      is_disabled: false,
      disabled: false,
    },
    targetIdx,
  };
}

export function getStepSlug(step?: StepperDocumentItem | null, index?: number): string {
  if (isConfirmationStep(step)) return 'confirmation';
  if (isContractStep(step)) return 'contract';
  if (isProformaStep(step)) return 'proforma';
  if (isShipmentInstructionStep(step)) return 'shipment';
  if (isBillOfLadingStep(step)) return 'bill-of-lading';
  if (isCustomInvoiceStep(step)) return 'custom-invoice';
  if (isCommercialInvoiceStep(step)) return 'commercial-invoice';
  if (isPackingListStep(step)) return 'packing-list';
  if (isPhytoCertificateStep(step)) return 'phyto-certificate';
  if (isFumigationCertificateStep(step)) return 'fumigation-certificate';
  if (isCertificateOfOriginStep(step)) return 'certificate-of-origin';
  if (isWqCertificateStep(step)) return 'wq-certificate';

  if (step) {
    const name = String(step.document_name || step.name || step.title || '').trim().toLowerCase();
    if (name.includes('lading') || name.includes('bl')) return 'bill-of-lading';
    if (name.includes('commercial')) return 'commercial-invoice';
    if (name.includes('packing')) return 'packing-list';
    if (name.includes('phyto')) return 'phyto-certificate';
    if (name.includes('fumigation')) return 'fumigation-certificate';
    if (name.includes('origin')) return 'certificate-of-origin';
    if (name.includes('w & q') || name.includes('w&q')) return 'wq-certificate';
    if (step.slug) return String(step.slug);
    if (step.id) return String(step.id);
  }

  if (typeof index === 'number') {
    if (index === 0) return 'confirmation';
    if (index === 1) return 'contract';
    if (index === 2) return 'proforma';
    if (index === 3) return 'shipment';
    if (index === 4) return 'bill-of-lading';
    if (index === 5) return 'custom-invoice';
    if (index === 6) return 'commercial-invoice';
    if (index === 7) return 'packing-list';
    if (index === 8) return 'phyto-certificate';
    if (index === 9) return 'fumigation-certificate';
    if (index === 10) return 'certificate-of-origin';
    if (index === 11) return 'wq-certificate';
    return `step-${index + 1}`;
  }
  return 'confirmation';
}

/**
 * Finds the latest open/active step in workflow.
 * The first incomplete step is considered the latest open step.
 */
export function findLatestOpenStepIndex(stepList: StepperDocumentItem[]): number {
  if (!stepList || stepList.length === 0) return 0;
  const incompleteIdx = stepList.findIndex(
    (s) => normalizeStepStatus(s.status || s.document_status || s.step_status) !== 'completed'
  );
  return incompleteIdx >= 0 ? incompleteIdx : Math.max(0, stepList.length - 1);
}

export function resolveInitialStepIndex(
  stepList: StepperDocumentItem[],
  stepParam?: string
): number {
  // 1. If explicit step param in URL, match requested step
  if (stepParam && stepParam.trim()) {
    const clean = stepParam.trim().toLowerCase();
    if (clean === 'confirmation' || clean === '1') {
      return 0;
    }
    if (clean === 'contract' || clean === '2') {
      if (!stepList || stepList.length === 0) return 0;
      const contractIdx = stepList.findIndex((s) => isContractStep(s));
      return contractIdx >= 0 ? contractIdx : (stepList.length > 1 ? 1 : 0);
    }
    if (clean === 'proforma' || clean === '3') {
      if (!stepList || stepList.length === 0) return 0;
      const proformaIdx = stepList.findIndex((s) => isProformaStep(s));
      return proformaIdx >= 0 ? proformaIdx : (stepList.length > 2 ? 2 : 0);
    }
    if (clean === 'shipment' || clean === 'shipment_instruction' || clean === 'shipment-instruction' || clean === 'instruction' || clean === 'document' || clean === '4') {
      if (!stepList || stepList.length === 0) return 0;
      const shipmentIdx = stepList.findIndex((s) => isShipmentInstructionStep(s));
      return shipmentIdx >= 0 ? shipmentIdx : (stepList.length > 3 ? 3 : 0);
    }
    if (clean === 'bill-of-lading' || clean === 'bill_of_lading' || clean === 'lading' || clean === 'bl' || clean === '5') {
      if (!stepList || stepList.length === 0) return 0;
      const ladingIdx = stepList.findIndex((s) => isBillOfLadingStep(s));
      return ladingIdx >= 0 ? ladingIdx : (stepList.length > 4 ? 4 : 0);
    }
    if (clean === 'custom-invoice' || clean === 'custom_invoice' || clean === 'custom' || clean === 'invoice' || clean === '6') {
      if (!stepList || stepList.length === 0) return 0;
      const customIdx = stepList.findIndex((s) => isCustomInvoiceStep(s));
      return customIdx >= 0 ? customIdx : (stepList.length > 5 ? 5 : 0);
    }
    if (clean === 'commercial-invoice' || clean === 'commercial_invoice' || clean === 'commercial' || clean === '7') {
      if (!stepList || stepList.length === 0) return 0;
      const commercialIdx = stepList.findIndex((s) => isCommercialInvoiceStep(s));
      return commercialIdx >= 0 ? commercialIdx : (stepList.length > 6 ? 6 : 0);
    }
    if (clean === 'packing-list' || clean === 'packing_list' || clean === 'packing' || clean === '8') {
      if (!stepList || stepList.length === 0) return 0;
      const packingIdx = stepList.findIndex((s) => isPackingListStep(s));
      return packingIdx >= 0 ? packingIdx : (stepList.length > 7 ? 7 : 0);
    }
    if (clean === 'phyto-certificate' || clean === 'phyto_certificate' || clean === 'phyto' || clean === 'phytosanitary' || clean === '9') {
      if (!stepList || stepList.length === 0) return 0;
      const phytoIdx = stepList.findIndex((s) => isPhytoCertificateStep(s));
      return phytoIdx >= 0 ? phytoIdx : (stepList.length > 8 ? 8 : 0);
    }
    if (clean === 'fumigation-certificate' || clean === 'fumigation_certificate' || clean === 'fumigation' || clean === '10') {
      if (!stepList || stepList.length === 0) return 0;
      const fumigationIdx = stepList.findIndex((s) => isFumigationCertificateStep(s));
      return fumigationIdx >= 0 ? fumigationIdx : (stepList.length > 9 ? 9 : 0);
    }
    if (clean === 'certificate-of-origin' || clean === 'certificate_of_origin' || clean === 'origin' || clean === 'origin-certificate' || clean === '11') {
      if (!stepList || stepList.length === 0) return 0;
      const originIdx = stepList.findIndex((s) => isCertificateOfOriginStep(s));
      return originIdx >= 0 ? originIdx : (stepList.length > 10 ? 10 : 0);
    }
    if (clean === 'wq-certificate' || clean === 'wq_certificate' || clean === 'wq' || clean === 'weight' || clean === '12') {
      if (!stepList || stepList.length === 0) return 0;
      const wqIdx = stepList.findIndex((s) => isWqCertificateStep(s));
      return wqIdx >= 0 ? wqIdx : (stepList.length > 11 ? 11 : 0);
    }
    if (stepList && stepList.length > 0) {
      const matchedIdx = stepList.findIndex((s, i) => {
        const id = String(s.id || '').toLowerCase();
        const name = String(s.document_name || s.name || '').toLowerCase();
        return id === clean || name === clean || String(i + 1) === clean;
      });
      if (matchedIdx >= 0) return matchedIdx;
    }
  }

  if (!stepList || stepList.length === 0) return 0;

  // 2. Default: Open the latest open step! ("ek cheese stepper me proper hai ki open latest open ho raha hai")
  return findLatestOpenStepIndex(stepList);
}

function DraftFormPane({
  active,
  loading = false,
  mode = 'contract',
  onRetry,
  revision,
  children,
}: {
  active: boolean;
  loading?: boolean;
  mode?: 'confirmation' | 'contract';
  onRetry?: () => void;
  revision?: number;
  children: React.ReactNode;
}) {
  const [hasOpened, setHasOpened] = useState(active && !loading && !onRetry);

  useEffect(() => {
    if (active && !loading && !onRetry) setHasOpened(true);
  }, [active, loading, onRetry]);

  return (
    <div className={`w-full h-full ${active ? 'flex flex-col' : 'hidden'}`} aria-busy={active && loading}>
      {active && loading && <DocumentDraftSkeleton mode={mode} isFormCardOnly />}
      {active && onRetry && !loading && (
        <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm text-muted-foreground">Could not load the latest document details.</p>
          <button type="button" onClick={onRetry} className="rounded-md border border-border px-4 py-2 text-sm font-semibold hover:bg-muted">
            Try again
          </button>
        </div>
      )}
      <div key={revision} className={loading || onRetry ? 'hidden' : 'contents'} inert={loading || Boolean(onRetry)}>
        {(hasOpened || (active && !loading && !onRetry)) && children}
      </div>
    </div>
  );
}

export function DocumentDraftWorkspace({
  lang = 'en',
  dict,
  initialSteps = [],
  initialSellers = [],
  initialBuyers = [],
  initialProducts = [],
  initialPaymentTerms = [],
  initialCurrencies = [],
  shippingTerms,
  initialDocumentList = [],
  initialCountries = [],
  initialData,
  initialContractData,
  initialProformaData,
  initialShipmentInstructionData,
  initialBillOfLadingData,
  initialCustomInvoiceData,
  initialCommercialInvoiceData,
  initialPackingListData,
  initialPhytoCertificateData,
  initialFumigationCertificateData,
  initialCertificateOfOriginData,
  initialWqCertificateData,
  initialConsignees = [],
  initialNotifyParties = [],
  initialConsigneesBuyerId = '',
  initialId,
  initialStepParam,
}: DocumentDraftWorkspaceProps) {
  const router = useRouter();
  const formCardRef = useRef<HTMLDivElement | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const hasUnsavedChangesRef = useRef(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const isCurrentStepSubmittedRef = useRef(false);
  const [isSavingBeforeLeave, setIsSavingBeforeLeave] = useState(false);
  const pendingNavigationRef = useRef<{ type: 'back' } | { type: 'reload' } | { type: 'href'; href: string } | null>(null);
  const hasPushedGuardRef = useRef(false);
  const isBypassingGuardRef = useRef(false);
  const saveAndLeaveResolverRef = useRef<(() => void) | null>(null);
  const saveAndLeaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveValidationCheckRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLeaveTimers = useCallback(() => {
    if (saveAndLeaveTimeoutRef.current) {
      clearTimeout(saveAndLeaveTimeoutRef.current);
      saveAndLeaveTimeoutRef.current = null;
    }
    if (saveValidationCheckRef.current) {
      clearTimeout(saveValidationCheckRef.current);
      saveValidationCheckRef.current = null;
    }
  }, []);

  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
    if (hasUnsavedChanges && !hasPushedGuardRef.current && typeof window !== 'undefined') {
      window.history.pushState({ smartDocsUnsavedGuard: true }, '', window.location.href);
      hasPushedGuardRef.current = true;
    }
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (showUnsavedModal) {
      router.prefetch(`/${lang}/smart-docs`);
    }
  }, [showUnsavedModal, router, lang]);

  const executePendingNavigation = useCallback(() => {
    clearLeaveTimers();
    const pending = pendingNavigationRef.current;
    pendingNavigationRef.current = null;
    isBypassingGuardRef.current = true;
    setHasUnsavedChanges(false);
    hasUnsavedChangesRef.current = false;

    if (pending?.type === 'reload') {
      hasPushedGuardRef.current = false;
      setShowUnsavedModal(false);
      window.location.reload();
      return;
    }

    if (!pending || pending.type === 'back') {
      hasPushedGuardRef.current = false;
      window.location.replace(`/${lang}/smart-docs`);
      return;
    }

    hasPushedGuardRef.current = false;
    window.location.href = pending.href;
  }, [router, lang, clearLeaveTimers]);

  const markFormSaved = useCallback(() => {
    clearLeaveTimers();
    setHasUnsavedChanges(false);
    hasUnsavedChangesRef.current = false;
    if (saveAndLeaveResolverRef.current) {
      const resolve = saveAndLeaveResolverRef.current;
      saveAndLeaveResolverRef.current = null;
      resolve();
    }
  }, [clearLeaveTimers]);

  const hasActionFailed = useCallback((res: any) => {
    if (!res) return true;
    if (res.success === false || res.success === 0) return true;
    return Boolean(
      (Array.isArray(res.error_fields) && res.error_fields.length > 0) ||
      (Array.isArray(res.errors) && res.errors.length > 0) ||
      (res.errors && typeof res.errors === 'object' && Object.keys(res.errors).length > 0) ||
      (res.error_fields && typeof res.error_fields === 'object' && Object.keys(res.error_fields).length > 0)
    );
  }, []);

  const finalizeLeaveIfPending = useCallback(
    (res: any): boolean => {
      if (!saveAndLeaveResolverRef.current) {
        if (!hasActionFailed(res)) {
          markFormSaved();
        }
        return false;
      }
      if (hasActionFailed(res)) {
        clearLeaveTimers();
        saveAndLeaveResolverRef.current = null;
        setIsSavingBeforeLeave(false);
        setShowUnsavedModal(false);
        return false;
      }
      markFormSaved();
      return true;
    },
    [hasActionFailed, clearLeaveTimers, markFormSaved]
  );

  useEffect(() => {
    const handlePopState = () => {
      if (isBypassingGuardRef.current) return;
      if (!hasUnsavedChangesRef.current) {
        if (hasPushedGuardRef.current) {
          hasPushedGuardRef.current = false;
          isBypassingGuardRef.current = true;
          router.replace(`/${lang}/smart-docs`);
        }
        return;
      }
      window.history.pushState({ smartDocsUnsavedGuard: true }, '', window.location.href);
      hasPushedGuardRef.current = true;
      pendingNavigationRef.current = { type: 'back' };
      setShowUnsavedModal(true);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChangesRef.current || isBypassingGuardRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    const handleDocumentClick = (e: MouseEvent) => {
      if (!hasUnsavedChangesRef.current || isBypassingGuardRef.current) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href === '#' || href.startsWith('javascript:')) return;
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (href === currentFull) return;

      e.preventDefault();
      e.stopPropagation();
      pendingNavigationRef.current = { type: 'href', href };
      setShowUnsavedModal(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showUnsavedModal && !isSavingBeforeLeave) {
        e.preventDefault();
        e.stopPropagation();
        pendingNavigationRef.current = null;
        setShowUnsavedModal(false);
        return;
      }
      if (!hasUnsavedChangesRef.current || isBypassingGuardRef.current) return;
      const isRefreshKey =
        e.key === 'F5' ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r');
      if (isRefreshKey) {
        e.preventDefault();
        e.stopPropagation();
        pendingNavigationRef.current = { type: 'reload' };
        setShowUnsavedModal(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('click', handleDocumentClick, true);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [router, lang, showUnsavedModal, isSavingBeforeLeave]);

  const handleMarkDirty = useCallback((event?: React.SyntheticEvent) => {
    if (event?.target instanceof HTMLElement && event.target.hasAttribute('data-smart-docs-search')) return;
    if (!isBypassingGuardRef.current) {
      hasUnsavedChangesRef.current = true;
      setHasUnsavedChanges(true);
    }
  }, []);

  const handleDiscardAndLeave = useCallback(() => {
    executePendingNavigation();
  }, [executePendingNavigation]);

  const handleSaveAndLeave = useCallback(() => {
    const container = formCardRef.current;
    if (!container) {
      executePendingNavigation();
      return;
    }

    // Scope button search strictly to the currently visible/active document form
    const activeContainer = Array.from(container.children).find(
      (child) => child instanceof HTMLElement && !child.classList.contains('hidden')
    ) as HTMLElement | undefined;
    const targetContainer = activeContainer || container;
    const buttons = Array.from(targetContainer.querySelectorAll('button')) as HTMLButtonElement[];

    const findSaveDraftBtn = () =>
      buttons.find((btn) => {
        if (btn.disabled) return false;
        const text = (btn.textContent || '').trim().toLowerCase();
        return text.includes('save as draft') || text.includes('save draft');
      });
    const findSubmitBtn = () =>
      buttons.find((btn) => {
        if (btn.disabled) return false;
        const text = (btn.textContent || '').trim().toLowerCase();
        return text === 'submit' || text.includes('submit') || text.includes('update') || text === 'save';
      });
    const fallbackSaveBtn = isCurrentStepSubmittedRef.current
      ? findSubmitBtn() || findSaveDraftBtn()
      : findSaveDraftBtn() || findSubmitBtn();

    if (!fallbackSaveBtn) {
      setShowUnsavedModal(false);
      return;
    }

    clearLeaveTimers();
    setIsSavingBeforeLeave(true);
    saveAndLeaveResolverRef.current = () => {
      executePendingNavigation();
    };
    fallbackSaveBtn.click();

    // Fast validation-failure check: if client-side validation failed synchronously,
    // the button will not transition to disabled, so close modal immediately.
    saveValidationCheckRef.current = setTimeout(() => {
      if (saveAndLeaveResolverRef.current && !fallbackSaveBtn.disabled) {
        clearLeaveTimers();
        saveAndLeaveResolverRef.current = null;
        setIsSavingBeforeLeave(false);
        setShowUnsavedModal(false);
      }
    }, 300);

    // Safety timeout in case a network request stalls
    saveAndLeaveTimeoutRef.current = setTimeout(() => {
      if (saveAndLeaveResolverRef.current) {
        saveAndLeaveResolverRef.current = null;
        setIsSavingBeforeLeave(false);
        setShowUnsavedModal(false);
      }
    }, 15000);
  }, [executePendingNavigation, clearLeaveTimers]);
  const [steps, setSteps] = useState<StepperDocumentItem[]>(() => {
    if (initialSteps && initialSteps.length > 0) return initialSteps;
    return DEFAULT_WORKFLOW_STEPPER_ITEMS;
  });
  const [draftId, setDraftId] = useState<string>(
    initialId ||
    initialData?.id ||
    initialData?._id ||
    initialData?.confirmation_id ||
    initialData?.confirmationId ||
    initialContractData?.confirmation_id ||
    initialContractData?.confirmationId ||
    initialContractData?.id ||
    initialContractData?._id ||
    ''
  );
  const [confirmationData, setConfirmationData] = useState<any>(
    initialData ||
    (initialShipmentInstructionData?.confirmation && typeof initialShipmentInstructionData.confirmation === 'object'
      ? initialShipmentInstructionData.confirmation
      : null)
  );
  const [contractData, setContractData] = useState<any>(
    initialContractData ||
    (initialShipmentInstructionData?.contract && typeof initialShipmentInstructionData.contract === 'object'
      ? initialShipmentInstructionData.contract
      : null)
  );
  const [stepLoadState, setStepLoadState] = useState<'loading' | 'ready' | 'error'>('ready');
  const [formRevisions, setFormRevisions] = useState<Record<string, number>>({});
  const [proformaData, setProformaData] = useState<any>(
    initialProformaData ||
    (initialShipmentInstructionData?.proforma && typeof initialShipmentInstructionData.proforma === 'object'
      ? initialShipmentInstructionData.proforma
      : null)
  );
  const [shipmentInstructionData, setShipmentInstructionData] = useState<any>(initialShipmentInstructionData || null);
  const [billOfLadingData, setBillOfLadingData] = useState<any>(initialBillOfLadingData || null);
  const [customInvoiceData, setCustomInvoiceData] = useState<any>(initialCustomInvoiceData || null);
  const [commercialInvoiceData, setCommercialInvoiceData] = useState<any>(initialCommercialInvoiceData || null);
  const [packingListData, setPackingListData] = useState<any>(initialPackingListData || null);
  const [phytoCertificateData, setPhytoCertificateData] = useState<any>(initialPhytoCertificateData || null);
  const [fumigationCertificateData, setFumigationCertificateData] = useState<any>(initialFumigationCertificateData || null);
  const [certificateOfOriginData, setCertificateOfOriginData] = useState<any>(initialCertificateOfOriginData || null);
  const [wqCertificateData, setWqCertificateData] = useState<any>(initialWqCertificateData || null);

  // Pinned workflow partial contract number:
  // When a workflow is opened for a specific partial split (e.g. Split B's Shipment Instruction),
  // lock that partial contract number (e.g. AGC/2024-25/00142/B) across the entire session!
  // Prevents navigating to Contract or Proforma from resetting/falling back to Split A or main contract!
  const [pinnedWorkflowContractNumber, setPinnedWorkflowContractNumber] = useState<string | null>(() => {
    const initialCandidates = [
      extractContractFromSiResponse(initialShipmentInstructionData),
      extractDocContractNumber(initialShipmentInstructionData),
      extractDocContractNumber(initialBillOfLadingData),
      extractDocContractNumber(initialCustomInvoiceData),
      extractDocContractNumber(initialCommercialInvoiceData),
      extractDocContractNumber(initialPackingListData),
      extractDocContractNumber(initialProformaData),
      extractDocContractNumber(initialContractData),
    ];
    for (const rawC of initialCandidates) {
      if (rawC) {
        const c = rawC.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
        if (c && isPartialContractNumber(c)) return c;
      }
    }
    for (const rawC of initialCandidates) {
      if (rawC) {
        const c = rawC.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
        if (c && !isPureDbId(c) && !isLikelyInvoiceNumber(c)) return c;
      }
    }
    return null;
  });

  useEffect(() => {
    const liveCandidates = [
      extractContractFromSiResponse(shipmentInstructionData),
      extractContractFromSiResponse(initialShipmentInstructionData),
      extractDocContractNumber(shipmentInstructionData),
      extractDocContractNumber(initialShipmentInstructionData),
      extractDocContractNumber(billOfLadingData),
      extractDocContractNumber(initialBillOfLadingData),
      extractDocContractNumber(customInvoiceData),
      extractDocContractNumber(initialCustomInvoiceData),
      extractDocContractNumber(commercialInvoiceData),
      extractDocContractNumber(initialCommercialInvoiceData),
      extractDocContractNumber(packingListData),
      extractDocContractNumber(initialPackingListData),
      extractDocContractNumber(proformaData),
      extractDocContractNumber(initialProformaData),
      extractDocContractNumber(contractData),
      extractDocContractNumber(initialContractData),
    ];
    for (const rawC of liveCandidates) {
      if (rawC) {
        const c = rawC.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
        if (c && isPartialContractNumber(c)) {
          setPinnedWorkflowContractNumber((prev) => (prev !== c ? c : prev));
          return;
        }
      }
    }
    if (!pinnedWorkflowContractNumber) {
      for (const rawC of liveCandidates) {
        if (rawC) {
          const c = rawC.replace(/(\s*[\/\-][A-Za-z]{1,2}){2,}$/, '');
          if (c && !isPureDbId(c) && !isLikelyInvoiceNumber(c)) {
            setPinnedWorkflowContractNumber(c);
            return;
          }
        }
      }
    }
  }, [
    shipmentInstructionData,
    initialShipmentInstructionData,
    billOfLadingData,
    initialBillOfLadingData,
    customInvoiceData,
    initialCustomInvoiceData,
    commercialInvoiceData,
    initialCommercialInvoiceData,
    packingListData,
    initialPackingListData,
    proformaData,
    initialProformaData,
    contractData,
    initialContractData,
    pinnedWorkflowContractNumber,
  ]);

  // Session Anchor Pinning:
  // When a workflow is opened for a specific partial document (e.g. Split B's Shipment Instruction),
  // lock the workflow anchor type to 'document' and anchor ID to that document's ID across the entire session!
  // "har bar usme jo form hai us form pe vo nahi karna hai hume kya bolte hai id change nahi karni hai stepper me just vo har form move karne par refresh karavani hai properly"
  // "and contract ke step me move hone par stepper me id change nahi karvani hai vaha sirf refresh hi karvana hai to solve proper ho jayega"
  const isInitialDocWorkflow = useMemo(() => {
    const stepParam = (initialStepParam || '').toLowerCase().trim();
    const docSlugs = [
      'shipment',
      'shipment_instruction',
      'shipment-instruction',
      'instruction',
      'document',
      'bill-of-lading',
      'bill_of_lading',
      'lading',
      'bl',
      'custom-invoice',
      'custom_invoice',
      'custom',
      'commercial-invoice',
      'commercial_invoice',
      'commercial',
      'packing-list',
      'packing_list',
      'packing',
      'invoice',
      '4',
      '5',
      '6',
      '7',
      '8',
    ];
    if (docSlugs.includes(stepParam)) return true;
    if (
      initialShipmentInstructionData?.id ||
      initialShipmentInstructionData?._id ||
      initialShipmentInstructionData?.shipment_instruction_id
    ) {
      return true;
    }
    return false;
  }, [initialStepParam, initialShipmentInstructionData]);

  const [pinnedWorkflowAnchorId, setPinnedWorkflowAnchorId] = useState<string>(() => {
    if (isInitialDocWorkflow && initialId && !isPureDbId(initialId)) {
      return initialId;
    }
    const cand = sanitizeDocId(
      initialShipmentInstructionData?.id ||
      initialShipmentInstructionData?._id ||
      initialShipmentInstructionData?.shipment_instruction_id ||
      initialShipmentInstructionData?.shipment_id ||
      initialContractData?.id ||
      initialContractData?._id ||
      initialData?.id ||
      initialData?._id ||
      initialId
    );
    return cand && !isPureDbId(cand) ? cand : '';
  });

  const [pinnedWorkflowAnchorType, setPinnedWorkflowAnchorType] = useState<string>(() => {
    if (isInitialDocWorkflow) return 'document';
    if (initialStepParam === 'contract' || initialStepParam === '2') return 'contract';
    return 'confirmation';
  });

  // Step data version counters to signal forms on stepper navigation and fresh API fetch
  const [confirmationVersion, setConfirmationVersion] = useState<number>(0);
  const [contractVersion, setContractVersion] = useState<number>(0);
  const [proformaVersion, setProformaVersion] = useState<number>(0);
  const [shipmentVersion, setShipmentVersion] = useState<number>(0);
  const [billOfLadingVersion, setBillOfLadingVersion] = useState<number>(0);
  const [customInvoiceVersion, setCustomInvoiceVersion] = useState<number>(0);
  const [commercialInvoiceVersion, setCommercialInvoiceVersion] = useState<number>(0);
  const [packingListVersion, setPackingListVersion] = useState<number>(0);
  const [phytoCertificateVersion, setPhytoCertificateVersion] = useState<number>(0);
  const [fumigationCertificateVersion, setFumigationCertificateVersion] = useState<number>(0);
  const [certificateOfOriginVersion, setCertificateOfOriginVersion] = useState<number>(0);
  const [wqCertificateVersion, setWqCertificateVersion] = useState<number>(0);

  // Compute initial selected step (honoring explicit URL param or defaulting to latest open step)
  const [selectedStepIndex, setSelectedStepIndex] = useState<number>(() =>
    resolveInitialStepIndex(initialSteps && initialSteps.length > 0 ? initialSteps : steps, initialStepParam)
  );
  const [selectedStep, setSelectedStep] = useState<StepperDocumentItem | null>(() => {
    const list = initialSteps && initialSteps.length > 0 ? initialSteps : steps;
    const idx = resolveInitialStepIndex(list, initialStepParam);
    return list && list.length > 0 ? list[idx] || list[0] : null;
  });

  const [isMobileStepperOpen, setIsMobileStepperOpen] = useState<boolean>(false);

  const fallbackStep =
    selectedStep ||
    (steps && steps[selectedStepIndex]) ||
    (steps && steps[0]) ||
    DEFAULT_WORKFLOW_STEPPER_ITEMS[selectedStepIndex] ||
    DEFAULT_WORKFLOW_STEPPER_ITEMS[0];

  isCurrentStepSubmittedRef.current =
    normalizeStepStatus(
      fallbackStep?.status ||
        (fallbackStep as any)?.document_status ||
        (fallbackStep as any)?.step_status
    ) === 'completed';

  const isConfirmation = isConfirmationStep(fallbackStep);
  const isContract = !isConfirmation && isContractStep(fallbackStep);
  const isProforma = !isConfirmation && !isContract && isProformaStep(fallbackStep);
  const isShipmentInstruction = !isConfirmation && !isContract && !isProforma && isShipmentInstructionStep(fallbackStep);
  const isBillOfLading = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && isBillOfLadingStep(fallbackStep);
  const isCustomInvoice = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && isCustomInvoiceStep(fallbackStep);
  const isCommercialInvoice = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && isCommercialInvoiceStep(fallbackStep);
  const isPackingList = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && isPackingListStep(fallbackStep);
  const isPhytoCertificate = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && !isPackingList && isPhytoCertificateStep(fallbackStep);
  const isFumigationCertificate = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && !isPackingList && !isPhytoCertificate && isFumigationCertificateStep(fallbackStep);
  const isCertificateOfOrigin = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && !isPackingList && !isPhytoCertificate && !isFumigationCertificate && isCertificateOfOriginStep(fallbackStep);
  const isWqCertificate = !isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && !isPackingList && !isPhytoCertificate && !isFumigationCertificate && !isCertificateOfOrigin && isWqCertificateStep(fallbackStep);

  // Contract ID extracted strictly from Stepper list / selectedStep (user: "id tumhe stepper se milegi")
  const contractIdFromStepper = useMemo(() => {
    return getContractIdFromStepper(steps, selectedStep);
  }, [steps, selectedStep]);

  // Confirmation ID for Stepper workflow operations (strictly confirmation, NEVER contract ID or SI/PI ID)
  const effectiveConfirmationId = useMemo(() => {
    // 1. Direct confirmation data
    const directConfId = sanitizeDocId(
      confirmationData?.id ||
      confirmationData?._id ||
      confirmationData?.confirmation_id ||
      confirmationData?.confirmationId ||
      initialData?.id ||
      initialData?._id ||
      initialData?.confirmation_id ||
      initialData?.confirmationId
    );
    if (directConfId && !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(directConfId)) {
      return directConfId;
    }

    // 2. Stepper list Step 0 (Trade Confirmation) redirect_id
    const stepperConfStep = steps.find((s) => isConfirmationStep(s)) || null;
    const stepperConfId = sanitizeDocId(
      getConfirmationIdFromStepper(steps) ||
      getStepSelfId(stepperConfStep) ||
      stepperConfStep?.redirect_id ||
      stepperConfStep?.redirectId
    );
    if (stepperConfId && !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(stepperConfId)) {
      return stepperConfId;
    }

    // 3. Linked confirmation IDs from other documents (contract, proforma, shipment instruction)
    const linked = sanitizeDocId(
      extractLinkedConfirmationId(contractData) ||
      extractLinkedConfirmationId(initialContractData) ||
      extractLinkedConfirmationId(proformaData) ||
      extractLinkedConfirmationId(initialProformaData) ||
      extractLinkedConfirmationId(shipmentInstructionData) ||
      extractLinkedConfirmationId(initialShipmentInstructionData)
    );
    if (linked && !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(linked)) {
      return linked;
    }

    // 4. Fallback to initialId or draftId ONLY if in confirmation mode (not downstream document modes)
    const isDownstreamDocMode =
      isContract ||
      isProforma ||
      isShipmentInstruction ||
      isBillOfLading ||
      isCustomInvoice ||
      isCommercialInvoice ||
      isPackingList ||
      isPhytoCertificate ||
      isFumigationCertificate;

    const cleanInitial = sanitizeDocId(initialId);
    if (
      cleanInitial &&
      !isDownstreamDocMode &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(cleanInitial)
    ) {
      return cleanInitial;
    }

    const cleanDraft = sanitizeDocId(draftId);
    if (
      cleanDraft &&
      !isDownstreamDocMode &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(cleanDraft)
    ) {
      return cleanDraft;
    }

    return '';
  }, [
    confirmationData,
    initialData,
    steps,
    contractData,
    initialContractData,
    proformaData,
    initialProformaData,
    shipmentInstructionData,
    initialShipmentInstructionData,
    initialId,
    draftId,
    isContract,
    isProforma,
    isShipmentInstruction,
  ]);

  // In the original project (ConfirmationForm.tsx: documentsListDisabled={!hasSubmittedConfirmation}),
  // Document List hide/show management is disabled for new unsubmitted confirmations until an ID is established.
  const documentsListDisabled = Boolean(
    isConfirmation &&
    !effectiveConfirmationId &&
    !draftId &&
    !confirmationData?.id &&
    !confirmationData?.confirmation_id
  );

  // Canonical Contract Document ID (strictly contract)
  const canonicalContractId = useMemo(() => {
    const hasContractMarkers = (data: any) =>
      Boolean(
        data &&
        (data.contract_number ||
         data.contractNumber ||
         data.contract_no ||
         data.contract_date ||
         data.contractDate ||
         data.sales_contract_id ||
         data.salesContractId ||
         data._is_contract_loaded)
      );

    const confId = sanitizeDocId(effectiveConfirmationId);

    // 1. Direct contract data
    const directContractId = sanitizeDocId(
      (hasContractMarkers(contractData) ? contractData?.id || contractData?._id : '') ||
      contractData?.contract_id ||
      contractData?.contractId ||
      (hasContractMarkers(initialContractData) ? initialContractData?.id || initialContractData?._id : '') ||
      initialContractData?.contract_id ||
      initialContractData?.contractId
    );
    if (
      directContractId &&
      directContractId !== confId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(directContractId)
    ) {
      return directContractId;
    }

    // 2. Stepper list Step 1 (Sales Contract) redirect_id / contract_id
    const stepperContractStep = steps.find((s) => isContractStep(s)) || null;
    const stepperContractId = sanitizeDocId(
      extractStepRedirectId(stepperContractStep) ||
      stepperContractStep?.contract_id ||
      (stepperContractStep as any)?.contractId ||
      stepperContractStep?.sales_contract_id ||
      stepperContractStep?.redirect_id ||
      (stepperContractStep as any)?.redirectId
    );
    if (
      stepperContractId &&
      stepperContractId !== confId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(stepperContractId)
    ) {
      return stepperContractId;
    }

    // 3. Linked contract ID from other documents (confirmation, proforma, shipment instruction)
    const linked = sanitizeDocId(
      extractLinkedContractId(initialData) ||
      extractLinkedContractId(confirmationData) ||
      extractLinkedContractId(proformaData) ||
      extractLinkedContractId(initialProformaData) ||
      extractLinkedContractId(shipmentInstructionData) ||
      extractLinkedContractId(initialShipmentInstructionData)
    );
    if (
      linked &&
      linked !== confId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(linked)
    ) {
      return linked;
    }

    // 4. Fallback to draftId ONLY IF isContract is true and draftId is not the confirmation ID
    const cleanDraft = sanitizeDocId(draftId);
    if (
      isContract &&
      cleanDraft &&
      cleanDraft !== confId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(cleanDraft)
    ) {
      return cleanDraft;
    }

    return '';
  }, [
    contractData,
    initialContractData,
    steps,
    contractIdFromStepper,
    effectiveConfirmationId,
    initialData,
    confirmationData,
    proformaData,
    initialProformaData,
    shipmentInstructionData,
    initialShipmentInstructionData,
    isContract,
    draftId,
    initialId,
  ]);

  // Canonical Proforma Document ID (strictly proforma)
  const canonicalProformaId = useMemo(() => {
    const hasProformaMarkers = (data: any) =>
      Boolean(
        data &&
        (data.invoice_number || data.invoice_no || data._is_proforma_loaded || data.proforma_invoice_id)
      );

    const isProformaId = (id: string) =>
      !isInvalidPlaceholder(id) && id !== canonicalContractId && id !== effectiveConfirmationId;

    // 1. Direct proforma data
    const directProformaId = sanitizeDocId(
      (hasProformaMarkers(proformaData) ? proformaData?.id || proformaData?._id : '') ||
      proformaData?.proforma_id ||
      proformaData?.proformaId ||
      (hasProformaMarkers(initialProformaData) ? initialProformaData?.id || initialProformaData?._id : '') ||
      initialProformaData?.proforma_id ||
      initialProformaData?.proformaId
    );
    if (isProformaId(directProformaId)) {
      return directProformaId;
    }

    // 2. From Stepper step (current selection or proforma step)
    const proformaStep = getProformaStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(proformaStep) ||
      getProformaIdFromStepper(steps, selectedStep) ||
      proformaStep?.proforma_id ||
      (proformaStep as any)?.proformaId ||
      proformaStep?.proforma_invoice_id ||
      (proformaStep as any)?.proformaInvoiceId ||
      proformaStep?.redirect_id ||
      (proformaStep as any)?.redirectId
    );
    if (isProformaId(fromStepper)) {
      return fromStepper;
    }

    // 3. Linked proforma IDs from other documents
    const linkedCandidate = sanitizeDocId(
      extractLinkedProformaId(shipmentInstructionData) ||
      extractLinkedProformaId(initialShipmentInstructionData) ||
      extractLinkedProformaId(contractData) ||
      extractLinkedProformaId(initialContractData) ||
      extractLinkedProformaId(confirmationData) ||
      extractLinkedProformaId(initialData)
    );
    if (isProformaId(linkedCandidate)) {
      return linkedCandidate;
    }

    return '';
  }, [
    proformaData,
    initialProformaData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    shipmentInstructionData,
    initialShipmentInstructionData,
    contractData,
    initialContractData,
    confirmationData,
    initialData,
  ]);

  // Canonical Shipment Instruction Document ID
  const canonicalShipmentInstructionId = useMemo(() => {
    const hasShipmentMarkers = (data: any) =>
      Boolean(
        data &&
        (data.shipment_instruction_number || data.booking_number || data.booking_no || data.shipping_bill_number || data.shipping_bill_no || data.bl_number || data._is_shipment_loaded || data.shipment_instruction_id)
      );

    // 1. Direct shipment instruction data
    const directShipmentId = sanitizeDocId(
      (hasShipmentMarkers(shipmentInstructionData) ? shipmentInstructionData?.id || shipmentInstructionData?._id : '') ||
      shipmentInstructionData?.shipment_instruction_id ||
      shipmentInstructionData?.shipment_id ||
      (hasShipmentMarkers(initialShipmentInstructionData) ? initialShipmentInstructionData?.id || initialShipmentInstructionData?._id : '') ||
      initialShipmentInstructionData?.shipment_instruction_id ||
      initialShipmentInstructionData?.shipment_id
    );
    if (
      directShipmentId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(directShipmentId)
    ) {
      return directShipmentId;
    }

    // 2. From Stepper step (current selection or shipment step)
    const shipmentStep = getShipmentInstructionStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      extractStepRedirectId(shipmentStep) ||
      getShipmentInstructionIdFromStepper(steps, selectedStep) ||
      shipmentStep?.shipment_instruction_id ||
      (shipmentStep as any)?.shipmentInstructionId ||
      shipmentStep?.shipment_id ||
      (shipmentStep as any)?.shipmentId ||
      shipmentStep?.redirect_id ||
      (shipmentStep as any)?.redirectId
    );
    if (
      fromStepper &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    // 3. Linked shipment IDs from other documents (strictly shipment_instruction_id, NEVER party instruction_id)
    const linkedCandidate = sanitizeDocId(
      extractLinkedShipmentInstructionId(proformaData) ||
      extractLinkedShipmentInstructionId(initialProformaData) ||
      extractLinkedShipmentInstructionId(contractData) ||
      extractLinkedShipmentInstructionId(initialContractData) ||
      extractLinkedShipmentInstructionId(confirmationData) ||
      extractLinkedShipmentInstructionId(initialData)
    );
    if (
      linkedCandidate &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    // 4. Fallback to cleanDraftId or parent workflow ID if isShipmentInstruction
    const cleanDraftId = sanitizeDocId(draftId);
    if (
      (isShipmentInstruction || isInitialDocWorkflow) &&
      cleanDraftId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    if ((isShipmentInstruction || isInitialDocWorkflow) && (canonicalProformaId || canonicalContractId || effectiveConfirmationId)) {
      return canonicalProformaId || canonicalContractId || effectiveConfirmationId;
    }

    return '';
  }, [
    shipmentInstructionData,
    initialShipmentInstructionData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    proformaData,
    initialProformaData,
    contractData,
    initialContractData,
    confirmationData,
    initialData,
    isShipmentInstruction,
    isInitialDocWorkflow,
    draftId,
    initialId,
  ]);

  // Canonical Bill of Lading Document ID
  const canonicalBillOfLadingId = useMemo((): string => {
    const parentIds = new Set<string>(
      [
        canonicalShipmentInstructionId,
        canonicalProformaId,
        canonicalContractId,
        effectiveConfirmationId,
        initialId,
      ]
        .map((x) => sanitizeDocId(x))
        .filter(Boolean)
    );

    const hasLadingMarkers = (data: any) =>
      Boolean(
        data &&
        (data.bl_no ||
          data.bl_number ||
          data.bill_of_lading_number ||
          data.vessel_name ||
          data._is_lading_loaded ||
          data.bill_of_lading_id ||
          data.contract_number ||
          data.fcl_quantity !== undefined)
      );

    // 1. Direct bill of lading data
    const directLadingId = sanitizeDocId(
      (hasLadingMarkers(billOfLadingData) ? billOfLadingData?.id || billOfLadingData?._id : '') ||
      billOfLadingData?.bill_of_lading_id ||
      billOfLadingData?.lading_id ||
      (hasLadingMarkers(initialBillOfLadingData) ? initialBillOfLadingData?.id || initialBillOfLadingData?._id : '') ||
      initialBillOfLadingData?.bill_of_lading_id ||
      initialBillOfLadingData?.lading_id
    );
    if (
      directLadingId &&
      !parentIds.has(directLadingId) &&
      !(/^\d+$/.test(directLadingId) && Number(directLadingId) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(directLadingId)
    ) {
      return directLadingId;
    }

    // 2. From Stepper step (current selection or bill of lading step)
    const ladingStep = getBillOfLadingStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(ladingStep) ||
      getBillOfLadingIdFromStepper(steps, selectedStep) ||
      ladingStep?.bill_of_lading_id ||
      (ladingStep as any)?.billOfLadingId ||
      ladingStep?.lading_id ||
      (ladingStep as any)?.ladingId ||
      ladingStep?.redirect_id ||
      (ladingStep as any)?.redirectId
    );
    if (
      fromStepper &&
      !parentIds.has(fromStepper) &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    // 3. Linked bill of lading IDs from other documents
    const linkedCandidate = sanitizeDocId(
      extractLinkedBillOfLadingId(billOfLadingData) ||
      extractLinkedBillOfLadingId(initialBillOfLadingData) ||
      extractLinkedBillOfLadingId(shipmentInstructionData) ||
      extractLinkedBillOfLadingId(initialShipmentInstructionData) ||
      extractLinkedBillOfLadingId(proformaData) ||
      extractLinkedBillOfLadingId(contractData) ||
      extractLinkedBillOfLadingId(confirmationData)
    );
    if (
      linkedCandidate &&
      !parentIds.has(linkedCandidate) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isBillOfLading &&
      cleanDraftId &&
      !parentIds.has(cleanDraftId) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    billOfLadingData,
    initialBillOfLadingData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    initialId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    shipmentInstructionData,
    initialShipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isBillOfLading,
    draftId,
  ]);

  // Custom Invoice ID extracted strictly from Stepper list / selectedStep or linked discovery
  const canonicalCustomInvoiceId = useMemo((): string => {
    const parentIds = new Set<string>(
      [
        canonicalBillOfLadingId,
        canonicalShipmentInstructionId,
        canonicalProformaId,
        canonicalContractId,
        effectiveConfirmationId,
        initialId,
      ]
        .map((x) => sanitizeDocId(x))
        .filter(Boolean)
    );

    const hasCustomMarkers = (data: any) =>
      Boolean(
        data &&
        (data.custom_invoice_number || data.custom_invoice_id || data._is_custom_invoice_loaded)
      );

    // 1. Direct custom invoice data
    const directCustomId = sanitizeDocId(
      (hasCustomMarkers(customInvoiceData) ? customInvoiceData?.id || customInvoiceData?._id : '') ||
      customInvoiceData?.custom_invoice_id ||
      customInvoiceData?.invoice_id ||
      (hasCustomMarkers(initialCustomInvoiceData) ? initialCustomInvoiceData?.id || initialCustomInvoiceData?._id : '') ||
      initialCustomInvoiceData?.custom_invoice_id ||
      initialCustomInvoiceData?.invoice_id
    );
    if (
      directCustomId &&
      !parentIds.has(directCustomId) &&
      directCustomId !== canonicalBillOfLadingId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(directCustomId)
    ) {
      return directCustomId;
    }

    // 2. From Stepper step (current selection or custom invoice step)
    const customStep = getCustomInvoiceStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(customStep) ||
      getCustomInvoiceIdFromStepper(steps, selectedStep) ||
      customStep?.custom_invoice_id ||
      (customStep as any)?.customInvoiceId ||
      customStep?.invoice_id ||
      (customStep as any)?.invoiceId ||
      customStep?.redirect_id ||
      (customStep as any)?.redirectId
    );
    if (
      fromStepper &&
      !parentIds.has(fromStepper) &&
      fromStepper !== canonicalBillOfLadingId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    // 3. Linked custom invoice IDs from other documents
    const linkedCandidate = sanitizeDocId(
      extractLinkedCustomInvoiceId(customInvoiceData) ||
      extractLinkedCustomInvoiceId(initialCustomInvoiceData) ||
      extractLinkedCustomInvoiceId(billOfLadingData) ||
      extractLinkedCustomInvoiceId(initialBillOfLadingData) ||
      extractLinkedCustomInvoiceId(shipmentInstructionData) ||
      extractLinkedCustomInvoiceId(initialShipmentInstructionData) ||
      extractLinkedCustomInvoiceId(proformaData) ||
      extractLinkedCustomInvoiceId(contractData) ||
      extractLinkedCustomInvoiceId(confirmationData)
    );
    if (
      linkedCandidate &&
      !parentIds.has(linkedCandidate) &&
      linkedCandidate !== canonicalBillOfLadingId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isCustomInvoice &&
      cleanDraftId &&
      !parentIds.has(cleanDraftId) &&
      cleanDraftId !== canonicalBillOfLadingId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    customInvoiceData,
    initialCustomInvoiceData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    initialId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    billOfLadingData,
    initialBillOfLadingData,
    shipmentInstructionData,
    initialShipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isCustomInvoice,
    draftId,
  ]);

  // Canonical Commercial Invoice Document ID
  const canonicalCommercialInvoiceId = useMemo(() => {
    const hasCommercialMarkers = (data: any) =>
      Boolean(
        data &&
        (data.commercial_invoice_number || data.commercial_invoice_id || data._is_commercial_invoice_loaded)
      );

    const directCommercialId = sanitizeDocId(
      (hasCommercialMarkers(commercialInvoiceData) ? commercialInvoiceData?.id || commercialInvoiceData?._id : '') ||
      commercialInvoiceData?.commercial_invoice_id ||
      (hasCommercialMarkers(initialCommercialInvoiceData) ? initialCommercialInvoiceData?.id || initialCommercialInvoiceData?._id : '') ||
      initialCommercialInvoiceData?.commercial_invoice_id
    );
    if (
      directCommercialId &&
      directCommercialId !== effectiveConfirmationId &&
      directCommercialId !== canonicalContractId &&
      directCommercialId !== canonicalProformaId &&
      directCommercialId !== canonicalShipmentInstructionId &&
      directCommercialId !== canonicalBillOfLadingId &&
      directCommercialId !== canonicalCustomInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+)$/i.test(directCommercialId)
    ) {
      return directCommercialId;
    }

    const commercialStep = getCommercialInvoiceStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(commercialStep) ||
      getCommercialInvoiceIdFromStepper(steps, selectedStep) ||
      commercialStep?.commercial_invoice_id ||
      (commercialStep as any)?.commercialInvoiceId ||
      commercialStep?.redirect_id ||
      (commercialStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedCommercialInvoiceId(commercialInvoiceData) ||
      extractLinkedCommercialInvoiceId(initialCommercialInvoiceData) ||
      extractLinkedCommercialInvoiceId(customInvoiceData) ||
      extractLinkedCommercialInvoiceId(initialCustomInvoiceData) ||
      extractLinkedCommercialInvoiceId(billOfLadingData) ||
      extractLinkedCommercialInvoiceId(shipmentInstructionData) ||
      extractLinkedCommercialInvoiceId(proformaData) ||
      extractLinkedCommercialInvoiceId(contractData) ||
      extractLinkedCommercialInvoiceId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isCommercialInvoice &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    commercialInvoiceData,
    initialCommercialInvoiceData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    customInvoiceData,
    initialCustomInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isCommercialInvoice,
    draftId,
  ]);

  // Canonical Packing List ID
  const canonicalPackingListId = useMemo(() => {
    const hasPackingMarkers = (d: any) =>
      Boolean(
        d?.packing_list_number ||
        d?.packing_list_no ||
        d?.packing_list ||
        d?.packingList ||
        d?.packing_list_id ||
        d?._is_packing_list_loaded
      );

    const directPackingId = sanitizeDocId(
      (hasPackingMarkers(packingListData) ? packingListData?.id || packingListData?._id : '') ||
      packingListData?.packing_list_id ||
      (hasPackingMarkers(initialPackingListData) ? initialPackingListData?.id || initialPackingListData?._id : '') ||
      initialPackingListData?.packing_list_id
    );
    if (
      directPackingId &&
      directPackingId !== effectiveConfirmationId &&
      directPackingId !== canonicalContractId &&
      directPackingId !== canonicalProformaId &&
      directPackingId !== canonicalShipmentInstructionId &&
      directPackingId !== canonicalBillOfLadingId &&
      directPackingId !== canonicalCustomInvoiceId &&
      directPackingId !== canonicalCommercialInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+)$/i.test(directPackingId)
    ) {
      return directPackingId;
    }

    const packingStep = getPackingListStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(packingStep) ||
      getPackingListIdFromStepper(steps, selectedStep) ||
      packingStep?.packing_list_id ||
      (packingStep as any)?.packingListId ||
      packingStep?.redirect_id ||
      (packingStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      fromStepper !== canonicalCommercialInvoiceId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedPackingListId(packingListData) ||
      extractLinkedPackingListId(initialPackingListData) ||
      extractLinkedPackingListId(commercialInvoiceData) ||
      extractLinkedPackingListId(customInvoiceData) ||
      extractLinkedPackingListId(billOfLadingData) ||
      extractLinkedPackingListId(shipmentInstructionData) ||
      extractLinkedPackingListId(proformaData) ||
      extractLinkedPackingListId(contractData) ||
      extractLinkedPackingListId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      linkedCandidate !== canonicalCommercialInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isPackingList &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      cleanDraftId !== canonicalCommercialInvoiceId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    packingListData,
    initialPackingListData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    commercialInvoiceData,
    customInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isPackingList,
    draftId,
  ]);

  // Canonical Phyto Certificate ID
  const canonicalPhytoCertificateId = useMemo(() => {
    const hasPhytoMarkers = (d: any) =>
      Boolean(
        d?.phyto_certificate_number ||
        d?.phyto_certificate_no ||
        d?.phyto_number ||
        d?.phyto_certificate ||
        d?.phytoCertificate ||
        d?.phyto_certificate_id ||
        d?._is_phyto_certificate_loaded
      );

    const directPhytoId = sanitizeDocId(
      (hasPhytoMarkers(phytoCertificateData) ? phytoCertificateData?.id || phytoCertificateData?._id : '') ||
      phytoCertificateData?.phyto_certificate_id ||
      (hasPhytoMarkers(initialPhytoCertificateData) ? initialPhytoCertificateData?.id || initialPhytoCertificateData?._id : '') ||
      initialPhytoCertificateData?.phyto_certificate_id
    );
    if (
      directPhytoId &&
      directPhytoId !== effectiveConfirmationId &&
      directPhytoId !== canonicalContractId &&
      directPhytoId !== canonicalProformaId &&
      directPhytoId !== canonicalShipmentInstructionId &&
      directPhytoId !== canonicalBillOfLadingId &&
      directPhytoId !== canonicalCustomInvoiceId &&
      directPhytoId !== canonicalCommercialInvoiceId &&
      directPhytoId !== canonicalPackingListId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(directPhytoId)
    ) {
      return directPhytoId;
    }

    const phytoStep = getPhytoCertificateStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(phytoStep) ||
      getPhytoCertificateIdFromStepper(steps, selectedStep) ||
      phytoStep?.phyto_certificate_id ||
      (phytoStep as any)?.phytoCertificateId ||
      phytoStep?.redirect_id ||
      (phytoStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      fromStepper !== canonicalCommercialInvoiceId &&
      fromStepper !== canonicalPackingListId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedPhytoCertificateId(phytoCertificateData) ||
      extractLinkedPhytoCertificateId(initialPhytoCertificateData) ||
      extractLinkedPhytoCertificateId(packingListData) ||
      extractLinkedPhytoCertificateId(commercialInvoiceData) ||
      extractLinkedPhytoCertificateId(customInvoiceData) ||
      extractLinkedPhytoCertificateId(billOfLadingData) ||
      extractLinkedPhytoCertificateId(shipmentInstructionData) ||
      extractLinkedPhytoCertificateId(proformaData) ||
      extractLinkedPhytoCertificateId(contractData) ||
      extractLinkedPhytoCertificateId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      linkedCandidate !== canonicalCommercialInvoiceId &&
      linkedCandidate !== canonicalPackingListId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isPhytoCertificate &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      cleanDraftId !== canonicalCommercialInvoiceId &&
      cleanDraftId !== canonicalPackingListId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    phytoCertificateData,
    initialPhytoCertificateData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    canonicalPackingListId,
    packingListData,
    commercialInvoiceData,
    customInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isPhytoCertificate,
    draftId,
  ]);

  // Canonical Fumigation Certificate ID
  const canonicalFumigationCertificateId = useMemo(() => {
    const hasFumigationMarkers = (d: any) =>
      Boolean(
        d?.fumigation_certificate_number ||
        d?.fumigation_certificate_no ||
        d?.fumigation_number ||
        d?.fumigation_certificate ||
        d?.fumigationCertificate ||
        d?.fumigation_certificate_id ||
        d?._is_fumigation_certificate_loaded
      );

    const directFumigationId = sanitizeDocId(
      (hasFumigationMarkers(fumigationCertificateData) ? fumigationCertificateData?.id || fumigationCertificateData?._id : '') ||
      fumigationCertificateData?.fumigation_certificate_id ||
      (hasFumigationMarkers(initialFumigationCertificateData) ? initialFumigationCertificateData?.id || initialFumigationCertificateData?._id : '') ||
      initialFumigationCertificateData?.fumigation_certificate_id
    );
    if (
      directFumigationId &&
      directFumigationId !== effectiveConfirmationId &&
      directFumigationId !== canonicalContractId &&
      directFumigationId !== canonicalProformaId &&
      directFumigationId !== canonicalShipmentInstructionId &&
      directFumigationId !== canonicalBillOfLadingId &&
      directFumigationId !== canonicalCustomInvoiceId &&
      directFumigationId !== canonicalCommercialInvoiceId &&
      directFumigationId !== canonicalPackingListId &&
      directFumigationId !== canonicalPhytoCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(directFumigationId)
    ) {
      return directFumigationId;
    }

    const fumigationStep = getFumigationCertificateStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(fumigationStep) ||
      getFumigationCertificateIdFromStepper(steps, selectedStep) ||
      fumigationStep?.fumigation_certificate_id ||
      (fumigationStep as any)?.fumigationCertificateId ||
      fumigationStep?.redirect_id ||
      (fumigationStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      fromStepper !== canonicalCommercialInvoiceId &&
      fromStepper !== canonicalPackingListId &&
      fromStepper !== canonicalPhytoCertificateId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedFumigationCertificateId(fumigationCertificateData) ||
      extractLinkedFumigationCertificateId(initialFumigationCertificateData) ||
      extractLinkedFumigationCertificateId(phytoCertificateData) ||
      extractLinkedFumigationCertificateId(packingListData) ||
      extractLinkedFumigationCertificateId(commercialInvoiceData) ||
      extractLinkedFumigationCertificateId(customInvoiceData) ||
      extractLinkedFumigationCertificateId(billOfLadingData) ||
      extractLinkedFumigationCertificateId(shipmentInstructionData) ||
      extractLinkedFumigationCertificateId(proformaData) ||
      extractLinkedFumigationCertificateId(contractData) ||
      extractLinkedFumigationCertificateId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      linkedCandidate !== canonicalCommercialInvoiceId &&
      linkedCandidate !== canonicalPackingListId &&
      linkedCandidate !== canonicalPhytoCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isFumigationCertificate &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      cleanDraftId !== canonicalCommercialInvoiceId &&
      cleanDraftId !== canonicalPackingListId &&
      cleanDraftId !== canonicalPhytoCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    fumigationCertificateData,
    initialFumigationCertificateData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    canonicalPackingListId,
    canonicalPhytoCertificateId,
    phytoCertificateData,
    packingListData,
    commercialInvoiceData,
    customInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isFumigationCertificate,
    draftId,
  ]);

  // Canonical Certificate Of Origin ID
  const canonicalCertificateOfOriginId = useMemo(() => {
    const hasOriginMarkers = (d: any) =>
      Boolean(
        d?.certificate_of_origin_number ||
        d?.certificate_of_origin_no ||
        d?.origin_number ||
        d?.certificate_of_origin ||
        d?.certificateOfOrigin ||
        d?.certificate_of_origin_id ||
        d?._is_certificate_of_origin_loaded
      );

    const directOriginId = sanitizeDocId(
      (hasOriginMarkers(certificateOfOriginData) ? certificateOfOriginData?.id || certificateOfOriginData?._id : '') ||
      certificateOfOriginData?.certificate_of_origin_id ||
      (hasOriginMarkers(initialCertificateOfOriginData) ? initialCertificateOfOriginData?.id || initialCertificateOfOriginData?._id : '') ||
      initialCertificateOfOriginData?.certificate_of_origin_id
    );
    if (
      directOriginId &&
      directOriginId !== effectiveConfirmationId &&
      directOriginId !== canonicalContractId &&
      directOriginId !== canonicalProformaId &&
      directOriginId !== canonicalShipmentInstructionId &&
      directOriginId !== canonicalBillOfLadingId &&
      directOriginId !== canonicalCustomInvoiceId &&
      directOriginId !== canonicalCommercialInvoiceId &&
      directOriginId !== canonicalPackingListId &&
      directOriginId !== canonicalPhytoCertificateId &&
      directOriginId !== canonicalFumigationCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+)$/i.test(directOriginId)
    ) {
      return directOriginId;
    }

    const originStep = getCertificateOfOriginStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(originStep) ||
      getCertificateOfOriginIdFromStepper(steps, selectedStep) ||
      originStep?.certificate_of_origin_id ||
      (originStep as any)?.certificateOfOriginId ||
      originStep?.redirect_id ||
      (originStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      fromStepper !== canonicalCommercialInvoiceId &&
      fromStepper !== canonicalPackingListId &&
      fromStepper !== canonicalPhytoCertificateId &&
      fromStepper !== canonicalFumigationCertificateId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedCertificateOfOriginId(certificateOfOriginData) ||
      extractLinkedCertificateOfOriginId(initialCertificateOfOriginData) ||
      extractLinkedCertificateOfOriginId(fumigationCertificateData) ||
      extractLinkedCertificateOfOriginId(phytoCertificateData) ||
      extractLinkedCertificateOfOriginId(packingListData) ||
      extractLinkedCertificateOfOriginId(commercialInvoiceData) ||
      extractLinkedCertificateOfOriginId(customInvoiceData) ||
      extractLinkedCertificateOfOriginId(billOfLadingData) ||
      extractLinkedCertificateOfOriginId(shipmentInstructionData) ||
      extractLinkedCertificateOfOriginId(proformaData) ||
      extractLinkedCertificateOfOriginId(contractData) ||
      extractLinkedCertificateOfOriginId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      linkedCandidate !== canonicalCommercialInvoiceId &&
      linkedCandidate !== canonicalPackingListId &&
      linkedCandidate !== canonicalPhytoCertificateId &&
      linkedCandidate !== canonicalFumigationCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isCertificateOfOrigin &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      cleanDraftId !== canonicalCommercialInvoiceId &&
      cleanDraftId !== canonicalPackingListId &&
      cleanDraftId !== canonicalPhytoCertificateId &&
      cleanDraftId !== canonicalFumigationCertificateId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    certificateOfOriginData,
    initialCertificateOfOriginData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    canonicalPackingListId,
    canonicalPhytoCertificateId,
    canonicalFumigationCertificateId,
    fumigationCertificateData,
    phytoCertificateData,
    packingListData,
    commercialInvoiceData,
    customInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isCertificateOfOrigin,
    draftId,
  ]);

  const canonicalWqCertificateId = useMemo(() => {
    const hasWqMarkers = (d: any) =>
      Boolean(
        d?.wq_certificate_number ||
        d?.wq_certificate_no ||
        d?.wq_number ||
        d?.wq_certificate ||
        d?.wqCertificate ||
        d?.wq_certificate_id ||
        d?._is_wq_certificate_loaded
      );

    const directWqId = sanitizeDocId(
      (hasWqMarkers(wqCertificateData) ? wqCertificateData?.id || wqCertificateData?._id : '') ||
      wqCertificateData?.wq_certificate_id ||
      (hasWqMarkers(initialWqCertificateData) ? initialWqCertificateData?.id || initialWqCertificateData?._id : '') ||
      initialWqCertificateData?.wq_certificate_id
    );
    if (
      directWqId &&
      directWqId !== effectiveConfirmationId &&
      directWqId !== canonicalContractId &&
      directWqId !== canonicalProformaId &&
      directWqId !== canonicalShipmentInstructionId &&
      directWqId !== canonicalBillOfLadingId &&
      directWqId !== canonicalCustomInvoiceId &&
      directWqId !== canonicalCommercialInvoiceId &&
      directWqId !== canonicalPackingListId &&
      directWqId !== canonicalPhytoCertificateId &&
      directWqId !== canonicalFumigationCertificateId &&
      directWqId !== canonicalCertificateOfOriginId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+)$/i.test(directWqId)
    ) {
      return directWqId;
    }

    const wqStep = getWqCertificateStep(steps, selectedStep);
    const fromStepper = sanitizeDocId(
      getStepSelfId(wqStep) ||
      getWqCertificateIdFromStepper(steps, selectedStep) ||
      wqStep?.wq_certificate_id ||
      (wqStep as any)?.wqCertificateId ||
      wqStep?.redirect_id ||
      (wqStep as any)?.redirectId
    );
    if (
      fromStepper &&
      fromStepper !== effectiveConfirmationId &&
      fromStepper !== canonicalContractId &&
      fromStepper !== canonicalProformaId &&
      fromStepper !== canonicalShipmentInstructionId &&
      fromStepper !== canonicalBillOfLadingId &&
      fromStepper !== canonicalCustomInvoiceId &&
      fromStepper !== canonicalCommercialInvoiceId &&
      fromStepper !== canonicalPackingListId &&
      fromStepper !== canonicalPhytoCertificateId &&
      fromStepper !== canonicalFumigationCertificateId &&
      fromStepper !== canonicalCertificateOfOriginId &&
      !(/^\d+$/.test(fromStepper) && Number(fromStepper) <= 20) &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+)$/i.test(fromStepper)
    ) {
      return fromStepper;
    }

    const linkedCandidate = sanitizeDocId(
      extractLinkedWqCertificateId(wqCertificateData) ||
      extractLinkedWqCertificateId(initialWqCertificateData) ||
      extractLinkedWqCertificateId(certificateOfOriginData) ||
      extractLinkedWqCertificateId(fumigationCertificateData) ||
      extractLinkedWqCertificateId(phytoCertificateData) ||
      extractLinkedWqCertificateId(packingListData) ||
      extractLinkedWqCertificateId(commercialInvoiceData) ||
      extractLinkedWqCertificateId(customInvoiceData) ||
      extractLinkedWqCertificateId(billOfLadingData) ||
      extractLinkedWqCertificateId(shipmentInstructionData) ||
      extractLinkedWqCertificateId(proformaData) ||
      extractLinkedWqCertificateId(contractData) ||
      extractLinkedWqCertificateId(confirmationData)
    );
    if (
      linkedCandidate &&
      linkedCandidate !== effectiveConfirmationId &&
      linkedCandidate !== canonicalContractId &&
      linkedCandidate !== canonicalProformaId &&
      linkedCandidate !== canonicalShipmentInstructionId &&
      linkedCandidate !== canonicalBillOfLadingId &&
      linkedCandidate !== canonicalCustomInvoiceId &&
      linkedCandidate !== canonicalCommercialInvoiceId &&
      linkedCandidate !== canonicalPackingListId &&
      linkedCandidate !== canonicalPhytoCertificateId &&
      linkedCandidate !== canonicalFumigationCertificateId &&
      linkedCandidate !== canonicalCertificateOfOriginId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+)$/i.test(linkedCandidate)
    ) {
      return linkedCandidate;
    }

    const cleanDraftId = sanitizeDocId(draftId);
    if (
      isWqCertificate &&
      cleanDraftId &&
      cleanDraftId !== effectiveConfirmationId &&
      cleanDraftId !== canonicalContractId &&
      cleanDraftId !== canonicalProformaId &&
      cleanDraftId !== canonicalShipmentInstructionId &&
      cleanDraftId !== canonicalBillOfLadingId &&
      cleanDraftId !== canonicalCustomInvoiceId &&
      cleanDraftId !== canonicalCommercialInvoiceId &&
      cleanDraftId !== canonicalPackingListId &&
      cleanDraftId !== canonicalPhytoCertificateId &&
      cleanDraftId !== canonicalFumigationCertificateId &&
      cleanDraftId !== canonicalCertificateOfOriginId &&
      !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|lading|bill-of-lading|bl|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+)$/i.test(cleanDraftId)
    ) {
      return cleanDraftId;
    }

    return '';
  }, [
    wqCertificateData,
    initialWqCertificateData,
    steps,
    selectedStep,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    canonicalPackingListId,
    canonicalPhytoCertificateId,
    canonicalFumigationCertificateId,
    canonicalCertificateOfOriginId,
    certificateOfOriginData,
    fumigationCertificateData,
    phytoCertificateData,
    packingListData,
    commercialInvoiceData,
    customInvoiceData,
    billOfLadingData,
    shipmentInstructionData,
    proformaData,
    contractData,
    confirmationData,
    isWqCertificate,
    draftId,
  ]);

  // Buyer Instruction ID for Shipment Instruction (passed to consignee and notify party APIs).
  // Strictly prioritizes buyer_instruction_id from the SI response, falling back only to this trade's Importer.
  const buyerInstructionIdForShipment = useMemo(() => {
    const candidates = [
      // 1. Primary: SI response buyer_instruction_id
      shipmentInstructionData?.buyer_instruction_id,
      shipmentInstructionData?.buyerInstructionId,
      shipmentInstructionData?.shipment_instruction?.buyer_instruction_id,
      shipmentInstructionData?.shipment_instruction?.buyerInstructionId,
      shipmentInstructionData?.data?.buyer_instruction_id,
      shipmentInstructionData?.buyer?.buyer_instruction_id,
      typeof shipmentInstructionData?.buyer_instruction === 'object' && shipmentInstructionData?.buyer_instruction !== null
        ? shipmentInstructionData.buyer_instruction.id || shipmentInstructionData.buyer_instruction._id || shipmentInstructionData.buyer_instruction.buyer_instruction_id
        : '',
      initialShipmentInstructionData?.buyer_instruction_id,
      initialShipmentInstructionData?.buyerInstructionId,
      initialShipmentInstructionData?.shipment_instruction?.buyer_instruction_id,
      initialShipmentInstructionData?.data?.buyer_instruction_id,
      initialShipmentInstructionData?.buyer?.buyer_instruction_id,
      // 2. Fallback: Trade's own Importer buyer_instruction_id from upstream documents
      proformaData?.buyer_instruction_id,
      proformaData?.buyerInstructionId,
      initialProformaData?.buyer_instruction_id,
      contractData?.buyer_instruction_id,
      contractData?.buyerInstructionId,
      initialContractData?.buyer_instruction_id,
      confirmationData?.buyer_instruction_id,
      confirmationData?.buyerInstructionId,
      initialData?.buyer_instruction_id,
      // 3. Last resort: buyer_id on SI or upstream trade documents
      shipmentInstructionData?.buyer_id,
      shipmentInstructionData?.buyerId,
      shipmentInstructionData?.buyer?.id,
      shipmentInstructionData?.buyer?._id,
      initialShipmentInstructionData?.buyer_id,
      initialShipmentInstructionData?.buyerId,
      proformaData?.buyer_id,
      contractData?.buyer_id,
      confirmationData?.buyer_id,
      initialData?.buyer_id,
    ];
    for (const c of candidates) {
      const clean = sanitizeDocId(c);
      if (clean) return clean;
    }
    return '';
  }, [
    shipmentInstructionData,
    initialShipmentInstructionData,
    proformaData,
    initialProformaData,
    contractData,
    initialContractData,
    confirmationData,
    initialData,
  ]);

  // Resolved Confirmation Number:
  // "Jab tak confirmation save as draft nahi hota tab tak kucch nahi aayega save as draft karoge to Confirmation ki api response me confirmation_number me null ki jagah value mile to usko stepper ke uper me confirmation number dikhana hai"
  const resolvedConfirmationNumber = useMemo(() => {
    return cleanDocNumber(
      confirmationData?.confirmation_number ||
      confirmationData?.confirmationNumber ||
      confirmationData?.confirmation?.confirmation_number ||
      initialData?.confirmation_number ||
      initialData?.confirmationNumber ||
      initialData?.confirmation?.confirmation_number ||
      contractData?.confirmation_number ||
      contractData?.confirmationNumber ||
      contractData?.confirmation?.confirmation_number ||
      initialContractData?.confirmation_number ||
      initialContractData?.confirmationNumber ||
      initialContractData?.confirmation?.confirmation_number ||
      steps.find((s) => isConfirmationStep(s))?.confirmation_number
    );
  }, [confirmationData, initialData, contractData, initialContractData, steps]);

  // Resolved Contract Number:
  // "and if contract vale hai to usme jab tak contract_number contract ke response me null aaye to tab tak confirmation number and contract number dikhe to tab se vaha contract number dikhana hai"
  const resolvedContractNumber = useMemo(() => {
    if (pinnedWorkflowContractNumber && !isPureDbId(pinnedWorkflowContractNumber) && !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)) {
      return pinnedWorkflowContractNumber;
    }
    const candidates = [
      extractDocContractNumber(contractData),
      extractDocContractNumber(initialContractData),
      cleanDocNumber(contractData?.contract_number),
      cleanDocNumber(contractData?.contractNumber),
      cleanDocNumber(contractData?.contract_no),
      cleanDocNumber(contractData?.contract?.contract_number),
      cleanDocNumber(contractData?.contract?.contract_no),
      cleanDocNumber(initialContractData?.contract_number),
      cleanDocNumber(initialContractData?.contractNumber),
      cleanDocNumber(initialContractData?.contract_no),
      cleanDocNumber(initialContractData?.contract?.contract_number),
      cleanDocNumber(initialContractData?.contract?.contract_no),
      cleanDocNumber(steps.find((s) => isContractStep(s))?.contract_number),
    ];
    for (const c of candidates) {
      if (c && !isPureDbId(c) && !isLikelyInvoiceNumber(c)) {
        return c;
      }
    }
    return null;
  }, [contractData, initialContractData, steps, pinnedWorkflowContractNumber]);

  // Check if Shipment Instruction is completed:
  // "if SI complete ho gya hai to si ki id use karke Stepper karna hai"
  const isShipmentInstructionComplete = useMemo(() => {
    const shipmentStep = steps.find((s) => isShipmentInstructionStep(s));
    if (shipmentStep) {
      const norm = normalizeStepStatus(
        shipmentStep.status || (shipmentStep as any).document_status || (shipmentStep as any).step_status,
        shipmentStep
      );
      if (norm === 'completed') return true;
    }
    const normData = normalizeStepStatus(
      shipmentInstructionData?.status ||
      shipmentInstructionData?.shipment_status ||
      shipmentInstructionData?.document_status ||
      shipmentInstructionData?.step_status,
      shipmentInstructionData
    );
    if (normData === 'completed') return true;
    const normInit = normalizeStepStatus(
      initialShipmentInstructionData?.status ||
      initialShipmentInstructionData?.shipment_status ||
      initialShipmentInstructionData?.document_status ||
      initialShipmentInstructionData?.step_status,
      initialShipmentInstructionData
    );
    if (normInit === 'completed') return true;
    return false;
  }, [steps, shipmentInstructionData, initialShipmentInstructionData]);

  // The concrete Shipment Instruction ID:
  const effectiveShipmentInstructionId = useMemo(() => {
    const step = steps.find((s) => isShipmentInstructionStep(s));
    const candStep = sanitizeDocId(
      extractStepRedirectId(step) ||
      getStepSelfId(step) ||
      step?.shipment_instruction_id ||
      (step as any)?.shipmentInstructionId ||
      step?.shipment_id ||
      (step as any)?.shipmentId ||
      step?.redirect_id ||
      (step as any)?.redirectId
    );
    if (candStep && !isPureDbId(candStep)) return candStep;

    const candData = sanitizeDocId(
      shipmentInstructionData?.shipment_instruction_id ||
      shipmentInstructionData?.id ||
      shipmentInstructionData?._id ||
      shipmentInstructionData?.shipment_id ||
      initialShipmentInstructionData?.shipment_instruction_id ||
      initialShipmentInstructionData?.id ||
      initialShipmentInstructionData?._id ||
      initialShipmentInstructionData?.shipment_id
    );
    if (candData && !isPureDbId(candData)) return candData;

    if (canonicalShipmentInstructionId && !isPureDbId(canonicalShipmentInstructionId)) {
      return canonicalShipmentInstructionId;
    }

    if (isInitialDocWorkflow && initialId && !isPureDbId(initialId)) {
      return initialId;
    }

    return '';
  }, [
    steps,
    shipmentInstructionData,
    initialShipmentInstructionData,
    canonicalShipmentInstructionId,
    isInitialDocWorkflow,
    initialId,
  ]);

  // Keep pinned anchor synchronized if SI completes or real doc ID becomes available
  useEffect(() => {
    if (isInitialDocWorkflow) {
      const liveDocId = sanitizeDocId(
        effectiveShipmentInstructionId ||
        canonicalShipmentInstructionId ||
        initialId ||
        shipmentInstructionData?.id ||
        shipmentInstructionData?._id ||
        shipmentInstructionData?.shipment_instruction_id
      );
      if (liveDocId && !isPureDbId(liveDocId)) {
        if (pinnedWorkflowAnchorId !== liveDocId) {
          setPinnedWorkflowAnchorId(liveDocId);
        }
        if (pinnedWorkflowAnchorType !== 'document') {
          setPinnedWorkflowAnchorType('document');
        }
      }
    } else if (isShipmentInstructionComplete && effectiveShipmentInstructionId) {
      // "if SI complete ho gya hai to si ki id use karke Stepper karna hai and har bar usme jo form hai us form pe id change nahi karni hai stepper me just vo har form move karne par refresh karavani hai properly"
      if (pinnedWorkflowAnchorId !== effectiveShipmentInstructionId) {
        setPinnedWorkflowAnchorId(effectiveShipmentInstructionId);
      }
      if (pinnedWorkflowAnchorType !== 'document') {
        setPinnedWorkflowAnchorType('document');
      }
    }
  }, [
    isInitialDocWorkflow,
    effectiveShipmentInstructionId,
    canonicalShipmentInstructionId,
    initialId,
    shipmentInstructionData,
    isShipmentInstructionComplete,
    pinnedWorkflowAnchorId,
    pinnedWorkflowAnchorType,
  ]);

  // Check if this workflow is for a specific partial shipment / document:
  const isDocumentWorkflow = useMemo(() => {
    if (pinnedWorkflowAnchorType === 'document' && pinnedWorkflowAnchorId) return true;
    if (isInitialDocWorkflow) return true;

    const stepParam = (initialStepParam || '').toLowerCase().trim();
    const isDocStepParam = [
      'shipment',
      'shipment_instruction',
      'shipment-instruction',
      'instruction',
      'document',
      'bill-of-lading',
      'bill_of_lading',
      'lading',
      'bl',
      'custom-invoice',
      'custom_invoice',
      'custom',
      'commercial-invoice',
      'commercial_invoice',
      'commercial',
      'packing-list',
      'packing_list',
      'packing',
      'phyto-certificate',
      'phyto_certificate',
      'phyto',
      'invoice',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
    ].includes(stepParam);

    return Boolean(
      (isShipmentInstructionComplete && effectiveShipmentInstructionId) ||
      isDocStepParam ||
      isShipmentInstruction ||
      isBillOfLading ||
      isCustomInvoice ||
      isCommercialInvoice ||
      isPackingList ||
      isPhytoCertificate ||
      (canonicalShipmentInstructionId && !canonicalContractId && !effectiveConfirmationId)
    );
  }, [
    pinnedWorkflowAnchorType,
    pinnedWorkflowAnchorId,
    isInitialDocWorkflow,
    initialStepParam,
    isShipmentInstructionComplete,
    effectiveShipmentInstructionId,
    isShipmentInstruction,
    isBillOfLading,
    isCustomInvoice,
    isCommercialInvoice,
    isPackingList,
    isPhytoCertificate,
    canonicalShipmentInstructionId,
    canonicalContractId,
    effectiveConfirmationId,
  ]);

  // Active document ID and type for stepper:
  // "if SI complete ho gya hai to si ki id use karke Stepper karna hai and har bar usme jo form hai us form pe vo nahi karna hai hume kya bolte hai id change nahi karni hai stepper me just vo har form move karne par refresh karavani hai properly and also SI ka form open hua to uske resposnse me contract_id mile vo dikhani hai and if contract vala status hai to vo to proper solve hi hai and contract ke step me move hone par stepper me id change nahi karvani hai vaha sirf refresh hi karvana hai"
  const workflowAnchorType = useMemo(() => {
    // 1. If pinned to a document workflow, strictly keep 'document'
    if (pinnedWorkflowAnchorType === 'document' && pinnedWorkflowAnchorId) {
      return 'document';
    }
    // 2. If SI is complete, strictly anchor stepper to 'document' (SI)
    if (isShipmentInstructionComplete && effectiveShipmentInstructionId) {
      return 'document';
    }
    // 3. If opened as a document workflow with an active SI ID
    if (isDocumentWorkflow && (effectiveShipmentInstructionId || initialId)) {
      return 'document';
    }
    // 4. If confirmation workflow, strictly keep 'confirmation'
    if (effectiveConfirmationId) {
      return 'confirmation';
    }
    // 5. If pinned to contract
    if (pinnedWorkflowAnchorType === 'contract') {
      return 'contract';
    }
    // 6. If contract workflow / contract status
    if (canonicalContractId || isContract) {
      return 'contract';
    }
    // 7. Default to confirmation
    return 'confirmation';
  }, [
    pinnedWorkflowAnchorType,
    pinnedWorkflowAnchorId,
    isShipmentInstructionComplete,
    effectiveShipmentInstructionId,
    isDocumentWorkflow,
    initialId,
    effectiveConfirmationId,
    canonicalContractId,
    isContract,
  ]);

  const workflowAnchorId = useMemo(() => {
    // 1. If pinned to a document workflow, strictly keep pinnedWorkflowAnchorId
    if (pinnedWorkflowAnchorType === 'document' && pinnedWorkflowAnchorId) {
      return pinnedWorkflowAnchorId;
    }
    // 2. If SI is complete, stepper strictly uses SI's ID
    if (isShipmentInstructionComplete && effectiveShipmentInstructionId) {
      return effectiveShipmentInstructionId;
    }
    // 3. If opened as a document workflow with an active SI ID
    if (isDocumentWorkflow && (effectiveShipmentInstructionId || initialId)) {
      return effectiveShipmentInstructionId || initialId;
    }
    // 4. If confirmation workflow, strictly anchor to confirmation ID!
    if (effectiveConfirmationId) {
      return effectiveConfirmationId;
    }
    // 5. If pinned to contract
    if (pinnedWorkflowAnchorType === 'contract' && pinnedWorkflowAnchorId) {
      return pinnedWorkflowAnchorId;
    }
    if (canonicalContractId) {
      return canonicalContractId;
    }
    if (isContract) {
      const cleanDraft = sanitizeDocId(draftId);
      return canonicalContractId || sanitizeDocId(initialId) || (cleanDraft && !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(cleanDraft) ? cleanDraft : '');
    }
    // 6. Confirmation / general fallback
    const cleanDraft = sanitizeDocId(draftId);
    return (
      pinnedWorkflowAnchorId ||
      effectiveConfirmationId ||
      canonicalContractId ||
      sanitizeDocId(initialId) ||
      (cleanDraft && !/^(contract|confirmation|new-confirmation|sales-contract|step-\d+)$/i.test(cleanDraft) ? cleanDraft : '') ||
      ''
    );
  }, [
    pinnedWorkflowAnchorType,
    pinnedWorkflowAnchorId,
    isShipmentInstructionComplete,
    effectiveShipmentInstructionId,
    isDocumentWorkflow,
    effectiveConfirmationId,
    canonicalContractId,
    isContract,
    initialId,
    draftId,
  ]);

  const activeStepperType = workflowAnchorType;
  const activeStepperId = workflowAnchorId;
  const rootWorkflowId = workflowAnchorId;

  useEffect(() => {
    if (initialSteps && initialSteps.length > 0) {
      setSteps(initialSteps);
    }
  }, [initialSteps]);

  useEffect(() => {
    if (initialId) {
      setDraftId(initialId);
    }
  }, [initialId]);

  useEffect(() => {
    if (steps.length > 0) {
      const visibleList = steps.filter(isVisibleWorkflowStep);
      const targetList = visibleList.length > 0 ? visibleList : steps;
      if (selectedStep) {
        const found = targetList.find((s) => isSameWorkflowStep(s, selectedStep));
        if (found) {
          const idx = targetList.indexOf(found);
          if (idx !== selectedStepIndex) setSelectedStepIndex(idx);
          // Only update selectedStep if actual properties have changed to avoid re-triggering effects on referential changes
          const hasChanged =
            selectedStep.status !== found.status ||
            selectedStep.document_status !== found.document_status ||
            selectedStep.step_status !== found.step_status ||
            selectedStep.redirect_id !== found.redirect_id ||
            (selectedStep as any).redirectId !== (found as any).redirectId ||
            selectedStep.is_locked !== found.is_locked ||
            selectedStep.locked !== found.locked ||
            selectedStep.is_hidden !== found.is_hidden ||
            selectedStep.id !== found.id ||
            (selectedStep as any)._id !== (found as any)._id;
          if (hasChanged) {
            setSelectedStep(found);
          }
          return;
        }
      }
      const active = targetList[selectedStepIndex] || targetList[0];
      setSelectedStep(active);
    }
  }, [steps, selectedStepIndex, selectedStep]);

  // Synchronize step status and redirect IDs in stepper based on loaded/completed document data
  useEffect(() => {
    setSteps((prevSteps) => {
      let changed = false;
      const updated = prevSteps.map((step) => {
        let newStep = { ...step };

        // Step 0: Confirmation
        if (isConfirmationStep(step)) {
          const confId = sanitizeDocId(
            confirmationData?.id ||
            confirmationData?._id ||
            confirmationData?.confirmation_id ||
            initialData?.id ||
            initialData?._id ||
            shipmentInstructionData?.confirmation?.id ||
            shipmentInstructionData?.confirmation?._id ||
            shipmentInstructionData?.confirmation?.confirmation_id ||
            initialShipmentInstructionData?.confirmation?.id ||
            initialShipmentInstructionData?.confirmation?._id
          );
          if (confId && (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))) {
            newStep.redirect_id = confId;
            newStep.redirectId = confId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            confirmationData?.status ||
            confirmationData?.document_status ||
            confirmationData?.confirmation_status ||
            initialData?.status ||
            initialData?.document_status ||
            initialData?.confirmation_status ||
            shipmentInstructionData?.confirmation?.status ||
            initialShipmentInstructionData?.confirmation?.status ||
            shipmentInstructionData?.confirmation_status ||
            initialShipmentInstructionData?.confirmation_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 1: Contract
        else if (isContractStep(step)) {
          const contractId = sanitizeDocId(
            contractData?.id ||
            contractData?._id ||
            contractData?.contract_id ||
            initialContractData?.id ||
            initialContractData?._id ||
            shipmentInstructionData?.contract?.id ||
            shipmentInstructionData?.contract?._id ||
            shipmentInstructionData?.contract?.contract_id ||
            initialShipmentInstructionData?.contract?.id ||
            initialShipmentInstructionData?.contract?._id
          );
          if (contractId && (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))) {
            newStep.redirect_id = contractId;
            newStep.redirectId = contractId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            contractData?.status ||
            contractData?.document_status ||
            contractData?.contract_status ||
            initialContractData?.status ||
            initialContractData?.document_status ||
            initialContractData?.contract_status ||
            shipmentInstructionData?.contract?.status ||
            initialShipmentInstructionData?.contract?.status ||
            shipmentInstructionData?.contract_status ||
            initialShipmentInstructionData?.contract_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 2: Proforma
        else if (isProformaStep(step)) {
          const proformaId = sanitizeDocId(
            proformaData?.id ||
            proformaData?._id ||
            proformaData?.proforma_id ||
            initialProformaData?.id ||
            initialProformaData?._id ||
            shipmentInstructionData?.proforma?.id ||
            shipmentInstructionData?.proforma?._id ||
            shipmentInstructionData?.proforma?.proforma_id ||
            initialShipmentInstructionData?.proforma?.id ||
            initialShipmentInstructionData?.proforma?._id
          );
          if (proformaId && (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))) {
            newStep.redirect_id = proformaId;
            newStep.redirectId = proformaId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            proformaData?.status ||
            proformaData?.document_status ||
            proformaData?.proforma_status ||
            initialProformaData?.status ||
            initialProformaData?.document_status ||
            initialProformaData?.proforma_status ||
            shipmentInstructionData?.proforma?.status ||
            initialShipmentInstructionData?.proforma?.status ||
            shipmentInstructionData?.proforma_status ||
            initialShipmentInstructionData?.proforma_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 3: Shipment Instruction
        else if (isShipmentInstructionStep(step)) {
          const shipmentId = sanitizeDocId(
            shipmentInstructionData?.id ||
            shipmentInstructionData?._id ||
            shipmentInstructionData?.shipment_instruction_id ||
            shipmentInstructionData?.shipment_id ||
            initialShipmentInstructionData?.id ||
            initialShipmentInstructionData?._id ||
            initialShipmentInstructionData?.shipment_instruction_id
          );
          if (shipmentId && (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))) {
            newStep.redirect_id = shipmentId;
            newStep.redirectId = shipmentId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            shipmentInstructionData?.status ||
            shipmentInstructionData?.document_status ||
            shipmentInstructionData?.shipment_instruction_status ||
            initialShipmentInstructionData?.status ||
            initialShipmentInstructionData?.document_status ||
            initialShipmentInstructionData?.shipment_instruction_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 4: Bill of Lading
        else if (isBillOfLadingStep(step)) {
          const ladingId = sanitizeDocId(
            billOfLadingData?.id ||
            billOfLadingData?._id ||
            billOfLadingData?.bill_of_lading_id ||
            billOfLadingData?.lading_id ||
            initialBillOfLadingData?.id ||
            initialBillOfLadingData?._id ||
            initialBillOfLadingData?.bill_of_lading_id ||
            initialBillOfLadingData?.lading_id
          );
          if (
            ladingId &&
            ladingId !== effectiveConfirmationId &&
            ladingId !== canonicalContractId &&
            ladingId !== canonicalProformaId &&
            ladingId !== canonicalShipmentInstructionId &&
            (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))
          ) {
            newStep.redirect_id = ladingId;
            newStep.redirectId = ladingId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            billOfLadingData?.status ||
            billOfLadingData?.document_status ||
            billOfLadingData?.bill_of_lading_status ||
            billOfLadingData?.lading_status ||
            initialBillOfLadingData?.status ||
            initialBillOfLadingData?.document_status ||
            initialBillOfLadingData?.bill_of_lading_status ||
            initialBillOfLadingData?.lading_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 5: Custom Invoice
        else if (isCustomInvoiceStep(step)) {
          const customId = sanitizeDocId(
            customInvoiceData?.id ||
            customInvoiceData?._id ||
            customInvoiceData?.custom_invoice_id ||
            initialCustomInvoiceData?.id ||
            initialCustomInvoiceData?._id ||
            initialCustomInvoiceData?.custom_invoice_id
          );
          if (
            customId &&
            customId !== effectiveConfirmationId &&
            customId !== canonicalContractId &&
            customId !== canonicalProformaId &&
            customId !== canonicalShipmentInstructionId &&
            customId !== canonicalBillOfLadingId &&
            (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))
          ) {
            newStep.redirect_id = customId;
            newStep.redirectId = customId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            customInvoiceData?.status ||
            customInvoiceData?.document_status ||
            customInvoiceData?.custom_invoice_status ||
            initialCustomInvoiceData?.status ||
            initialCustomInvoiceData?.document_status ||
            initialCustomInvoiceData?.custom_invoice_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 6: Commercial Invoice
        else if (isCommercialInvoiceStep(step)) {
          const commercialId = sanitizeDocId(
            commercialInvoiceData?.id ||
            commercialInvoiceData?._id ||
            commercialInvoiceData?.commercial_invoice_id ||
            initialCommercialInvoiceData?.id ||
            initialCommercialInvoiceData?._id ||
            initialCommercialInvoiceData?.commercial_invoice_id
          );
          if (
            commercialId &&
            commercialId !== effectiveConfirmationId &&
            commercialId !== canonicalContractId &&
            commercialId !== canonicalProformaId &&
            commercialId !== canonicalShipmentInstructionId &&
            commercialId !== canonicalBillOfLadingId &&
            commercialId !== canonicalCustomInvoiceId &&
            (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))
          ) {
            newStep.redirect_id = commercialId;
            newStep.redirectId = commercialId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            commercialInvoiceData?.status ||
            commercialInvoiceData?.document_status ||
            commercialInvoiceData?.commercial_invoice_status ||
            initialCommercialInvoiceData?.status ||
            initialCommercialInvoiceData?.document_status ||
            initialCommercialInvoiceData?.commercial_invoice_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 8: Packing List
        else if (isPackingListStep(step)) {
          const packingId = sanitizeDocId(
            packingListData?.id ||
            packingListData?._id ||
            packingListData?.packing_list_id ||
            initialPackingListData?.id ||
            initialPackingListData?._id ||
            initialPackingListData?.packing_list_id
          );
          if (
            packingId &&
            packingId !== effectiveConfirmationId &&
            packingId !== canonicalContractId &&
            packingId !== canonicalProformaId &&
            packingId !== canonicalShipmentInstructionId &&
            packingId !== canonicalBillOfLadingId &&
            packingId !== canonicalCustomInvoiceId &&
            packingId !== canonicalCommercialInvoiceId &&
            (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))
          ) {
            newStep.redirect_id = packingId;
            newStep.redirectId = packingId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            packingListData?.status ||
            packingListData?.document_status ||
            packingListData?.packing_list_status ||
            initialPackingListData?.status ||
            initialPackingListData?.document_status ||
            initialPackingListData?.packing_list_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        // Step 9: Phyto Certificate
        else if (isPhytoCertificateStep(step)) {
          const phytoId = sanitizeDocId(
            phytoCertificateData?.id ||
            phytoCertificateData?._id ||
            phytoCertificateData?.phyto_certificate_id ||
            phytoCertificateData?.phyto_id ||
            initialPhytoCertificateData?.id ||
            initialPhytoCertificateData?._id ||
            initialPhytoCertificateData?.phyto_certificate_id ||
            initialPhytoCertificateData?.phyto_id
          );
          if (
            phytoId &&
            phytoId !== effectiveConfirmationId &&
            phytoId !== canonicalContractId &&
            phytoId !== canonicalProformaId &&
            phytoId !== canonicalShipmentInstructionId &&
            phytoId !== canonicalBillOfLadingId &&
            phytoId !== canonicalCustomInvoiceId &&
            phytoId !== canonicalCommercialInvoiceId &&
            phytoId !== canonicalPackingListId &&
            (!step.redirect_id || step.redirect_id === 'new-confirmation' || step.redirect_id.startsWith('step-'))
          ) {
            newStep.redirect_id = phytoId;
            newStep.redirectId = phytoId;
            changed = true;
          }
          const isDone = isStatusCompleted(
            phytoCertificateData?.status ||
            phytoCertificateData?.document_status ||
            phytoCertificateData?.phyto_certificate_status ||
            initialPhytoCertificateData?.status ||
            initialPhytoCertificateData?.document_status ||
            initialPhytoCertificateData?.phyto_certificate_status
          );
          if (isDone && normalizeStepStatus(step.status) !== 'completed') {
            newStep.status = 'completed';
            changed = true;
          }
        }

        return newStep;
      });

      return changed ? updated : prevSteps;
    });
  }, [
    confirmationData,
    initialData,
    contractData,
    initialContractData,
    proformaData,
    initialProformaData,
    shipmentInstructionData,
    initialShipmentInstructionData,
    billOfLadingData,
    initialBillOfLadingData,
    customInvoiceData,
    initialCustomInvoiceData,
    commercialInvoiceData,
    initialCommercialInvoiceData,
    packingListData,
    initialPackingListData,
    phytoCertificateData,
    initialPhytoCertificateData,
    effectiveConfirmationId,
    canonicalContractId,
    canonicalProformaId,
    canonicalShipmentInstructionId,
    canonicalBillOfLadingId,
    canonicalCustomInvoiceId,
    canonicalCommercialInvoiceId,
    canonicalPackingListId,
    canonicalPhytoCertificateId,
  ]);

  // Active Step Self ID: strictly the current active step's own ID from redirect_id / stepper
  const activeStepSelfId = useMemo(() => {
    const fromSelected = getStepSelfId(selectedStep);
    if (fromSelected) return fromSelected;

    if (isConfirmation) {
      return (
        effectiveConfirmationId ||
        confirmationData?.id ||
        confirmationData?._id ||
        ''
      );
    }
    if (isContract) {
      return (
        canonicalContractId ||
        contractData?.id ||
        contractData?._id ||
        ''
      );
    }
    if (isProforma) {
      return (
        canonicalProformaId ||
        proformaData?.id ||
        proformaData?._id ||
        ''
      );
    }
    if (isShipmentInstruction) {
      return (
        canonicalShipmentInstructionId ||
        shipmentInstructionData?.id ||
        shipmentInstructionData?._id ||
        ''
      );
    }
    if (isBillOfLading) {
      return (
        canonicalBillOfLadingId ||
        billOfLadingData?.bill_of_lading_id ||
        billOfLadingData?.lading_id ||
        billOfLadingData?.id ||
        billOfLadingData?._id ||
        ''
      );
    }
    if (isCustomInvoice) {
      return (
        canonicalCustomInvoiceId ||
        customInvoiceData?.custom_invoice_id ||
        customInvoiceData?.id ||
        customInvoiceData?._id ||
        ''
      );
    }
    if (isCommercialInvoice) {
      return (
        canonicalCommercialInvoiceId ||
        commercialInvoiceData?.commercial_invoice_id ||
        commercialInvoiceData?.id ||
        commercialInvoiceData?._id ||
        ''
      );
    }
    if (isPackingList) {
      return (
        canonicalPackingListId ||
        packingListData?.packing_list_id ||
        packingListData?.id ||
        packingListData?._id ||
        ''
      );
    }
    if (isPhytoCertificate) {
      return (
        canonicalPhytoCertificateId ||
        phytoCertificateData?.phyto_certificate_id ||
        phytoCertificateData?.phyto_id ||
        phytoCertificateData?.id ||
        phytoCertificateData?._id ||
        ''
      );
    }
    return '';
  }, [
    selectedStep,
    isConfirmation,
    isContract,
    isProforma,
    isShipmentInstruction,
    isBillOfLading,
    isCustomInvoice,
    isCommercialInvoice,
    isPackingList,
    isPhytoCertificate,
    effectiveConfirmationId,
    confirmationData,
    canonicalContractId,
    contractData,
    canonicalProformaId,
    proformaData,
    canonicalShipmentInstructionId,
    shipmentInstructionData,
    canonicalBillOfLadingId,
    billOfLadingData,
    canonicalCustomInvoiceId,
    customInvoiceData,
    canonicalCommercialInvoiceId,
    commercialInvoiceData,
    canonicalPackingListId,
    packingListData,
    canonicalPhytoCertificateId,
    phytoCertificateData,
  ]);

  // Ensure the browser URL query parameter 'step' mirrors the current view
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    let shouldUpdate = false;

    const currentUrlStep = url.searchParams.get('step');
    const targetStep = isConfirmation
      ? 'confirmation'
      : isContract
      ? 'contract'
      : isProforma
      ? 'proforma'
      : isShipmentInstruction
      ? 'shipment'
      : isBillOfLading
      ? 'bill-of-lading'
      : getStepSlug(selectedStep, selectedStepIndex);

    if (targetStep && currentUrlStep !== targetStep) {
      url.searchParams.set('step', targetStep);
      shouldUpdate = true;
    }

    if (shouldUpdate) {
      window.history.replaceState(null, '', url.toString());
    }
  }, [
    isConfirmation,
    isContract,
    isProforma,
    isShipmentInstruction,
    isBillOfLading,
    selectedStep,
    selectedStepIndex,
  ]);

  const activeFetchSeqRef = useRef(0);

  const fetchLatestStepData = useCallback(
    async (
      targetStep: StepperDocumentItem,
      targetIndex: number,
      workflowId = workflowAnchorId,
      workflowType = workflowAnchorType
    ) => {
      const visit = ++activeFetchSeqRef.current;
      const slug = getStepSlug(targetStep, targetIndex);
      setStepLoadState('loading');

      const confirmationId = effectiveConfirmationId ||
        (workflowType === 'confirmation' ? workflowId : '');
      const documents = {
        confirmation: [confirmationId, getConfirmationAction, extractConfirmationData, setConfirmationData, setConfirmationVersion],
        contract: [canonicalContractId, getContractAction, extractContractData, setContractData, setContractVersion],
        proforma: [canonicalProformaId, getProformaAction, extractProformaData, setProformaData, setProformaVersion],
        shipment: [canonicalShipmentInstructionId, getShipmentInstructionAction, extractShipmentInstructionData, setShipmentInstructionData, setShipmentVersion],
        'bill-of-lading': [canonicalBillOfLadingId, getBillOfLadingAction, extractBillOfLadingData, setBillOfLadingData, setBillOfLadingVersion],
        'custom-invoice': [canonicalCustomInvoiceId, getCustomInvoiceAction, extractCustomInvoiceData, setCustomInvoiceData, setCustomInvoiceVersion],
        'commercial-invoice': [canonicalCommercialInvoiceId, getCommercialInvoiceAction, extractCommercialInvoiceData, setCommercialInvoiceData, setCommercialInvoiceVersion],
        'packing-list': [canonicalPackingListId, getPackingListAction, extractPackingListData, setPackingListData, setPackingListVersion],
        'phyto-certificate': [canonicalPhytoCertificateId, getPhytoCertificateAction, extractPhytoCertificateData, setPhytoCertificateData, setPhytoCertificateVersion],
        'fumigation-certificate': [canonicalFumigationCertificateId, getFumigationCertificateAction, extractFumigationCertificateData, setFumigationCertificateData, setFumigationCertificateVersion],
        'certificate-of-origin': [canonicalCertificateOfOriginId, getCertificateOfOriginAction, extractCertificateOfOriginData, setCertificateOfOriginData, setCertificateOfOriginVersion],
        'wq-certificate': [canonicalWqCertificateId, getWqCertificateAction, extractWqCertificateData, setWqCertificateData, setWqCertificateVersion],
      } as const;

      let loadState: 'ready' | 'error' = 'ready';
      try {
        if (!Object.hasOwn(documents, slug)) return;
        const [knownId, fetchDocument, extractData, setData, bumpVersion] =
          documents[slug as keyof typeof documents];

        let freshStep: StepperDocumentItem | undefined;
        if (!isInvalidPlaceholder(workflowId)) {
          const result = await getStepperListAction({ action: workflowType, step: workflowId, lang })
            .catch(() => null);
          if (activeFetchSeqRef.current !== visit) return;
          if (result?.success && isRealStepperList(result.data)) {
            const freshSteps = result.data;
            freshStep = freshSteps.find((step) => getStepSlug(step, -1) === slug);
            if (freshStep) setSteps((previous) => mergeStepperWithHidden(freshSteps, previous));
          }
        }

        // A redirect returned for this stage is also used by the legacy forms for
        // server-provided draft templates. The local step row can lag behind a save.
        const freshRedirectId = sanitizeDocId(extractStepRedirectId(freshStep));
        const freshId = isInvalidPlaceholder(freshRedirectId) ? '' : freshRedirectId;
        const localId = sanitizeDocId(extractStepRedirectId(targetStep));
        const isChildOfConfirmation = slug === 'contract' || slug === 'proforma';
        const cachedId = [localId, knownId].find((id) =>
          !isInvalidPlaceholder(id) &&
          (!isChildOfConfirmation || (id !== confirmationId && (slug !== 'proforma' || id !== canonicalContractId)))
        );
        const documentId = freshId || cachedId;
        const legacyId = isChildOfConfirmation || slug === 'shipment' || slug === 'commercial-invoice'
          ? confirmationId
          : ['certificate-of-origin', 'wq-certificate'].includes(slug)
            ? confirmationId || canonicalContractId || rootWorkflowId
            : '';
        const readId = documentId || legacyId;
        if (!readId || isInvalidPlaceholder(readId)) {
          bumpVersion((version) => version + 1);
          return;
        }

        let response = await fetchDocument(readId, lang);
        if (activeFetchSeqRef.current !== visit) return;
        let usedLegacyId = !documentId;
        if (!response?.success && !freshId && isChildOfConfirmation && legacyId && legacyId !== readId) {
          response = await fetchDocument(legacyId, lang);
          if (activeFetchSeqRef.current !== visit) return;
          usedLegacyId = true;
        }

        let data = response?.success ? extractData(response.data) : null;
        if (usedLegacyId && isChildOfConfirmation) {
          const complete = slug === 'contract' ? isCompleteContractData : isCompleteProformaData;
          if (!complete(data)) data = null;
        }
        // Some older detail responses contain a record ID and editable fields
        // without the document-specific markers expected by the normalizer.
        const raw = response?.data;
        if (!data && !usedLegacyId && documentId && response?.success && raw && !Array.isArray(raw) &&
          sanitizeDocId(raw.id || raw._id) === documentId && Object.keys(raw).length > 2) {
          data = raw;
        }
        if (!data) {
          loadState = documentId ? 'error' : 'ready';
          if (!documentId) bumpVersion((version) => version + 1);
          return;
        }

        if (freshStep && freshId) {
          setSelectedStep(mergeStepperWithHidden([freshStep], [targetStep])[0]);
        }
        if (slug === 'contract') data = { ...data, _is_contract_loaded: true };
        if (slug === 'proforma') data = { ...data, _is_proforma_loaded: true };
        setData(data);
        if (slug === 'shipment') {
          setContractData((previous: any) => previous || extractContractData(data.contract));
          setProformaData((previous: any) => previous || extractProformaData(data.proforma));
          setConfirmationData((previous: any) => previous || extractConfirmationData(data.confirmation));
        }
        // Initialize from the new response so omitted fields cannot keep values
        // from a previous visit to the same document.
        setFormRevisions((previous) => ({ ...previous, [slug]: visit }));
      } catch (error) {
        loadState = 'error';
        console.warn('[DocumentDraftWorkspace] Could not load document details:', error);
      } finally {
        if (activeFetchSeqRef.current === visit) setStepLoadState(loadState);
      }
    },
    [
      lang,
      workflowAnchorId,
      workflowAnchorType,
      effectiveConfirmationId,
      rootWorkflowId,
      canonicalContractId,
      canonicalProformaId,
      canonicalShipmentInstructionId,
      canonicalBillOfLadingId,
      canonicalCustomInvoiceId,
      canonicalCommercialInvoiceId,
      canonicalPackingListId,
      canonicalPhytoCertificateId,
      canonicalFumigationCertificateId,
      canonicalCertificateOfOriginId,
      canonicalWqCertificateId,
    ]
  );

  const retryStep = () => {
    void fetchLatestStepData(fallbackStep, selectedStepIndex);
  };

  // Handle step selection with URL shallow synchronization for proper linking
  // Deep link navigation: update URL query parameters without full page reload.
  // Stepper root ID remains constant; step slug indicates current view.
  const handleSelectStep = useCallback(
    (step: StepperDocumentItem, index?: number, options?: { skipEnabledCheck?: boolean; workflowId?: string; workflowType?: string }) => {
      let resolvedIndex = typeof index === 'number' ? index : -1;
      if (resolvedIndex < 0) {
        const visibleList = steps.filter(isVisibleWorkflowStep);
        resolvedIndex = visibleList.findIndex((s) => isSameWorkflowStep(s, step));
        if (resolvedIndex < 0) resolvedIndex = 0;
      }

      // Guard: If already on this exact step, avoid duplicate execution & visual flash
      if (
        selectedStep &&
        isSameWorkflowStep(selectedStep, step) &&
        resolvedIndex === selectedStepIndex
      ) {
        return;
      }

      // Guard: If step is locked/disabled according to workflow rules, strictly block selection
      if (!options?.skipEnabledCheck) {
        const stepEnabled = isStepEnabled(step, resolvedIndex, steps.filter(isVisibleWorkflowStep), selectedStepIndex, {
          isConfirmation,
          isContract,
          isDocumentWorkflow,
          confirmationId: effectiveConfirmationId,
          contractId: canonicalContractId,
          shipmentInstructionId: effectiveShipmentInstructionId,
        });
        if (!stepEnabled && resolvedIndex !== selectedStepIndex) {
          return;
        }
      }

      setSelectedStepIndex(resolvedIndex);
      setSelectedStep(step);
      setIsMobileStepperOpen(false);

      const slug = getStepSlug(step, resolvedIndex);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        // "har bar usme jo form hai us form pe vo nahi karna hai hume kya bolte hai id change nahi karni hai stepper me just vo har form move karne par refresh karavani hai properly"
        // "and contract ke step me move hone par stepper me id change nahi karvani hai vaha sirf refresh hi karvana hai to solve proper ho jayega"
        const targetStepDocId = options?.workflowId || workflowAnchorId || initialId || draftId;
        if (targetStepDocId && targetStepDocId !== 'new-confirmation') {
          url.searchParams.set('id', targetStepDocId);
        }
        url.searchParams.set('step', slug);
        window.history.replaceState(null, '', url.toString());
      }

      // Seamlessly reset scroll position to top of document on step transition
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        const draftCard = document.getElementById('draft-form-card');
        if (draftCard) draftCard.scrollTop = 0;
        const scrollContainers = document.querySelectorAll('.custom-scrollbar, .overflow-y-auto, main');
        scrollContainers.forEach((el) => {
          if (el instanceof HTMLElement) el.scrollTop = 0;
        });
      }

      void fetchLatestStepData(step, resolvedIndex, options?.workflowId, options?.workflowType);
    },
    [
      steps,
      selectedStep,
      selectedStepIndex,
      isConfirmation,
      isContract,
      isDocumentWorkflow,
      effectiveConfirmationId,
      canonicalContractId,
      effectiveShipmentInstructionId,
      workflowAnchorId,
      initialId,
      draftId,
      fetchLatestStepData,
    ]
  );

  const handleUpdateSteps = useCallback(
    (newSteps: StepperDocumentItem[]) => {
      if (!newSteps || newSteps.length === 0) return;
      const merged = mergeStepperWithHidden(newSteps, steps);
      const visibleSteps = merged.filter(isVisibleWorkflowStep);
      setSteps((prevSteps) => mergeStepperWithHidden(newSteps, prevSteps));

      if (visibleSteps.length > 0 && !visibleSteps.some((step) => isSameWorkflowStep(step, selectedStep))) {
        handleSelectStep(visibleSteps[0], 0);
      }
    },
    [steps, selectedStep, handleSelectStep]
  );

  const formPaneProps = (slug: string, active: boolean) => ({
    loading: active && stepLoadState === 'loading',
    onRetry: active && stepLoadState === 'error' ? retryStep : undefined,
    revision: formRevisions[slug],
  });

  const pageTitle = isContract || (!selectedStep && (initialStepParam === 'contract' || initialStepParam === '2'))
    ? dict?.smart_docs?.draft_contract_title || dict?.smart_docs?.draft_contract || 'Draft Contract'
    : isProforma || (!selectedStep && (initialStepParam === 'proforma' || initialStepParam === '3'))
    ? dict?.smart_docs?.draft_proforma_title || 'Draft Proforma Invoice'
    : isShipmentInstruction ||
      (!selectedStep &&
        (initialStepParam === 'shipment' ||
          initialStepParam === 'shipment_instruction' ||
          initialStepParam === 'shipment-instruction' ||
          initialStepParam === 'instruction' ||
          initialStepParam === 'document' ||
          initialStepParam === '4'))
    ? dict?.smart_docs?.draft_shipment_instruction_title || 'Draft Shipment Instruction'
    : isBillOfLading ||
      (!selectedStep &&
        (initialStepParam === 'bill-of-lading' ||
          initialStepParam === 'bill_of_lading' ||
          initialStepParam === 'lading' ||
          initialStepParam === 'bl' ||
          initialStepParam === '5'))
    ? dict?.smart_docs?.draft_bill_of_lading_title || 'Draft Bill of Lading'
    : isCustomInvoice ||
      (!selectedStep &&
        (initialStepParam === 'custom-invoice' ||
          initialStepParam === 'custom_invoice' ||
          initialStepParam === 'custom' ||
          initialStepParam === 'invoice' ||
          initialStepParam === '6'))
    ? dict?.smart_docs?.draft_custom_invoice_title || 'Draft Custom Invoice'
    : isCommercialInvoice ||
      (!selectedStep &&
        (initialStepParam === 'commercial-invoice' ||
          initialStepParam === 'commercial_invoice' ||
          initialStepParam === 'commercial' ||
          initialStepParam === '7'))
    ? dict?.smart_docs?.draft_commercial_invoice_title || 'Draft Commercial Invoice'
    : isPackingList ||
      (!selectedStep &&
        (initialStepParam === 'packing-list' ||
          initialStepParam === 'packing_list' ||
          initialStepParam === 'packing' ||
          initialStepParam === '8'))
    ? dict?.smart_docs?.draft_packing_list_title || 'Draft Packing List'
    : isPhytoCertificate ||
      (!selectedStep &&
        (initialStepParam === 'phyto-certificate' ||
          initialStepParam === 'phyto_certificate' ||
          initialStepParam === 'phyto' ||
          initialStepParam === 'phytosanitary' ||
          initialStepParam === '9'))
    ? dict?.smart_docs?.draft_phyto_certificate_title || 'Draft Phyto Certificate'
    : isFumigationCertificate ||
      (!selectedStep &&
        (initialStepParam === 'fumigation-certificate' ||
          initialStepParam === 'fumigation_certificate' ||
          initialStepParam === 'fumigation' ||
          initialStepParam === '10'))
    ? dict?.smart_docs?.draft_fumigation_certificate_title || 'Draft Fumigation Certificate'
    : isCertificateOfOrigin ||
      (!selectedStep &&
        (initialStepParam === 'certificate-of-origin' ||
          initialStepParam === 'certificate_of_origin' ||
          initialStepParam === 'origin' ||
          initialStepParam === '11'))
    ? dict?.smart_docs?.draft_certificate_of_origin_title || 'Draft Certificate of Origin'
    : isWqCertificate ||
      (!selectedStep &&
        (initialStepParam === 'wq-certificate' ||
          initialStepParam === 'wq_certificate' ||
          initialStepParam === 'wq' ||
          initialStepParam === '12'))
    ? dict?.smart_docs?.draft_wq_certificate_title || 'Draft W & Q Certificate'
    : isConfirmation || !selectedStep
    ? dict?.smart_docs?.draft_confirmation_title ||
      dict?.smart_docs?.draft_title ||
      dict?.smart_docs?.add_new_confirmation ||
      dict?.smart_docs?.add_confirmation ||
      'Draft Confirmation'
    : (() => {
        const rawName = safeString(
          selectedStep?.document_name ||
          selectedStep?.name ||
          selectedStep?.title ||
          selectedStep?.doc_name ||
          selectedStep?.step_name ||
          ''
        ).trim();
        if (!rawName) {
          return dict?.smart_docs?.draft_confirmation_title || dict?.smart_docs?.draft_title || 'Draft Confirmation';
        }
        if (/^draft\b/i.test(rawName)) {
          return rawName;
        }
        return `Draft ${rawName}`;
      })();

  // Prevent browser from restoring scroll position to bottom of form on normal refresh
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, []);

  // Synchronize document.title dynamically when switching steps
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${pageTitle} | Smart Docs | AgriGuru Online`;
    }
  }, [pageTitle]);

  useEffect(() => {
    if (initialContractData) {
      setContractData((prev: any) => {
        if (!prev || (prev.id && initialContractData.id && String(prev.id) !== String(initialContractData.id))) {
          return initialContractData;
        }
        return { ...initialContractData, ...prev };
      });
    }
  }, [initialContractData]);

  useEffect(() => {
    if (initialData) {
      setConfirmationData((prev: any) => {
        if (!prev || (prev.id && initialData.id && String(prev.id) !== String(initialData.id))) {
          return initialData;
        }
        return { ...initialData, ...prev };
      });
    }
  }, [initialData]);

  useEffect(() => {
    if (initialProformaData) {
      setProformaData((prev: any) => {
        if (!prev || (prev.id && initialProformaData.id && String(prev.id) !== String(initialProformaData.id))) {
          return initialProformaData;
        }
        return { ...initialProformaData, ...prev };
      });
    }
  }, [initialProformaData]);

  useEffect(() => {
    if (initialShipmentInstructionData) {
      setShipmentInstructionData((prev: any) => {
        if (!prev || (prev.id && initialShipmentInstructionData.id && String(prev.id) !== String(initialShipmentInstructionData.id))) {
          return initialShipmentInstructionData;
        }
        return { ...initialShipmentInstructionData, ...prev };
      });
    }
  }, [initialShipmentInstructionData]);

  useEffect(() => {
    if (initialBillOfLadingData) {
      setBillOfLadingData((prev: any) => {
        if (!prev || (prev.id && initialBillOfLadingData.id && String(prev.id) !== String(initialBillOfLadingData.id))) {
          return initialBillOfLadingData;
        }
        return { ...initialBillOfLadingData, ...prev };
      });
    }
  }, [initialBillOfLadingData]);

  useEffect(() => {
    if (initialCustomInvoiceData) {
      setCustomInvoiceData((prev: any) => {
        if (!prev || (prev.id && initialCustomInvoiceData.id && String(prev.id) !== String(initialCustomInvoiceData.id))) {
          return initialCustomInvoiceData;
        }
        const merged: Record<string, any> = { ...initialCustomInvoiceData };
        for (const [k, v] of Object.entries(prev)) {
          if (v !== undefined && v !== null && v !== '') {
            merged[k] = v;
          }
        }
        return merged;
      });
      setCustomInvoiceVersion((v) => v + 1);
    }
  }, [initialCustomInvoiceData]);

  useEffect(() => {
    if (initialCommercialInvoiceData) {
      setCommercialInvoiceData((prev: any) => {
        if (!prev || (prev.id && initialCommercialInvoiceData.id && String(prev.id) !== String(initialCommercialInvoiceData.id))) {
          return initialCommercialInvoiceData;
        }
        return { ...initialCommercialInvoiceData, ...prev };
      });
      setCommercialInvoiceVersion((v) => v + 1);
    }
  }, [initialCommercialInvoiceData]);

  useEffect(() => {
    if (initialPackingListData) {
      setPackingListData((prev: any) => {
        if (!prev || (prev.id && initialPackingListData.id && String(prev.id) !== String(initialPackingListData.id))) {
          return initialPackingListData;
        }
        return { ...initialPackingListData, ...prev };
      });
      setPackingListVersion((v) => v + 1);
    }
  }, [initialPackingListData]);

  useEffect(() => {
    if (initialWqCertificateData) {
      setWqCertificateData((prev: any) => {
        if (!prev || (prev.id && initialWqCertificateData.id && String(prev.id) !== String(initialWqCertificateData.id))) {
          return initialWqCertificateData;
        }
        return { ...initialWqCertificateData, ...prev };
      });
      setWqCertificateVersion((v) => v + 1);
    }
  }, [initialWqCertificateData]);

  const hasCheckedInitialStepRef = useRef(false);
  useEffect(() => {
    if (hasCheckedInitialStepRef.current || activeFetchSeqRef.current > 0 || !selectedStep) return;
    hasCheckedInitialStepRef.current = true;

    const hasInitialDetails =
      (isConfirmation && isCompleteConfirmationData(confirmationData)) ||
      (isContract && isCompleteContractData(contractData)) ||
      (isProforma && isCompleteProformaData(proformaData)) ||
      (isShipmentInstruction && isCompleteShipmentInstructionData(shipmentInstructionData)) ||
      (isBillOfLading && isCompleteBillOfLadingData(billOfLadingData)) ||
      (isCustomInvoice && isCompleteCustomInvoiceData(customInvoiceData)) ||
      (isCommercialInvoice && isCompleteCommercialInvoiceData(commercialInvoiceData)) ||
      (isPackingList && isCompletePackingListData(packingListData)) ||
      (isPhytoCertificate && isCompletePhytoCertificateData(phytoCertificateData)) ||
      (isFumigationCertificate && isCompleteFumigationCertificateData(fumigationCertificateData)) ||
      (isCertificateOfOrigin && isCompleteCertificateOfOriginData(certificateOfOriginData)) ||
      (isWqCertificate && isCompleteWqCertificateData(wqCertificateData));

    if (!hasInitialDetails && (workflowAnchorId || getStepSelfId(selectedStep))) {
      void fetchLatestStepData(selectedStep, selectedStepIndex);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStep, selectedStepIndex]);

  const activeDocName = safeString(
    selectedStep?.document_name ||
    selectedStep?.name ||
    selectedStep?.title ||
    selectedStep?.doc_name ||
    (isContract
      ? dict?.smart_docs?.contract_form?.sales_contract_title || 'Sales Contract'
      : isProforma
      ? 'Proforma Invoice'
      : isShipmentInstruction
      ? 'Shipment Instruction'
      : isBillOfLading
      ? 'Bill of Lading'
      : isCustomInvoice
      ? 'Custom Invoice'
      : isCommercialInvoice
      ? 'Commercial Invoice'
      : isPackingList
      ? 'Packing List'
      : isPhytoCertificate
      ? 'Phyto Certificate'
      : dict?.smart_docs?.draft_title || 'Trade Confirmation')
  );

  // Safe context inheritance for Shipment Instruction:
  // Inherits only trade reference attributes (parties, product, contract references)
  // NEVER copies document IDs, statuses, or step-specific fields (consignee, notify parties, marks, freight)
  // so an unsaved or fresh SI form is NEVER pre-filled with stale or corrupted data.
  const mergedShipmentInstructionData = useMemo(() => {
    // If a saved shipment instruction already exists, use it directly
    if (shipmentInstructionData || initialShipmentInstructionData) {
      return shipmentInstructionData || initialShipmentInstructionData;
    }

    const tradeSource =
      proformaData ||
      initialProformaData ||
      contractData ||
      initialContractData ||
      confirmationData ||
      initialData;
    if (!tradeSource || typeof tradeSource !== 'object') return null;

    return {
      seller_name: tradeSource.seller_name || tradeSource.seller?.name || tradeSource.seller_company_name,
      seller_details: tradeSource.seller_details || tradeSource.seller_instruction || tradeSource.seller?.address,
      shipper_name: tradeSource.seller_name || tradeSource.seller?.name || tradeSource.seller_company_name,
      shipper_details: tradeSource.seller_details || tradeSource.seller_instruction,
      buyer_instruction_id:
        buyerInstructionIdForShipment ||
        tradeSource.buyer_instruction_id ||
        tradeSource.buyerInstructionId ||
        tradeSource.buyer?.buyer_instruction_id ||
        tradeSource.buyer_id ||
        tradeSource.buyerId,
      buyer_name: tradeSource.buyer_name || tradeSource.buyer?.name || tradeSource.buyer_company_name,
      buyer_details: tradeSource.buyer_details || tradeSource.buyer_instruction,
      product_name: tradeSource.product_name || tradeSource.commodity || tradeSource.product?.name,
      product_id: tradeSource.product_id || tradeSource.product?.id,
      packing_type_title:
        tradeSource.packing_type_title ||
        tradeSource.packing_type?.title ||
        tradeSource.packing_type?.name,
      packing_description:
        tradeSource.packing_type_title ||
        tradeSource.packing_description ||
        tradeSource.packing_type ||
        tradeSource.packing,
      net_weight: tradeSource.net_weight ?? null,
      place_of_delivery: tradeSource.place_of_delivery,
      fcl_type: tradeSource.fcl_type || tradeSource.ship_by,
      fcl_quantity: tradeSource.fcl_quantity ?? tradeSource.fcl_qty,
      fcl_capacity: tradeSource.fcl_capacity,
      mt_quantity: tradeSource.mt_quantity || tradeSource.quantity_mt || tradeSource.quantity,
      rate_price: tradeSource.rate_price ?? tradeSource.price ?? tradeSource.rate,
      currency: tradeSource.currency || tradeSource.currency_code,
      currency_symbol: tradeSource.currency_symbol || tradeSource.currency?.symbol,
      port_of_loading: tradeSource.port_of_loading || tradeSource.loading_port,
      loading_port_name: tradeSource.loading_port_name,
      port_of_discharge: tradeSource.port_of_discharge || tradeSource.destination_port,
      destination_port_name: tradeSource.destination_port_name,
      shipping_term: tradeSource.shipping_term || tradeSource.incoterm || tradeSource.delivery_terms,
      contract_id: canonicalContractId || tradeSource.contract_id || (tradeSource.contract_number ? tradeSource.id : undefined),
      contract_number: tradeSource.contract_number || tradeSource.contract_no,
      confirmation_id: effectiveConfirmationId || tradeSource.confirmation_id,
    };
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    buyerInstructionIdForShipment,
    canonicalContractId,
    effectiveConfirmationId,
  ]);

  // Helper to ensure comment fields from prior documents are never merged into another document
  const isDocCommentKey = (key: string): boolean => {
    const k = key.toLowerCase();
    return (
      k.includes('comment') ||
      k === 'notes_title' ||
      k === 'notes_comment' ||
      k === 'remarks_title' ||
      k === 'remarks_comment' ||
      k === 'extra_title' ||
      k === 'extra_comment' ||
      k === 'notes'
    );
  };

  // Helper to ensure invoice numbers, dates, and bank account details from prior documents (e.g. Proforma)
  // are never automatically copied into downstream documents like Custom Invoice, Commercial Invoice, Packing List, etc.
  const isDocInvoiceOrBankKey = (key: string): boolean => {
    const k = key.toLowerCase();
    return (
      k === 'invoice_number' ||
      k === 'invoice_no' ||
      k === 'invoice_date' ||
      k === 'date' ||
      k.includes('proforma') ||
      k.includes('custom_invoice') ||
      k.includes('commercial_invoice') ||
      k.includes('packing_list') ||
      k.includes('phyto') ||
      k.includes('bank')
    );
  };

  // Comprehensive data merge for Custom Invoice so trade context is inherited
  const mergedCustomInvoiceData = useMemo(() => {
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        if (
          src !== customInvoiceData &&
          src !== initialCustomInvoiceData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    if (!customInvoiceData && !initialCustomInvoiceData) {
      delete merged.invoice_number;
      delete merged.invoice_no;
      delete merged.invoice_date;
      delete merged.bank_details_id;
      delete merged.bank_account_id;
      delete merged.bank_id;
      delete merged.selectedBankId;
      delete merged.bank_details;
      delete merged.bank_account_details;
      delete merged.bank;
      delete merged.bank_account;
    }
    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
  ]);

  // Comprehensive data merge for Commercial Invoice so trade, consignee, and notify party context is inherited
  const mergedCommercialInvoiceData = useMemo(() => {
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
      initialCommercialInvoiceData,
      commercialInvoiceData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        if (
          src !== commercialInvoiceData &&
          src !== initialCommercialInvoiceData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            key === 'invoice_number' ||
            key === 'invoice_no' ||
            key === 'invoice_date' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    if (!commercialInvoiceData && !initialCommercialInvoiceData) {
      delete merged.invoice_number;
      delete merged.invoice_no;
      delete merged.invoice_date;
      delete merged.bank_details_id;
      delete merged.bank_account_id;
      delete merged.bank_id;
      delete merged.selectedBankId;
      delete merged.bank_details;
      delete merged.bank_account_details;
      delete merged.bank;
      delete merged.bank_account;
    }
    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
    initialCommercialInvoiceData,
    commercialInvoiceData,
  ]);

  // Comprehensive data merge for Packing List so trade, consignee, containers, and notify party context is inherited.
  // CRITICAL: Commercial invoice data is NEVER merged into packing list! Packing list data must strictly come from packing list API.
  const mergedPackingListData = useMemo(() => {
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
      initialPackingListData,
      packingListData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        // Never allow commercial invoice properties into packing list
        if (key.includes('commercial')) continue;
        if (
          src !== packingListData &&
          src !== initialPackingListData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            key === 'packing_list_number' ||
            key === 'packing_list_no' ||
            key === 'packing_list_date' ||
            key === 'invoice_number' ||
            key === 'invoice_no' ||
            key === 'invoice_date' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    // Clean any accidental commercial invoice fields
    delete merged.commercial_invoice;
    delete merged.commercialInvoice;
    delete merged.commercial_invoice_id;
    delete merged.commercial_invoice_number;
    delete merged.commercial_invoice_date;
    delete merged.commercial_invoice_no;

    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
    initialPackingListData,
    packingListData,
  ]);

  // Comprehensive data merge for Phyto Certificate so trade, parties, and container context is inherited if creating new.
  // CRITICAL: When real phyto data is loaded from API (_is_phyto_certificate_loaded: true), it takes absolute precedence!
  const mergedPhytoCertificateData = useMemo(() => {
    if (phytoCertificateData && phytoCertificateData._is_phyto_certificate_loaded) {
      return phytoCertificateData;
    }
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
      initialCommercialInvoiceData,
      commercialInvoiceData,
      initialPackingListData,
      packingListData,
      initialPhytoCertificateData,
      phytoCertificateData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        if (
          src !== phytoCertificateData &&
          src !== initialPhytoCertificateData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            key === 'phyto_certificate_number' ||
            key === 'phyto_certificate_no' ||
            key === 'phyto_number' ||
            key === 'phyto_certificate_date' ||
            key === 'phyto_date' ||
            key === 'fumigation_certificate_number' ||
            key === 'fumigation_certificate_no' ||
            key === 'fumigation_number' ||
            key === 'fumigation_certificate_date' ||
            key === 'fumigation_date' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
    initialCommercialInvoiceData,
    commercialInvoiceData,
    initialPackingListData,
    packingListData,
    initialPhytoCertificateData,
    phytoCertificateData,
    initialFumigationCertificateData,
    fumigationCertificateData,
  ]);

  // Comprehensive data merge for Certificate of Origin so trade, parties, and container context is inherited if creating new.
  // CRITICAL: When real certificate of origin data is loaded from API (_is_certificate_of_origin_loaded: true), it takes absolute precedence if trade data is present!
  const mergedCertificateOfOriginData = useMemo(() => {
    if (
      certificateOfOriginData &&
      certificateOfOriginData._is_certificate_of_origin_loaded &&
      (certificateOfOriginData.product_name ||
        certificateOfOriginData.product ||
        certificateOfOriginData.seller_instruction ||
        certificateOfOriginData.seller_name)
    ) {
      return certificateOfOriginData;
    }
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
      initialCommercialInvoiceData,
      commercialInvoiceData,
      initialPackingListData,
      packingListData,
      initialPhytoCertificateData,
      phytoCertificateData,
      initialFumigationCertificateData,
      fumigationCertificateData,
      initialCertificateOfOriginData,
      certificateOfOriginData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        if (
          src !== certificateOfOriginData &&
          src !== initialCertificateOfOriginData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            key === 'certificate_of_origin_number' ||
            key === 'certificate_of_origin_no' ||
            key === 'origin_number' ||
            key === 'phyto_certificate_number' ||
            key === 'fumigation_certificate_number' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
    initialCommercialInvoiceData,
    commercialInvoiceData,
    initialPackingListData,
    packingListData,
    initialPhytoCertificateData,
    phytoCertificateData,
    initialFumigationCertificateData,
    fumigationCertificateData,
    initialCertificateOfOriginData,
    certificateOfOriginData,
  ]);

  // Comprehensive data merge for W & Q Certificate so trade, parties, and container context is inherited if creating new.
  // CRITICAL: When real W & Q Certificate data is loaded from API (_is_wq_certificate_loaded: true), it takes absolute precedence if trade data is present!
  const mergedWqCertificateData = useMemo(() => {
    if (
      wqCertificateData &&
      wqCertificateData._is_wq_certificate_loaded &&
      (wqCertificateData.product_name ||
        wqCertificateData.product ||
        wqCertificateData.seller_instruction ||
        wqCertificateData.seller_name)
    ) {
      return wqCertificateData;
    }
    const sources = [
      initialData,
      confirmationData,
      initialContractData,
      contractData,
      initialProformaData,
      proformaData,
      initialShipmentInstructionData,
      shipmentInstructionData,
      initialBillOfLadingData,
      billOfLadingData,
      initialCustomInvoiceData,
      customInvoiceData,
      initialCommercialInvoiceData,
      commercialInvoiceData,
      initialPackingListData,
      packingListData,
      initialPhytoCertificateData,
      phytoCertificateData,
      initialFumigationCertificateData,
      fumigationCertificateData,
      initialCertificateOfOriginData,
      certificateOfOriginData,
      initialWqCertificateData,
      wqCertificateData,
    ];
    const merged: Record<string, any> = {};
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const [key, val] of Object.entries(src)) {
        if (val === undefined || val === null || val === '') continue;
        if (
          src !== wqCertificateData &&
          src !== initialWqCertificateData &&
          (key === 'id' ||
            key === '_id' ||
            key === 'status' ||
            key === 'document_status' ||
            key === 'title' ||
            key === 'pdf_title' ||
            key === 'document_title' ||
            key === 'certificate_of_origin_number' ||
            key === 'certificate_of_origin_no' ||
            key === 'origin_number' ||
            key === 'phyto_certificate_number' ||
            key === 'fumigation_certificate_number' ||
            key === 'wq_certificate_number' ||
            key === 'wq_certificate_no' ||
            isDocCommentKey(key) ||
            isDocInvoiceOrBankKey(key))
        ) {
          continue;
        }
        if (
          (key === 'loading_port' || key === 'destination_port') &&
          typeof merged[key] === 'object' &&
          merged[key] !== null &&
          merged[key].country &&
          (typeof val !== 'object' || val === null || !(val as any).country)
        ) {
          continue;
        }
        merged[key] = val;
      }
    }
    return merged;
  }, [
    initialData,
    confirmationData,
    initialContractData,
    contractData,
    initialProformaData,
    proformaData,
    initialShipmentInstructionData,
    shipmentInstructionData,
    initialBillOfLadingData,
    billOfLadingData,
    initialCustomInvoiceData,
    customInvoiceData,
    initialCommercialInvoiceData,
    commercialInvoiceData,
    initialPackingListData,
    packingListData,
    initialPhytoCertificateData,
    phytoCertificateData,
    initialFumigationCertificateData,
    fumigationCertificateData,
    initialCertificateOfOriginData,
    certificateOfOriginData,
    initialWqCertificateData,
    wqCertificateData,
  ]);

  // Active Contract Number strictly resolved from the currently open form's API response:
  // "and SI se Stepper ke uper jo Contract number dikh raha hai vo jo bhi form open hai uski api resposen me se dikhana hai so make sure proper perfect karo isko bhi"
  // "Sab me contract_number aayega shipment instructions and uske bad ke sabhi forms me same vo hi dikhana hai... abhi aa raha hai vo main contract id hai proper karo isko jo bhi jis step me hai vaha se aaye uska dikhao properly achhe se"
  const activeStepContractNumber = useMemo(() => {
    // Helper to find a partial contract number (having split suffix /A, /B, etc.) from known partial documents
    const findPartialFromSiblings = (): string | null => {
      if (pinnedWorkflowContractNumber && isPartialContractNumber(pinnedWorkflowContractNumber)) {
        return pinnedWorkflowContractNumber;
      }
      const candidates = [
        extractDocContractNumber(wqCertificateData),
        extractDocContractNumber(initialWqCertificateData),
        extractDocContractNumber(certificateOfOriginData),
        extractDocContractNumber(initialCertificateOfOriginData),
        extractDocContractNumber(fumigationCertificateData),
        extractDocContractNumber(initialFumigationCertificateData),
        extractDocContractNumber(phytoCertificateData),
        extractDocContractNumber(initialPhytoCertificateData),
        extractDocContractNumber(packingListData),
        extractDocContractNumber(initialPackingListData),
        extractDocContractNumber(commercialInvoiceData),
        extractDocContractNumber(initialCommercialInvoiceData),
        extractDocContractNumber(customInvoiceData),
        extractDocContractNumber(initialCustomInvoiceData),
        extractDocContractNumber(billOfLadingData),
        extractDocContractNumber(initialBillOfLadingData),
        extractDocContractNumber(shipmentInstructionData),
        extractDocContractNumber(initialShipmentInstructionData),
        extractDocContractNumber(proformaData),
        extractDocContractNumber(initialProformaData),
        extractDocContractNumber(contractData),
        extractDocContractNumber(initialContractData),
      ];
      // 1. First look for candidate with explicit partial split suffix (/A, /B)
      for (const cand of candidates) {
        if (cand && isPartialContractNumber(cand)) {
          return cand;
        }
      }
      if (
        pinnedWorkflowContractNumber &&
        !isPureDbId(pinnedWorkflowContractNumber) &&
        !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)
      ) {
        return pinnedWorkflowContractNumber;
      }
      // 2. Otherwise return first non-null candidate from real document data
      for (const cand of candidates) {
        if (cand && !isPureDbId(cand) && !isLikelyInvoiceNumber(cand)) return cand;
      }
      return null;
    };

    const activePartial = findPartialFromSiblings();

    const getValidDocContract = (data: any, initialData?: any): string | null => {
      const fromActive =
        extractContractFromSiResponse(data) ||
        extractContractFromSiResponse(initialData) ||
        extractDocContractNumber(data) ||
        extractDocContractNumber(initialData);
      if (fromActive && !isPureDbId(fromActive) && !isLikelyInvoiceNumber(fromActive)) {
        if (isPartialContractNumber(fromActive)) return fromActive;
        if (pinnedWorkflowContractNumber && isPartialContractNumber(pinnedWorkflowContractNumber)) {
          return pinnedWorkflowContractNumber;
        }
        return fromActive;
      }
      if (
        pinnedWorkflowContractNumber &&
        !isPureDbId(pinnedWorkflowContractNumber) &&
        !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)
      ) {
        return pinnedWorkflowContractNumber;
      }
      if (activePartial) return activePartial;
      return null;
    };

    if (isShipmentInstruction) {
      // 1. Check SI response contract_number or contract_id: "also SI ka form open hua to uske resposnse me contract_id mile vo dikhani hai"
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;

      return getValidDocContract(shipmentInstructionData, initialShipmentInstructionData);
    }

    if (isBillOfLading) {
      const direct = getValidDocContract(billOfLadingData, initialBillOfLadingData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isCustomInvoice) {
      const direct = getValidDocContract(customInvoiceData, initialCustomInvoiceData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isCommercialInvoice) {
      const direct = getValidDocContract(commercialInvoiceData, initialCommercialInvoiceData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isPackingList) {
      const direct = getValidDocContract(packingListData, initialPackingListData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isPhytoCertificate) {
      const direct = getValidDocContract(phytoCertificateData, initialPhytoCertificateData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isFumigationCertificate) {
      const direct = getValidDocContract(fumigationCertificateData, initialFumigationCertificateData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isCertificateOfOrigin) {
      const direct = getValidDocContract(certificateOfOriginData, initialCertificateOfOriginData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isWqCertificate) {
      const direct = getValidDocContract(wqCertificateData, initialWqCertificateData);
      if (direct) return direct;
      const fromSi = extractContractFromSiResponse(shipmentInstructionData) || extractContractFromSiResponse(initialShipmentInstructionData);
      if (fromSi) return fromSi;
    }

    if (isContract) {
      const direct = extractDocContractNumber(contractData) || extractDocContractNumber(initialContractData);
      if (direct && !isPureDbId(direct) && !isLikelyInvoiceNumber(direct)) {
        return cleanBaseContractNumber(direct, true);
      }
      if (
        pinnedWorkflowContractNumber &&
        !isPureDbId(pinnedWorkflowContractNumber) &&
        !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)
      ) {
        return cleanBaseContractNumber(pinnedWorkflowContractNumber, true);
      }
      if (activePartial) return cleanBaseContractNumber(activePartial, true);
      if (
        resolvedContractNumber &&
        !isPureDbId(resolvedContractNumber) &&
        !isLikelyInvoiceNumber(resolvedContractNumber)
      ) {
        return cleanBaseContractNumber(resolvedContractNumber, true);
      }
      return null;
    }

    if (isProforma) {
      // Similarly for Proforma, maintain the active partial contract number (B)
      if (pinnedWorkflowContractNumber && isPartialContractNumber(pinnedWorkflowContractNumber)) {
        return pinnedWorkflowContractNumber;
      }
      if (activePartial && isPartialContractNumber(activePartial)) {
        return activePartial;
      }
      const direct = extractDocContractNumber(proformaData) || extractDocContractNumber(initialProformaData);
      if (direct && !isPureDbId(direct) && !isLikelyInvoiceNumber(direct)) {
        return direct;
      }
      if (
        pinnedWorkflowContractNumber &&
        !isPureDbId(pinnedWorkflowContractNumber) &&
        !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)
      ) {
        return pinnedWorkflowContractNumber;
      }
      if (activePartial) return activePartial;
      if (
        resolvedContractNumber &&
        !isPureDbId(resolvedContractNumber) &&
        !isLikelyInvoiceNumber(resolvedContractNumber)
      ) {
        return resolvedContractNumber;
      }
      return null;
    }

    if (
      pinnedWorkflowContractNumber &&
      !isPureDbId(pinnedWorkflowContractNumber) &&
      !isLikelyInvoiceNumber(pinnedWorkflowContractNumber)
    ) {
      return pinnedWorkflowContractNumber;
    }
    if (activePartial) return activePartial;
    if (
      resolvedContractNumber &&
      !isPureDbId(resolvedContractNumber) &&
      !isLikelyInvoiceNumber(resolvedContractNumber)
    ) {
      return resolvedContractNumber;
    }
    return null;
  }, [
    isShipmentInstruction,
    isBillOfLading,
    isCustomInvoice,
    isCommercialInvoice,
    isPackingList,
    isPhytoCertificate,
    isFumigationCertificate,
    isCertificateOfOrigin,
    isWqCertificate,
    isContract,
    isProforma,
    pinnedWorkflowContractNumber,
    shipmentInstructionData,
    initialShipmentInstructionData,
    billOfLadingData,
    initialBillOfLadingData,
    customInvoiceData,
    initialCustomInvoiceData,
    commercialInvoiceData,
    initialCommercialInvoiceData,
    packingListData,
    initialPackingListData,
    phytoCertificateData,
    initialPhytoCertificateData,
    fumigationCertificateData,
    initialFumigationCertificateData,
    certificateOfOriginData,
    initialCertificateOfOriginData,
    wqCertificateData,
    initialWqCertificateData,
    contractData,
    initialContractData,
    proformaData,
    initialProformaData,
    resolvedContractNumber,
  ]);

  // Number displayed on top of the Stepper card (both desktop and mobile):
  // User instruction: From Contract/SI onwards, show the Contract number from the currently open form's API response!
  // Never show invoice number!
  const stepperHeaderDocNumber = isConfirmation
    ? (resolvedConfirmationNumber || activeStepContractNumber)
    : activeStepContractNumber;

  const mobileActiveDocNumber = isConfirmation
    ? resolvedConfirmationNumber
    : activeStepContractNumber;

  const mobileActiveDocLabel = isConfirmation
    ? (dict?.smart_docs?.confirmation_form?.confirmation_number || 'Confirmation No.')
    : (dict?.smart_docs?.contract_form?.contract_number || 'Contract No.');

  // Effective initial data for Contract form:
  // Must always maintain the clean base contract number (e.g. CON/ABC/0001)
  // and NEVER overwrite it with partial split suffixes (/A, /B) from other workflow documents!
  // CRITICAL: A new contract must NEVER inherit comments from Trade Confirmation!
  const effectiveContractInitialData = useMemo(() => {
    const isRealContract = Boolean(
      (contractData && (contractData.id || contractData.contract_number || contractData._is_contract_loaded)) ||
      (initialContractData && (initialContractData.id || initialContractData.contract_number || initialContractData._is_contract_loaded))
    );
    const base = contractData || initialContractData || confirmationData || initialData || null;
    if (!base) return null;

    let cleanBase: any = isCompleteContractData(contractData || initialContractData)
      ? { ...base, _is_contract_loaded: true }
      : base;
    if (!isRealContract) {
      cleanBase = { ...base, status: 'PENDING' };
      delete cleanBase.id;
      delete cleanBase._id;
      delete cleanBase.document_status;
      delete cleanBase.step_status;
      delete cleanBase.pdf_title;
      delete cleanBase.document_title;
      delete cleanBase.pdfTitle;
      delete cleanBase.documentTitle;
      delete cleanBase.title;
      delete cleanBase.comment_label;
      delete cleanBase.commentLabel;
      delete cleanBase.comment_value;
      delete cleanBase.commentValue;
      delete cleanBase.comment_title;
      delete cleanBase.commentTitle;
      delete cleanBase.comment_text;
      delete cleanBase.commentText;
      delete cleanBase.comment;
      delete cleanBase.comments;
      delete cleanBase.additional_comment;
      delete cleanBase.additionalComment;
      delete cleanBase.notes_title;
      delete cleanBase.notes_comment;
      delete cleanBase.remarks_title;
      delete cleanBase.remarks_comment;
      delete cleanBase.extra_title;
      delete cleanBase.extra_comment;
      delete cleanBase.confirmation_comment_label;
      delete cleanBase.confirmation_comment_value;
      delete cleanBase.contract_comment_label;
      delete cleanBase.contract_comment_value;
    }

    const rawContNum =
      cleanBase.contract_number ||
      cleanBase.contractNumber ||
      cleanBase.contract_no ||
      cleanBase.contract?.contract_number ||
      cleanBase.contract?.contractNumber ||
      cleanBase.contract?.contract_no ||
      (pinnedWorkflowContractNumber && !isPureDbId(pinnedWorkflowContractNumber) && !isLikelyInvoiceNumber(pinnedWorkflowContractNumber) ? pinnedWorkflowContractNumber : null) ||
      activeStepContractNumber;

    const hasSplits = Boolean(
      (cleanBase.splits && Array.isArray(cleanBase.splits) && cleanBase.splits.length > 0) ||
      cleanBase.has_splits ||
      cleanBase.is_split ||
      cleanBase.is_partial ||
      cleanBase.partial_shipment_allowed
    );

    const cleanContNum = cleanBaseContractNumber(rawContNum, hasSplits || isPartialContractNumber(rawContNum));

    if (cleanContNum) {
      const updatedContractObj =
        cleanBase.contract && typeof cleanBase.contract === 'object'
          ? {
              ...cleanBase.contract,
              contract_number: cleanContNum,
              contractNumber: cleanContNum,
              contract_no: cleanContNum,
            }
          : undefined;

      return {
        ...cleanBase,
        contract_number: cleanContNum,
        contractNumber: cleanContNum,
        contract_no: cleanContNum,
        ...(updatedContractObj ? { contract: updatedContractObj } : {}),
      };
    }
    return cleanBase;
  }, [
    contractData,
    initialContractData,
    confirmationData,
    initialData,
    pinnedWorkflowContractNumber,
    activeStepContractNumber,
  ]);

  const effectiveProformaInitialData = useMemo(() => {
    const isRealProforma = Boolean(
      (proformaData && (proformaData.id || proformaData.proforma_id || proformaData.invoice_number || proformaData.invoice_no || proformaData._is_proforma_loaded)) ||
      (initialProformaData && (initialProformaData.id || initialProformaData.proforma_id || initialProformaData.invoice_number || initialProformaData.invoice_no || initialProformaData._is_proforma_loaded))
    );
    const base =
      proformaData ||
      initialProformaData ||
      contractData ||
      initialContractData ||
      confirmationData ||
      initialData ||
      null;
    if (!base) return null;

    let cleanBase: any = isCompleteProformaData(proformaData || initialProformaData)
      ? { ...base, _is_proforma_loaded: true }
      : base;
    if (!isRealProforma) {
      cleanBase = { ...base, status: 'PENDING' };
      delete cleanBase.id;
      delete cleanBase._id;
      delete cleanBase.document_status;
      delete cleanBase.step_status;
      delete cleanBase.pdf_title;
      delete cleanBase.document_title;
      delete cleanBase.pdfTitle;
      delete cleanBase.documentTitle;
      delete cleanBase.title;
      delete cleanBase.comment_label;
      delete cleanBase.commentLabel;
      delete cleanBase.comment_value;
      delete cleanBase.commentValue;
      delete cleanBase.comment_title;
      delete cleanBase.commentTitle;
      delete cleanBase.comment_text;
      delete cleanBase.commentText;
      delete cleanBase.comment;
      delete cleanBase.comments;
      delete cleanBase.additional_comment;
      delete cleanBase.additionalComment;
      delete cleanBase.notes_title;
      delete cleanBase.notes_comment;
      delete cleanBase.remarks_title;
      delete cleanBase.remarks_comment;
      delete cleanBase.extra_title;
      delete cleanBase.extra_comment;
      delete cleanBase.confirmation_comment_label;
      delete cleanBase.confirmation_comment_value;
      delete cleanBase.contract_comment_label;
      delete cleanBase.contract_comment_value;
    }

    const activeDocContNum = activeStepContractNumber || extractDocContractNumber(cleanBase);
    if (activeDocContNum && !isPureDbId(activeDocContNum) && !isLikelyInvoiceNumber(activeDocContNum)) {
      const updatedContractObj =
        cleanBase.contract && typeof cleanBase.contract === 'object'
          ? {
              ...cleanBase.contract,
              contract_number: activeDocContNum,
              contractNumber: activeDocContNum,
              contract_no: activeDocContNum,
            }
          : undefined;

      return {
        ...cleanBase,
        contract_number: activeDocContNum,
        contractNumber: activeDocContNum,
        contract_no: activeDocContNum,
        ...(updatedContractObj ? { contract: updatedContractObj } : {}),
      };
    }
    return cleanBase;
  }, [
    proformaData,
    initialProformaData,
    contractData,
    initialContractData,
    confirmationData,
    initialData,
    activeStepContractNumber,
  ]);

  return (
    <div className="flex-1 min-h-fit lg:min-h-0 flex flex-col lg:overflow-hidden">
      {/* Permanent, Always-Visible Modern Custom Scrollbars */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          -webkit-appearance: none !important;
          display: block !important;
          width: 8px !important;
          height: 8px !important;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          display: block !important;
          background-color: #f1f5f9 !important;
          border-radius: 9999px !important;
          border: none !important;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          display: block !important;
          background-color: #94a3b8 !important;
          border-radius: 9999px !important;
          border: 2px solid #f1f5f9 !important;
          background-clip: padding-box !important;
          min-height: 44px !important;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #64748b !important;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-track {
          background-color: #1e293b !important;
          border-radius: 9999px !important;
          border: none !important;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #64748b !important;
          border-radius: 9999px !important;
          border: 2px solid #1e293b !important;
          background-clip: padding-box !important;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #94a3b8 !important;
        }
      `}</style>

      {/* Header Bar with Dynamic Step Title */}
      <div className="shrink-0">
        <PageHeader
          title={pageTitle}
          backText={dict?.common?.back || 'Back'}
          backHref={`/${lang}/smart-docs`}
          onBackClick={() => {
            if (hasUnsavedChangesRef.current && !isBypassingGuardRef.current) {
              pendingNavigationRef.current = { type: 'href', href: `/${lang}/smart-docs` };
              setShowUnsavedModal(true);
              return;
            }
            hasPushedGuardRef.current = false;
            isBypassingGuardRef.current = true;
            router.push(`/${lang}/smart-docs`);
          }}
          size="sm"
          className="!top-0"
        />
      </div>

      <div className="w-full flex-1 min-h-fit lg:min-h-0 lg:h-full flex flex-col lg:flex-row items-stretch justify-start gap-2.5 sm:gap-3 lg:gap-3.5 pb-1 sm:pb-1.5 lg:pb-0">
      {/* 
        Mobile Stepper Banner (< lg only):
        Compact, non-intrusive step tracker with expandable drawer
      */}
      <div className="lg:hidden shrink-0 bg-card border border-border rounded-xl p-2.5 sm:p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6.5 h-6.5 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 text-xs font-bold">
              {selectedStepIndex + 1}
            </span>
            <div className="flex flex-col min-w-0">
              {mobileActiveDocNumber && (
                <div className="flex items-center gap-1 min-w-0 text-[10px] text-foreground font-bold tracking-tight">
                  <span className="text-muted-foreground font-semibold text-[9px] uppercase">
                    {safeString(mobileActiveDocLabel)}:
                  </span>
                  <span className="truncate font-mono">{safeString(mobileActiveDocNumber)}</span>
                </div>
              )}
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {dict?.smart_docs?.document_status || 'Document Step'}
                {steps.length > 0 ? ` (${selectedStepIndex + 1}/${steps.length})` : ''}
              </span>
              <span className="text-xs font-bold text-foreground truncate">
                {safeString(activeDocName)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileStepperOpen(!isMobileStepperOpen)}
            className="text-xs font-semibold px-2.5 py-1 rounded-md border border-border bg-muted/40 hover:bg-muted text-foreground flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>{isMobileStepperOpen ? (dict?.common?.hide || 'Hide Steps') : (dict?.common?.view || 'View Steps')}</span>
            <i className={`fa-solid fa-chevron-down text-[10px] transition-transform duration-200 ${isMobileStepperOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Collapsible Mobile Stepper List */}
        {isMobileStepperOpen && (
          <div className="mt-2.5 pt-2 border-t border-border animate-in fade-in duration-200 max-h-[60vh] sm:max-h-[440px] overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar">
            <DocumentStatusStepper
              isMobile
              stepperType={workflowAnchorType}
              stepperId={workflowAnchorId}
              stepId={workflowAnchorId}
              confirmationId={effectiveConfirmationId}
              initialSteps={steps}
              currentStepIndex={selectedStepIndex}
              selectedStep={selectedStep}
              onSelectStep={handleSelectStep}
              onUpdateSteps={handleUpdateSteps}
              lang={lang}
              dict={dict}
              confirmationNumber={resolvedConfirmationNumber}
              contractNumber={activeStepContractNumber}
              activeDocNumber={stepperHeaderDocNumber}
              isContractStep={isContract}
              documentsListDisabled={documentsListDisabled}
            />
          </div>
        )}
      </div>

      {/* 
        Left Side: A4-like Form Card
        - On desktop: fills left column with locked internal scrolling
        - On mobile: visible at full width, scrolling naturally with sticky bottom bar
        - Opened forms stay mounted so their local state survives step changes.
      */}
      <div 
        id="draft-form-card"
        ref={formCardRef}
        onInputCapture={handleMarkDirty}
        onChangeCapture={handleMarkDirty}
        className="w-full flex-1 min-w-0 min-h-fit lg:min-h-0 lg:h-full bg-card border border-border rounded-xl shadow-xs overflow-visible lg:overflow-hidden flex flex-col relative z-10"
      >
        {/* Confirmation Document Form: Visible when Confirmation Step is active */}
        <DraftFormPane active={isConfirmation} {...formPaneProps('confirmation', isConfirmation)} mode="confirmation">
          <ConfirmationDocumentForm
            key="draft-form-confirmation"
            dataVersion={confirmationVersion}
            initialData={
              confirmationData || initialData
            }
            steps={steps}
            selectedStep={selectedStep}
            lang={lang}
            dict={dict}
            sellers={initialSellers}
            buyers={initialBuyers}
            products={initialProducts}
            paymentTerms={initialPaymentTerms}
            currencies={initialCurrencies}
            shippingTerms={shippingTerms}
            countries={initialCountries}
            onUpdateSteps={handleUpdateSteps}
            onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
              if (savedId) {
                setDraftId(savedId);
                const confNum =
                  savedData?.confirmation_number ||
                  savedData?.confirmationNumber ||
                  savedData?.confirmation?.confirmation_number;
                setConfirmationData((prev: any) => ({
                  ...(prev || {}),
                  ...(savedData || {}),
                  ...(confNum ? { confirmation_number: confNum } : {}),
                  id: savedId,
                  _id: savedId,
                }));
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  const cleanSavedId = sanitizeDocId(savedId);
                  const targetWorkflowId = !isInvalidPlaceholder(rootWorkflowId) ? rootWorkflowId : cleanSavedId;
                  if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                    url.searchParams.set('id', targetWorkflowId);
                  }
                  if (!url.searchParams.get('step')) {
                    url.searchParams.set('step', 'confirmation');
                  }
                  window.history.replaceState(null, '', url.toString());
                }
              }
            }}
            onSaveDraft={async (formData) => {
              const res = await saveConfirmationDraftAction(formData, lang);
              if (finalizeLeaveIfPending(res)) return res;
              if (res?.success) {
                const confNum =
                  res.data?.confirmation_number ||
                  res.data?.confirmationNumber ||
                  res.data?.confirmation?.confirmation_number ||
                  (res as any)?.confirmation_number ||
                  formData?.confirmation_number;
                const cleanSavedId =
                  res.id ||
                  res.data?.id ||
                  res.data?._id ||
                  res.data?.confirmation_id ||
                  formData?.id ||
                  formData?._id;
                setConfirmationData((prev: any) => ({
                  ...(prev || {}),
                  ...(res.data || {}),
                  ...(formData || {}),
                  ...(confNum ? { confirmation_number: confNum } : {}),
                  ...(cleanSavedId ? { id: cleanSavedId, _id: cleanSavedId } : {}),
                }));
              }
              return res;
            }}
            onSelectStep={handleSelectStep}
            onSubmitContract={async (formData) => {
              const submitVisit = activeFetchSeqRef.current;
              const res = await submitConfirmationAction(formData, lang);
              if (finalizeLeaveIfPending(res)) return res;
              if (res?.success) {
                const confId =
                  res.confirmation_id ||
                  res.data?.confirmation_id ||
                  (res.id && res.id !== res.data?.contract_id ? res.id : null) ||
                  formData?.id ||
                  draftId;
                const nextDoc = getSubmittedNextDocument(res);
                const generatedContractId =
                  res.contract_id ||
                  res.data?.contract_id ||
                  (nextDoc && isContractStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : null) ||
                  null;

                if (confId && !isInvalidPlaceholder(String(confId))) {
                  setDraftId(String(confId));
                }
                const confNum =
                  res.data?.confirmation_number ||
                  res.data?.confirmationNumber ||
                  res.data?.confirmation?.confirmation_number ||
                  formData?.confirmation_number;

                setConfirmationData((prev: any) => ({
                  ...(prev || {}),
                  ...(formData || {}),
                  ...(res.data || {}),
                  ...(confNum ? { confirmation_number: confNum } : {}),
                  status: 'COMPLETED',
                  id: confId || prev?.id,
                  _id: confId || prev?._id,
                  confirmation_id: confId || prev?.confirmation_id,
                }));

                // Immediately update steps optimistically so confirmation is marked completed
                // and contract redirect_id is set if generatedContractId exists
                let updatedSteps = steps.map((s) => {
                  if (isConfirmationStep(s)) {
                    return {
                      ...s,
                      status: 'COMPLETED',
                      completed: true,
                      is_enabled: true,
                      isEnabled: true,
                      redirect_id: confId || s.redirect_id,
                      redirectId: confId || s.redirectId,
                    };
                  }
                  if (isContractStep(s) && generatedContractId) {
                    return {
                      ...s,
                      is_enabled: true,
                      isEnabled: true,
                      redirect_id: generatedContractId,
                      redirectId: generatedContractId,
                    };
                  }
                  return s;
                });
                setSteps(updatedSteps);

                if (generatedContractId) {
                  setContractData((prev: any) => ({
                    ...(prev || {}),
                    id: generatedContractId,
                    contract_id: generatedContractId,
                  }));
                }

                // Update stepper to reflect completion and switch to next step
                try {
                  const stepperParam = confId || workflowAnchorId || draftId;
                  const stepperRes = await getStepperListAction({
                    action: 'confirmation',
                    step: String(stepperParam),
                    lang,
                  });
                  if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                    updatedSteps = mergeStepperWithHidden(stepperRes.data, updatedSteps);
                    setSteps(updatedSteps);
                  }
                } catch (stepErr) {
                  console.error('[DocumentDraftWorkspace] Stepper refresh error:', stepErr);
                }

                const visibleList = updatedSteps.filter(isVisibleWorkflowStep);
                const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                  visibleList, nextDoc || (generatedContractId ? { id: generatedContractId, prefix: 'contract' } : null), isConfirmationStep, true
                );
                if (nextStepToSelect && targetIdx >= 0 && activeFetchSeqRef.current === submitVisit) {
                  setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                  handleSelectStep(nextStepToSelect, targetIdx, {
                    skipEnabledCheck: true,
                    workflowId: sanitizeDocId(confId) || undefined,
                  });
                }
              }
              return res;
            }}
          />
        </DraftFormPane>

        {/* Contract Document Form: Visible when Contract Step is active */}
        <DraftFormPane active={isContract} {...formPaneProps('contract', isContract)}>
          <ContractDocumentForm
            key="draft-form-contract"
            dataVersion={contractVersion}
            initialData={effectiveContractInitialData}
            contractId={contractIdFromStepper && contractIdFromStepper !== effectiveConfirmationId ? contractIdFromStepper : (canonicalContractId && canonicalContractId !== effectiveConfirmationId ? canonicalContractId : '')}
            steps={steps}
            selectedStep={selectedStep}
            onUpdateSteps={handleUpdateSteps}
            onSelectStep={handleSelectStep}
            lang={lang}
            dict={dict}
            sellers={initialSellers}
            buyers={initialBuyers}
            products={initialProducts}
            paymentTerms={initialPaymentTerms}
            currencies={initialCurrencies}
            shippingTerms={shippingTerms}
            documentsList={initialDocumentList}
            onSaveSuccess={(savedId: string, savedData?: any) => {
              markFormSaved();
              if (savedId) {
                if (!effectiveConfirmationId) {
                  setDraftId(savedId);
                }
                const rawSavedContNum =
                  savedData?.contract_number ||
                  savedData?.contractNumber ||
                  savedData?.contract_no ||
                  savedData?.contract?.contract_number ||
                  savedData?.contract?.contractNumber;
                const hasSplits = Boolean(
                  (savedData?.splits && Array.isArray(savedData.splits) && savedData.splits.length > 0) ||
                  savedData?.has_splits ||
                  savedData?.is_split ||
                  savedData?.is_partial ||
                  savedData?.partial_shipment_allowed
                );
                const contNum = cleanBaseContractNumber(rawSavedContNum, hasSplits || isPartialContractNumber(rawSavedContNum)) || rawSavedContNum;
                setContractData((prev: any) => ({
                  ...(prev || {}),
                  ...(savedData || {}),
                  ...(contNum ? { contract_number: contNum } : {}),
                  id: savedId,
                  contract_id: savedId,
                }));
                // Update stepper item for contract so checkmark and redirect_id reflect the saved contract
                setSteps((prevSteps) =>
                  prevSteps.map((s) =>
                    isContractStep(s)
                      ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                      : s
                  )
                );
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  const cleanSavedId = sanitizeDocId(savedId);
                  const targetWorkflowId = !isInvalidPlaceholder(rootWorkflowId) ? rootWorkflowId : cleanSavedId;
                  if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                    url.searchParams.set('id', targetWorkflowId);
                  }
                  window.history.replaceState(null, '', url.toString());
                }
              }
            }}
              onSaveDraft={async (formData) => {
                const confStep = steps.find((s) => isConfirmationStep(s));
                const confId = sanitizeDocId(
                  effectiveConfirmationId ||
                  confStep?.redirect_id ||
                  (confStep as any)?.redirectId ||
                  initialData?.confirmation_id ||
                  initialData?.confirmationId
                );

                const activeDocId =
                  (canonicalContractId && canonicalContractId !== confId ? canonicalContractId : null) ||
                  (contractIdFromStepper && contractIdFromStepper !== confId ? contractIdFromStepper : null) ||
                  (() => {
                    const cid = sanitizeDocId(contractData?.contract_id || contractData?.id || initialContractData?.contract_id || initialContractData?.id);
                    return cid && cid !== confId ? cid : null;
                  })() ||
                  (() => {
                    const stepContract = steps.find((s) => isContractStep(s));
                    const stepId = extractStepRedirectId(stepContract);
                    return stepId && stepId !== confId ? stepId : null;
                  })() ||
                  (draftId && draftId !== confId ? draftId : null);

                const validEffectiveId =
                  activeDocId &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|step-\d+)$/i.test(activeDocId) &&
                  activeDocId !== confId
                    ? activeDocId
                    : undefined;

                if (validEffectiveId && typeof formData?.set === 'function') {
                  formData.set('id', validEffectiveId);
                  formData.set('contract_id', validEffectiveId);
                } else if (typeof formData?.delete === 'function') {
                  formData.delete('id');
                  formData.delete('contract_id');
                  formData.delete('sales_contract_id');
                } else if (formData && typeof formData === 'object') {
                  if (validEffectiveId) {
                    formData.id = validEffectiveId;
                    formData.contract_id = validEffectiveId;
                  } else {
                    delete formData.id;
                    delete formData.contract_id;
                    delete formData.sales_contract_id;
                  }
                }

                if (confId && typeof formData?.set === 'function' && !formData.get('confirmation_id')) {
                  formData.set('confirmation_id', confId);
                } else if (confId && formData && typeof formData === 'object' && !formData.confirmation_id) {
                  formData.confirmation_id = confId;
                }

                const res = await saveContractDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = sanitizeDocId(res.contract_id || res.id) || validEffectiveId;
                  if (newId && !effectiveConfirmationId) {
                    setDraftId(String(newId));
                  }

                  if (res.data) {
                    const extracted = extractContractData(res.data) || res.data;
                    const rawContNum =
                      extracted?.contract_number ||
                      extracted?.contractNumber ||
                      extracted?.contract_no ||
                      res.data?.contract_number ||
                      res.data?.contractNumber ||
                      (typeof formData?.get === 'function' ? formData.get('contract_number') : null);
                    const hasSplits = Boolean(
                      (extracted?.splits && Array.isArray(extracted.splits) && extracted.splits.length > 0) ||
                      extracted?.has_splits ||
                      extracted?.is_split ||
                      extracted?.is_partial ||
                      extracted?.partial_shipment_allowed
                    );
                    const contNum = cleanBaseContractNumber(rawContNum, hasSplits || isPartialContractNumber(rawContNum)) || rawContNum;
                    setContractData((prev: any) => {
                      const updated = { ...(prev || {}) };
                      if (extracted && typeof extracted === 'object') {
                        for (const [k, v] of Object.entries(extracted)) {
                          if (v !== undefined) {
                            updated[k] = v;
                          }
                        }
                      }
                      updated._is_contract_loaded = true;
                      if (newId) {
                        updated.id = newId;
                        updated.contract_id = newId;
                      }
                      if (contNum) {
                        updated.contract_number = contNum;
                      }
                      const submittedDocs =
                        typeof (formData as any)?.getAll === 'function'
                          ? (formData as any).getAll('documents_required[]')
                          : null;
                      if (submittedDocs && submittedDocs.length > 0) {
                        updated.documents_required = submittedDocs;
                        updated.documents = submittedDocs;
                        updated.required_documents = submittedDocs;
                      }
                      const isFormData = typeof formData?.get === 'function';
                      const getVal = (key: string) => isFormData ? formData.get(key) : (formData as any)?.[key];
                      if (isFormData && (formData.get('remove_seller_signature') === 'true' || formData.get('seller_signature') === '')) {
                        updated.seller_signature = null;
                        updated.seller_signature_url = null;
                        updated.exporter_signature = null;
                        updated.exporter_signature_url = null;
                      }
                      if (isFormData && (formData.get('remove_buyer_signature') === 'true' || formData.get('buyer_signature') === '')) {
                        updated.buyer_signature = null;
                        updated.buyer_signature_url = null;
                        updated.importer_signature = null;
                        updated.importer_signature_url = null;
                      }
                      const brokerAllowedVal = String(getVal('sales_broker_allowed') ?? getVal('is_broker') ?? '');
                      if (
                        brokerAllowedVal === 'false' ||
                        getVal('remove_broker_signature') === 'true' ||
                        getVal('remove_sales_broker_signature') === 'true' ||
                        getVal('broker_signature') === ''
                      ) {
                        updated.broker_signature = null;
                        updated.broker_signature_url = null;
                        updated.sales_broker_signature = null;
                        updated.sales_broker_signature_url = null;
                      }
                      if (brokerAllowedVal === 'false') {
                        updated.is_broker = false;
                        updated.sales_broker_allowed = false;
                        updated.broker_commission_type = null;
                        updated.sales_broker_type = null;
                        updated.broker_commission = null;
                        updated.sales_broker_commission = null;
                        updated.broker_commission_amt = null;
                        updated.broker_commission_amount = null;
                        updated.sales_broker_amount = null;
                        updated.broker_name = null;
                        updated.sales_broker_name = null;
                      }
                      const advanceVal = String(getVal('any_advance') ?? getVal('has_advance') ?? '');
                      if (advanceVal === 'false') {
                        updated.any_advance = false;
                        updated.has_advance = false;
                        updated.advance = false;
                        updated.advance_payment_type = null;
                        updated.advance_type = null;
                        updated.advance_payment_amt = null;
                        updated.advance_amount = null;
                        updated.advance_payment = null;
                        updated.advance_payment_pct = null;
                        updated.advance_percentage = null;
                        updated.advance_pct = null;
                      }
                      return updated;
                    });
                  }

                  // Concurrently refresh stepper list from backend so all steps stay fresh
                  try {
                    const stepperParam = workflowAnchorId;
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(stepperParam),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      setSteps((prevSteps) => mergeStepperWithHidden(stepperRes.data, prevSteps));
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Stepper refresh error:', stepErr);
                  }
                }
                return res;
              }}
              onSubmitContract={async (formData, passedId) => {
                const submitVisit = activeFetchSeqRef.current;
                const confStep = steps.find((s) => isConfirmationStep(s));
                const confId = sanitizeDocId(
                  effectiveConfirmationId ||
                  confStep?.redirect_id ||
                  (confStep as any)?.redirectId ||
                  initialData?.confirmation_id ||
                  initialData?.confirmationId
                );

                const rawContractId =
                  (passedId && passedId !== confId ? passedId : null) ||
                  (canonicalContractId && canonicalContractId !== confId ? canonicalContractId : null) ||
                  (contractIdFromStepper && contractIdFromStepper !== confId ? contractIdFromStepper : null) ||
                  (() => {
                    const cid = sanitizeDocId(contractData?.contract_id || contractData?.id || initialContractData?.contract_id || initialContractData?.id);
                    return cid && cid !== confId ? cid : null;
                  })() ||
                  (() => {
                    const stepContract = steps.find((s) => isContractStep(s));
                    const stepId = extractStepRedirectId(stepContract);
                    return stepId && stepId !== confId ? stepId : null;
                  })() ||
                  (draftId && draftId !== confId ? draftId : null);

                const validEffectiveId =
                  rawContractId &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|step-\d+)$/i.test(rawContractId) &&
                  rawContractId !== confId
                    ? rawContractId
                    : undefined;

                if (validEffectiveId && typeof formData?.set === 'function') {
                  formData.set('id', validEffectiveId);
                  formData.set('contract_id', validEffectiveId);
                } else if (typeof formData?.delete === 'function') {
                  formData.delete('id');
                  formData.delete('contract_id');
                  formData.delete('sales_contract_id');
                } else if (formData && typeof formData === 'object') {
                  if (validEffectiveId) {
                    formData.id = validEffectiveId;
                    formData.contract_id = validEffectiveId;
                  } else {
                    delete formData.id;
                    delete formData.contract_id;
                    delete formData.sales_contract_id;
                  }
                }

                if (confId && typeof formData?.set === 'function' && !formData.get('confirmation_id')) {
                  formData.set('confirmation_id', confId);
                } else if (confId && formData && typeof formData === 'object' && !formData.confirmation_id) {
                  formData.confirmation_id = confId;
                }

                const contractDocId = validEffectiveId || (canonicalContractId && canonicalContractId !== confId ? canonicalContractId : undefined);
                const res = await submitContractAction(formData, lang, contractDocId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const returnedContractId =
                    res.contract_id ||
                    (res.id && res.id !== res.proforma_id ? res.id : null) ||
                    contractDocId;

                  if (returnedContractId) {
                    setDraftId(String(returnedContractId));
                  }
                  if (res.data) {
                    const isNextDocProforma = Boolean(res.data.proforma_number || res.data.proforma_id);
                    const extracted = !isNextDocProforma ? (extractContractData(res.data) || res.data) : null;
                    const rawContNum =
                      extracted?.contract_number ||
                      extracted?.contractNumber ||
                      extracted?.contract_no ||
                      (typeof formData?.get === 'function' ? formData.get('contract_number') : (formData as any)?.contract_number);
                    const hasSplits = Boolean(
                      (extracted?.splits && Array.isArray(extracted.splits) && extracted.splits.length > 0) ||
                      extracted?.has_splits ||
                      extracted?.is_split ||
                      extracted?.is_partial ||
                      extracted?.partial_shipment_allowed
                    );
                    const contNum = cleanBaseContractNumber(rawContNum, hasSplits || isPartialContractNumber(rawContNum)) || rawContNum;
                    setContractData((prev: any) => {
                      const updated = { ...(prev || {}) };
                      if (extracted && typeof extracted === 'object') {
                        for (const [k, v] of Object.entries(extracted)) {
                          if (v !== undefined) {
                            updated[k] = v;
                          }
                        }
                      }
                      if (returnedContractId) {
                        updated.id = String(returnedContractId);
                        updated.contract_id = String(returnedContractId);
                      }
                      if (contNum) {
                        updated.contract_number = contNum;
                      }
                      const submittedDocs =
                        typeof (formData as any)?.getAll === 'function'
                          ? (formData as any).getAll('documents_required[]')
                          : null;
                      if (submittedDocs && submittedDocs.length > 0) {
                        updated.documents_required = submittedDocs;
                        updated.documents = submittedDocs;
                        updated.required_documents = submittedDocs;
                      }
                      const isFormData = typeof formData?.get === 'function';
                      const getVal = (key: string) => isFormData ? formData.get(key) : (formData as any)?.[key];
                      if (isFormData && (formData.get('remove_seller_signature') === 'true' || formData.get('seller_signature') === '')) {
                        updated.seller_signature = null;
                        updated.seller_signature_url = null;
                        updated.exporter_signature = null;
                        updated.exporter_signature_url = null;
                      }
                      if (isFormData && (formData.get('remove_buyer_signature') === 'true' || formData.get('buyer_signature') === '')) {
                        updated.buyer_signature = null;
                        updated.buyer_signature_url = null;
                        updated.importer_signature = null;
                        updated.importer_signature_url = null;
                      }
                      const brokerAllowedVal = String(getVal('sales_broker_allowed') ?? getVal('is_broker') ?? '');
                      if (
                        brokerAllowedVal === 'false' ||
                        getVal('remove_broker_signature') === 'true' ||
                        getVal('remove_sales_broker_signature') === 'true' ||
                        getVal('broker_signature') === ''
                      ) {
                        updated.broker_signature = null;
                        updated.broker_signature_url = null;
                        updated.sales_broker_signature = null;
                        updated.sales_broker_signature_url = null;
                      }
                      if (brokerAllowedVal === 'false') {
                        updated.is_broker = false;
                        updated.sales_broker_allowed = false;
                        updated.broker_commission_type = null;
                        updated.sales_broker_type = null;
                        updated.broker_commission = null;
                        updated.sales_broker_commission = null;
                        updated.broker_commission_amt = null;
                        updated.broker_commission_amount = null;
                        updated.sales_broker_amount = null;
                        updated.broker_name = null;
                        updated.sales_broker_name = null;
                      }
                      const advanceVal = String(getVal('any_advance') ?? getVal('has_advance') ?? '');
                      if (advanceVal === 'false') {
                        updated.any_advance = false;
                        updated.has_advance = false;
                        updated.advance = false;
                        updated.advance_payment_type = null;
                        updated.advance_type = null;
                        updated.advance_payment_amt = null;
                        updated.advance_amount = null;
                        updated.advance_payment = null;
                        updated.advance_payment_pct = null;
                        updated.advance_percentage = null;
                        updated.advance_pct = null;
                      }
                      return updated;
                    });
                  }
                  const legacyProformaId = sanitizeDocId(res.proforma_id);
                  const nextDoc = getSubmittedNextDocument(res) ||
                    (!isPlaceholder(legacyProformaId) && legacyProformaId !== confId && legacyProformaId !== returnedContractId
                      ? { id: legacyProformaId, prefix: 'proforma_invoice' }
                      : null);
                  const nextDocId = nextDoc && isProformaStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  if (nextDocId) {
                    setProformaData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      proforma_id: nextDocId,
                    }));
                  }

                  // Update stepper to reflect completion and switch to next step
                  let targetList = steps;
                  try {
                    const stepperParam = workflowAnchorId;
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(stepperParam),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit contract stepper error:', stepErr);
                  }

                  targetList = targetList.map((s) =>
                    isProformaStep(s)
                      ? { ...s, redirect_id: nextDocId || s.redirect_id, redirectId: nextDocId || s.redirectId, is_enabled: true, isEnabled: true }
                      : isContractStep(s)
                      ? {
                          ...s,
                          status: 'COMPLETED',
                          is_enabled: true,
                          isEnabled: true,
                          redirect_id: String(returnedContractId || s.redirect_id || ''),
                          redirectId: String(returnedContractId || s.redirectId || ''),
                          contract_id: String(returnedContractId || s.contract_id || ''),
                        }
                      : s
                  );
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isContractStep, true
                  );
                  if (nextStepToSelect && targetIdx >= 0 && activeFetchSeqRef.current === submitVisit) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Proforma Invoice Document Form: Visible when Proforma Step is active */}
        <DraftFormPane active={isProforma} {...formPaneProps('proforma', isProforma)}>
          <ProformaDocumentForm
            key="draft-form-proforma"
            dataVersion={proformaVersion}
            initialData={effectiveProformaInitialData}
            proformaId={canonicalProformaId}
            contractId={canonicalContractId}
            confirmationId={effectiveConfirmationId}
            steps={steps}
            selectedStep={selectedStep}
            onUpdateSteps={handleUpdateSteps}
            onSelectStep={handleSelectStep}
            lang={lang}
            dict={dict}
            sellers={initialSellers}
            buyers={initialBuyers}
            products={initialProducts}
            paymentTerms={initialPaymentTerms}
            currencies={initialCurrencies}
            shippingTerms={shippingTerms}
            onSaveSuccess={(savedId: string, savedData?: any) => {
              markFormSaved();
              if (savedId) {
                setProformaData((prev: any) => ({
                  ...(prev || {}),
                  ...(savedData || {}),
                  id: savedId,
                  proforma_id: savedId,
                }));
                // Update stepper item for proforma so checkmark and redirect_id reflect the saved proforma
                setSteps((prevSteps) =>
                  prevSteps.map((s) =>
                    isProformaStep(s)
                      ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                      : s
                  )
                );
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  const cleanSavedId = sanitizeDocId(savedId);
                  const targetWorkflowId = !isInvalidPlaceholder(rootWorkflowId) ? rootWorkflowId : cleanSavedId;
                  if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                    url.searchParams.set('id', targetWorkflowId);
                  }
                  window.history.replaceState(null, '', url.toString());
                }
              }
            }}
              onSaveDraft={async (formData) => {
                const validEffectiveId = canonicalProformaId || undefined;

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('proforma_id', validEffectiveId);
                  }
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }
                }

                const res = await saveProformaDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = sanitizeDocId(res.id) || validEffectiveId;
                  if (newId) {
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isProformaStep(s)
                          ? { ...s, redirect_id: String(newId), redirectId: String(newId), status: s.status || 'draft' }
                          : s
                      )
                    );
                  }
                  const extracted = extractProformaData(res.data) || (typeof res.data === 'object' && res.data !== null ? res.data : {});
                  const isFormDataObj = typeof (formData as any)?.get === 'function';
                  const formValues = isFormDataObj ? {} : (typeof formData === 'object' ? formData : {});
                  setProformaData((prev: any) => {
                    const updated: any = {
                      ...(prev || {}),
                      ...formValues,
                      _is_proforma_loaded: true,
                      ...(extracted && typeof extracted === 'object'
                        ? Object.fromEntries(Object.entries(extracted).filter(([, v]) => v !== undefined && v !== null))
                        : {}),
                      ...(newId ? { id: String(newId), proforma_id: String(newId) } : {}),
                    };
                    if (isFormDataObj) {
                      const syncTextFields: Array<[string, string[]]> = [
                        ['invoice_number', ['invoice_number', 'invoice_no']],
                        ['invoice_date', ['invoice_date']],
                        ['gst_number', ['gst_number', 'registration_number']],
                        ['buyer_order_no_date', ['buyer_order_no_date', 'buyer_order_no']],
                        ['bank_charges_note', ['bank_charges_note']],
                        ['comment_label', ['comment_label', 'comment_title']],
                        ['comment_value', ['comment_value', 'comment_text']],
                        ['pdf_title', ['pdf_title', 'document_title', 'title']],
                      ];
                      for (const [formKey, targetKeys] of syncTextFields) {
                        const val = formData.get(formKey);
                        if (typeof val === 'string') {
                          for (const tk of targetKeys) {
                            updated[tk] = val;
                          }
                        }
                      }
                      const letterheadVal = formData.get('letterhead_space');
                      if (letterheadVal === 'true' || letterheadVal === 'false') {
                        const boolVal = letterheadVal === 'true';
                        updated.letterhead_space = boolVal;
                        updated.header_enabled = boolVal;
                        updated.letterhead = boolVal;
                      }
                      const watermarkVal = formData.get('is_watermark_enabled');
                      if (watermarkVal === 'true' || watermarkVal === 'false') {
                        const boolVal = watermarkVal === 'true';
                        updated.is_watermark_enabled = boolVal;
                        updated.watermark = boolVal;
                      }
                      const bankIdFromForm = formData.get('bank_details_id') || formData.get('bank_account_id');
                      if (bankIdFromForm !== null && bankIdFromForm !== undefined && String(bankIdFromForm).trim() !== '') {
                        updated.bank_details_id = String(bankIdFromForm).trim();
                        updated.bank_account_id = String(bankIdFromForm).trim();
                      }
                      const bankDetailsFromForm = formData.get('bank_details');
                      if (bankDetailsFromForm !== null && bankDetailsFromForm !== undefined && String(bankDetailsFromForm).trim() !== '') {
                        updated.bank_details = String(bankDetailsFromForm).trim();
                      }
                      const otherRef = formData.get('other_reference') || formData.get('other_references');
                      if (otherRef !== null && otherRef !== undefined) {
                        updated.other_reference = String(otherRef);
                        updated.other_references = String(otherRef);
                      }
                      const sigLabel = formData.get('seller_signature_label') || formData.get('authority_signature_title');
                      if (sigLabel !== null && sigLabel !== undefined) {
                        updated.seller_signature_label = String(sigLabel);
                        updated.authority_signature_title = String(sigLabel);
                      }
                      if (formData.get('remove_seller_signature') === 'true' || formData.get('seller_signature') === '') {
                        updated.seller_signature = null;
                        updated.seller_signature_url = null;
                        updated.signature = null;
                        updated.authorised_signature = null;
                        updated.stamp_image_url = null;
                      }
                    }
                    return updated;
                  });
                  try {
                    const stepperParam = workflowAnchorId;
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(stepperParam),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      setSteps((prevSteps) => mergeStepperWithHidden(stepperRes.data, prevSteps));
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-save proforma stepper error:', stepErr);
                  }
                }
                return res;
              }}
              onSubmitProforma={async (formData, passedId) => {
                const submitVisit = activeFetchSeqRef.current;
                const cleanPassed = sanitizeDocId(passedId);
                const validEffectiveId =
                  cleanPassed && cleanPassed !== canonicalContractId && cleanPassed !== effectiveConfirmationId
                    ? cleanPassed
                    : canonicalProformaId || undefined;

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('proforma_id', validEffectiveId);
                  }
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }
                }

                const res = await submitProformaAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = sanitizeDocId(res.id) || validEffectiveId;
                  if (newId) {
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isProformaStep(s)
                          ? { ...s, redirect_id: String(newId), redirectId: String(newId), status: 'completed' }
                          : s
                      )
                    );
                  }
                  const extracted = extractProformaData(res.data) || (typeof res.data === 'object' && res.data !== null ? res.data : {});
                  const isFormDataObj = typeof (formData as any)?.get === 'function';
                  const formValues = isFormDataObj ? {} : (typeof formData === 'object' ? formData : {});
                  setProformaData((prev: any) => {
                    const updated: any = {
                      ...(prev || {}),
                      ...formValues,
                      ...(extracted && typeof extracted === 'object'
                        ? Object.fromEntries(Object.entries(extracted).filter(([, v]) => v !== undefined && v !== null))
                        : {}),
                      status: extracted?.status || 'COMPLETED',
                      proforma_status: extracted?.proforma_status || 'COMPLETED',
                      ...(newId ? { id: String(newId), proforma_id: String(newId) } : {}),
                    };
                    if (isFormDataObj) {
                      const syncTextFields: Array<[string, string[]]> = [
                        ['invoice_number', ['invoice_number', 'invoice_no']],
                        ['invoice_date', ['invoice_date']],
                        ['gst_number', ['gst_number', 'registration_number']],
                        ['buyer_order_no_date', ['buyer_order_no_date', 'buyer_order_no']],
                        ['bank_charges_note', ['bank_charges_note']],
                        ['comment_label', ['comment_label', 'comment_title']],
                        ['comment_value', ['comment_value', 'comment_text']],
                        ['pdf_title', ['pdf_title', 'document_title', 'title']],
                      ];
                      for (const [formKey, targetKeys] of syncTextFields) {
                        const val = formData.get(formKey);
                        if (typeof val === 'string') {
                          for (const tk of targetKeys) {
                            updated[tk] = val;
                          }
                        }
                      }
                      const letterheadVal = formData.get('letterhead_space');
                      if (letterheadVal === 'true' || letterheadVal === 'false') {
                        const boolVal = letterheadVal === 'true';
                        updated.letterhead_space = boolVal;
                        updated.header_enabled = boolVal;
                        updated.letterhead = boolVal;
                      }
                      const watermarkVal = formData.get('is_watermark_enabled');
                      if (watermarkVal === 'true' || watermarkVal === 'false') {
                        const boolVal = watermarkVal === 'true';
                        updated.is_watermark_enabled = boolVal;
                        updated.watermark = boolVal;
                      }
                      const bankIdFromForm = formData.get('bank_details_id') || formData.get('bank_account_id');
                      if (bankIdFromForm !== null && bankIdFromForm !== undefined && String(bankIdFromForm).trim() !== '') {
                        updated.bank_details_id = String(bankIdFromForm).trim();
                        updated.bank_account_id = String(bankIdFromForm).trim();
                      }
                      const bankDetailsFromForm = formData.get('bank_details');
                      if (bankDetailsFromForm !== null && bankDetailsFromForm !== undefined && String(bankDetailsFromForm).trim() !== '') {
                        updated.bank_details = String(bankDetailsFromForm).trim();
                      }
                      const otherRef = formData.get('other_reference') || formData.get('other_references');
                      if (otherRef !== null && otherRef !== undefined) {
                        updated.other_reference = String(otherRef);
                        updated.other_references = String(otherRef);
                      }
                      const sigLabel = formData.get('seller_signature_label') || formData.get('authority_signature_title');
                      if (sigLabel !== null && sigLabel !== undefined) {
                        updated.seller_signature_label = String(sigLabel);
                        updated.authority_signature_title = String(sigLabel);
                      }
                      if (formData.get('remove_seller_signature') === 'true' || formData.get('seller_signature') === '') {
                        updated.seller_signature = null;
                        updated.seller_signature_url = null;
                        updated.signature = null;
                        updated.authorised_signature = null;
                        updated.stamp_image_url = null;
                      }
                    }
                    return updated;
                  });
                  const nextDoc = getSubmittedNextDocument(res);
                  const nextDocId = nextDoc && isShipmentInstructionStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  let targetList = steps;
                  try {
                    const stepperParam = workflowAnchorId;
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(stepperParam),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit proforma stepper error:', stepErr);
                  }

                  if (nextDocId) {
                    targetList = targetList.map((s) =>
                      isShipmentInstructionStep(s)
                        ? { ...s, redirect_id: nextDocId, redirectId: nextDocId, is_enabled: true, isEnabled: true }
                        : isProformaStep(s)
                        ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                        : s
                    );
                  }
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isProformaStep
                  );
                  if (nextStepToSelect && targetIdx >= 0 && activeFetchSeqRef.current === submitVisit) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Shipment Instruction Document Form: Visible when Shipment Instruction Step is active */}
        <DraftFormPane active={isShipmentInstruction} {...formPaneProps('shipment', isShipmentInstruction)}>
          <ShipmentInstructionDocumentForm
            key="draft-form-shipment-instruction"
            dataVersion={shipmentVersion}
            initialData={shipmentInstructionData || initialShipmentInstructionData || mergedShipmentInstructionData || null}
              buyerInstructionId={buyerInstructionIdForShipment}
              instructionId={canonicalShipmentInstructionId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              initialConsignees={
                initialConsigneesBuyerId &&
                buyerInstructionIdForShipment &&
                sanitizeDocId(initialConsigneesBuyerId) === buyerInstructionIdForShipment
                  ? initialConsignees
                  : []
              }
              initialNotifyParties={
                initialConsigneesBuyerId &&
                buyerInstructionIdForShipment &&
                sanitizeDocId(initialConsigneesBuyerId) === buyerInstructionIdForShipment
                  ? initialNotifyParties
                  : []
              }
              initialConsigneesBuyerId={initialConsigneesBuyerId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              lang={lang}
              dict={dict}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              countries={initialCountries}
              onSaveSuccess={async (savedId: string, savedData?: any) => {
              markFormSaved();
                if (savedId) {
                  const cleanSavedId = sanitizeDocId(savedId);
                  let freshData = savedData;
                  if (cleanSavedId && (!savedData || !savedData.goods_details || !savedData.port_of_loading)) {
                    try {
                      const freshRes = await getShipmentInstructionAction(cleanSavedId, lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    } catch (e) {
                      console.warn('[DocumentDraftWorkspace] Re-fetch SI onSaveSuccess warning:', e);
                    }
                  }
                  const extracted = extractShipmentInstructionData(freshData) || (freshData && typeof freshData === 'object' ? freshData : {});
                  setShipmentInstructionData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    ...(extracted && typeof extracted === 'object' ? extracted : {}),
                    ...(savedData?.transit_clause_value !== undefined ? { transit_clause_value: savedData.transit_clause_value } : {}),
                    ...(savedData?.transit_clause_country_id !== undefined ? { transit_clause_country_id: savedData.transit_clause_country_id } : {}),
                    id: cleanSavedId,
                    shipment_instruction_id: cleanSavedId,
                  }));
                  // Update stepper item for shipment instruction so checkmark and redirect_id reflect the saved document
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isShipmentInstructionStep(s)
                        ? { ...s, redirect_id: cleanSavedId, redirectId: cleanSavedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalShipmentInstructionId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'shipment');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData) => {
                const activeDocId =
                  canonicalShipmentInstructionId ||
                  sanitizeDocId(
                    shipmentInstructionData?.shipment_instruction_id ||
                    shipmentInstructionData?.id ||
                    getStepSelfId(getShipmentInstructionStep(steps, selectedStep)) ||
                    extractStepRedirectId(getShipmentInstructionStep(steps, selectedStep)) ||
                    canonicalProformaId ||
                    canonicalContractId ||
                    effectiveConfirmationId ||
                    rootWorkflowId ||
                    draftId
                  );
                const validEffectiveId =
                  activeDocId &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('shipment_instruction_id', validEffectiveId);
                  }
                  if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }

                  const marksVal =
                    formData.get('marking_brand') ||
                    formData.get('marks_and_numbers') ||
                    formData.get('container_marks') ||
                    formData.get('markingBrand');
                  if (marksVal) {
                    const strMarks = String(marksVal).trim();
                    if (strMarks && strMarks !== '[object Object]' && strMarks !== 'undefined' && strMarks !== 'null') {
                      if (!formData.get('marking_brand')) formData.set('marking_brand', strMarks);
                      if (!formData.get('marks_and_numbers')) formData.set('marks_and_numbers', strMarks);
                      if (!formData.get('container_marks')) formData.set('container_marks', strMarks);
                    }
                  }

                  const discVal =
                    formData.get('disclaimer') ||
                    formData.get('special_instruction') ||
                    formData.get('specialInstruction') ||
                    formData.get('special_note');
                  if (discVal) {
                    const strDisc = String(discVal).trim();
                    if (strDisc && strDisc !== '[object Object]' && strDisc !== 'undefined' && strDisc !== 'null') {
                      if (!formData.get('disclaimer')) formData.set('disclaimer', strDisc);
                      if (!formData.get('special_instruction')) formData.set('special_instruction', strDisc);
                    }
                  }
                }

                const res = await saveShipmentInstructionDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.shipment_instruction_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isShipmentInstructionStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    const savedTcVal =
                      formData.get('transit_clause_value') ||
                      formData.get('transitClauseValue');
                    const savedTcCountry =
                      formData.get('transit_clause_country_id') ||
                      formData.get('transit_clause_country') ||
                      formData.get('transitClauseCountry');

                    let freshData = res.data;
                    try {
                      const freshRes = await getShipmentInstructionAction(cleanNewId, lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    } catch (e) {
                      console.warn('[DocumentDraftWorkspace] Re-fetch SI onSaveDraft warning:', e);
                    }

                    const extracted = extractShipmentInstructionData(freshData) || (freshData && typeof freshData === 'object' ? freshData : {});

                    setShipmentInstructionData((prev: any) => ({
                      ...(prev || {}),
                      ...(res.data || {}),
                      ...(extracted && typeof extracted === 'object' ? extracted : {}),
                      ...(savedTcVal !== null && savedTcVal !== undefined ? { transit_clause_value: String(savedTcVal) } : {}),
                      ...(savedTcCountry !== null && savedTcCountry !== undefined ? { transit_clause_country_id: String(savedTcCountry) } : {}),
                      id: cleanNewId,
                      shipment_instruction_id: cleanNewId,
                    }));
                    setPinnedWorkflowAnchorId(cleanNewId);
                    setPinnedWorkflowAnchorType('document');
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', cleanNewId);
                      url.searchParams.set('step', 'shipment');
                      window.history.replaceState(null, '', url.toString());
                    }
                    return {
                      ...res,
                      data: freshData || res.data,
                    };
                  }
                }
                return res;
              }}
              onSubmitInstruction={async (formData, passedId) => {
                const activeDocId =
                  canonicalShipmentInstructionId ||
                  sanitizeDocId(
                    shipmentInstructionData?.shipment_instruction_id ||
                    shipmentInstructionData?.id ||
                    getStepSelfId(getShipmentInstructionStep(steps, selectedStep)) ||
                    extractStepRedirectId(getShipmentInstructionStep(steps, selectedStep)) ||
                    canonicalProformaId ||
                    canonicalContractId ||
                    effectiveConfirmationId ||
                    rootWorkflowId ||
                    draftId
                  );
                const validEffectiveId =
                  activeDocId &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|step-\d+)$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('shipment_instruction_id', validEffectiveId);
                  }
                  if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }

                  const marksVal =
                    formData.get('marking_brand') ||
                    formData.get('marks_and_numbers') ||
                    formData.get('container_marks') ||
                    formData.get('markingBrand');
                  if (marksVal) {
                    const strMarks = String(marksVal).trim();
                    if (strMarks && strMarks !== '[object Object]' && strMarks !== 'undefined' && strMarks !== 'null') {
                      if (!formData.get('marking_brand')) formData.set('marking_brand', strMarks);
                      if (!formData.get('marks_and_numbers')) formData.set('marks_and_numbers', strMarks);
                      if (!formData.get('container_marks')) formData.set('container_marks', strMarks);
                    }
                  }

                  const discVal =
                    formData.get('disclaimer') ||
                    formData.get('special_instruction') ||
                    formData.get('specialInstruction') ||
                    formData.get('special_note');
                  if (discVal) {
                    const strDisc = String(discVal).trim();
                    if (strDisc && strDisc !== '[object Object]' && strDisc !== 'undefined' && strDisc !== 'null') {
                      if (!formData.get('disclaimer')) formData.set('disclaimer', strDisc);
                      if (!formData.get('special_instruction')) formData.set('special_instruction', strDisc);
                    }
                  }
                }

                const res = await submitShipmentInstructionAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.shipment_instruction_id;
                  if (newId) {
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isShipmentInstructionStep(s)
                          ? { ...s, redirect_id: String(newId), redirectId: String(newId), status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getShipmentInstructionAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch shipment instruction after submit warning:', e);
                  }
                  setShipmentInstructionData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    shipment_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), shipment_instruction_id: String(newId) } : {}),
                  }));

                  const nextDoc = getSubmittedNextDocument(res);
                  const nextDocId = nextDoc && isBillOfLadingStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  if (nextDocId) {
                    setBillOfLadingData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      bill_of_lading_id: nextDocId,
                    }));
                  }

                  const siCompletedId = sanitizeDocId(newId || effectiveShipmentInstructionId || workflowAnchorId);
                  let targetList = steps;
                  try {
                    setPinnedWorkflowAnchorId(siCompletedId);
                    setPinnedWorkflowAnchorType('document');
                    const stepperRes = await getStepperListAction({
                      action: 'document',
                      step: siCompletedId,
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit shipment stepper error:', stepErr);
                  }

                  if (nextDocId) {
                    targetList = targetList.map((s) =>
                      isBillOfLadingStep(s)
                        ? { ...s, redirect_id: nextDocId, redirectId: nextDocId, is_enabled: true, isEnabled: true }
                        : isShipmentInstructionStep(s)
                        ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                        : s
                    );
                  }
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isShipmentInstructionStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, {
                      skipEnabledCheck: true,
                      workflowId: siCompletedId,
                      workflowType: 'document',
                    });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Bill of Lading Document Form: Visible when Bill of Lading Step is active */}
        <DraftFormPane active={isBillOfLading} {...formPaneProps('bill-of-lading', isBillOfLading)}>
          <BillOfLadingDocumentForm
            key="draft-form-bill-of-lading"
            dataVersion={billOfLadingVersion}
            initialData={billOfLadingData || initialBillOfLadingData || null}
            billOfLadingId={canonicalBillOfLadingId || ''}
            shipmentInstructionId={canonicalShipmentInstructionId}
            customInvoiceId={canonicalCustomInvoiceId}
            proformaId={canonicalProformaId}
            contractId={canonicalContractId}
            confirmationId={effectiveConfirmationId}
            steps={steps}
            selectedStep={selectedStep}
            onUpdateSteps={handleUpdateSteps}
            onSelectStep={handleSelectStep}
            sellers={initialSellers}
            buyers={initialBuyers}
            products={initialProducts}
            currencies={initialCurrencies}
            shippingTerms={shippingTerms}
            lang={lang}
            dict={dict}
            readOnly={false}
            onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
              if (savedId) {
                const rawServerData =
                  savedData?.data && typeof savedData.data === 'object'
                    ? savedData.data
                    : savedData && typeof savedData === 'object'
                    ? savedData
                    : {};
                const cleanServerData: Record<string, any> = {};
                for (const [k, v] of Object.entries(rawServerData)) {
                  if (k === 'success' || k === 'status' || k === 'message' || k === 'data') continue;
                  if (v !== undefined) cleanServerData[k] = v;
                }
                setBillOfLadingData((prev: any) => ({
                  ...(prev || {}),
                  ...cleanServerData,
                  id: savedId,
                  bill_of_lading_id: savedId,
                  _is_lading_loaded: true,
                }));
                setSteps((prevSteps) =>
                  prevSteps.map((s) =>
                    isBillOfLadingStep(s)
                      ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                      : s
                  )
                );
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  const cleanSavedId = sanitizeDocId(savedId);
                  const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalBillOfLadingId;
                  if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                    url.searchParams.set('id', targetWorkflowId);
                  }
                  url.searchParams.set('step', 'bill-of-lading');
                  window.history.replaceState(null, '', url.toString());
                }
              }
            }}
            onSaveDraft={async (formData) => {
              const ladingStep = getBillOfLadingStep(steps, selectedStep);
              const parentIds = new Set(
                [canonicalCustomInvoiceId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                  .map((x) => sanitizeDocId(x))
                  .filter(Boolean)
              );
              const activeDocId =
                canonicalBillOfLadingId ||
                sanitizeDocId(
                  billOfLadingData?.bill_of_lading_id ||
                  ((billOfLadingData?._is_lading_loaded || billOfLadingData?.bl_number || billOfLadingData?.bl_no || billOfLadingData?.contract_number) ? billOfLadingData?.id : '')
                ) ||
                getStepSelfId(ladingStep) ||
                extractStepRedirectId(ladingStep) ||
                (ladingStep?.redirect_id) ||
                (ladingStep as any)?.redirectId ||
                extractLinkedBillOfLadingId(billOfLadingData);

              const validEffectiveId =
                activeDocId &&
                !parentIds.has(activeDocId) &&
                !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|lading|bill-of-lading|bl|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                  ? activeDocId
                  : undefined;

              if (typeof formData?.set === 'function') {
                if (validEffectiveId) {
                  formData.set('id', validEffectiveId);
                  formData.set('bill_of_lading_id', validEffectiveId);
                } else {
                  formData.delete('id');
                  formData.delete('bill_of_lading_id');
                  formData.delete('lading_id');
                  formData.delete('bl_id');
                }
                if (!formData.get('shipment_instruction_id') && canonicalShipmentInstructionId) {
                  formData.set('shipment_instruction_id', canonicalShipmentInstructionId);
                }
                if (!formData.get('custom_invoice_id') && canonicalCustomInvoiceId) {
                  formData.set('custom_invoice_id', canonicalCustomInvoiceId);
                }
                if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                  formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                }
              } else if (formData && typeof formData === 'object') {
                if (validEffectiveId) {
                  formData.id = validEffectiveId;
                  formData.bill_of_lading_id = validEffectiveId;
                } else {
                  delete formData.id;
                  delete formData.bill_of_lading_id;
                  delete formData.lading_id;
                  delete formData.bl_id;
                }
                if (!formData.shipment_instruction_id && canonicalShipmentInstructionId) {
                  formData.shipment_instruction_id = canonicalShipmentInstructionId;
                }
                if (!formData.custom_invoice_id && canonicalCustomInvoiceId) {
                  formData.custom_invoice_id = canonicalCustomInvoiceId;
                }
                if (!formData.proforma_id && canonicalProformaId) formData.proforma_id = canonicalProformaId;
                if (!formData.contract_id && canonicalContractId) formData.contract_id = canonicalContractId;
                if (!formData.confirmation_id && (effectiveConfirmationId || rootWorkflowId)) {
                  formData.confirmation_id = effectiveConfirmationId || rootWorkflowId;
                }
              }

              const res = await saveBillOfLadingDraftAction(formData, lang, validEffectiveId);
              if (finalizeLeaveIfPending(res)) return res;
              if (res?.success) {
                const newId = res.id || res.data?.id || res.data?.bill_of_lading_id || res.data?.lading_id || validEffectiveId;
                const savedPayload =
                  formData && typeof formData === 'object' && typeof (formData as any).get !== 'function'
                    ? formData
                    : {};
                const rawServerData =
                  res.data?.data && typeof res.data.data === 'object'
                    ? res.data.data
                    : res.data && typeof res.data === 'object'
                    ? res.data
                    : {};
                const cleanServerData: Record<string, any> = {};
                for (const [k, v] of Object.entries(rawServerData)) {
                  if (k === 'success' || k === 'status' || k === 'message' || k === 'data') continue;
                  if (v !== undefined) cleanServerData[k] = v;
                }
                const cleanNewId = newId ? String(newId) : '';
                if (cleanNewId) {
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isBillOfLadingStep(s)
                        ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                        : s
                    )
                  );
                }
                setBillOfLadingData((prev: any) => ({
                  ...(prev || {}),
                  ...savedPayload,
                  ...cleanServerData,
                  ...(cleanNewId ? { id: cleanNewId, bill_of_lading_id: cleanNewId } : {}),
                  _is_lading_loaded: true,
                }));
                if (cleanNewId && typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  url.searchParams.set('id', rootWorkflowId || cleanNewId);
                  url.searchParams.set('step', 'bill-of-lading');
                  window.history.replaceState(null, '', url.toString());
                }
              }
              return res;
            }}
            onSubmitLading={async (formData, id) => {
              const cleanPassed = sanitizeDocId(id);
              const ladingStep = getBillOfLadingStep(steps, selectedStep);
              const parentIds = new Set(
                [canonicalCustomInvoiceId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                  .map((x) => sanitizeDocId(x))
                  .filter(Boolean)
              );
              const activeDocId =
                (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                canonicalBillOfLadingId ||
                sanitizeDocId(
                  billOfLadingData?.bill_of_lading_id ||
                  ((billOfLadingData?._is_lading_loaded || billOfLadingData?.bl_number || billOfLadingData?.bl_no || billOfLadingData?.contract_number) ? billOfLadingData?.id : '')
                ) ||
                getStepSelfId(ladingStep) ||
                extractStepRedirectId(ladingStep) ||
                (ladingStep?.redirect_id) ||
                (ladingStep as any)?.redirectId ||
                extractLinkedBillOfLadingId(billOfLadingData);

              const validEffectiveId =
                activeDocId &&
                !parentIds.has(activeDocId) &&
                !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|lading|bill-of-lading|bl|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                  ? activeDocId
                  : undefined;

              const submitTargetId =
                validEffectiveId ||
                (cleanPassed && !parentIds.has(cleanPassed) && !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|lading|bill-of-lading|bl|step-\d+|null|undefined|nan|\[object object\])$/i.test(cleanPassed) ? cleanPassed : '') ||
                undefined;

              if (typeof formData?.set === 'function') {
                if (validEffectiveId) {
                  formData.set('id', validEffectiveId);
                  formData.set('bill_of_lading_id', validEffectiveId);
                } else {
                  formData.delete('id');
                  formData.delete('bill_of_lading_id');
                  formData.delete('lading_id');
                  formData.delete('bl_id');
                }
                if (!formData.get('shipment_instruction_id') && canonicalShipmentInstructionId) {
                  formData.set('shipment_instruction_id', canonicalShipmentInstructionId);
                }
                if (!formData.get('custom_invoice_id') && canonicalCustomInvoiceId) {
                  formData.set('custom_invoice_id', canonicalCustomInvoiceId);
                }
                if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                  formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                }
              } else if (formData && typeof formData === 'object') {
                if (validEffectiveId) {
                  formData.id = validEffectiveId;
                  formData.bill_of_lading_id = validEffectiveId;
                } else {
                  delete formData.id;
                  delete formData.bill_of_lading_id;
                  delete formData.lading_id;
                  delete formData.bl_id;
                }
                if (!formData.shipment_instruction_id && canonicalShipmentInstructionId) {
                  formData.shipment_instruction_id = canonicalShipmentInstructionId;
                }
                if (!formData.custom_invoice_id && canonicalCustomInvoiceId) {
                  formData.custom_invoice_id = canonicalCustomInvoiceId;
                }
                if (!formData.proforma_id && canonicalProformaId) formData.proforma_id = canonicalProformaId;
                if (!formData.contract_id && canonicalContractId) formData.contract_id = canonicalContractId;
                if (!formData.confirmation_id && (effectiveConfirmationId || rootWorkflowId)) {
                  formData.confirmation_id = effectiveConfirmationId || rootWorkflowId;
                }
              }

              const res = await submitBillOfLadingAction(formData, lang, submitTargetId);
              if (finalizeLeaveIfPending(res)) return res;
              if (res?.success) {
                const newId = res.id || res.data?.id || res.data?.bill_of_lading_id || res.data?.lading_id;
                const cleanNewId = newId ? String(newId) : validEffectiveId || '';
                if (cleanNewId) {
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isBillOfLadingStep(s)
                        ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                        : s
                    )
                  );
                }
                let freshData = res.data;
                try {
                  if (cleanNewId) {
                    const freshRes = await getBillOfLadingAction(cleanNewId, lang);
                    if (freshRes?.success && freshRes.data) {
                      freshData = freshRes.data;
                    }
                  }
                } catch (e) {
                  console.warn('[DocumentDraftWorkspace] Re-fetch bill of lading after submit warning:', e);
                }
                const extractedLading =
                  (freshData && typeof freshData === 'object' ? extractBillOfLadingData(freshData) : null) ||
                  (freshData && typeof freshData === 'object' ? { ...freshData, _is_lading_loaded: true } : {});
                setBillOfLadingData({
                  ...extractedLading,
                  _is_lading_loaded: true,
                  status: 'COMPLETED',
                  bill_of_lading_status: 'COMPLETED',
                  ...(cleanNewId ? { id: cleanNewId, bill_of_lading_id: cleanNewId } : {}),
                });
                setBillOfLadingVersion((v) => v + 1);

                const nextDoc = getSubmittedNextDocument(res);
                const nextDocId = nextDoc?.id ? String(nextDoc.id) : '';

                let targetList = steps;
                try {
                  const stepperParam = workflowAnchorId;
                  const stepperRes = await getStepperListAction({
                    action: workflowAnchorType,
                    step: String(stepperParam),
                    lang,
                  });
                  if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                    targetList = mergeStepperWithHidden(stepperRes.data, steps);
                  }
                } catch (stepErr) {
                  console.error('[DocumentDraftWorkspace] Post-submit bill of lading stepper error:', stepErr);
                }

                const preVisibleList = targetList.filter(isVisibleWorkflowStep);
                const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                  preVisibleList, nextDoc, isBillOfLadingStep
                );

                // Refresh Shipment Instruction data after BL submit so SI reflects latest API values without needing a page refresh
                const siIdToRefresh = sanitizeDocId(
                  canonicalShipmentInstructionId ||
                  (nextStepToSelect && isShipmentInstructionStep(nextStepToSelect) ? nextDocId : '') ||
                  getShipmentInstructionIdFromStepper(targetList, nextStepToSelect)
                );
                if (siIdToRefresh) {
                  try {
                    const siRes = await getShipmentInstructionAction(siIdToRefresh, lang);
                    if (siRes?.success && siRes.data) {
                      const extractedSi =
                        extractShipmentInstructionData(siRes.data) ||
                        { ...siRes.data, _is_shipment_loaded: true };
                      if (extractedSi) {
                        setShipmentInstructionData(extractedSi);
                        setShipmentVersion((v) => v + 1);
                      }
                    }
                  } catch (siErr) {
                    console.warn('[DocumentDraftWorkspace] Post-BL submit SI refresh warning:', siErr);
                  }
                }

                if (nextDocId && nextStepToSelect) {
                  if (isCommercialInvoiceStep(nextStepToSelect)) {
                    setCommercialInvoiceData((prev: any) => ({
                      ...(prev || {}),
                      ...(nextDoc && typeof nextDoc === 'object' ? nextDoc : {}),
                      id: nextDocId,
                      commercial_invoice_id: nextDocId,
                    }));
                    setCommercialInvoiceVersion((v) => v + 1);
                  } else if (isCustomInvoiceStep(nextStepToSelect)) {
                    setCustomInvoiceData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      custom_invoice_id: nextDocId,
                    }));
                  } else if (isPackingListStep(nextStepToSelect)) {
                    setPackingListData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      packing_list_id: nextDocId,
                    }));
                  }
                }

                targetList = targetList.map((s) => {
                  if (isBillOfLadingStep(s)) {
                    return { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true };
                  }
                  if (nextStepToSelect && isSameWorkflowStep(s, nextStepToSelect)) {
                    return {
                      ...s,
                      ...(nextDocId ? { redirect_id: nextDocId, redirectId: nextDocId } : {}),
                      is_enabled: true,
                      isEnabled: true,
                    };
                  }
                  return s;
                });
                setSteps(targetList);

                if (nextStepToSelect && targetIdx >= 0) {
                  const enabledNextStep: StepperDocumentItem = {
                    ...nextStepToSelect,
                    ...(nextDocId ? { redirect_id: nextDocId, redirectId: nextDocId } : {}),
                    is_enabled: true,
                    isEnabled: true,
                  };
                  handleSelectStep(enabledNextStep, targetIdx, { skipEnabledCheck: true });
                }
              }
              return res;
            }}
          />
        </DraftFormPane>

        {/* Custom Invoice Document Form: Visible when Custom Invoice Step is active */}
        <DraftFormPane active={isCustomInvoice} {...formPaneProps('custom-invoice', isCustomInvoice)}>
          <CustomInvoiceDocumentForm
            key="draft-form-custom-invoice"
            dataVersion={customInvoiceVersion}
            initialData={customInvoiceData || initialCustomInvoiceData || mergedCustomInvoiceData || null}
            customInvoiceId={canonicalCustomInvoiceId || ''}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setCustomInvoiceData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: savedId,
                    custom_invoice_id: savedId,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isCustomInvoiceStep(s)
                        ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalCustomInvoiceId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'custom-invoice');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData) => {
                const customStep = getCustomInvoiceStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalCustomInvoiceId ||
                  sanitizeDocId(
                    customInvoiceData?.custom_invoice_id ||
                    (customInvoiceData?.custom_invoice_number ? customInvoiceData?.id : '')
                  ) ||
                  getStepSelfId(customStep) ||
                  extractStepRedirectId(customStep) ||
                  (customStep?.redirect_id) ||
                  (customStep as any)?.redirectId ||
                  extractLinkedCustomInvoiceId(customInvoiceData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const watermarkVal = typeof formData?.get === 'function'
                  ? (formData.get('is_watermark_enabled') ?? formData.get('watermark_enabled') ?? formData.get('watermark') ?? 'true')
                  : (formData?.is_watermark_enabled ?? formData?.watermark_enabled ?? formData?.watermark ?? true);
                const isWatermarkBool = typeof watermarkVal === 'string' ? watermarkVal !== 'false' && watermarkVal !== '0' : Boolean(watermarkVal);

                const titleCandidate = typeof formData?.get === 'function'
                  ? (formData.get('pdf_title') ?? formData.get('document_title') ?? formData.get('custom_doc_title') ?? formData.get('title') ?? 'CUSTOM INVOICE')
                  : (formData?.pdf_title ?? formData?.document_title ?? formData?.custom_doc_title ?? formData?.title ?? 'CUSTOM INVOICE');
                const safeTitle = String(titleCandidate || '').trim() || 'CUSTOM INVOICE';

                const cLabelCandidate = typeof formData?.get === 'function'
                  ? (formData.get('comment_label') ?? formData.get('comment_title') ?? formData.get('notes_title') ?? formData.get('title') ?? '')
                  : (formData?.comment_label ?? formData?.comment_title ?? formData?.notes_title ?? formData?.title ?? '');
                const cValueCandidate = typeof formData?.get === 'function'
                  ? (formData.get('comment_value') ?? formData.get('comment_text') ?? formData.get('notes_comment') ?? formData.get('comment') ?? '')
                  : (formData?.comment_value ?? formData?.comment_text ?? formData?.notes_comment ?? formData?.comment ?? '');
                const effectiveCLabel = String(cLabelCandidate || (cValueCandidate ? 'Comments' : '')).trim().slice(0, 20);
                const effectiveCValue = String(cValueCandidate || '').trim();

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('custom_invoice_id', validEffectiveId);
                  } else {
                    formData.delete('id');
                    formData.delete('custom_invoice_id');
                    formData.delete('invoice_id');
                  }
                  if (!formData.get('shipment_instruction_id') && canonicalShipmentInstructionId) {
                    formData.set('shipment_instruction_id', canonicalShipmentInstructionId);
                  }
                  if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }
                  formData.set('is_watermark_enabled', String(isWatermarkBool));
                  formData.set('watermark_enabled', String(isWatermarkBool));
                  formData.set('watermark', String(isWatermarkBool));
                  formData.set('pdf_title', safeTitle);
                  formData.set('document_title', safeTitle);
                  formData.set('custom_doc_title', safeTitle);
                  formData.set('comment_label', effectiveCLabel);
                  formData.set('comment_title', effectiveCLabel);
                  formData.set('notes_title', effectiveCLabel);
                  formData.set('comment_value', effectiveCValue);
                  formData.set('comment_text', effectiveCValue);
                  formData.set('notes_comment', effectiveCValue);
                  formData.set('comment', effectiveCValue);
                  const rawPricePerBag = formData.get('price_per_bag') ?? formData.get('rate_per_bag') ?? formData.get('rate_bag');
                  if (rawPricePerBag !== undefined && rawPricePerBag !== null && String(rawPricePerBag).trim() !== '') {
                    formData.set('price_per_bag', String(rawPricePerBag).trim());
                    formData.set('rate_per_bag', String(rawPricePerBag).trim());
                  }
                } else if (formData && typeof formData === 'object') {
                  if (validEffectiveId) {
                    formData.id = validEffectiveId;
                    formData.custom_invoice_id = validEffectiveId;
                  } else {
                    delete formData.id;
                    delete formData.custom_invoice_id;
                    delete formData.invoice_id;
                  }
                  if (!formData.shipment_instruction_id && canonicalShipmentInstructionId) {
                    formData.shipment_instruction_id = canonicalShipmentInstructionId;
                  }
                  if (!formData.proforma_id && canonicalProformaId) formData.proforma_id = canonicalProformaId;
                  if (!formData.contract_id && canonicalContractId) formData.contract_id = canonicalContractId;
                  if (!formData.confirmation_id && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.confirmation_id = effectiveConfirmationId || rootWorkflowId;
                  }
                  formData.is_watermark_enabled = isWatermarkBool;
                  formData.watermark_enabled = isWatermarkBool;
                  formData.watermark = isWatermarkBool;
                  formData.pdf_title = safeTitle;
                  formData.document_title = safeTitle;
                  formData.custom_doc_title = safeTitle;
                  formData.comment_label = effectiveCLabel;
                  formData.comment_title = effectiveCLabel;
                  formData.notes_title = effectiveCLabel;
                  formData.comment_value = effectiveCValue;
                  formData.comment_text = effectiveCValue;
                  formData.notes_comment = effectiveCValue;
                  formData.comment = effectiveCValue;
                  const rawPricePerBag = formData.price_per_bag ?? formData.rate_per_bag ?? formData.rate_bag;
                  if (rawPricePerBag !== undefined && rawPricePerBag !== null && String(rawPricePerBag).trim() !== '') {
                    const numP = Number(rawPricePerBag);
                    formData.price_per_bag = !isNaN(numP) ? numP : rawPricePerBag;
                    formData.rate_per_bag = !isNaN(numP) ? numP : rawPricePerBag;
                  }
                }

                const res = await saveCustomInvoiceDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.custom_invoice_id || res.data?.invoice_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCustomInvoiceStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    setCustomInvoiceData((prev: any) => ({
                      ...(prev || {}),
                      ...(res.data || {}),
                      id: cleanNewId,
                      custom_invoice_id: cleanNewId,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'custom-invoice');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitInvoice={async (formData, id) => {
                const cleanPassed = sanitizeDocId(id);
                const customStep = getCustomInvoiceStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalCustomInvoiceId ||
                  sanitizeDocId(
                    customInvoiceData?.custom_invoice_id ||
                    (customInvoiceData?.custom_invoice_number ? customInvoiceData?.id : '')
                  ) ||
                  getStepSelfId(customStep) ||
                  extractStepRedirectId(customStep) ||
                  (customStep?.redirect_id) ||
                  (customStep as any)?.redirectId ||
                  extractLinkedCustomInvoiceId(customInvoiceData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId =
                  validEffectiveId ||
                  (cleanPassed && !parentIds.has(cleanPassed) && !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(cleanPassed) ? cleanPassed : '') ||
                  undefined;

                const watermarkVal = typeof formData?.get === 'function'
                  ? (formData.get('is_watermark_enabled') ?? formData.get('watermark_enabled') ?? formData.get('watermark') ?? 'true')
                  : (formData?.is_watermark_enabled ?? formData?.watermark_enabled ?? formData?.watermark ?? true);
                const isWatermarkBool = typeof watermarkVal === 'string' ? watermarkVal !== 'false' && watermarkVal !== '0' : Boolean(watermarkVal);

                const titleCandidate = typeof formData?.get === 'function'
                  ? (formData.get('pdf_title') ?? formData.get('document_title') ?? formData.get('custom_doc_title') ?? formData.get('title') ?? 'CUSTOM INVOICE')
                  : (formData?.pdf_title ?? formData?.document_title ?? formData?.custom_doc_title ?? formData?.title ?? 'CUSTOM INVOICE');
                const safeTitle = String(titleCandidate || '').trim() || 'CUSTOM INVOICE';

                const cLabelCandidate = typeof formData?.get === 'function'
                  ? (formData.get('comment_label') ?? formData.get('comment_title') ?? formData.get('notes_title') ?? formData.get('title') ?? '')
                  : (formData?.comment_label ?? formData?.comment_title ?? formData?.notes_title ?? formData?.title ?? '');
                const cValueCandidate = typeof formData?.get === 'function'
                  ? (formData.get('comment_value') ?? formData.get('comment_text') ?? formData.get('notes_comment') ?? formData.get('comment') ?? '')
                  : (formData?.comment_value ?? formData?.comment_text ?? formData?.notes_comment ?? formData?.comment ?? '');
                const effectiveCLabel = String(cLabelCandidate || (cValueCandidate ? 'Comments' : '')).trim().slice(0, 20);
                const effectiveCValue = String(cValueCandidate || '').trim();

                if (typeof formData?.set === 'function') {
                  if (validEffectiveId) {
                    formData.set('id', validEffectiveId);
                    formData.set('custom_invoice_id', validEffectiveId);
                  } else {
                    formData.delete('id');
                    formData.delete('custom_invoice_id');
                    formData.delete('invoice_id');
                  }
                  if (!formData.get('shipment_instruction_id') && canonicalShipmentInstructionId) {
                    formData.set('shipment_instruction_id', canonicalShipmentInstructionId);
                  }
                  if (!formData.get('proforma_id') && canonicalProformaId) formData.set('proforma_id', canonicalProformaId);
                  if (!formData.get('contract_id') && canonicalContractId) formData.set('contract_id', canonicalContractId);
                  if (!formData.get('confirmation_id') && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.set('confirmation_id', effectiveConfirmationId || rootWorkflowId);
                  }
                  formData.set('is_watermark_enabled', String(isWatermarkBool));
                  formData.set('watermark_enabled', String(isWatermarkBool));
                  formData.set('watermark', String(isWatermarkBool));
                  formData.set('pdf_title', safeTitle);
                  formData.set('document_title', safeTitle);
                  formData.set('custom_doc_title', safeTitle);
                  formData.set('comment_label', effectiveCLabel);
                  formData.set('comment_title', effectiveCLabel);
                  formData.set('notes_title', effectiveCLabel);
                  formData.set('comment_value', effectiveCValue);
                  formData.set('comment_text', effectiveCValue);
                  formData.set('notes_comment', effectiveCValue);
                  formData.set('comment', effectiveCValue);
                  const rawPricePerBag = formData.get('price_per_bag') ?? formData.get('rate_per_bag') ?? formData.get('rate_bag');
                  if (rawPricePerBag !== undefined && rawPricePerBag !== null && String(rawPricePerBag).trim() !== '') {
                    formData.set('price_per_bag', String(rawPricePerBag).trim());
                    formData.set('rate_per_bag', String(rawPricePerBag).trim());
                  }
                } else if (formData && typeof formData === 'object') {
                  if (validEffectiveId) {
                    formData.id = validEffectiveId;
                    formData.custom_invoice_id = validEffectiveId;
                  } else {
                    delete formData.id;
                    delete formData.custom_invoice_id;
                    delete formData.invoice_id;
                  }
                  if (!formData.shipment_instruction_id && canonicalShipmentInstructionId) {
                    formData.shipment_instruction_id = canonicalShipmentInstructionId;
                  }
                  if (!formData.proforma_id && canonicalProformaId) formData.proforma_id = canonicalProformaId;
                  if (!formData.contract_id && canonicalContractId) formData.contract_id = canonicalContractId;
                  if (!formData.confirmation_id && (effectiveConfirmationId || rootWorkflowId)) {
                    formData.confirmation_id = effectiveConfirmationId || rootWorkflowId;
                  }
                  formData.is_watermark_enabled = isWatermarkBool;
                  formData.watermark_enabled = isWatermarkBool;
                  formData.watermark = isWatermarkBool;
                  formData.pdf_title = safeTitle;
                  formData.document_title = safeTitle;
                  formData.custom_doc_title = safeTitle;
                  formData.comment_label = effectiveCLabel;
                  formData.comment_title = effectiveCLabel;
                  formData.notes_title = effectiveCLabel;
                  formData.comment_value = effectiveCValue;
                  formData.comment_text = effectiveCValue;
                  formData.notes_comment = effectiveCValue;
                  formData.comment = effectiveCValue;
                  const rawPricePerBag = formData.price_per_bag ?? formData.rate_per_bag ?? formData.rate_bag;
                  if (rawPricePerBag !== undefined && rawPricePerBag !== null && String(rawPricePerBag).trim() !== '') {
                    const numP = Number(rawPricePerBag);
                    formData.price_per_bag = !isNaN(numP) ? numP : rawPricePerBag;
                    formData.rate_per_bag = !isNaN(numP) ? numP : rawPricePerBag;
                  }
                }

                const res = await submitCustomInvoiceAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.custom_invoice_id || res.data?.invoice_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCustomInvoiceStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getCustomInvoiceAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch custom invoice after submit warning:', e);
                  }
                  setCustomInvoiceData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    document_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), custom_invoice_id: String(newId) } : {}),
                  }));

                  const nextDoc = getSubmittedNextDocument(res);
                  const nextDocId = nextDoc && isCommercialInvoiceStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  if (nextDocId) {
                    setCommercialInvoiceData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      commercial_invoice_id: nextDocId,
                    }));
                  }

                  let targetList = steps;
                  try {
                    const stepperParam = workflowAnchorId;
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(stepperParam),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit custom invoice stepper error:', stepErr);
                  }

                  if (nextDocId) {
                    targetList = targetList.map((s) =>
                      isCommercialInvoiceStep(s)
                        ? { ...s, redirect_id: nextDocId, redirectId: nextDocId, is_enabled: true, isEnabled: true }
                        : isCustomInvoiceStep(s)
                        ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                        : s
                    );
                  }
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isCustomInvoiceStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Commercial Invoice Document Form: Visible when Commercial Invoice Step is active */}
        <DraftFormPane active={isCommercialInvoice} {...formPaneProps('commercial-invoice', isCommercialInvoice)}>
            <CommercialInvoiceDocumentForm
              key="draft-form-commercial-invoice"
              dataVersion={commercialInvoiceVersion}
              initialData={commercialInvoiceData || initialCommercialInvoiceData || mergedCommercialInvoiceData || null}
              commercialInvoiceId={canonicalCommercialInvoiceId || ''}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setCommercialInvoiceData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: savedId,
                    commercial_invoice_id: savedId,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isCommercialInvoiceStep(s)
                        ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalCommercialInvoiceId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'commercial-invoice');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData) => {
                const commercialStep = getCommercialInvoiceStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const explicitStepOrDataId = sanitizeDocId(
                  canonicalCommercialInvoiceId ||
                  commercialInvoiceData?.commercial_invoice_id ||
                  (commercialInvoiceData?._is_commercial_invoice_loaded || commercialInvoiceData?.commercial_invoice_number ? commercialInvoiceData?.id : '') ||
                  getStepSelfId(commercialStep) ||
                  extractStepRedirectId(commercialStep) ||
                  commercialStep?.redirect_id ||
                  (commercialStep as any)?.redirectId ||
                  extractLinkedCommercialInvoiceId(commercialInvoiceData)
                );
                const activeDocId =
                  explicitStepOrDataId ||
                  (isCommercialInvoice && rootWorkflowId && !parentIds.has(sanitizeDocId(rootWorkflowId)) ? sanitizeDocId(rootWorkflowId) : '');

                const isPlaceholderDocId = (val: string) =>
                  /^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(val);

                const validEffectiveId =
                  activeDocId &&
                  !isPlaceholderDocId(activeDocId) &&
                  (Boolean(explicitStepOrDataId) || !parentIds.has(activeDocId))
                    ? activeDocId
                    : undefined;

                const res = await saveCommercialInvoiceDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.commercial_invoice_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCommercialInvoiceStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    setCommercialInvoiceData((prev: any) => ({
                      ...(prev || {}),
                      ...(res.data || {}),
                      id: cleanNewId,
                      commercial_invoice_id: cleanNewId,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'commercial-invoice');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitCommercialInvoice={async (formData, id) => {
                const cleanPassed = sanitizeDocId(id);
                const commercialStep = getCommercialInvoiceStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const explicitStepOrDataId = sanitizeDocId(
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalCommercialInvoiceId ||
                  commercialInvoiceData?.commercial_invoice_id ||
                  (commercialInvoiceData?._is_commercial_invoice_loaded || commercialInvoiceData?.commercial_invoice_number ? commercialInvoiceData?.id : '') ||
                  getStepSelfId(commercialStep) ||
                  extractStepRedirectId(commercialStep) ||
                  commercialStep?.redirect_id ||
                  (commercialStep as any)?.redirectId ||
                  extractLinkedCommercialInvoiceId(commercialInvoiceData)
                );
                const activeDocId =
                  explicitStepOrDataId ||
                  (isCommercialInvoice && rootWorkflowId && !parentIds.has(sanitizeDocId(rootWorkflowId)) ? sanitizeDocId(rootWorkflowId) : '');

                const isPlaceholderDocId = (val: string) =>
                  /^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(val);

                const validEffectiveId =
                  activeDocId &&
                  !isPlaceholderDocId(activeDocId) &&
                  (Boolean(explicitStepOrDataId) || !parentIds.has(activeDocId))
                    ? activeDocId
                    : undefined;

                const submitTargetId =
                  validEffectiveId ||
                  (cleanPassed && !parentIds.has(cleanPassed) && !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(cleanPassed) ? cleanPassed : '') ||
                  undefined;

                const res = await submitCommercialInvoiceAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.commercial_invoice_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCommercialInvoiceStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getCommercialInvoiceAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch commercial invoice after submit warning:', e);
                  }
                  setCommercialInvoiceData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    document_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), commercial_invoice_id: String(newId) } : {}),
                  }));

                  const nextDoc = getSubmittedNextDocument(res);
                  const nextDocId = nextDoc && isPackingListStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  if (nextDocId) {
                    setPackingListData((prev: any) => ({
                      ...(prev || {}),
                      id: nextDocId,
                      packing_list_id: nextDocId,
                    }));
                  }

                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit commercial invoice stepper error:', stepErr);
                  }

                  if (nextDocId) {
                    targetList = targetList.map((s) =>
                      isPackingListStep(s)
                        ? { ...s, redirect_id: nextDocId, redirectId: nextDocId, is_enabled: true, isEnabled: true }
                        : isCommercialInvoiceStep(s)
                        ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                        : s
                    );
                  }
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isCommercialInvoiceStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Packing List Document Form: Visible when Packing List Step is active */}
        <DraftFormPane active={isPackingList} {...formPaneProps('packing-list', isPackingList)}>
            <PackingListDocumentForm
              key="draft-form-packing-list"
              dataVersion={packingListVersion}
              initialData={
                formRevisions['packing-list']
                  ? packingListData
                  : packingListData && Object.keys(packingListData).length > 2
                  ? { ...mergedPackingListData, ...packingListData }
                  : initialPackingListData && Object.keys(initialPackingListData).length > 2
                  ? { ...mergedPackingListData, ...initialPackingListData }
                  : mergedPackingListData || packingListData || initialPackingListData || null
              }
              packingListId={canonicalPackingListId || ''}
              commercialInvoiceId={canonicalCommercialInvoiceId}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setPackingListData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: savedId,
                    packing_list_id: savedId,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isPackingListStep(s)
                        ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalPackingListId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'packing-list');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData) => {
                const packingStep = getPackingListStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalPackingListId ||
                  sanitizeDocId(
                    packingListData?.packing_list_id ||
                    (packingListData?.packing_list_number ? packingListData?.id : '')
                  ) ||
                  getStepSelfId(packingStep) ||
                  extractStepRedirectId(packingStep) ||
                  packingStep?.redirect_id ||
                  (packingStep as any)?.redirectId ||
                  extractLinkedPackingListId(packingListData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const res = await savePackingListDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const isFd = typeof FormData !== 'undefined' && formData instanceof FormData;
                  const submittedFields: Record<string, any> = isFd
                    ? {
                        ...(formData.get('pdf_title') !== null ? { pdf_title: String(formData.get('pdf_title')), document_title: String(formData.get('pdf_title')) } : {}),
                        ...(formData.get('header_enabled') !== null ? { header_enabled: formData.get('header_enabled') !== 'false' } : {}),
                        ...(formData.get('is_watermark_enabled') !== null ? { is_watermark_enabled: formData.get('is_watermark_enabled') !== 'false' } : {}),
                        ...(formData.get('seller_signature_label') !== null ? { seller_signature_label: String(formData.get('seller_signature_label')) } : {}),
                        ...(formData.get('comment_label') !== null ? { comment_label: String(formData.get('comment_label')) } : {}),
                        ...(formData.get('comment_value') !== null ? { comment_value: String(formData.get('comment_value')) } : {}),
                      }
                    : {};
                  const newId = res.id || res.data?.id || res.data?.packing_list_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isPackingListStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    setPackingListData((prev: any) => ({
                      ...(prev || {}),
                      ...submittedFields,
                      ...(res.data || {}),
                      id: cleanNewId,
                      packing_list_id: cleanNewId,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'packing-list');
                      window.history.replaceState(null, '', url.toString());
                    }
                  } else if (Object.keys(submittedFields).length > 0) {
                    setPackingListData((prev: any) => ({
                      ...(prev || {}),
                      ...submittedFields,
                      ...(res.data || {}),
                    }));
                  }
                }
                return res;
              }}
              onSubmitPackingList={async (formData, id) => {
                const cleanPassed = sanitizeDocId(id);
                const packingStep = getPackingListStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalPackingListId ||
                  sanitizeDocId(
                    packingListData?.packing_list_id ||
                    (packingListData?.packing_list_number ? packingListData?.id : '')
                  ) ||
                  getStepSelfId(packingStep) ||
                  extractStepRedirectId(packingStep) ||
                  packingStep?.redirect_id ||
                  (packingStep as any)?.redirectId ||
                  extractLinkedPackingListId(packingListData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId =
                  validEffectiveId ||
                  (cleanPassed && !parentIds.has(cleanPassed) && !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(cleanPassed) ? cleanPassed : '') ||
                  undefined;

                const res = await submitPackingListAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.packing_list_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isPackingListStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getPackingListAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch packing list after submit warning:', e);
                  }
                  setPackingListData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    document_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), packing_list_id: String(newId) } : {}),
                  }));

                  const nextDoc = getSubmittedNextDocument(res);
                  const nextDocId = nextDoc && isPhytoCertificateStep({ document_prefix: nextDoc.prefix }) ? nextDoc.id : '';
                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit packing list stepper error:', stepErr);
                  }

                  if (nextDocId) {
                    targetList = targetList.map((s) =>
                      isPhytoCertificateStep(s)
                        ? { ...s, redirect_id: nextDocId, redirectId: nextDocId, is_enabled: true, isEnabled: true }
                        : isPackingListStep(s)
                        ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                        : s
                    );
                  }
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, nextDoc, isPackingListStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Phyto Certificate Document Form: Visible when Phyto Certificate Step is active */}
        <DraftFormPane active={isPhytoCertificate} {...formPaneProps('phyto-certificate', isPhytoCertificate)}>
            <PhytoCertificateDocumentForm
              key="draft-form-phyto-certificate"
              dataVersion={phytoCertificateVersion}
              initialData={
                formRevisions['phyto-certificate']
                  ? phytoCertificateData
                  : phytoCertificateData && Object.keys(phytoCertificateData).length > 2
                  ? { ...mergedPhytoCertificateData, ...phytoCertificateData }
                  : initialPhytoCertificateData && Object.keys(initialPhytoCertificateData).length > 2
                  ? { ...mergedPhytoCertificateData, ...initialPhytoCertificateData }
                  : mergedPhytoCertificateData || phytoCertificateData || initialPhytoCertificateData || null
              }
              phytoCertificateId={canonicalPhytoCertificateId || ''}
              packingListId={canonicalPackingListId}
              commercialInvoiceId={canonicalCommercialInvoiceId}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setPhytoCertificateData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: savedId,
                    phyto_certificate_id: savedId,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isPhytoCertificateStep(s)
                        ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalPhytoCertificateId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'phyto-certificate');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData) => {
                const phytoStep = getPhytoCertificateStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalPhytoCertificateId ||
                  sanitizeDocId(
                    phytoCertificateData?.phyto_certificate_id ||
                    (phytoCertificateData?.phyto_certificate_number ? phytoCertificateData?.id : '')
                  ) ||
                  getStepSelfId(phytoStep) ||
                  extractStepRedirectId(phytoStep) ||
                  phytoStep?.redirect_id ||
                  (phytoStep as any)?.redirectId ||
                  extractLinkedPhytoCertificateId(phytoCertificateData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const res = await savePhytoCertificateDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.phyto_certificate_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isPhytoCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    setPhytoCertificateData((prev: any) => ({
                      ...(prev || {}),
                      ...(res.data || {}),
                      id: cleanNewId,
                      phyto_certificate_id: cleanNewId,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'phyto-certificate');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitPhytoCertificate={async (formData, id) => {
                const cleanPassed = sanitizeDocId(id);
                const phytoStep = getPhytoCertificateStep(steps, selectedStep);
                const parentIds = new Set(
                  [canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalPhytoCertificateId ||
                  sanitizeDocId(
                    phytoCertificateData?.phyto_certificate_id ||
                    (phytoCertificateData?.phyto_certificate_number ? phytoCertificateData?.id : '')
                  ) ||
                  getStepSelfId(phytoStep) ||
                  extractStepRedirectId(phytoStep) ||
                  phytoStep?.redirect_id ||
                  (phytoStep as any)?.redirectId ||
                  extractLinkedPhytoCertificateId(phytoCertificateData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId =
                  validEffectiveId ||
                  (cleanPassed && !parentIds.has(cleanPassed) && !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(cleanPassed) ? cleanPassed : '') ||
                  undefined;

                const res = await submitPhytoCertificateAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.phyto_certificate_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isPhytoCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getPhytoCertificateAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch phyto certificate after submit warning:', e);
                  }
                  setPhytoCertificateData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    document_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), phyto_certificate_id: String(newId) } : {}),
                  }));

                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit phyto certificate stepper error:', stepErr);
                  }

                  targetList = targetList.map((s) =>
                    isPhytoCertificateStep(s)
                      ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                      : s
                  );
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, getSubmittedNextDocument(res), isPhytoCertificateStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Fumigation Certificate Document Form: Visible when Fumigation Certificate Step is active */}
        <DraftFormPane active={isFumigationCertificate} {...formPaneProps('fumigation-certificate', isFumigationCertificate)}>
            <FumigationCertificateDocumentForm
              key="draft-form-fumigation-certificate"
              dataVersion={fumigationCertificateVersion}
              initialData={
                formRevisions['fumigation-certificate']
                  ? fumigationCertificateData
                  : fumigationCertificateData && Object.keys(fumigationCertificateData).length > 2
                  ? fumigationCertificateData
                  : initialFumigationCertificateData && Object.keys(initialFumigationCertificateData).length > 2
                  ? initialFumigationCertificateData
                  : fumigationCertificateData || initialFumigationCertificateData || null
              }
              fumigationCertificateId={canonicalFumigationCertificateId || ''}
              phytoCertificateId={canonicalPhytoCertificateId}
              packingListId={canonicalPackingListId}
              commercialInvoiceId={canonicalCommercialInvoiceId}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setFumigationCertificateData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: savedId,
                    fumigation_certificate_id: savedId,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isFumigationCertificateStep(s)
                        ? { ...s, redirect_id: savedId, redirectId: savedId, status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalFumigationCertificateId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    url.searchParams.set('step', 'fumigation-certificate');
                    window.history.replaceState(null, '', url.toString());
                  }
                }
              }}
              onSaveDraft={async (formData: any) => {
                const fumigationStep = steps.find(isFumigationCertificateStep);
                const parentIds = new Set(
                  [canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalFumigationCertificateId ||
                  sanitizeDocId(
                    fumigationCertificateData?.fumigation_certificate_id ||
                    (fumigationCertificateData?.fumigation_certificate_number ? fumigationCertificateData?.id : '')
                  ) ||
                  getStepSelfId(fumigationStep) ||
                  extractStepRedirectId(fumigationStep) ||
                  fumigationStep?.redirect_id ||
                  (fumigationStep as any)?.redirectId ||
                  extractLinkedFumigationCertificateId(fumigationCertificateData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const res = await saveFumigationCertificateDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.fumigation_certificate_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isFumigationCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );
                    setFumigationCertificateData((prev: any) => ({
                      ...(prev || {}),
                      ...(res.data || {}),
                      id: cleanNewId,
                      fumigation_certificate_id: cleanNewId,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'fumigation-certificate');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitFumigationCertificate={async (formData: any, id?: string) => {
                const cleanPassed = sanitizeDocId(id);
                const fumigationStep = steps.find(isFumigationCertificateStep);
                const parentIds = new Set(
                  [canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalFumigationCertificateId ||
                  sanitizeDocId(
                    fumigationCertificateData?.fumigation_certificate_id ||
                    (fumigationCertificateData?.fumigation_certificate_number ? fumigationCertificateData?.id : '')
                  ) ||
                  getStepSelfId(fumigationStep) ||
                  extractStepRedirectId(fumigationStep) ||
                  fumigationStep?.redirect_id ||
                  (fumigationStep as any)?.redirectId ||
                  extractLinkedFumigationCertificateId(fumigationCertificateData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId = validEffectiveId || undefined;

                const res = await submitFumigationCertificateAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.fumigation_certificate_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isFumigationCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getFumigationCertificateAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch fumigation certificate after submit warning:', e);
                  }
                  setFumigationCertificateData((prev: any) => ({
                    ...(prev || {}),
                    ...(freshData || {}),
                    status: 'COMPLETED',
                    document_status: 'COMPLETED',
                    ...(newId ? { id: String(newId), fumigation_certificate_id: String(newId) } : {}),
                  }));

                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit fumigation certificate stepper error:', stepErr);
                  }

                  targetList = targetList.map((s) =>
                    isFumigationCertificateStep(s)
                      ? { ...s, status: 'COMPLETED', is_enabled: true, isEnabled: true }
                      : s
                  );
                  setSteps(targetList);

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, getSubmittedNextDocument(res), isFumigationCertificateStep
                  );
                  if (nextStepToSelect && targetIdx >= 0) {
                    setSteps((current) => current.map((step) => isSameWorkflowStep(step, nextStepToSelect) ? nextStepToSelect : step));
                    handleSelectStep(nextStepToSelect, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Certificate of Origin Document Form: Visible when Certificate of Origin Step is active */}
        <DraftFormPane active={isCertificateOfOrigin} {...formPaneProps('certificate-of-origin', isCertificateOfOrigin)}>
            <CertificateOfOriginDocumentForm
              key="draft-form-certificate-of-origin"
              dataVersion={certificateOfOriginVersion}
              initialData={
                formRevisions['certificate-of-origin']
                  ? certificateOfOriginData
                  : certificateOfOriginData && Object.keys(certificateOfOriginData).length > 2
                  ? { ...mergedCertificateOfOriginData, ...certificateOfOriginData }
                  : initialCertificateOfOriginData && Object.keys(initialCertificateOfOriginData).length > 2
                  ? { ...mergedCertificateOfOriginData, ...initialCertificateOfOriginData }
                  : mergedCertificateOfOriginData || certificateOfOriginData || initialCertificateOfOriginData || null
              }
              certificateOfOriginId={canonicalCertificateOfOriginId || ''}
              fumigationCertificateId={canonicalFumigationCertificateId}
              phytoCertificateId={canonicalPhytoCertificateId}
              packingListId={canonicalPackingListId}
              commercialInvoiceId={canonicalCommercialInvoiceId}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setCertificateOfOriginData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: String(savedId),
                    certificate_of_origin_id: String(savedId),
                    _is_certificate_of_origin_loaded: true,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isCertificateOfOriginStep(s)
                        ? { ...s, redirect_id: String(savedId), redirectId: String(savedId), status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalCertificateOfOriginId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    if (url.searchParams.get('step') === 'certificate-of-origin') {
                      url.searchParams.set('step', 'certificate-of-origin');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
              }}
              onSaveDraft={async (formData: any) => {
                const originStep = steps.find(isCertificateOfOriginStep);
                const parentIds = new Set(
                  [canonicalFumigationCertificateId, canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalCertificateOfOriginId ||
                  sanitizeDocId(
                    certificateOfOriginData?.certificate_of_origin_id ||
                    (certificateOfOriginData?.certificate_of_origin_number ? certificateOfOriginData?.id : '')
                  ) ||
                  getStepSelfId(originStep) ||
                  extractStepRedirectId(originStep) ||
                  originStep?.redirect_id ||
                  (originStep as any)?.redirectId ||
                  extractLinkedCertificateOfOriginId(certificateOfOriginData) ||
                  effectiveConfirmationId ||
                  canonicalContractId ||
                  rootWorkflowId;

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const res = await saveCertificateOfOriginDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.certificate_of_origin_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCertificateOfOriginStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );

                    let freshData = res.data;
                    try {
                      const freshRes = await getCertificateOfOriginAction(cleanNewId, lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    } catch {
                      // fallback
                    }

                    setCertificateOfOriginData((prev: any) => ({
                      ...(prev || {}),
                      ...(formData || {}),
                      ...(freshData || {}),
                      id: cleanNewId,
                      certificate_of_origin_id: cleanNewId,
                      _is_certificate_of_origin_loaded: true,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'certificate-of-origin');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitCertificateOfOrigin={async (formData: any, id?: string) => {
                const cleanPassed = sanitizeDocId(id);
                const originStep = steps.find(isCertificateOfOriginStep);
                const parentIds = new Set(
                  [canonicalFumigationCertificateId, canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalCertificateOfOriginId ||
                  sanitizeDocId(
                    certificateOfOriginData?.certificate_of_origin_id ||
                    (certificateOfOriginData?.certificate_of_origin_number ? certificateOfOriginData?.id : '')
                  ) ||
                  getStepSelfId(originStep) ||
                  extractStepRedirectId(originStep) ||
                  originStep?.redirect_id ||
                  (originStep as any)?.redirectId ||
                  extractLinkedCertificateOfOriginId(certificateOfOriginData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId = validEffectiveId || undefined;

                const res = await submitCertificateOfOriginAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.certificate_of_origin_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isCertificateOfOriginStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getCertificateOfOriginAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch certificate of origin after submit warning:', e);
                  }
                  if (freshData) {
                    setCertificateOfOriginData(freshData);
                  }

                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit certificate of origin stepper error:', stepErr);
                  }

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, getSubmittedNextDocument(res), isCertificateOfOriginStep
                  );

                  targetList = targetList.map((s) => {
                    if (isCertificateOfOriginStep(s)) {
                      return {
                        ...s,
                        status: 'completed',
                        is_enabled: true,
                        isEnabled: true,
                        is_locked: false,
                        locked: false,
                      };
                    }
                    if (nextStepToSelect && isSameWorkflowStep(s, nextStepToSelect)) {
                      return {
                        ...s,
                        is_enabled: true,
                        isEnabled: true,
                        is_locked: false,
                        locked: false,
                      };
                    }
                    return s;
                  });
                  setSteps(targetList);

                  if (nextStepToSelect && targetIdx >= 0) {
                    const enabledNextStep: StepperDocumentItem = {
                      ...nextStepToSelect,
                      is_enabled: true,
                      isEnabled: true,
                      is_locked: false,
                      locked: false,
                    };
                    handleSelectStep(enabledNextStep, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* W & Q Certificate Document Form: Visible when W & Q Certificate Step is active */}
        <DraftFormPane active={isWqCertificate} {...formPaneProps('wq-certificate', isWqCertificate)}>
            <WqCertificateDocumentForm
              key="draft-form-wq-certificate"
              dataVersion={wqCertificateVersion}
              initialData={
                formRevisions['wq-certificate']
                  ? wqCertificateData
                  : wqCertificateData && Object.keys(wqCertificateData).length > 2
                  ? { ...mergedWqCertificateData, ...wqCertificateData }
                  : initialWqCertificateData && Object.keys(initialWqCertificateData).length > 2
                  ? { ...mergedWqCertificateData, ...initialWqCertificateData }
                  : mergedWqCertificateData || wqCertificateData || initialWqCertificateData || null
              }
              wqCertificateId={canonicalWqCertificateId || ''}
              certificateOfOriginId={canonicalCertificateOfOriginId}
              fumigationCertificateId={canonicalFumigationCertificateId}
              phytoCertificateId={canonicalPhytoCertificateId}
              packingListId={canonicalPackingListId}
              commercialInvoiceId={canonicalCommercialInvoiceId}
              customInvoiceId={canonicalCustomInvoiceId}
              shipmentInstructionId={canonicalShipmentInstructionId}
              proformaId={canonicalProformaId}
              contractId={canonicalContractId}
              confirmationId={effectiveConfirmationId}
              steps={steps}
              selectedStep={selectedStep}
              onUpdateSteps={handleUpdateSteps}
              onSelectStep={handleSelectStep}
              sellers={initialSellers}
              buyers={initialBuyers}
              products={initialProducts}
              paymentTerms={initialPaymentTerms}
              currencies={initialCurrencies}
              shippingTerms={shippingTerms}
              lang={lang}
              dict={dict}
              readOnly={false}
              onSaveSuccess={(savedId, savedData) => {
              markFormSaved();
                if (savedId) {
                  setWqCertificateData((prev: any) => ({
                    ...(prev || {}),
                    ...(savedData || {}),
                    id: String(savedId),
                    wq_certificate_id: String(savedId),
                    _is_wq_certificate_loaded: true,
                  }));
                  setSteps((prevSteps) =>
                    prevSteps.map((s) =>
                      isWqCertificateStep(s)
                        ? { ...s, redirect_id: String(savedId), redirectId: String(savedId), status: s.status || 'draft' }
                        : s
                    )
                  );
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    const cleanSavedId = sanitizeDocId(savedId);
                    const targetWorkflowId = rootWorkflowId || cleanSavedId || canonicalWqCertificateId;
                    if (targetWorkflowId && !isInvalidPlaceholder(targetWorkflowId)) {
                      url.searchParams.set('id', targetWorkflowId);
                    }
                    if (url.searchParams.get('step') === 'wq-certificate') {
                      url.searchParams.set('step', 'wq-certificate');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
              }}
              onSaveDraft={async (formData: any) => {
                const wqStep = steps.find(isWqCertificateStep);
                const parentIds = new Set(
                  [canonicalCertificateOfOriginId, canonicalFumigationCertificateId, canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  canonicalWqCertificateId ||
                  sanitizeDocId(
                    wqCertificateData?.wq_certificate_id ||
                    (wqCertificateData?.wq_certificate_number ? wqCertificateData?.id : '')
                  ) ||
                  getStepSelfId(wqStep) ||
                  extractStepRedirectId(wqStep) ||
                  wqStep?.redirect_id ||
                  (wqStep as any)?.redirectId ||
                  extractLinkedWqCertificateId(wqCertificateData) ||
                  effectiveConfirmationId ||
                  canonicalContractId ||
                  rootWorkflowId;

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const res = await saveWqCertificateDraftAction(formData, lang, validEffectiveId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.wq_certificate_id;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isWqCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: s.status || 'draft' }
                          : s
                      )
                    );

                    let freshData = res.data;
                    try {
                      const freshRes = await getWqCertificateAction(cleanNewId, lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    } catch {
                      // fallback
                    }

                    setWqCertificateData((prev: any) => ({
                      ...(prev || {}),
                      ...(formData || {}),
                      ...(freshData || {}),
                      id: cleanNewId,
                      wq_certificate_id: cleanNewId,
                      _is_wq_certificate_loaded: true,
                    }));
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('id', rootWorkflowId || cleanNewId);
                      url.searchParams.set('step', 'wq-certificate');
                      window.history.replaceState(null, '', url.toString());
                    }
                  }
                }
                return res;
              }}
              onSubmitWqCertificate={async (formData: any, id?: string) => {
                const cleanPassed = sanitizeDocId(id);
                const wqStep = steps.find(isWqCertificateStep);
                const parentIds = new Set(
                  [canonicalCertificateOfOriginId, canonicalFumigationCertificateId, canonicalPhytoCertificateId, canonicalPackingListId, canonicalCommercialInvoiceId, canonicalCustomInvoiceId, canonicalBillOfLadingId, canonicalShipmentInstructionId, canonicalProformaId, canonicalContractId, effectiveConfirmationId, rootWorkflowId]
                    .map((x) => sanitizeDocId(x))
                    .filter(Boolean)
                );
                const activeDocId =
                  (cleanPassed && !parentIds.has(cleanPassed) ? cleanPassed : '') ||
                  canonicalWqCertificateId ||
                  sanitizeDocId(
                    wqCertificateData?.wq_certificate_id ||
                    (wqCertificateData?.wq_certificate_number ? wqCertificateData?.id : '')
                  ) ||
                  getStepSelfId(wqStep) ||
                  extractStepRedirectId(wqStep) ||
                  wqStep?.redirect_id ||
                  (wqStep as any)?.redirectId ||
                  extractLinkedWqCertificateId(wqCertificateData);

                const validEffectiveId =
                  activeDocId &&
                  !parentIds.has(activeDocId) &&
                  !/^(contract|confirmation|new-confirmation|sales-contract|trade-confirmation|proforma|shipment|shipment-instruction|custom|custom-invoice|commercial|commercial-invoice|packing|packing-list|phyto|phyto-certificate|fumigation|fumigation-certificate|certificate-of-origin|certificate_of_origin|origin|wq|wq-certificate|wq_certificate|weight|invoice|step-\d+|null|undefined|nan|\[object object\])$/i.test(activeDocId)
                    ? activeDocId
                    : undefined;

                const submitTargetId = validEffectiveId || undefined;

                const res = await submitWqCertificateAction(formData, lang, submitTargetId);
                if (finalizeLeaveIfPending(res)) return res;
                if (res?.success) {
                  const newId = res.id || res.data?.id || res.data?.wq_certificate_id || validEffectiveId;
                  if (newId) {
                    const cleanNewId = String(newId);
                    setSteps((prevSteps) =>
                      prevSteps.map((s) =>
                        isWqCertificateStep(s)
                          ? { ...s, redirect_id: cleanNewId, redirectId: cleanNewId, status: 'completed' }
                          : s
                      )
                    );
                  }
                  let freshData = res.data;
                  try {
                    if (newId) {
                      const freshRes = await getWqCertificateAction(String(newId), lang);
                      if (freshRes?.success && freshRes.data) {
                        freshData = freshRes.data;
                      }
                    }
                  } catch (e) {
                    console.warn('[DocumentDraftWorkspace] Re-fetch W & Q certificate after submit warning:', e);
                  }
                  if (freshData) {
                    setWqCertificateData(freshData);
                  }

                  let targetList = steps;
                  try {
                    const stepperRes = await getStepperListAction({
                      action: workflowAnchorType,
                      step: String(workflowAnchorId),
                      lang,
                    });
                    if (stepperRes?.success && stepperRes.data && stepperRes.data.length > 0 && isRealStepperList(stepperRes.data)) {
                      targetList = mergeStepperWithHidden(stepperRes.data, steps);
                    }
                  } catch (stepErr) {
                    console.error('[DocumentDraftWorkspace] Post-submit W & Q certificate stepper error:', stepErr);
                  }

                  const visibleList = targetList.filter(isVisibleWorkflowStep);
                  const { nextStepToSelect, targetIdx } = resolveSubmittedNextStep(
                    visibleList, getSubmittedNextDocument(res), isWqCertificateStep
                  );

                  targetList = targetList.map((s) => {
                    if (isWqCertificateStep(s)) {
                      return {
                        ...s,
                        status: 'completed',
                        is_enabled: true,
                        isEnabled: true,
                        is_locked: false,
                        locked: false,
                      };
                    }
                    if (nextStepToSelect && isSameWorkflowStep(s, nextStepToSelect)) {
                      return {
                        ...s,
                        is_enabled: true,
                        isEnabled: true,
                        is_locked: false,
                        locked: false,
                      };
                    }
                    return s;
                  });
                  setSteps(targetList);

                  if (nextStepToSelect && targetIdx >= 0) {
                    const enabledNextStep: StepperDocumentItem = {
                      ...nextStepToSelect,
                      is_enabled: true,
                      isEnabled: true,
                      is_locked: false,
                      locked: false,
                    };
                    handleSelectStep(enabledNextStep, targetIdx, { skipEnabledCheck: true });
                  }
                }
                return res;
              }}
            />
        </DraftFormPane>

        {/* Subsequent Workflow Steps View (Post-W & Q Certificate): Clean placeholder */}
        <div className={`w-full h-full flex-col ${!isConfirmation && !isContract && !isProforma && !isShipmentInstruction && !isBillOfLading && !isCustomInvoice && !isCommercialInvoice && !isPackingList && !isPhytoCertificate && !isFumigationCertificate && !isCertificateOfOrigin && !isWqCertificate ? 'flex' : 'hidden'}`} />
      </div>

      {/* 
        Right Side: Desktop Stepper Card
        - Rendered only on desktop (lg and up) to avoid taking 100% height and squashing form on mobile
      */}
      <aside 
        id="draft-stepper-card"
        className="hidden lg:flex w-[260px] xl:w-[280px] 2xl:w-[300px] shrink-0 h-full min-h-0 bg-card border border-border rounded-xl shadow-xs flex-col relative z-20"
      >
        {/* Stepper Viewport (pinned header with internal scrollable list) */}
        <div className="w-full h-full flex flex-col p-2.5 sm:p-3 min-h-0">
          <DocumentStatusStepper
            stepperType={workflowAnchorType}
            stepperId={workflowAnchorId}
            stepId={workflowAnchorId}
            confirmationId={effectiveConfirmationId}
            initialSteps={steps}
            currentStepIndex={selectedStepIndex}
            selectedStep={selectedStep}
            activeDocNumber={stepperHeaderDocNumber}
            onSelectStep={handleSelectStep}
            onUpdateSteps={handleUpdateSteps}
            lang={lang}
            dict={dict}
            confirmationNumber={resolvedConfirmationNumber}
            contractNumber={activeStepContractNumber}
            isContractStep={isContract}
            documentsListDisabled={documentsListDisabled}
          />
        </div>
      </aside>
    </div>

    {showUnsavedModal && (
      <div
        className="fixed inset-0 z-[1000002] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        aria-describedby="unsaved-changes-desc"
        onClick={() => {
          if (!isSavingBeforeLeave) {
            pendingNavigationRef.current = null;
            setShowUnsavedModal(false);
          }
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative bg-card text-foreground rounded-3xl p-6 sm:p-7 w-[92vw] sm:w-[440px] shadow-2xl border border-border animate-in fade-in zoom-in-95 duration-200 mx-auto flex flex-col items-center text-center my-auto max-h-[90vh] overflow-y-auto"
        >
          <button
            type="button"
            disabled={isSavingBeforeLeave}
            onClick={() => {
              pendingNavigationRef.current = null;
              setShowUnsavedModal(false);
            }}
            aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>

          <div className="w-16 h-16 bg-yellow-500/10 dark:bg-yellow-500/20 rounded-full flex items-center justify-center shrink-0 text-yellow-500 dark:text-yellow-400 mb-4">
            <i className="fa-solid fa-triangle-exclamation text-3xl" />
          </div>

          <h3 id="unsaved-changes-title" className="text-[19px] font-bold text-foreground mb-2 leading-none">
            {dict?.smart_docs?.unsaved_changes_title || 'Unsaved Changes'}
          </h3>

          <p id="unsaved-changes-desc" className="text-foreground/70 text-[14.5px] leading-relaxed break-words mb-6 w-full">
            {dict?.smart_docs?.unsaved_changes_description ||
              'You have unsaved changes in this document. Would you like to save your draft before leaving, or discard the changes?'}
          </p>

          <div className="flex flex-col-reverse sm:flex-row w-full gap-2.5">
            <button
              type="button"
              disabled={isSavingBeforeLeave}
              onClick={handleDiscardAndLeave}
              className="flex-1 py-2.5 px-3 rounded-xl border border-brand-red/30 bg-brand-red/10 hover:bg-brand-red/20 text-brand-red font-semibold text-[14px] shadow-sm active:scale-[0.98] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <i className="fa-solid fa-trash-can text-xs" />
              <span>{dict?.smart_docs?.discard_and_leave || 'Discard & Leave'}</span>
            </button>
            <button
              type="button"
              disabled={isSavingBeforeLeave}
              onClick={handleSaveAndLeave}
              className="flex-1 py-2.5 px-3 rounded-xl bg-primary hover:opacity-90 text-primary-foreground font-semibold text-[14px] shadow-sm active:scale-[0.98] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSavingBeforeLeave ? (
                <i className="fa-solid fa-spinner fa-spin text-xs" />
              ) : (
                <i className="fa-solid fa-floppy-disk text-xs" />
              )}
              <span>
                {isSavingBeforeLeave
                  ? dict?.common?.saving || 'Saving...'
                  : dict?.smart_docs?.save_and_leave || 'Save & Leave'}
              </span>
            </button>
          </div>
        </div>
      </div>
    )}
    </div>
  );
}

export default DocumentDraftWorkspace;
