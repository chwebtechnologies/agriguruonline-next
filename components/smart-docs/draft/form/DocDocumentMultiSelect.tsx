'use client';

import React, { useState, useRef, useMemo, useCallback } from 'react';

export interface DocDocumentMultiSelectProps {
  value: string[];
  onChange: (docs: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function DocDocumentMultiSelect({
  value = [],
  onChange,
  disabled = false,
  placeholder = 'Enter Document',
}: DocDocumentMultiSelectProps) {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const effectiveList = useMemo(
    () => [...new Set(value.map((doc) => doc.trim().toUpperCase()).filter(Boolean))],
    [value]
  );

  /**
   * Parses raw user text into clean document names:
   * - Splits by comma (,), semicolon (;), or newline (\n)
   * - Preserves multi-word names intact (e.g. "Proforma Invoice", "Bill Of Lading")
   * - Strips leading bullets or numbers (e.g. "1. Proforma Invoice" -> "PROFORMA INVOICE")
   */
  const parseDocumentTokens = useCallback((text: string): string[] => {
    if (!text || !text.trim()) return [];

    const rawTokens = text.split(/[\n,;]+/);
    const parsed: string[] = [];

    for (const token of rawTokens) {
      if (!token) continue;
      const cleaned = token
        .replace(/^\s*(?:\d+[\.\)]|[-•*])\s*/, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (cleaned.length > 0) {
        parsed.push(cleaned.toUpperCase());
      }
    }

    return parsed;
  }, []);

  /**
   * Adds parsed document tokens to the document list without duplicates
   */
  const addDocumentsFromText = useCallback(
    (text: string) => {
      if (disabled) return;
      const tokens = parseDocumentTokens(text);
      if (tokens.length === 0) return;

      const existingSet = new Set(effectiveList.map((d) => d.toUpperCase()));
      const toAdd: string[] = [];

      for (const doc of tokens) {
        if (!existingSet.has(doc.toUpperCase())) {
          existingSet.add(doc.toUpperCase());
          toAdd.push(doc);
        }
      }

      if (toAdd.length > 0) {
        onChange([...effectiveList, ...toAdd]);
      }
      setInputValue('');
      inputRef.current?.focus();
    },
    [disabled, parseDocumentTokens, effectiveList, onChange]
  );

  /**
   * Removes a document from the unified list
   */
  const removeDoc = useCallback(
    (docName: string) => {
      if (disabled) return;
      const target = docName.trim().toUpperCase();
      const updated = effectiveList.filter((d) => d.toUpperCase() !== target);
      onChange(updated);
    },
    [disabled, effectiveList, onChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (disabled || e.nativeEvent.isComposing) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      if (inputValue.trim()) {
        addDocumentsFromText(inputValue);
      }
    } else if (e.key === ',' || e.key === ';') {
      if (inputValue.trim()) {
        e.preventDefault();
        addDocumentsFromText(inputValue);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && (pasted.includes(',') || pasted.includes(';') || pasted.includes('\n'))) {
      e.preventDefault();
      const combined = (inputValue.trim() ? `${inputValue.trim()}, ` : '') + pasted;
      addDocumentsFromText(combined);
    }
  };

  const isAddEnabled = !disabled && Boolean(inputValue.trim());
  const inputStyle = 'col-start-1 row-start-1 min-w-0 w-full whitespace-pre-wrap wrap-anywhere text-[14px] font-medium uppercase tracking-wide';

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Dotted Underline Input Matching Contract Form Inputs */}
      <div
        className={`w-full py-1 min-h-[32px] flex items-center justify-between gap-3 border-b-2 border-dotted transition-colors bg-transparent ${
          disabled
            ? 'border-muted-foreground/30 opacity-60 cursor-not-allowed'
            : isFocused
            ? 'border-primary'
            : 'border-primary/70 dark:border-primary/80 hover:border-primary'
        }`}
      >
        <div className="grid min-w-0 flex-1 grid-cols-1">
          <span aria-hidden="true" className={`invisible ${inputStyle}`}>
            {inputValue + '\u200b'}
          </span>
          <textarea
            ref={inputRef}
            rows={1}
            cols={1}
            value={inputValue}
            disabled={disabled}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(e) => setInputValue(e.target.value.replace(/[\r\n]/g, ''))}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            aria-label={placeholder}
            className={`block self-stretch resize-none bg-transparent border-none outline-none text-foreground placeholder:font-normal placeholder:text-muted-foreground/50 disabled:cursor-not-allowed ${inputStyle}`}
          />
        </div>

        <button
          type="button"
          disabled={!isAddEnabled}
          onClick={() => addDocumentsFromText(inputValue)}
          className={`flex items-center gap-1 text-[13px] sm:text-[14px] font-semibold transition-colors shrink-0 select-none ${
            isAddEnabled
              ? 'text-primary hover:text-primary-hover cursor-pointer'
              : 'text-muted-foreground/40 cursor-not-allowed'
          }`}
          title="Add document"
        >
          <i className="fa-solid fa-plus text-xs" />
          <span>Add</span>
        </button>
      </div>

      {effectiveList.length > 0 ? (
        <ol
          role="list"
          className="grid grid-cols-1 gap-x-6 gap-y-1.5 px-1 pt-1 text-[13px] sm:text-[14px] uppercase tracking-wide md:grid-flow-col md:grid-cols-2 md:grid-rows-(--document-grid-rows)"
          style={{ '--document-grid-rows': `repeat(${Math.ceil(effectiveList.length / 2)}, auto)` } as React.CSSProperties}
        >
          {effectiveList.map((doc, idx) => (
            <li key={doc} className="flex min-w-0 items-baseline gap-2.5 py-1 font-semibold text-foreground">
              <span aria-hidden="true" className="min-w-[3ch] shrink-0 whitespace-nowrap font-bold tabular-nums text-muted-foreground/90">
                {idx + 1}.
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">{doc}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeDoc(doc)}
                  title={`Remove ${doc}`}
                  aria-label={`Remove ${doc}`}
                  className="text-destructive hover:opacity-80 text-[12px] px-1 py-0.5 cursor-pointer transition-opacity shrink-0"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="text-[12px] text-muted-foreground/60 italic py-1 px-1">
          No documents added yet.
        </div>
      )}
    </div>
  );
}

export default DocDocumentMultiSelect;
