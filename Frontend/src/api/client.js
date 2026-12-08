import axios from "axios";

export const authTokenStorageKey = "lux-service-now-auth-token";
const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15_000
});

const inFlightLists = new Map();

apiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(authTokenStorageKey);
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

export async function fetchAllPages(path, params) {
  const requestKey = JSON.stringify([path, params || {}]);
  const existingRequest = inFlightLists.get(requestKey);
  if (existingRequest) return existingRequest;

  const request = loadAllPages(path, params);
  inFlightLists.set(requestKey, request);
  request.then(
    () => {
      if (inFlightLists.get(requestKey) === request) inFlightLists.delete(requestKey);
    },
    () => {
      if (inFlightLists.get(requestKey) === request) inFlightLists.delete(requestKey);
    }
  );
  return request;
}

function getPaginatedData(response) {
  const page = response.data?.data;
  if (!page || !Array.isArray(page.results)) {
    throw new Error("The server returned an invalid paginated response.");
  }
  return page;
}

async function loadAllPages(path, params) {
  const results = [];
  const firstPage = getPaginatedData(
    await apiClient.get(path, params ? { params } : undefined)
  );
  results.push(...firstPage.results);

  if (firstPage.next && Number.isInteger(firstPage.count) && firstPage.results.length) {
    const baseUrl = `${apiClient.defaults.baseURL.replace(/\/+$/, "")}/`;
    const nextUrl = new URL(firstPage.next, baseUrl);
    const firstNextPage = Number(nextUrl.searchParams.get("page"));
    const pageCount = Math.ceil(firstPage.count / firstPage.results.length);

    if (Number.isInteger(firstNextPage) && firstNextPage > 1) {
      for (let pageNumber = firstNextPage; pageNumber <= pageCount; pageNumber += 4) {
        const pageNumbers = Array.from(
          { length: Math.min(4, pageCount - pageNumber + 1) },
          (_, index) => pageNumber + index
        );
        const pages = await Promise.all(pageNumbers.map(async (number) => {
          const pageUrl = new URL(nextUrl);
          pageUrl.searchParams.set("page", String(number));
          return getPaginatedData(await apiClient.get(pageUrl.toString()));
        }));
        pages.forEach((page) => results.push(...page.results));
      }
      return results;
    }
  }

  let nextUrl = firstPage.next;
  while (nextUrl) {
    const page = getPaginatedData(await apiClient.get(nextUrl));
    results.push(...page.results);
    nextUrl = page.next;
  }
  return results;
}

function firstErrorMessage(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = firstErrorMessage(item);
      if (message) return message;
    }
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const message = firstErrorMessage(item);
      if (message) return message;
    }
  }
  return "";
}

export function getApiErrorMessage(error) {
  if (error.response?.status === 401) {
    return "Your session is invalid or has expired. Please sign in again.";
  }

  const response = error.response?.data;
  if (
    typeof response?.message === "string" &&
    response.message !== "Request failed."
  ) {
    return response.message;
  }
  const validationMessage = firstErrorMessage(response?.errors);
  if (validationMessage) return validationMessage;
  if (typeof response?.detail === "string") return response.detail;
  if (error.response?.status >= 500) {
    return "The service encountered a server error. Please try again later.";
  }
  if (error.code === "ECONNABORTED") {
    return "The request timed out. Check the backend connection and try again.";
  }
  if (error.code === "ERR_NETWORK") {
    return "The service could not be reached. Check that the backend is running.";
  }
  return "The request could not be completed. Please try again.";
}
