export function formatDateTime(value, timeFormat = "12-hour") {
  const dateOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00` : value);
  if (!Number.isFinite(date.getTime())) return String(value || "");

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(dateOnly
      ? {}
      : {
          hour: "numeric",
          minute: "2-digit",
          hour12: timeFormat === "12-hour"
        })
  }).format(date);
}
