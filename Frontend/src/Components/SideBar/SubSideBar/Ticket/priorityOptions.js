export const PRIORITY_OPTIONS = [
  { value: 'Low', label: 'Low P1', tone: 'low' },
  { value: 'Medium', label: 'Medium P2', tone: 'medium' },
  { value: 'High', label: 'High P3', tone: 'high' },
  { value: 'Critical', label: 'Critical P4', tone: 'critical' },
];

export function getPriorityOption(value) {
  return PRIORITY_OPTIONS.find((option) => option.value === value) || null;
}
