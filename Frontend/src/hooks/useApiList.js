import { useEffect, useState } from "react";
import { fetchAllPages, getApiErrorMessage } from "../api/client";

export function useApiList(path, params, refreshKey = 0, enabled = true) {
  const serializedParams = JSON.stringify(params || {});
  const requestKey = `${path}?${serializedParams}#${refreshKey}`;
  const [state, setState] = useState({
    requestKey,
    items: [],
    loading: true,
    error: ""
  });

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;

    fetchAllPages(path, JSON.parse(serializedParams))
      .then((items) => {
        if (active) setState({ requestKey, items, loading: false, error: "" });
      })
      .catch((error) => {
        console.error(`Could not load ${path}.`, error);
        if (active) {
          setState({
            requestKey,
            items: [],
            loading: false,
            error: getApiErrorMessage(error)
          });
        }
      });

    return () => {
      active = false;
    };
  }, [path, serializedParams, refreshKey, requestKey, enabled]);

  if (!enabled) return { items: [], loading: false, error: "" };
  return state.requestKey === requestKey
    ? state
    : { items: [], loading: true, error: "" };
}
