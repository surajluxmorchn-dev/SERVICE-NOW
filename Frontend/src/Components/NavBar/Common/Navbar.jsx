import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BookOpen,
  ChartColumn,
  Check,
  ChevronDown,
  CircleUserRound,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  Ticket,
} from "lucide-react";
import { useProfile } from "../../../hooks/useProfile";
import { useApiList } from "../../../hooks/useApiList";
import { useApiData } from "../../../hooks/useApiData";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import { matchesSearch } from "../../../utils/matchesSearch";
import { canViewManagementReports } from "../../../utils/reportAccess";
import { preloadRoute } from "../../../utils/routePreloader";
import "./Navbar.css";

const pages = [
  { label: "Admin Dashboard", path: "/admin", type: "Dashboard", role: "admin" },
  { label: "Management Dashboard", path: "/management", type: "Dashboard", role: "management" },
  { label: "Employee Dashboard", path: "/employee", type: "Dashboard", role: "employee" },
  { label: "Manage Accounts", path: "/admin/accounts", type: "Page", role: "admin" },
  { label: "Management access", path: "/management-access", type: "Page", role: "employee" },
  { label: "All Articles", path: "/knowledge", type: "Page" },
  { label: "Knowledge Base Categories", path: "/knowledge/categories", type: "Page" },
  { label: "All Reports", path: "/reports", type: "Report", managementOnly: true },
  { label: "Ticket Analytics", path: "/reports/tickets", type: "Report", managementOnly: true },
  { label: "Team Performance", path: "/reports/team", type: "Report", managementOnly: true },
  { label: "Settings", path: "/settings", type: "Page" },
  { label: "Profile", path: "/profile", type: "Page" }
];
const suggestionIcons = {
  Ticket,
  Article: BookOpen,
  Report: ChartColumn,
  Dashboard: LayoutDashboard
};

