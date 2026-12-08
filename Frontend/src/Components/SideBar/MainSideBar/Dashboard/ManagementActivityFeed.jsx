import { ChartNoAxesCombined, Eye, Ticket, Users } from "lucide-react";
import { formatActivityTime } from "../../../../hooks/useManagementActivity";

const activityIcons = {
  report: ChartNoAxesCombined,
  team: Users,
  tickets: Ticket
};

function ManagementActivityFeed({
  activities,
  limit,
  emptyMessage = "No management activity in this date range."
}) {
  const visibleActivities = Number.isInteger(limit)
    ? activities.slice(0, limit)
    : activities;

  return (
    <div className="activity-list management-activity-feed">
      {visibleActivities.length ? visibleActivities.map((activity) => {
        const ActivityIcon = activityIcons[activity.icon] || Eye;
        return (
          <p key={activity.id}>
            <ActivityIcon aria-hidden="true" />
            <span className="activity-copy">
              <strong>{activity.actor} (Management)</strong> {activity.action}
            </span>
            <small>{formatActivityTime(activity.createdAt)}</small>
          </p>
        );
      }) : <p className="empty-activity">{emptyMessage}</p>}
    </div>
  );
}

export default ManagementActivityFeed;
