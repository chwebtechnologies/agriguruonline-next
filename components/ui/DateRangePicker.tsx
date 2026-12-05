'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isWithinInterval,
  isAfter,
  isBefore,
  startOfWeek,
  endOfWeek,
  addDays,
} from 'date-fns';

export interface DateRangePickerProps {
  startDate: Date | null;
  endDate: Date | null;
  onChange: (start: Date | null, end: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
  tabIndex?: number;
  variant?: 'default' | 'underline';
  formatString?: string;
  error?: string | null;
  className?: string;
  id?: string;
  ariaLabel?: string;
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
  placeholder = 'SELECT DATE RANGE',
  disabled = false,
  tabIndex = 0,
  variant = 'default',
  formatString,
  error = null,
  className = '',
  id,
  ariaLabel,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState<Date>(startDate || new Date());
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [activeDate, setActiveDate] = useState<Date>(startDate || new Date());
  const [isFocused, setIsFocused] = useState(false);

  const [position, setPosition] = useState({ top: 0, left: 0, maxHeight: undefined as number | undefined });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync currentMonth and activeDate when startDate changes
  useEffect(() => {
    if (startDate) {
      setCurrentMonth(startDate);
      setActiveDate(startDate);
    }
  }, [startDate]);

  // Click outside and focus outside listener to close picker immediately
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const dropdown = dropdownRef.current;
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        dropdown &&
        !dropdown.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleFocusOutside = (event: FocusEvent) => {
      const dropdown = dropdownRef.current;
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        dropdown &&
        !dropdown.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('focusin', handleFocusOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('focusin', handleFocusOutside);
    };
  }, []);

  const inquiryDialog = isOpen ? containerRef.current?.closest<HTMLElement>('[data-inquiry-dialog]') : null;

