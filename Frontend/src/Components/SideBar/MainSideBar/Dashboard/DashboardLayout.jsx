import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Navbar from "../../../NavBar/Common/Navbar";
import Sidebar from "../../Common/Sidebar";
import RouteTransitionContext from "../../../../utils/routeTransitionContext";
import { useProfile } from "../../../../hooks/useProfile";
import { canViewManagementReports } from "../../../../utils/reportAccess";
import { apiClient } from "../../../../api/client";
import { saveWorkspaceSettings } from "../../../../utils/settingsStore";
import { preloadRoute } from "../../../../utils/routePreloader";

const dashboardPaths = new Set(["/admin", "/management", "/employee"]);
const sidebarWidthStorageKey = "lux-service-now-sidebar-width";
const defaultSidebarWidth = 250;
const minSidebarWidth = 220;
const maxSidebarWidth = 380;

function readSidebarWidth() {
  try {
    const storedWidth = Number(localStorage.getItem(sidebarWidthStorageKey));
    return Number.isFinite(storedWidth) && storedWidth >= minSidebarWidth && storedWidth <= maxSidebarWidth
      ? storedWidth
      : defaultSidebarWidth;
  } catch (error) {
    console.error("Could not load the saved sidebar width.", error);
    return defaultSidebarWidth;
  }
}

function DashboardLayout({ children }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const outlet = children;
  const [outgoingPage, setOutgoingPage] = useState(null);
  const transitionTimerRef = useRef(null);
  const routeHistoryRef = useRef([location.pathname]);
  const lastRouteRef = useRef(location.pathname);
  const [sidebarState, setSidebarState] = useState({
    pathname: location.pathname,
    open: false,
  });
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const sidebarOpen =
    sidebarState.pathname === location.pathname && sidebarState.open;
  const setSidebarOpen = (nextOpen) => {
    setSidebarState((current) => {
      const currentOpen =
        current.pathname === location.pathname && current.open;
      return {
        pathname: location.pathname,
        open:
          typeof nextOpen === "function" ? nextOpen(currentOpen) : nextOpen,
      };
    });
  };
  const navigate = useNavigate();
  const profile = useProfile();
  const canViewReports = canViewManagementReports(profile.role);
  const homePath = {
    Admin: "/admin",
    Management: "/management",
    Employee: "/employee"
  }[profile.role] || "/employee";
  const persistSidebarWidth = (width) => {
    try {
      localStorage.setItem(sidebarWidthStorageKey, String(width));
    } catch (error) {
      console.error("Could not save the sidebar width.", error);
    }
  };
  const role = profile.role.toLowerCase();

  useEffect(() => {
    if (location.pathname === lastRouteRef.current) return;

    const history = routeHistoryRef.current;
    if (navigationType === "POP") {
      const previousIndex = history.lastIndexOf(location.pathname);
      if (previousIndex >= 0) {
        history.splice(previousIndex + 1);
      } else {
        history.push(location.pathname);
      }
    } else if (navigationType === "REPLACE" && history.length) {
      history[history.length - 1] = location.pathname;
    } else if (history[history.length - 1] !== location.pathname) {
      history.push(location.pathname);
    }

    lastRouteRef.current = location.pathname;
  }, [location.pathname, navigationType]);

  const startRouteTransition = (destination) => {
    const destinationPath =
      typeof destination === "string" ? destination.split("?")[0] : null;
    if (destinationPath === location.pathname) return;
    if (destinationPath) preloadRoute(destinationPath);

    if (
      dashboardPaths.has(location.pathname) ||
      (destinationPath && dashboardPaths.has(destinationPath))
    ) {
      window.clearTimeout(transitionTimerRef.current);
      setOutgoingPage(null);
      return;
    }

    setOutgoingPage({ pathname: location.pathname, outlet });
    window.clearTimeout(transitionTimerRef.current);
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reducedMotion
      ? 1
      : location.pathname === "/profile" || destinationPath === "/profile"
        ? 760
        : 420;
    transitionTimerRef.current = window.setTimeout(
      () => setOutgoingPage(null),
      duration + 40,
    );
  };

  useEffect(
    () => () => window.clearTimeout(transitionTimerRef.current),
    [],
  );

  useEffect(() => {
    let active = true;
    apiClient.get("/settings/")
      .then((response) => {
        if (active) saveWorkspaceSettings(response.data.data);
      })
      .catch((error) => {
        console.error("Could not load workspace settings.", error);
      });

    return () => { active = false; };
  }, []);

  const goBack = () => {
    const currentIndex = routeHistoryRef.current.lastIndexOf(location.pathname);
    const destination =
      currentIndex > 0 ? routeHistoryRef.current[currentIndex - 1] : homePath;

    startRouteTransition(destination);
    if (currentIndex > 0) {
      navigate(-1);
    } else {
      navigate(homePath, { replace: true });
    }
  };
  const pageTransitionClass = dashboardPaths.has(location.pathname)
    ? ""
    : `route-page-transition ${location.pathname === "/profile" ? "route-page-transition-profile" : ""}`;
  const preloadRouteFromEvent = (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (link?.origin === window.location.origin) preloadRoute(link.pathname);
  };

  return (
    <div
      className="dashboard-layout"
      style={{ "--sidebar-width": `${sidebarWidth}px` }}
      onPointerOverCapture={preloadRouteFromEvent}
      onFocusCapture={preloadRouteFromEvent}
    >
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <Sidebar
        role={role}
        canViewReports={canViewReports}
        isOpen={sidebarOpen}
        sidebarWidth={sidebarWidth}
        onResize={setSidebarWidth}
        onResizeEnd={persistSidebarWidth}
        onClose={() => setSidebarOpen(false)}
        onNavigate={startRouteTransition}
      />
      <main className="dashboard-main">
        <Navbar
          onMenuClick={() => setSidebarOpen((open) => !open)}
          sidebarOpen={sidebarOpen}
          onNavigate={startRouteTransition}
        />
        <div className="dashboard-page-stack">
          {outgoingPage && (
            <div
              className={`dashboard-content route-page-transition-exit ${outgoingPage.pathname === "/profile" ? "route-page-transition-exit-profile" : ""}`}
              key={`exit-${outgoingPage.pathname}`}
              aria-hidden="true"
            >
              {outgoingPage.outlet}
            </div>
          )}
          <div
            className={`dashboard-content ${pageTransitionClass}`}
            key={location.pathname}
          >
            {!location.pathname.startsWith("/tickets") &&
              !location.pathname.startsWith("/my-tickets") && (
              <button
                type="button"
                className="page-back-button"
                aria-label="Back"
                onClick={goBack}
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <RouteTransitionContext.Provider value={startRouteTransition}>
              {outlet}
            </RouteTransitionContext.Provider>
          </div>
        </div>
      </main>
    </div>
  );
}

export default DashboardLayout;
