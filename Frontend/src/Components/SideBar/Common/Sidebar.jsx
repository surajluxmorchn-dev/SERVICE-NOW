
import { useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Ticket,
  ChartColumn,
  BookOpen,
  Users,
  ChevronDown,
  ListTodo,
  LogOut
} from "lucide-react";
import { apiClient } from "../../../api/client";
import { clearAuthSession, getAuthToken } from "../../../api/session";

import "./Sidebar.css";

const createTicketMenuItems = (basePath, includeAssigned = true) => [
  { name: "All Tickets", path: basePath },
  { name: "Active Tickets", path: `${basePath}/active` },
  { name: "On Hold Tickets", path: `${basePath}/on-hold` },
  { name: "Overdue Tickets", path: `${basePath}/overdue` },
  { name: "Unassigned Tickets", path: `${basePath}/unassigned` },
  { name: "Resolved Tickets", path: `${basePath}/resolved` },
  { name: "Closed Tickets", path: `${basePath}/closed` },
  ...(includeAssigned
    ? [{ name: "My Assigned Tickets", path: `${basePath}/assigned` }]
    : [])
];

const menuItems = {
  admin: [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      children: [
        { name: "Admin Dashboard", path: "/admin" }
      ]
    },
    {
      name: "Access",
      icon: Users,
      children: [{ name: "Manage Accounts", path: "/admin/accounts" }]
    },
    {
      name: "Tickets",
      icon: Ticket,
      children: createTicketMenuItems("/tickets", false)
    },
    {
      name: "Reports",
      icon: ChartColumn,
      children: [
        { name: "All Reports", path: "/reports" },
        { name: "Ticket Analytics", path: "/reports/tickets" },
        { name: "Team Performance", path: "/reports/team" }
      ]
    },
    {
      name: "Knowledge Base",
      icon: BookOpen,
      children: [
        { name: "All Articles", path: "/knowledge" },
        { name: "Categories", path: "/knowledge/categories" }
      ]
    }
  ],

  management: [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      children: [{ name: "Management Dashboard", path: "/management" }]
    },
    {
      name: "Tickets",
      icon: Ticket,
      children: createTicketMenuItems("/tickets", true)
    },
    {
      name: "Reports",
      icon: ChartColumn,
      children: [
        { name: "All Reports", path: "/reports" },
        { name: "Ticket Analytics", path: "/reports/tickets" },
        { name: "Team Performance", path: "/reports/team" }
      ]
    },
    {
      name: "Knowledge Base",
      icon: BookOpen,
      children: [
        { name: "All Articles", path: "/knowledge" },
        { name: "Categories", path: "/knowledge/categories" }
      ]
    }
  ],

  employee: [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
      children: [
        { name: "Employee Dashboard", path: "/employee" }
      ]
    },
    {
      name: "Tickets",
      icon: ListTodo,
      children: createTicketMenuItems("/my-tickets", false)
    },
    {
      name: "Access",
      icon: Users,
      children: [{ name: "Management access", path: "/management-access" }]
    },
    {
      name: "Knowledge Base",
      icon: BookOpen,
      children: [
        { name: "All Articles", path: "/knowledge" },
        { name: "Categories", path: "/knowledge/categories" }
      ]
    }
  ]
};