function Navbar({ onMenuClick, sidebarOpen, onNavigate }) {
  const navigate = useNavigate();
  const profile = useProfile();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [ticketDataRequested, setTicketDataRequested] = useState(false);
  const [articleDataRequested, setArticleDataRequested] = useState(false);
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const [notificationError, setNotificationError] = useState("");
  const {
    items: tickets,
    loading: ticketsLoading
  } = useApiList(
    "/tickets/",
    undefined,
    0,
    ticketDataRequested || notificationsOpen
  );
  const {
    items: knowledgeArticles,
    loading: articlesLoading
  } = useApiList("/knowledge/", undefined, 0, articleDataRequested);
  const {
    data: notificationData,
    loading: notificationsLoading,
    error: notificationLoadError,
  } = useApiData(
    "/tickets/notifications/",
    notificationRefreshKey,
    notificationsOpen
  );
  const notifications = notificationData || [];
  const ticketSuggestions = tickets.map((ticket) => ({
    id: ticket.ticketId,
    label: ticket.subject,
    detail: `${ticket.employee} · ${ticket.status}`,
    path: "/tickets",
    type: "Ticket"
  }));
  const articleSuggestions = knowledgeArticles.map((article) => ({
    id: article.slug,
    label: article.title,
    detail: `${article.category} · ${article.readTime} min read`,
    searchText: `${article.title} ${article.summary} ${article.category} ${(article.tags || []).join(" ")}`,
    path: "/knowledge",
    type: "Article"
  }));
  const profileName = profile.name.trim() || "Stuart";
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const notificationRef = useRef(null);
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const unreadNotifications = notifications.filter((notification) => !notification.readAt);
  const suggestions = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    if (!searchTerm) return [];

    const candidates = [
      ...pages.filter((page) =>
        (!page.managementOnly || canViewManagementReports(profile.role)) &&
        (!page.role || page.role === (profile.role || "").toLowerCase())
      ),
      ...articleSuggestions,
      ...ticketSuggestions.map((ticket) => ({
        ...ticket,
        searchText: `${ticket.id} ${ticket.label} ${ticket.detail}`
      }))
    ];

    return candidates
      .filter((item) => matchesSearch(searchTerm, item.searchText || item.label, item.type))
      .slice(0, 7);
  }, [query, profile.role, articleSuggestions, ticketSuggestions]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!searchRef.current?.contains(event.target)) {
        setSuggestionsOpen(false);
      }
      if (!notificationRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const markNotificationRead = async (notificationId) => {
    setNotificationError("");
    try {
      await apiClient.post(`/tickets/notifications/${notificationId}/read/`);
      setNotificationRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Could not mark notification as read.", error);
      setNotificationError(getApiErrorMessage(error));
    }
  };

  const markAllNotificationsRead = async () => {
    setNotificationError("");
    try {
      await Promise.all(unreadNotifications.map((notification) =>
        apiClient.post(`/tickets/notifications/${notification.id}/read/`)
      ));
      setNotificationRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Could not mark all notifications as read.", error);
      setNotificationError(getApiErrorMessage(error));
    }
  };

  const selectSuggestion = (suggestion) => {
    const suggestionPath =
      suggestion.type === "Ticket" && profile.role === "Employee"
        ? "/my-tickets"
        : suggestion.path;
    setQuery("");
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
    setNotificationsOpen(false);
    onNavigate?.(suggestionPath);
    if (suggestion.type === "Ticket") {
      navigate(`${suggestionPath}?search=${encodeURIComponent(suggestion.id)}`);
      return;
    }
    if (suggestion.type === "Article") {
      navigate(`${suggestionPath}?search=${encodeURIComponent(suggestion.label)}`);
      return;
    }
    navigate(suggestionPath);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) =>
        index <= 0 ? suggestions.length - 1 : index - 1
      );
    } else if (event.key === "Enter" && suggestions.length) {
      event.preventDefault();
      selectSuggestion(suggestions[activeSuggestion < 0 ? 0 : activeSuggestion]);
    } else if (event.key === "Escape") {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  const handleMagneticPointerMove = (event) => {
    if (
      event.pointerType !== "mouse" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const target = event.currentTarget;
    const bounds = target.getBoundingClientRect();
    const [translateX, translateY] = window
      .getComputedStyle(target)
      .translate.split(" ");
    const currentX = Number.parseFloat(translateX) || 0;
    const currentY = Number.parseFloat(translateY) || 0;
    const offsetX =
      (event.clientX - (bounds.left + bounds.width / 2 - currentX)) /
      bounds.width;
    const offsetY =
      (event.clientY - (bounds.top + bounds.height / 2 - currentY)) /
      bounds.height;
    target.style.setProperty("--magnetic-x", `${offsetX * 5}px`);
    target.style.setProperty("--magnetic-y", `${offsetY * 5}px`);
  };

  const resetMagneticPointer = (event) => {
    event.currentTarget.style.removeProperty("--magnetic-x");
    event.currentTarget.style.removeProperty("--magnetic-y");
  };

  return (
    <header className="navbar">
      <button
        type="button"
        className="menu-toggle"
        aria-label="Toggle navigation"
        aria-expanded={sidebarOpen}
        onClick={onMenuClick}
      >
        <Menu size={22} />
      </button>

      <div className="navbar-search" ref={searchRef}>
        <button
          type="button"
          className="search-submit"
          aria-label="Focus search"
          onClick={() => {
            searchInputRef.current?.focus();
            setSuggestionsOpen(true);
          }}
        >
          <Search size={19} />
        </button>
        <input
          ref={searchInputRef}
          type="search"
          role="combobox"
          aria-label="Search tickets, articles, and pages"
          aria-autocomplete="list"
          aria-expanded={suggestionsOpen && Boolean(query.trim())}
          aria-controls="navbar-search-suggestions"
          aria-activedescendant={
            activeSuggestion >= 0
              ? `navbar-search-option-${activeSuggestion}`
              : undefined
          }
          placeholder="Search tickets, articles, or pages..."
          value={query}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            if (nextQuery.trim()) {
              setTicketDataRequested(true);
              setArticleDataRequested(true);
            }
            setActiveSuggestion(-1);
            setSuggestionsOpen(true);
          }}
          onFocus={() => setSuggestionsOpen(true)}
          onKeyDown={handleSearchKeyDown}
        />
        {suggestionsOpen && query.trim() && (
          <div
            className="search-suggestions"
            id="navbar-search-suggestions"
            role="listbox"
          >
            {ticketsLoading || articlesLoading ? (
              <p className="search-empty" role="status">Loading search results…</p>
            ) : suggestions.length ? (
              suggestions.map((suggestion, index) => {
                const SuggestionIcon = suggestionIcons[suggestion.type] || Settings;

                return (
                  <button
                    type="button"
                    id={`navbar-search-option-${index}`}
                    className={`search-suggestion ${activeSuggestion === index ? "selected" : ""}`}
                    key={`${suggestion.path}-${suggestion.label}-${suggestion.id || ""}`}
                    role="option"
                    aria-selected={activeSuggestion === index}
                    onPointerEnter={() => preloadRoute(suggestion.path)}
                    onFocus={() => preloadRoute(suggestion.path)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    <SuggestionIcon size={17} />
                    <span className="suggestion-copy">
                      <strong>{suggestion.label}</strong>
                      <small>
                        {suggestion.type === "Ticket"
                          ? `${suggestion.id} · ${suggestion.detail}`
                          : suggestion.type === "Article"
                            ? suggestion.detail
                            : suggestion.type}
                      </small>
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="search-empty">No matching articles, tickets, or pages.</p>
            )}
          </div>
        )}
      </div>

      <div className="navbar-actions">
        <button
          type="button"
          className="nav-icon settings-icon"
          aria-label="Open settings"
          onPointerMove={handleMagneticPointerMove}
          onPointerLeave={resetMagneticPointer}
          onPointerEnter={() => preloadRoute("/settings")}
          onFocus={() => preloadRoute("/settings")}
          onClick={() => {
            onNavigate?.("/settings");
            navigate("/settings");
          }}
        >
          <Settings size={21} />
        </button>

        <div className="notification-wrapper" ref={notificationRef}>
          <button
            type="button"
            className="nav-icon notification"
            aria-label={`Notifications${unreadNotifications.length ? `, ${unreadNotifications.length} unread` : ""}`}
            aria-expanded={notificationsOpen}
            onPointerMove={handleMagneticPointerMove}
            onPointerLeave={resetMagneticPointer}
            onClick={() => {
              setNotificationsOpen((open) => !open);
            }}
          >
            <Bell size={21} />
            {unreadNotifications.length > 0 && (
              <span className="notification-count">{unreadNotifications.length}</span>
            )}
          </button>
          {notificationsOpen && (
            <div className="notification-menu">
              <div className="notification-menu-heading">
                <strong>Notifications</strong>
                {unreadNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                  >
                    <Check size={14} /> Mark all read
                  </button>
                )}
              </div>
              {notificationLoadError && (
                <p className="notification-read-message" role="alert">{notificationLoadError}</p>
              )}
              {notificationError && (
                <p className="notification-read-message" role="alert">{notificationError}</p>
              )}
              {notificationsLoading ? (
                <p className="notification-read-message" role="status">Loading notifications…</p>
              ) : notifications.map((notification) => (
                <button
                  type="button"
                  className={`notification-item${notification.readAt ? " is-read" : ""}`}
                  key={notification.id}
                  aria-label={notification.readAt
                    ? notification.message
                    : `Mark notification as read: ${notification.message}`}
                  onClick={() => !notification.readAt && markNotificationRead(notification.id)}
                >
                  <span className={`notification-dot${notification.readAt ? "" : " unread"}`} />
                  <span>
                    <strong>{notification.message}</strong>
                    <small>{new Date(notification.createdAt).toLocaleString()}</small>
                  </span>
                </button>
              ))}
              {!notificationsLoading && notifications.length === 0 && (
                <p className="notification-read-message">You’re all caught up.</p>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="profile-section"
          aria-label={`Open ${profileName}'s profile`}
          onPointerEnter={() => preloadRoute("/profile")}
          onFocus={() => preloadRoute("/profile")}
          onClick={() => {
            onNavigate?.("/profile");
            navigate("/profile");
          }}
        >
          <span className={`profile-avatar${profile.avatar ? " has-image" : ""}`}>
            {profile.avatar
              ? <img src={profile.avatar} alt="" />
              : <CircleUserRound size={21} aria-hidden="true" />}
          </span>
          <span className="profile-name">{profileName}</span>
          <ChevronDown className="profile-chevron" size={16} />
        </button>

      </div>
    </header>
  );
}

export default Navbar;
