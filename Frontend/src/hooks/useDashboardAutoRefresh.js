import { useEffect, useState } from "react";

const dashboardRefreshInterval = 60_000;

export function useDashboardAutoRefresh(enabled) {
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setRefreshKey((key) => key + 1);
      }
    }, dashboardRefreshInterval);

    return () => window.clearInterval(intervalId);
  }, [enabled]);

  return refreshKey;
}