function Sidebar({
  role = "admin",
  canViewReports = false,
  isOpen = false,
  sidebarWidth = 250,
  onResize = () => {},
  onResizeEnd = () => {},
  onClose,
  onNavigate
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const items = (menuItems[role] || menuItems.admin).filter((item) =>
    item.name !== "Reports" || canViewReports
  );
  const [openMenus, setOpenMenus] = useState({});
  const resizePointerRef = useRef(null);
  const resizeWidthRef = useRef(sidebarWidth);

  const isExpanded = (item) => {
    if (Object.hasOwn(openMenus, item.name)) {
      return openMenus[item.name];
    }

    return item.children?.some(({ path }) =>
      location.pathname === path || location.pathname.startsWith(`${path}/`)
    ) ?? false;
  };

  const handleResizePointerDown = (event) => {
    if (window.innerWidth <= 800) return;
    event.preventDefault();
    resizePointerRef.current = event.pointerId;
    resizeWidthRef.current = sidebarWidth;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleResizePointerMove = (event) => {
    if (resizePointerRef.current !== event.pointerId) return;
    const width = Math.min(380, Math.max(220, event.clientX));
    resizeWidthRef.current = width;
    onResize(width);
  };

  const finishResize = (event) => {
    if (resizePointerRef.current !== event.pointerId) return;
    resizePointerRef.current = null;
    onResizeEnd(resizeWidthRef.current);
  };

  const handleResizeKeyDown = (event) => {
    let width = sidebarWidth;
    if (event.key === "ArrowLeft") width -= 12;
    else if (event.key === "ArrowRight") width += 12;
    else if (event.key === "Home") width = 220;
    else if (event.key === "End") width = 380;
    else if (event.key === "Enter") width = 250;
    else return;

    event.preventDefault();
    width = Math.min(380, Math.max(220, width));
    resizeWidthRef.current = width;
    onResize(width);
    onResizeEnd(width);
  };

  const handleLogout = async () => {
    try {
      if (getAuthToken()) await apiClient.post("/auth/sign-out/");
    } catch (error) {
      console.error("Could not revoke the server sign-in session.", error);
    } finally {
      clearAuthSession();
      onNavigate?.("/sign-in");
      navigate("/sign-in");
      onClose?.();
    }
  };

  return (
    <aside className={`sidebar sidebar-${role} ${isOpen ? "sidebar-open" : ""}`}>
      <span className="sidebar-aura" aria-hidden="true" />
      <span className="sidebar-border-pulse" aria-hidden="true" />
      <div className="sidebar-brand">
        <div>
          <h2>Lux Service Now</h2>
          <span>Service Management</span>
        </div>
      </div>

      <nav className="sidebar-menu" key={role}>
        {items.map((item) => {
          const Icon = item.icon;
          const displayName = item.name === "Reports"
            ? role === "admin"
              ? "Admin Reports"
              : role === "management"
                ? "Management Reports"
                : item.name
            : item.name;

          return (
            <div className="sidebar-group" key={item.name}>
              {item.children ? (
                <>
                  <button
                    type="button"
                    className={`sidebar-link sidebar-toggle ${isExpanded(item) ? "active" : ""}`}
                    aria-label={displayName}
                    aria-expanded={isExpanded(item)}
                    title={displayName}
                    onClick={() => {
                      const nextExpanded = !isExpanded(item);
                      setOpenMenus((previous) => ({
                        ...previous,
                        [item.name]: nextExpanded
                      }));
                      const defaultRoute =
                        item.name === "Tickets"
                          ? "/tickets"
                          : item.name === "My Tickets"
                            ? "/my-tickets"
                            : null;
                      if (
                        defaultRoute &&
                        nextExpanded &&
                        !location.pathname.startsWith(defaultRoute)
                      ) {
                        onNavigate?.(defaultRoute);
                        navigate(defaultRoute);
                      }
                    }}
                  >
                    <Icon size={20} />
                    <span>{displayName}</span>
                    <ChevronDown
                      className={isExpanded(item) ? "chevron-open" : ""}
                      size={16}
                    />
                  </button>

                  {isExpanded(item) && (
                    <div className="sidebar-submenu">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.path}
                          to={child.path}
                          end
                          onClick={() => {
                            onNavigate?.(child.path);
                            onClose?.();
                          }}
                          className={({ isActive }) =>
                            `submenu-link ${isActive ? "selected" : ""}`
                          }
                        >
                          <span className="submenu-dot" />
                          {child.name}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </>
              ) : item.path ? (
                <NavLink
                  to={item.path}
                  onClick={() => {
                    onNavigate?.(item.path);
                    onClose?.();
                  }}
                  aria-label={item.name}
                  title={item.name}
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={20} />
                  <span>{item.name}</span>
                </NavLink>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-logout-button"
          aria-label="Log out"
          title="Log out"
          onClick={handleLogout}
        >
          <LogOut size={19} aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>
      <div
        className="sidebar-resize-handle"
        role="separator"
        aria-label="Resize sidebar"
        aria-orientation="vertical"
        aria-valuemin={220}
        aria-valuemax={380}
        aria-valuenow={sidebarWidth}
        aria-valuetext={`${sidebarWidth} pixels`}
        tabIndex={0}
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={finishResize}
        onPointerCancel={finishResize}
        onLostPointerCapture={finishResize}
        onKeyDown={handleResizeKeyDown}
        onDoubleClick={() => {
          resizeWidthRef.current = 250;
          onResize(250);
          onResizeEnd(250);
        }}
      />
    </aside>
  );
}

export default Sidebar;
