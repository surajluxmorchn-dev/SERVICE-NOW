
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip
} from "recharts";
import {
  Ticket,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Rocket
} from "lucide-react";

import DateRangeFilter from "../../MainSideBar/Dashboard/DateRangeFilter";
import StatSparkline from "../../MainSideBar/Dashboard/StatSparkline";
import ManagementActivityFeed from "../../MainSideBar/Dashboard/ManagementActivityFeed";
import { useDateRange } from "../../../../hooks/useDateRange";
import {
  filterManagementActivities,
  useManagementActivities
} from "../../../../hooks/useManagementActivity";
import { getTimeGreeting, useProfile } from "../../../../hooks/useProfile";
import { useApiList } from "../../../../hooks/useApiList";
import { useWorkspaceSettings } from "../../../../hooks/useWorkspaceSettings";
import { useDashboardAutoRefresh } from "../../../../hooks/useDashboardAutoRefresh";
import { countTicketsByStatus, getTicketAgeDays } from "../../../../utils/apiTicketMetrics";
import "./Admindashboard.css";

const ticketData = [
  { name: "Resolved", color: "#7138ed" },
  { name: "Pending", color: "#3995ed" },
  { name: "Overdue", color: "#f59a43" }
];
const storedStats = [
  { title: "Total Tickets", icon: "ticket", type: "purple" },
  { title: "Resolved", icon: "check", type: "green" },
  { title: "Pending", icon: "clock", type: "orange" },
  { title: "Overdue", icon: "alert", type: "blue" }
];
const statIcons = {
  purple: Ticket,
  green: CheckCircle,
  orange: Clock,
  blue: AlertCircle
};

