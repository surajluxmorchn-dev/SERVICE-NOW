import { useEffect, useState } from "react";
import { apiClient, getApiErrorMessage } from "../api/client";

export function useApiData(path, refreshKey = 0, enabled = true) {
  const [state, setState] = useState({
    path,
    data: null,
    loading: true,
    error: ""
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;

    apiClient.get(path)
      .then((response) => {
        if (active) {
          setState({ path, data: response.data?.data ?? null, loading: false, error: "" });
        }
      })
      .catch((error) => {
        console.error(`Could not load ${path}.`, error);
        if (active) {
          setState({ path, data: null, loading: false, error: getApiErrorMessage(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [path, refreshKey, enabled]);

  if (!enabled) return { data: null, loading: false, error: "" };
  return state.path === path
    ? state
    : { data: null, loading: true, error: "" };
}
