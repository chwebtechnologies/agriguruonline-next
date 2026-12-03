'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useId } from 'react';

export function isRawDbId(str?: string | null): boolean {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (!s || s === '[object Object]' || s === 'undefined' || s === 'null') return true;
  // CUID or CUID2 (e.g. c..., cm..., cl...)
  if (/^c[a-z0-9]{15,36}$/i.test(s)) return true;
  // Standard UUID (8-4-4-4-12)
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;
  // Hex strings of 16-64 chars (e.g. Mongo ObjectId 24-char, MD5, SHA)
  if (/^[0-9a-f]{16,64}$/i.test(s)) return true;
  // Generic DB ID / hash / token with no spaces, 14+ alphanumeric chars
  if (!s.includes(' ') && s.length >= 14 && /^[a-z0-9_-]+$/i.test(s)) return true;
  // Common entity ID prefixes: prod_..., port_..., user_..., etc.
  if (/^(usr|user|prod|product|seller|buyer|party|port|pack|pay|conf|cont|doc)_[a-z0-9_-]+$/i.test(s)) return true;
  return false;
}

export interface DocSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  badge?: string;
  searchText?: string;
}

export interface DocUnderlineSelectProps {
  options: (DocSelectOption | string)[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string | null;
  isChanged?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  dropdownClassName?: string;
  tabIndex?: number;
  id?: string;
  ariaLabel?: string;
  loading?: boolean;
  showEditOption?: boolean;
  onEditOption?: (option: DocSelectOption, e: React.MouseEvent) => void;
  showAddNew?: boolean;
  addNewLabel?: string;
  onAddNew?: () => void;
  allowCustom?: boolean;
  align?: 'left' | 'center' | 'right';
  displayValue?: string;
  uppercase?: boolean;
}

export function DocUnderlineSelect({
  options = [],
  value,
  displayValue,
  onChange,
  placeholder = 'Select an option',
  disabled = false,
  error = null,
  isChanged = false,
  searchable = true,
  searchPlaceholder = 'Search...',
  className = '',
  dropdownClassName = '',
  tabIndex = 0,
  id,
  ariaLabel,
  loading = false,
  showEditOption = false,
  onEditOption,
  showAddNew = false,
  addNewLabel = 'Add New',
  onAddNew,
  allowCustom = false,
  align = 'left',
  uppercase = false,
}: DocUnderlineSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lastKnownLabelRef = useRef<Record<string, string>>({});
  const generatedId = useId();
  const selectId = id || generatedId;

  // Normalize options
  const normalizedOptions: DocSelectOption[] = options
    .map((opt: any) => {
      if (typeof opt === 'string') {
        const clean = opt.trim();
        if (!clean || clean === '[object Object]' || clean === 'undefined' || clean === 'null') {
          return null;
        }
        return { value: clean, label: clean };
      }
      if (!opt || typeof opt !== 'object') return null;
      const rawVal = opt.value ?? opt.id ?? opt._id ?? opt.code ?? opt.currency_id ?? opt.packing_type_id ?? opt.loading_port_id ?? opt.destination_port_id ?? '';
      const rawLbl = opt.label ?? opt.port_name ?? opt.portName ?? opt.packing_type ?? opt.packingType ?? opt.currency ?? opt.currency_name ?? opt.currencyName ?? opt.name ?? opt.title ?? opt.value ?? rawVal;
      
      const val = typeof rawVal === 'string' ? rawVal.trim() : typeof rawVal === 'number' ? String(rawVal) : '';
      const lbl = typeof rawLbl === 'string' ? rawLbl.trim() : typeof rawLbl === 'number' ? String(rawLbl) : '';
      
      let cleanVal = val === '[object Object]' ? '' : val;
      let cleanLbl = lbl === '[object Object]' ? cleanVal : lbl;

      if (!cleanVal && !cleanLbl) return null;

      // If cleanLbl is equal to a raw ID, check if human readable subLabel or name exists
      if (cleanLbl && isRawDbId(cleanLbl)) {
        const humanName = opt.name || opt.title || opt.subLabel || opt.code || (typeof opt.country === 'string' ? opt.country : opt.country?.name);
        if (humanName && typeof humanName === 'string' && humanName.trim() && !isRawDbId(humanName.trim())) {
          cleanLbl = humanName.trim();
        }
      }

      const upperVal = cleanVal.toUpperCase().trim();
      const upperLbl = cleanLbl.toUpperCase().trim();
      if (upperVal === 'US DOLLAR' || upperVal === 'US DOLLARS') {
        cleanVal = 'USD';
      }
      if (upperLbl === 'US DOLLAR' || upperLbl === 'US DOLLARS' || upperLbl === 'US DOLLAR ($)') {
        cleanLbl = 'USD ($)';
      }

      const rawSub = opt.subLabel ?? opt.country ?? opt.description;
      const cleanSub =
        typeof rawSub === 'string'
          ? rawSub.trim()
          : typeof rawSub === 'object' && rawSub !== null
          ? String(rawSub.name || rawSub.country_name || rawSub.label || rawSub.title || '').trim()
          : '';

      return {
        ...opt,
        value: cleanVal || cleanLbl,
        label: cleanLbl || cleanVal,
        subLabel: cleanSub || undefined,
        badge: typeof opt.badge === 'string' ? opt.badge : undefined,
      };
    })
    .filter((opt): opt is DocSelectOption => opt !== null);

  // Filter options based on search query
  const filteredOptions = normalizedOptions.filter((opt) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      opt.label.toLowerCase().includes(q) ||
      (opt.subLabel && opt.subLabel.toLowerCase().includes(q)) ||
      (opt.badge && opt.badge.toLowerCase().includes(q)) ||
      (opt.searchText && opt.searchText.toLowerCase().includes(q))
    );
  });

  const rawValStr = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
  const upperInputVal = rawValStr.toUpperCase();
  const isUsdInput = upperInputVal === 'USD' || upperInputVal === 'US DOLLAR' || upperInputVal === 'US DOLLARS';

  const selectedOption = normalizedOptions.find(
    (opt) =>
      String(opt.value) === String(value) ||
      (!!value && String((opt as any).id || '') === String(value)) ||
      (!!value && String((opt as any)._id || '') === String(value)) ||
      (!!value && String((opt as any).bank_details_id || '') === String(value)) ||
      (!!value && String((opt as any).bank_account_id || '') === String(value)) ||
      (isUsdInput && (String(opt.value).toUpperCase() === 'USD' || String((opt as any).code || '').toUpperCase() === 'USD')) ||
      (!!value && String((opt as any).code || '').toUpperCase() === String(value).toUpperCase()) ||
      (!!value && String(opt.label).toLowerCase() === String(value).toLowerCase()) ||
      (!!value && (upperInputVal === '20_FT_FCL' || upperInputVal === 'FCL_20_FT') && (String(opt.value).toUpperCase().includes('20') || String(opt.label).toUpperCase().includes('20'))) ||
      (!!value && (upperInputVal === '40_FT_FCL' || upperInputVal === 'FCL_40_FT') && (String(opt.value).toUpperCase().includes('40') || String(opt.label).toUpperCase().includes('40'))) ||
      (!!value && (upperInputVal === 'VESSEL' || upperInputVal === 'BULK') && (String(opt.value).toUpperCase().includes('VESSEL') || String(opt.label).toUpperCase().includes('VESSEL')))
  );

  const exactMatch = normalizedOptions.some(
    (opt) =>
      opt.label.toLowerCase() === search.trim().toLowerCase() ||
      opt.value.toLowerCase() === search.trim().toLowerCase()
  );

  const openDropdown = useCallback((initialSearch = '') => {
    if (disabled) return;
    setSearch(initialSearch);
    const curIndex = normalizedOptions.findIndex(
      (opt) =>
        String(opt.value) === String(value) ||
        (!!value && String((opt as any).id || '') === String(value)) ||
        (!!value && String((opt as any)._id || '') === String(value)) ||
        (!!value && String((opt as any).bank_details_id || '') === String(value)) ||
        (!!value && String((opt as any).bank_account_id || '') === String(value)) ||
        (isUsdInput && (String(opt.value).toUpperCase() === 'USD' || String((opt as any).code || '').toUpperCase() === 'USD')) ||
        (!!value && String((opt as any).code || '').toUpperCase() === String(value).toUpperCase()) ||
        (!!value && String(opt.label).toLowerCase() === String(value).toLowerCase())
    );
    setHighlightedIndex(!initialSearch && curIndex >= 0 ? curIndex : 0);
    setIsOpen(true);
  }, [disabled, isUsdInput, normalizedOptions, value]);

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
    setSearch('');
    setHighlightedIndex(-1);
  }, []);

  // Close when clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, closeDropdown]);

  useLayoutEffect(() => {
    if (isOpen && searchable) searchInputRef.current?.focus();
  }, [isOpen, searchable]);

  // Keep highlightedIndex valid if filteredOptions length changes
  useEffect(() => {
    if (isOpen) {
      if (highlightedIndex >= filteredOptions.length) {
        setHighlightedIndex(filteredOptions.length > 0 ? 0 : -1);
      }
    }
  }, [isOpen, filteredOptions.length, highlightedIndex]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (isOpen && listRef.current && highlightedIndex >= 0) {
      const targetEl = listRef.current.querySelector<HTMLElement>(
        `[data-option-index="${highlightedIndex}"]`
      );
      if (targetEl) {
        targetEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  const handleSelect = useCallback(
    (val: string) => {
      onChange(val);
      closeDropdown();
      triggerRef.current?.focus();
    },
    [onChange, closeDropdown]
  );

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (searchable && e.key.length === 1 && e.key !== ' ' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      openDropdown(e.key);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openDropdown();
      } else {
        if (filteredOptions.length === 0) return;
        if (e.key === 'ArrowDown') {
          setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
        } else {
          setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        openDropdown();
      } else if (e.key === 'Enter') {
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          handleSelect(filteredOptions[highlightedIndex].value);
        } else if (filteredOptions.length > 0) {
          handleSelect(filteredOptions[0].value);
        }
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      closeDropdown();
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        handleSelect(filteredOptions[highlightedIndex].value);
      } else if (filteredOptions.length > 0) {
        handleSelect(filteredOptions[0].value);
      } else if (allowCustom && search.trim()) {
        handleSelect(search.trim());
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeDropdown();
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      closeDropdown();
    }
  };

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    // Prevent duplicate event handling if event originated from the search input
    if (e.target === searchInputRef.current) {
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeDropdown();
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        handleSelect(filteredOptions[highlightedIndex].value);
      } else if (filteredOptions.length > 0) {
        handleSelect(filteredOptions[0].value);
      }
    } else if (e.key === 'Tab') {
      closeDropdown();
    }
  };

  const [isFocused, setIsFocused] = useState(false);

  // Dotted underline matching AgriGuru brand theme
  let borderStyle =
    'border-b-2 border-dotted border-primary/70 dark:border-primary/80 hover:border-primary bg-transparent';

  if (error) {
    borderStyle = 'border-b-2 border-solid !border-brand-red text-brand-red bg-transparent';
  } else if (disabled) {
    borderStyle = 'border-b-2 border-dotted border-muted-foreground/30 opacity-60 cursor-not-allowed bg-transparent';
  } else if (isOpen || isFocused) {
    borderStyle = 'border-b-2 border-solid border-primary bg-transparent shadow-2xs';
  } else if (isChanged) {
    borderStyle = 'border-b-2 border-dotted border-primary bg-transparent';
  }

  const canShowEdit = (showEditOption || Boolean(onEditOption)) && Boolean(onEditOption);
  const canShowAddNew = (showAddNew || Boolean(onAddNew)) && Boolean(onAddNew);

  return (
    <div ref={containerRef} className={`relative inline-flex flex-col w-full group ${className}`}>
      {/* Trigger Button - Clearly indicates active state with solid border */}
      <button
        ref={triggerRef}
        type="button"
        id={selectId}
        disabled={disabled}
        tabIndex={tabIndex}
        onClick={() => !disabled && (isOpen ? closeDropdown() : openDropdown())}
        onKeyDown={handleTriggerKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        style={{ outline: 'none', boxShadow: 'none' }}
        className={`w-full flex items-center justify-between gap-1 px-1.5 py-0.5 min-h-[30px] text-[14px] rounded-t-sm transition-all duration-150 outline-none focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 ring-0 ring-offset-0 border-t-0 border-x-0 ${borderStyle} ${
          error
            ? '!border-brand-red focus:!border-brand-red focus:border-solid text-brand-red'
            : 'focus:border-solid focus:border-primary'
        } bg-transparent print:border-none ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        {(() => {
          if (loading && !selectedOption) {
            return (
              <span className="flex-1 flex items-center py-1">
                <span className="inline-block h-3.5 w-28 max-w-full bg-muted/60 dark:bg-muted/40 rounded animate-pulse" />
              </span>
            );
          }

          const displayText = (() => {
            const hasDisplayVal = Boolean(displayValue && typeof displayValue === 'string' && displayValue.trim() && !isRawDbId(displayValue.trim()));
            if (hasDisplayVal && (!selectedOption || isRawDbId(selectedOption.label))) {
              lastKnownLabelRef.current[String(value)] = displayValue!.trim();
              return displayValue!.trim();
            }
            if (selectedOption && selectedOption.label && selectedOption.label !== '[object Object]') {
              if (isRawDbId(selectedOption.label)) {
                const subOrName = selectedOption.subLabel || (selectedOption as any).name || (selectedOption as any).title || (hasDisplayVal ? displayValue!.trim() : '');
                if (subOrName && typeof subOrName === 'string' && subOrName.trim() && !isRawDbId(subOrName.trim())) {
                  lastKnownLabelRef.current[String(value)] = subOrName.trim();
                  return subOrName.trim();
                }
                return lastKnownLabelRef.current[String(value)] || (hasDisplayVal ? displayValue!.trim() : '') || selectedOption.label;
              }
              lastKnownLabelRef.current[String(value)] = selectedOption.label;
              return selectedOption.label;
            }
            if (hasDisplayVal) {
              lastKnownLabelRef.current[String(value)] = displayValue!.trim();
              return displayValue!.trim();
            }
            if (lastKnownLabelRef.current[String(value)]) {
              return lastKnownLabelRef.current[String(value)];
            }
            const cleanVal = typeof value === 'string' ? value.trim() : '';
            if (cleanVal && cleanVal !== '[object Object]' && cleanVal !== 'undefined' && cleanVal !== 'null') {
              const upperClean = cleanVal.toUpperCase();
              if (upperClean === 'US DOLLAR' || upperClean === 'US DOLLARS' || upperClean === 'USD') {
                return 'USD ($)';
              }
              if (upperClean === '20_FT_FCL' || upperClean === 'FCL_20_FT' || upperClean === '20_FT') {
                return '20 FT';
              }
              if (upperClean === '40_FT_FCL' || upperClean === 'FCL_40_FT' || upperClean === '40_FT') {
                return '40 FT';
              }
              if (upperClean === 'VESSEL' || upperClean === 'BULK') {
                return 'Vessel';
              }
              if (isRawDbId(cleanVal) || (!cleanVal.includes(' ') && cleanVal.length >= 14)) {
                return (hasDisplayVal ? displayValue!.trim() : '') || lastKnownLabelRef.current[cleanVal] || cleanVal;
              }
              return cleanVal;
            }
            return placeholder;
          })();

          const isSelectedOrHasDisplayValue = Boolean(
            displayText &&
            displayText !== placeholder &&
            !isRawDbId(displayText)
          );

          const alignClass = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

          return (
            <span
              className={`min-w-0 flex-1 whitespace-normal wrap-anywhere text-[14px] font-sans ${alignClass} ${
                error
                  ? 'font-semibold text-brand-red'
                  : isSelectedOrHasDisplayValue
                  ? 'font-semibold text-foreground'
                  : 'font-normal text-muted-foreground/50 uppercase'
              } ${uppercase && isSelectedOrHasDisplayValue ? 'uppercase' : ''}`}
            >
              {displayText}
            </span>
          );
        })()}
        <span className={`${error ? '!text-brand-red' : isOpen || isFocused ? 'text-primary scale-110 font-bold' : 'text-primary hover:text-primary-hover'} text-[11px] shrink-0 transition-all duration-200 flex items-center gap-1`}>
          <i
            className={`fa-solid fa-chevron-down transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {error && (
        <span className="text-[11px] text-brand-red font-semibold mt-1 px-0.5 tracking-tight animate-in fade-in duration-200 flex items-center gap-1.5">
          <i className="fa-solid fa-circle-exclamation text-[11px] shrink-0 text-brand-red" />
          <span className="text-brand-red">{error}</span>
        </span>
      )}

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={placeholder}
          onKeyDown={handleListKeyDown}
          style={{ transform: 'translate3d(0, 0, 0)', backfaceVisibility: 'hidden' }}
          className={`absolute left-0 top-full mt-1 text-left ${
            dropdownClassName || 'w-full min-w-[240px] max-w-[380px]'
          } bg-card border border-border rounded-lg shadow-lg z-50 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150 transform-gpu`}
        >
          {/* Search Box whenever searchable is true */}
          {searchable && (
            <div className="p-2 border-b border-border bg-muted/30">
              <div className="relative flex items-center">
                <i className="fa-solid fa-magnifying-glass text-muted-foreground text-xs absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  data-smart-docs-search
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setHighlightedIndex(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder}
                  style={{ outline: 'none' }}
                  className={`w-full pl-7 ${search ? 'pr-6' : 'pr-2.5'} py-1 text-[13px] sm:text-[14px] bg-background text-foreground border border-border rounded-md outline-none focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-[13px] sm:placeholder:text-[14px] placeholder:text-muted-foreground/50`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 text-muted-foreground hover:text-foreground text-xs"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <ul
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            className="max-h-56 overflow-y-auto overscroll-contain py-1 text-xs custom-scrollbar dropdown-scrollbar [scrollbar-gutter:stable]"
          >
            {allowCustom && search.trim() && !exactMatch && (
              <li
                role="option"
                onClick={() => {
                  handleSelect(search.trim());
                  setSearch('');
                }}
                className="px-3 py-1.5 cursor-pointer flex items-center gap-2 text-xs font-semibold text-primary hover:bg-primary/10 border-b border-border/60 transition-colors"
              >
                <i className="fa-solid fa-plus text-[10px]" />
                <span className="truncate">Use &ldquo;{search.trim()}&rdquo;</span>
              </li>
            )}
            {loading && filteredOptions.length === 0 ? (
              <div className="p-2.5 space-y-2 animate-pulse">
                <div className="h-3.5 bg-muted/60 dark:bg-muted/40 rounded w-3/4" />
                <div className="h-3.5 bg-muted/50 dark:bg-muted/30 rounded w-1/2" />
                <div className="h-3.5 bg-muted/40 dark:bg-muted/20 rounded w-2/3" />
              </div>
            ) : filteredOptions.length === 0 && (!allowCustom || !search.trim()) ? (
              <li className="px-3 py-2 text-center text-muted-foreground italic text-xs">
                {options.length === 0 ? 'No options available' : 'No matching options'}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected =
                  opt.value === value || (!!value && opt.label === value);
                const isHighlighted = idx === highlightedIndex;

                return (
                  <li
                    key={opt.value}
                    data-option-index={idx}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`px-3 py-1.5 cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-primary/10 text-primary font-semibold'
                        : isHighlighted
                        ? 'bg-muted text-foreground'
                        : 'text-foreground hover:bg-muted/60'
                    }`}
                  >
                    <div className="flex flex-col min-w-0 flex-1 text-left">
                      <span className="truncate font-semibold text-foreground text-xs leading-tight">
                        {opt.label}
                      </span>
                      {opt.subLabel && (
                        <span className="text-[10.5px] text-muted-foreground/85 line-clamp-2 leading-tight mt-0.5 whitespace-normal">
                          {opt.subLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span className="text-[9px] px-1 py-0.5 rounded-sm bg-muted text-muted-foreground font-medium">
                          {opt.badge}
                        </span>
                      )}
                      {canShowEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            closeDropdown();
                            onEditOption?.(opt, e);
                          }}
                          title="Edit"
                          aria-label={`Edit ${opt.label}`}
                          className="w-5 h-5 flex items-center justify-center text-muted-foreground/70 hover:text-primary hover:bg-primary/10 rounded transition-colors"
                        >
                          <i className="fa-solid fa-pen-to-square text-[11px]" />
                        </button>
                      )}
                      {isSelected && (
                        <i className="fa-solid fa-check text-primary text-xs shrink-0" />
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>

          {/* Add New Option Footer - completely separate from scroll list to avoid overlap/bleed-through */}
          {canShowAddNew && (
            <div className="border-t border-border bg-card p-1 shrink-0 relative z-10 shadow-xs">
              <button
                type="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  closeDropdown();
                  onAddNew?.();
                }}
                className="w-full px-3 py-2 cursor-pointer flex items-center gap-2 text-primary font-semibold hover:bg-primary/10 active:bg-primary/20 rounded-md transition-colors select-none text-left text-xs"
              >
                <i className="fa-solid fa-plus text-xs shrink-0" />
                <span className="truncate">{addNewLabel}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DocUnderlineSelect;