  useLayoutEffect(() => {
    if (!isOpen || disabled) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const dropdown = dropdownRef.current;
      if (!trigger || !dropdown) return;
      const rect = trigger.getBoundingClientRect();
      const scrollArea = trigger.closest('[data-inquiry-scroll]')?.getBoundingClientRect();
      if (scrollArea && (rect.bottom <= scrollArea.top || rect.top >= scrollArea.bottom)) {
        setIsOpen(false);
        return;
      }

      // The root CSS zoom scales popup styles, while anchor rectangles are in viewport pixels.
      const zoom = dropdown.currentCSSZoom || Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
      const { width, height } = dropdown.getBoundingClientRect();
      const topBelow = rect.bottom + 6;
      const bottomAbove = rect.top - 6;
      const viewportBottom = window.innerHeight - 12;
      const panel = trigger.closest('[data-inquiry-panel]')?.getBoundingClientRect();
      const minLeft = panel?.left ?? 12;
      const rightEdge = panel?.right ?? window.innerWidth - 12;
      const preferredLeft = panel && rect.left + width > rightEdge ? rect.right - width : rect.left;
      const left = Math.max(minLeft, Math.min(preferredLeft, rightEdge - width));

      let top = Math.max(12, Math.min(topBelow, viewportBottom - height));
      let maxHeight: number | undefined;
      if (panel) {
        const fullHeight = height + (dropdown.scrollHeight - dropdown.clientHeight) * zoom;
        const spaceBelow = viewportBottom - topBelow;
        const spaceAbove = bottomAbove - 12;
        const opensBelow = spaceBelow >= fullHeight || spaceBelow >= spaceAbove;
        const availableHeight = opensBelow ? spaceBelow : spaceAbove;
        maxHeight = availableHeight / zoom;
        const visibleHeight = Math.min(fullHeight, availableHeight);
        top = opensBelow ? topBelow : bottomAbove - visibleHeight;
      } else if (topBelow + height > viewportBottom && bottomAbove - height >= 12) {
        top = bottomAbove - height;
      }

      const next = { top: top / zoom, left: left / zoom, maxHeight };
      setPosition(current => current.top === next.top && current.left === next.left && current.maxHeight === next.maxHeight
        ? current
        : next);
    };

    updatePosition();
    dropdownRef.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(updatePosition);
    if (dropdownRef.current) observer.observe(dropdownRef.current);
    if (triggerRef.current) observer.observe(triggerRef.current);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, disabled]);

  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  // Automatically page month if activeDate goes beyond visible calendar view
  const ensureDateVisible = (targetDate: Date) => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const viewStart = startOfMonth(currentMonth);
    const viewEnd = endOfMonth(isMobile ? currentMonth : addMonths(currentMonth, 1));

    if (isBefore(targetDate, viewStart)) {
      setCurrentMonth(startOfMonth(targetDate));
    } else if (isAfter(targetDate, viewEnd)) {
      setCurrentMonth(isMobile ? startOfMonth(targetDate) : subMonths(startOfMonth(targetDate), 1));
    }
  };

  const handleDateClick = (date: Date) => {
    setActiveDate(date);
    if (!startDate || (startDate && endDate)) {
      // Begin new range selection with single date
      onChange(date, null);
    } else if (startDate && !endDate) {
      // Second date selection completes the range
      if (isBefore(date, startDate)) {
        onChange(date, startDate);
      } else {
        onChange(startDate, date);
      }
      setIsOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  const handleKeyboardNavigation = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    let handled = true;
    const currentActive = activeDate || startDate || new Date();

    switch (e.key) {
      case 'ArrowLeft': {
        const next = addDays(currentActive, -1);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'ArrowRight': {
        const next = addDays(currentActive, 1);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'ArrowUp': {
        const next = addDays(currentActive, -7);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'ArrowDown': {
        const next = addDays(currentActive, 7);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'PageUp': {
        const next = subMonths(currentActive, 1);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'PageDown': {
        const next = addMonths(currentActive, 1);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'Home': {
        const next = startOfMonth(currentActive);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'End': {
        const next = endOfMonth(currentActive);
        setActiveDate(next);
        ensureDateVisible(next);
        if (startDate && !endDate) setHoverDate(next);
        break;
      }
      case 'Enter':
      case ' ': {
        handleDateClick(currentActive);
        break;
      }
      case 'Escape': {
        setIsOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
        break;
      }
      case 'Tab': {
        setIsOpen(false);
        if (inquiryDialog) triggerRef.current?.focus({ preventScroll: true });
        handled = false;
        break;
      }
      default:
        handled = false;
    }

    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleClear = () => {
    onChange(null, null);
    setActiveDate(new Date());
  };

  const nextMonth = addMonths(currentMonth, 1);

  const getDaysInMonth = (month: Date) => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  };

  const renderCalendar = (month: Date) => {
    const days = getDaysInMonth(month);
    const weekDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

    return (
      <div className="min-w-0">
        <div className="mb-3 flex h-7.5 items-center justify-center px-9">
          <h3 className="font-bold text-foreground text-[14px] text-center">
            {format(month, 'MMMM yyyy')}
          </h3>
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {weekDays.map((day) => (
            <div
              key={day}
              className="mb-1 text-center text-[10px] font-bold text-muted-foreground/70 sm:tracking-wider"
            >
              {day}
            </div>
          ))}
          {days.map((day, idx) => {
            const isCurrentMonth = isSameMonth(day, month);
            const isStart = startDate && isSameDay(day, startDate);
            const isEnd = endDate && isSameDay(day, endDate);

            const isBetween =
              startDate &&
              endDate &&
              isWithinInterval(day, { start: startDate, end: endDate }) &&
              !isStart &&
              !isEnd;

            const isHoverBetween =
              startDate &&
              !endDate &&
              hoverDate &&
              isWithinInterval(day, {
                start: isBefore(hoverDate, startDate) ? hoverDate : startDate,
                end: isAfter(hoverDate, startDate) ? hoverDate : startDate,
              }) &&
              !isSameDay(day, startDate) &&
              !isSameDay(day, hoverDate);

            const isHoverEnd =
              startDate &&
              !endDate &&
              hoverDate &&
              isSameDay(day, hoverDate) &&
              !isSameDay(day, startDate);

            let bgClass = 'bg-transparent hover:bg-muted/70';
            let textClass = 'text-foreground font-semibold text-[12px] sm:text-[13px]';
            let roundedClass = 'rounded-md';
            let wrapperClass = '';

            if (!isCurrentMonth) {
              textClass = 'text-muted-foreground/30 hover:text-foreground text-[12px] sm:text-[13px]';
              bgClass = 'bg-transparent hover:bg-muted/40';
            } else if (isStart && isEnd) {
              bgClass = 'bg-primary text-white font-bold shadow-xs';
              textClass = 'text-white font-bold text-[12px] sm:text-[13px]';
              roundedClass = 'rounded-md';
            } else if (isStart) {
              bgClass = 'bg-primary text-white font-bold shadow-xs relative z-10';
              textClass = 'text-white font-bold text-[12px] sm:text-[13px]';
              roundedClass = 'rounded-md';
              if (endDate || (hoverDate && isAfter(hoverDate, startDate))) {
                wrapperClass =
                  'relative before:absolute before:right-0 before:top-0 before:w-1/2 before:h-full before:bg-primary/10 dark:before:bg-primary/20 before:z-0';
              }
            } else if (isEnd || isHoverEnd) {
              bgClass = 'bg-primary text-white font-bold shadow-xs relative z-10';
              textClass = 'text-white font-bold text-[12px] sm:text-[13px]';
              roundedClass = 'rounded-md';
              if (startDate && isBefore(startDate, day)) {
                wrapperClass =
                  'relative before:absolute before:left-0 before:top-0 before:w-1/2 before:h-full before:bg-primary/10 dark:before:bg-primary/20 before:z-0';
              }
            } else if (isBetween || isHoverBetween) {
              bgClass = 'bg-primary/10 dark:bg-primary/20';
              textClass = 'text-foreground font-bold text-[12px] sm:text-[13px]';
              roundedClass = 'rounded-none';
              wrapperClass = 'bg-primary/10 dark:bg-primary/20';
            }

            const isSelected = isCurrentMonth && (isStart || isEnd || isHoverEnd);
            const isActive = isCurrentMonth && isSameDay(day, activeDate);
            const activeRing = isActive && !isSelected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background z-20' : '';

            return (
              <div key={idx} className={`h-8 sm:h-8.5 flex items-center justify-center ${wrapperClass}`}>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={format(day, 'EEEE, d MMMM yyyy')}
                  className={`w-7.5 max-w-full h-7.5 sm:w-8 sm:h-8 flex items-center justify-center transition-all cursor-pointer select-none ${bgClass} ${roundedClass} ${activeRing}`}
                  onClick={() => handleDateClick(day)}
                  onMouseEnter={() => {
                    setHoverDate(day);
                    setActiveDate(day);
                  }}
                  onMouseLeave={() => setHoverDate(null)}
                >
                  <span className={`${textClass} relative z-10`}>{format(day, 'd')}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const fmt = formatString || (variant === 'underline' ? 'dd MMM yyyy' : 'dd-MM-yyyy');
  const displayValue = startDate
    ? `${format(startDate, fmt)}${endDate ? ` to ${format(endDate, fmt)}` : ' to Select end date'}`
    : '';

  // Underline variant border styles
  let borderStyle =
    variant === 'underline'
      ? 'border-b-2 border-dotted border-primary/70 dark:border-primary/80 hover:border-primary bg-transparent'
      : 'border-b-2 border-dotted border-primary/70 dark:border-primary/80 hover:border-primary';

  if (error) {
    borderStyle =
      variant === 'underline'
        ? 'border-b-2 border-solid !border-brand-red text-brand-red bg-transparent'
        : 'border-b-2 border-solid !border-brand-red text-brand-red bg-destructive/5';
  } else if (disabled) {
    borderStyle =
      variant === 'underline'
        ? 'border-b-2 border-dotted border-muted-foreground/30 opacity-60 cursor-not-allowed bg-transparent'
        : 'border-b-2 border-dotted border-muted-foreground/30 opacity-60 cursor-not-allowed';
  } else if (isOpen || isFocused) {
    borderStyle =
      variant === 'underline'
        ? 'border-b-2 border-solid border-primary bg-transparent shadow-2xs'
        : 'border-b-2 border-solid border-primary bg-primary/10 shadow-2xs';
  }

  // Handle keyboard navigation on trigger
  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'Tab') {
      // Close picker on Tab so browser focus moves smoothly to the next form field
      if (isOpen) {
        setIsOpen(false);
      }
      return;
    }
    if (isOpen) {
      handleKeyboardNavigation(e);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setActiveDate(startDate || new Date());
    }
  };

  const renderDropdown = (dropdown: React.ReactElement) =>
    inquiryDialog ? createPortal(dropdown, inquiryDialog) : dropdown;

  return (
    <div
      className={`relative w-full ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
      ref={containerRef}
    >
      <div
        ref={triggerRef}
        id={id}
        role="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen && !disabled}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : tabIndex}
        onClick={() => {
          if (disabled) return;
          if (!isOpen) setActiveDate(startDate || new Date());
          setIsOpen(!isOpen);
        }}
        onKeyDown={handleTriggerKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={variant === 'underline' ? { outline: 'none', boxShadow: 'none' } : undefined}
        title={displayValue || placeholder}
        className={
          variant === 'underline'
            ? `w-full flex items-center justify-between gap-1.5 px-1.5 py-0.5 min-h-[30px] text-[14px] rounded-t-sm transition-all duration-150 text-left outline-none focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 border-t-0 border-x-0 ${borderStyle} ${
                error
                  ? '!border-brand-red focus:!border-brand-red focus:border-solid text-brand-red'
                  : 'focus:border-solid focus:border-primary'
              } bg-transparent cursor-pointer print:border-none`
            : `flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm outline-none transition-colors focus:ring-1 focus:ring-brand-blue ${
                startDate
                  ? 'border-brand-blue bg-brand-blue text-white shadow-sm'
                  : disabled
                    ? 'border-border bg-muted text-muted-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-brand-blue/50 focus:border-brand-blue'
              } ${disabled ? 'pointer-events-none' : 'cursor-pointer'}`
        }
      >
        <span
          className={
            variant === 'underline'
              ? `truncate flex-1 text-[14px] ${error ? 'font-semibold text-brand-red' : displayValue ? 'font-semibold text-foreground' : 'font-normal text-muted-foreground/50 uppercase'}`
              : `min-w-0 truncate ${startDate ? 'font-semibold' : 'font-medium'}`
          }
        >
          {displayValue || placeholder}
        </span>
        <i aria-hidden="true"
          className={
            variant === 'underline'
              ? `fa-regular fa-calendar ${error ? '!text-brand-red' : isOpen || isFocused ? 'text-primary font-bold scale-110' : 'text-primary hover:text-primary-hover'} text-xs shrink-0 transition-all ml-1.5`
              : `fa-regular fa-calendar shrink-0 ${startDate ? 'text-white/90' : 'text-muted-foreground'}`
          }
        />
      </div>

      {error && (
        <span className="text-[11px] text-brand-red font-semibold mt-1 px-0.5 tracking-tight animate-in fade-in duration-200 flex items-center gap-1.5">
          <i className="fa-solid fa-circle-exclamation text-[11px] shrink-0 text-brand-red" />
          <span className="text-brand-red">{error}</span>
        </span>
      )}

      {isOpen && !disabled && renderDropdown(
        <div
          ref={dropdownRef}
          tabIndex={-1}
          style={position}
          className={`fixed z-[9999] flex max-h-[calc(100dvh-24px)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-3.5 text-foreground shadow-2xl outline-none sm:w-[580px] sm:p-4.5 [&>*]:shrink-0 ${inquiryDialog ? 'w-[calc(100vw-32px)]' : 'w-[calc(100vw-24px)]'}`}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleKeyboardNavigation}
        >
          {/* Status info bar */}
          <div className="text-center text-xs font-semibold text-muted-foreground bg-muted/50 py-1.5 px-3 rounded-lg border border-border/60">
            <i className="fa-solid fa-circle-info mr-1.5 text-primary text-[11px]" />
            {!startDate
              ? 'Select start of shipment period (Use Arrows & Enter or Click)'
              : !endDate
                ? `Start: ${format(startDate, 'dd MMM yyyy')}. Select end date.`
                : `${format(startDate, 'dd MMM yyyy')} — ${format(endDate, 'dd MMM yyyy')}`}
          </div>

          {/* Month calendars */}
          <div className="relative">
            {/* Prev month button (tabIndex -1 so it does not hijack form tab navigation) */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.preventDefault();
                handlePrevMonth();
              }}
              className="absolute left-1 top-0 w-7.5 h-7.5 flex items-center justify-center rounded-full bg-muted/80 hover:bg-muted text-foreground transition-colors z-10 border border-border/50 cursor-pointer"
              title="Previous Month"
            >
              <i className="fa-solid fa-arrow-left text-[11px]" />
            </button>

            {/* Next month button (tabIndex -1 so it does not hijack form tab navigation) */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.preventDefault();
                handleNextMonth();
              }}
              className="absolute right-1 top-0 w-7.5 h-7.5 flex items-center justify-center rounded-full bg-muted/80 hover:bg-muted text-foreground transition-colors z-10 border border-border/50 cursor-pointer"
              title="Next Month"
            >
              <i className="fa-solid fa-arrow-right text-[11px]" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] sm:gap-6">
              {renderCalendar(currentMonth)}
              <div className="hidden sm:block w-px bg-border/60 my-1" />
              <div className="hidden min-w-0 sm:block">
                {renderCalendar(nextMonth)}
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-2 border-t border-border/60">
            <button
              type="button"
              tabIndex={-1}
              onClick={handleClear}
              className="text-xs font-medium text-muted-foreground hover:text-destructive px-2 py-1 rounded-md transition-colors cursor-pointer"
            >
              <i className="fa-regular fa-trash-can mr-1 text-[11px]" />
              Clear
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
              <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border border-border/40">↑↓←→</span>
              <span>Navigate</span>
              <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border border-border/40 ml-1">Enter</span>
              <span>Select</span>
              <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono border border-border/40 ml-1">Esc</span>
              <span>Close</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setIsOpen(false);
                  if (inquiryDialog) triggerRef.current?.focus({ preventScroll: true });
                }}
                className="text-xs font-semibold px-3 py-1 rounded-md bg-muted text-foreground hover:bg-muted-foreground/20 border border-border transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
