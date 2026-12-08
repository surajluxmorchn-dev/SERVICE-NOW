export const ticketPriorities = [
  { value: "Critical", code: "P1", className: "critical" },
  { value: "High", code: "P2", className: "high" },
  { value: "Medium", code: "P3", className: "medium" },
  { value: "Low", code: "P4", className: "low" }
];

export function getPriorityLabel(priority) {
  const level = ticketPriorities.find(({ value }) => value === priority);
  return level ? `${level.code} · ${level.value}` : priority;
}

export function getPriorityClass(priority) {
  const level = ticketPriorities.find(({ value }) => value === priority);
  return level?.className ?? "unknown";
}
