import { useEffect, useMemo, useRef, useState } from 'react';
import { Ticket } from 'lucide-react';
import { matchesSearch } from '../../../../utils/matchesSearch';
import { PRIORITY_OPTIONS, getPriorityOption } from './priorityOptions';
import './TicketHeader.css';

const DATE_OPTIONS = [
  { label: 'All Dates', value: 'All' },
  { label: 'Last 7 Days', value: '7' },
  { label: 'Last 15 Days', value: '15' },
  { label: 'Last 30 Days', value: '30' },
];

function getDateLabel(value) {
  const match = DATE_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value;
}

export default function TicketHeader({
  title,
  ticketCount,
  searchableTickets = [],
  searchQuery,
  onSearchChange,
  activePriorityFilter,
  onPriorityFilterChange,
  activeDateFilter,
  onDateFilterChange,
  teams = [],
  activeTeamFilter = 'All',
  onTeamFilterChange = () => {},
  categories = [],
  activeCategoryFilter = 'All',
  onCategoryFilterChange = () => {},
  onExport,
  showTicketIds = true,
}) {
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchWrapperRef = useRef(null);
  const searchInputRef = useRef(null);
  const activePriority = getPriorityOption(activePriorityFilter);
  const suggestions = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return [];

    return searchableTickets.filter((ticket) =>
      matchesSearch(
        query,
        ticket.ticketId,
        ticket.subject,
        ticket.employee,
        ticket.date,
        ticket.priority,
        ticket.status,
        ticket.category,
        ticket.assignedTo
      )
    ).slice(0, 6);
  }, [searchQuery, searchableTickets]);

  const handleTicketPointerMove = (event) => {
    if (
      event.pointerType !== 'mouse' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const offsetX = (event.clientX - (bounds.left + bounds.width / 2)) / bounds.width;
    const offsetY = (event.clientY - (bounds.top + bounds.height / 2)) / bounds.height;
    event.currentTarget.style.setProperty('--ticket-magnetic-x', `${offsetX * 7}px`);
    event.currentTarget.style.setProperty('--ticket-magnetic-y', `${offsetY * 7}px`);
  };

  const resetTicketPointer = (event) => {
    event.currentTarget.style.removeProperty('--ticket-magnetic-x');
    event.currentTarget.style.removeProperty('--ticket-magnetic-y');
  };

  useEffect(() => {
    if (showSearchInput) searchInputRef.current?.focus();
  }, [showSearchInput]);

  useEffect(() => {
    const closeSuggestionsOutside = (event) => {
      if (!searchWrapperRef.current?.contains(event.target)) {
        setSuggestionsOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeSuggestionsOutside);
    return () => document.removeEventListener('pointerdown', closeSuggestionsOutside);
  }, []);

  const selectSuggestion = (ticket) => {
    onSearchChange(ticket.ticketId);
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) =>
        index <= 0 ? suggestions.length - 1 : index - 1
      );
    } else if (event.key === 'Enter' && suggestions.length) {
      event.preventDefault();
      selectSuggestion(suggestions[activeSuggestion < 0 ? 0 : activeSuggestion]);
    } else if (event.key === 'Escape') {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  return (
    <div className="ticket-card-header">
      <div className="ticket-header-title">
        <span
          className="ticket-icon-wrap"
          aria-hidden="true"
          onPointerMove={handleTicketPointerMove}
          onPointerLeave={resetTicketPointer}
        >
          <Ticket className="ticket-heading-icon" />
        </span>
        <h2>{title}</h2>
        <span className="ticket-count-badge">
          <span>{ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}</span>
        </span>
      </div>

      <div className="ticket-header-controls">
        <div className="ticket-search-autocomplete" ref={searchWrapperRef}>
          <div className={`search-input-wrapper ${showSearchInput ? 'open' : ''}`}>
            <button
              type="button"
              className="search-toggle-btn"
              aria-label={showSearchInput ? 'Close ticket search' : 'Open ticket search'}
              aria-expanded={showSearchInput}
              aria-controls="ticket-search-input"
              onClick={() => {
                setShowSearchInput((open) => !open);
                setSuggestionsOpen(true);
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            {showSearchInput && (
              <input
                ref={searchInputRef}
                id="ticket-search-input"
                type="search"
                role="combobox"
                aria-label="Search tickets"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && Boolean(searchQuery.trim())}
                aria-controls="ticket-search-suggestions"
                aria-activedescendant={activeSuggestion >= 0
                  ? `ticket-search-option-${activeSuggestion}`
                  : undefined}
                placeholder="Search tickets..."
                value={searchQuery}
                onChange={(event) => {
                  onSearchChange(event.target.value);
                  setSuggestionsOpen(true);
                  setActiveSuggestion(-1);
                }}
                onFocus={() => setSuggestionsOpen(true)}
                onKeyDown={handleSearchKeyDown}
                className="search-input"
              />
            )}
          </div>
          {showSearchInput && suggestionsOpen && searchQuery.trim() && (
            <div
              className="ticket-search-suggestions"
              id="ticket-search-suggestions"
              role="listbox"
              aria-label="Ticket suggestions"
            >
              {suggestions.length ? suggestions.map((ticket, index) => (
                <button
                  type="button"
                  id={`ticket-search-option-${index}`}
                  className={`ticket-search-suggestion${activeSuggestion === index ? ' selected' : ''}`}
                  key={`${ticket.id}-${ticket.ticketId}-${ticket.subject}`}
                  role="option"
                  aria-selected={activeSuggestion === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectSuggestion(ticket)}
                >
                  <Ticket size={16} aria-hidden="true" />
                  <span>
                    <strong>{ticket.subject}</strong>
                    <small>
                      {showTicketIds && `${ticket.ticketId} · `}
                      {ticket.status} · {ticket.assignedTo}
                    </small>
                  </span>
                </button>
              )) : (
                <p className="ticket-search-empty">No matching tickets.</p>
              )}
            </div>
          )}
        </div>

        <div className="filter-dropdown-wrapper">
          <button
            type="button"
            className="date-picker-btn"
            aria-expanded={showDateDropdown}
            aria-controls="ticket-date-range-options"
            onClick={() => {
              setShowDateDropdown((prev) => !prev);
              setShowFilterDropdown(false);
            }}
          >
            <svg
              className="date-calendar-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="3" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
              <circle cx="8" cy="14" r="0.8" fill="currentColor" />
              <circle cx="12" cy="14" r="0.8" fill="currentColor" />
              <circle cx="16" cy="14" r="0.8" fill="currentColor" />
              <circle cx="8" cy="18" r="0.8" fill="currentColor" />
              <circle cx="12" cy="18" r="0.8" fill="currentColor" />
            </svg>
            <span>{getDateLabel(activeDateFilter)}</span>
            <svg
              className={`date-chevron-icon ${showDateDropdown ? 'open' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {showDateDropdown && (
            <div
              className="filter-dropdown date-dropdown"
              id="ticket-date-range-options"
              role="group"
              aria-label="Filter tickets by date"
            >
              <div className="filter-dropdown-label">DATE RANGE</div>
              {DATE_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-dropdown-item ${
                    activeDateFilter === option.value ? 'active' : ''
                  }`}
                  onClick={() => {
                    onDateFilterChange(option.value);
                    setShowDateDropdown(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
              <div className="date-custom-wrapper">
                <label className="filter-dropdown-label" htmlFor="ticket-date-picker">
                  CUSTOM DATE
                </label>
                <input
                  id="ticket-date-picker"
                  type="date"
                  className="date-custom-input"
                  value={/^\d{4}-\d{2}-\d{2}$/.test(activeDateFilter) ? activeDateFilter : ''}
                  onChange={(e) => {
                    onDateFilterChange(e.target.value || 'All');
                    setShowDateDropdown(false);
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="filter-dropdown-wrapper">
          <button
            type="button"
            className={`control-btn ${
              activePriority ? `filter-btn-active priority-tone-${activePriority.tone}` : ''
            }`}
            aria-expanded={showFilterDropdown}
            aria-controls="ticket-priority-options"
            onClick={() => {
              setShowFilterDropdown((prev) => !prev);
              setShowDateDropdown(false);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span>
              Filter {activePriority ? `(${activePriority.label})` : ''}
            </span>
          </button>

          {showFilterDropdown && (
            <div
              className="filter-dropdown"
              id="ticket-priority-options"
              role="group"
              aria-label="Filter tickets by priority"
            >
              <div className="filter-dropdown-label">PRIORITY</div>
              <button
                type="button"
                className={`filter-dropdown-item ${
                  activePriorityFilter === 'All' ? 'active' : ''
                }`}
                onClick={() => {
                  onPriorityFilterChange('All');
                  setShowFilterDropdown(false);
                }}
              >
                All Priorities
              </button>
              {PRIORITY_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-dropdown-item priority-option-row priority-tone-${option.tone} ${
                    activePriorityFilter === option.value ? 'active' : ''
                  }`}
                  onClick={() => {
                    onPriorityFilterChange(option.value);
                    setShowFilterDropdown(false);
                  }}
                >
                  <span className="priority-dot" />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {teams.length > 0 && (
          <label className="ticket-header-select">
            <span className="sr-only">Filter by team</span>
            <select
              value={activeTeamFilter}
              onChange={(event) => onTeamFilterChange(event.target.value)}
              aria-label="Filter tickets by team"
            >
              <option value="All">All Teams</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>{team.name}</option>
              ))}
            </select>
          </label>
        )}

        {categories.length > 0 && (
          <label className="ticket-header-select">
            <span className="sr-only">Filter by category</span>
            <select
              value={activeCategoryFilter}
              onChange={(event) => onCategoryFilterChange(event.target.value)}
              aria-label="Filter tickets by category"
            >
              <option value="All">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
        )}

        <button
          type="button"
          className="control-btn"
          onClick={onExport}
          title="Export as CSV"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Export</span>
        </button>
      </div>
    </div>
  );
}
