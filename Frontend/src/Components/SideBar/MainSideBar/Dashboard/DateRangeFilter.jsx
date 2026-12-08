import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown } from "lucide-react";

import "./DateRangeFilter.css";

const dateRanges = [
  { value: "7", label: "Last 7 Days" },
  { value: "15", label: "Last 15 Days" },
  { value: "30", label: "Last 30 Days" },
  { value: "90", label: "Last 90 Days" }
];

function DateRangeFilter({ value, onChange }) {
  const filterRef = useRef(null);
  const triggerRef = useRef(null);
  const selectedIndex = Math.max(
    0,
    dateRanges.findIndex((range) => range.value === String(value))
  );
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const selectedRange = dateRanges[selectedIndex];

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsidePointer = (event) => {
      if (!filterRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [isOpen]);

  const openMenu = () => {
    setActiveIndex(selectedIndex);
    setIsOpen(true);
  };

  const selectRange = (index) => {
    onChange(Number(dateRanges[index].value));
    setActiveIndex(index);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        openMenu();
        return;
      }

      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) =>
        (index + direction + dateRanges.length) % dateRanges.length
      );
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(event.key === "Home" ? 0 : dateRanges.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (isOpen) {
        selectRange(activeIndex);
      } else {
        openMenu();
      }
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === "Tab") {
      setIsOpen(false);
    }
  };

  return (
    <div
      className={`date-range-filter ${isOpen ? "date-range-filter-open" : ""}`}
      ref={filterRef}
    >
      <CalendarDays size={17} aria-hidden="true" />
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label="Dashboard date range"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls="date-range-options"
        aria-activedescendant={
          isOpen ? `date-range-option-${dateRanges[activeIndex].value}` : undefined
        }
        className="date-range-trigger"
        onClick={() => (isOpen ? setIsOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span>{selectedRange.label}</span>
        <ChevronDown className="date-range-chevron" size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          className="date-range-menu"
          id="date-range-options"
          role="listbox"
          aria-label="Dashboard date range options"
        >
          <span className="date-range-menu-heading">Time window</span>
          {dateRanges.map((range, index) => {
            const isSelected = index === selectedIndex;

            return (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                id={`date-range-option-${range.value}`}
                className={`date-range-option ${isSelected ? "selected" : ""} ${activeIndex === index ? "active" : ""}`}
                aria-selected={isSelected}
                key={range.value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectRange(index)}
              >
                <span>{range.label}</span>
                <span className="date-range-option-end">
                  <small>{range.value}d</small>
                  {isSelected && <Check size={16} aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DateRangeFilter;
