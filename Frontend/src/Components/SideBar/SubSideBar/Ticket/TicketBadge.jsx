import './TicketBadge.css';

const PRIORITY_CLASSES = {
  Critical: 'badge badge-priority-critical',
  High: 'badge badge-priority-high',
  Medium: 'badge badge-priority-medium',
  Low: 'badge badge-priority-low',
};

const STATUS_CLASSES = {
  Open: 'badge badge-status-open',
  Pending: 'badge badge-status-open',
  'In Progress': 'badge badge-status-inprogress',
  Resolved: 'badge badge-status-resolved',
  'On Hold': 'badge badge-status-onhold',
  Overdue: 'badge badge-status-overdue',
  Closed: 'badge badge-status-closed',
};

export default function TicketBadge({ variant, value }) {
  const className =
    variant === 'priority'
      ? PRIORITY_CLASSES[value] || 'badge'
      : STATUS_CLASSES[value] || 'badge badge-status-open';

  return <span className={className}>{value}</span>;
}