function AdminDashboard() {
  const [activePanel, setActivePanel] = useState(null);
  const [dateRange, setDateRange] = useDateRange();
  const settings = useWorkspaceSettings();
  const refreshKey = useDashboardAutoRefresh(settings.dashboardAutoRefresh);
  const { activities: managementActivities, error: activityError } = useManagementActivities(refreshKey);
  const { items: tickets, loading, error } = useApiList("/tickets/", {}, refreshKey);
  const profile = useProfile();
  const ageDays = getTicketAgeDays(tickets);
  const rangeTickets = tickets.filter((ticket) => ageDays[`#${ticket.ticketId.replace(/^#/, "")}`] <= dateRange);
  const counts = countTicketsByStatus(rangeTickets);
  const statsByTitle = {
    "Total Tickets": counts.total,
    Resolved: counts.resolved + counts.closed,
    Pending: counts.pending + counts.open + counts.inProgress + counts.onHold,
    Overdue: counts.overdue
  };
  const stats = storedStats.map((item) => ({
    ...item,
    value: String(statsByTitle[item.title] || 0),
    change: "Database total"
  }));
  const rangeTicketData = ticketData.map((item) => ({
    ...item,
    value: item.name === "Resolved"
      ? counts.resolved + counts.closed
      : item.name === "Overdue" ? counts.overdue
        : counts.pending + counts.open + counts.inProgress + counts.onHold
  }));
  const ticketTotal = rangeTicketData.reduce((total, item) => total + item.value, 0);
  const resolvedTickets = rangeTicketData.find(({ name }) => name === "Resolved")?.value || 0;
  const followUpTickets = rangeTicketData
    .filter(({ name }) => name === "Pending" || name === "Overdue")
    .reduce((total, item) => total + item.value, 0);
  const rangeActivities = filterManagementActivities(managementActivities, dateRange);
  const displayName = profile.name.trim() || "there";

  return (
    <div className="admin-dashboard">
        <div className="page-heading">
          <div className="dashboard-welcome">
            <h1>
              <span className="welcome-icon admin-welcome-icon" aria-hidden="true"><Rocket /></span>
              Good {getTimeGreeting()}, {displayName}! Your service desk is ready.
            </h1>
            <p>Here’s what needs attention across your service team today.</p>
          </div>
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        </div>
      <div className="stat-grid">
        {stats.map((item) => {
          const Icon = statIcons[item.type];
          return (
            <div className={`stat-card admin-stat ${item.type}`} key={item.title}>
              <div className="stat-icon"><Icon size={24} strokeWidth={2.2} /></div>
              <div className="admin-stat-copy">
                <h3>{item.title}</h3>
                <strong>{item.value}</strong>
                <small>{item.change}</small>
              </div>
              {error && <p role="alert">{error}</p>}
              {loading && <p role="status">Loading ticket data…</p>}
              {activityError && <p role="alert">{activityError}</p>}
              <StatSparkline type={item.type} />
            </div>
          );
        })}
      </div>

      <div className="admin-middle-grid">
        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>Ticket Overview</h2>
            <button type="button" className="panel-link-button" onClick={() => setActivePanel("details")}>
              View Details <span aria-hidden="true">→</span>
            </button>
          </div>

          <div className="admin-chart">
            <div className="admin-chart-visual">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={rangeTicketData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {rangeTicketData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} tickets`, "Volume"]} />
                </PieChart>
              </ResponsiveContainer>
              <div
                className="admin-chart-center"
                role="img"
                aria-label={`${ticketTotal} total tickets in this date range`}
              >
                <strong>{ticketTotal}</strong>
                <span>Total tickets</span>
              </div>
            </div>

            <div className="chart-legend">
              {rangeTicketData.map((item) => (
                <div className="chart-legend-item" key={item.name}>
                  <div className="chart-legend-copy">
                    <span className="chart-legend-label">
                      <span style={{ background: item.color }} />
                      {item.name}
                    </span>
                    <strong>{item.value} tickets</strong>
                    <span className="chart-legend-percent">
                      {ticketTotal ? Math.round((item.value / ticketTotal) * 100) : 0}%
                    </span>
                  </div>
                  <div
                    className="chart-legend-track"
                    role="img"
                    aria-label={`${item.name}: ${item.value} tickets`}
                  >
                    <span
                      style={{
                        width: `${ticketTotal ? (item.value / ticketTotal) * 100 : 0}%`,
                        background: item.color
                      }}
                    />
                  </div>
                </div>
              ))}
              <p className="chart-legend-insight">
                {ticketTotal
                  ? `${ticketTotal} tickets in this date range`
                  : "No tickets in this date range"}
              </p>
              <div className="chart-legend-summary">
                <span><CheckCircle size={14} /> {resolvedTickets} resolved</span>
                <span><AlertCircle size={14} /> {followUpTickets} need follow-up</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="dashboard-panel admin-table-panel">
          <div className="panel-title">
            <h2>Recent Management Activity</h2>
            <button type="button" className="panel-link-button" onClick={() => setActivePanel("activity")}>
              View All <span aria-hidden="true">→</span>
            </button>
          </div>
          <ManagementActivityFeed activities={rangeActivities} limit={4} />
        </section>

      {activePanel && createPortal(
        <div className="admin-info-backdrop" onClick={() => setActivePanel(null)}>
          <section
            className="admin-info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-info-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-info-modal-heading">
              <div>
                <span>{activePanel === "details" ? "DATE-RANGE REPORT" : "SERVICE DESK"}</span>
                <h2 id="admin-info-title">
                  {activePanel === "details"
                    ? `Ticket overview · ${dateRange} days`
                    : `Management activity · ${dateRange} days`}
                </h2>
              </div>
              <button type="button" aria-label="Close details" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            {activePanel === "details" ? (
              <div className="overview-detail-grid">
                {rangeTicketData.map((item) => (
                  <article key={item.name}>
                    <span className="overview-detail-dot" style={{ background: item.color }} />
                    <strong>{item.value}</strong>
                    <span>{item.name}</span>
                    <small>{ticketTotal ? Math.round((item.value / ticketTotal) * 100) : 0}% of tickets</small>
                  </article>
                ))}
              </div>
            ) : (
              <ManagementActivityFeed activities={rangeActivities} />
            )}
          </section>
        </div>,
        document.body
      )}

    </div>
  );
}

export default AdminDashboard;
