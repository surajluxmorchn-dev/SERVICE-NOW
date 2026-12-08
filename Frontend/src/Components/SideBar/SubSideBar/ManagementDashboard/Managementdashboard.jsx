
import { useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from "recharts";

import {
  Ticket,
  CheckCircle,
  Clock,
  AlertCircle,
  Users,
  UserCheck,
  ChartNoAxesCombined,
  ArrowRight,
  X
} from "lucide-react";

import DateRangeFilter from "../../MainSideBar/Dashboard/DateRangeFilter";
import StatSparkline from "../../MainSideBar/Dashboard/StatSparkline";
import ManagementActivityFeed from "../../MainSideBar/Dashboard/ManagementActivityFeed";
import { useDateRange } from "../../../../hooks/useDateRange";
import { useApiData } from "../../../../hooks/useApiData";
import {
  filterManagementActivities,
  recordManagementActivity,
  useManagementActivities
} from "../../../../hooks/useManagementActivity";
import { getTimeGreeting, useProfile } from "../../../../hooks/useProfile";
import { useApiList } from "../../../../hooks/useApiList";
import { useWorkspaceSettings } from "../../../../hooks/useWorkspaceSettings";
import { useDashboardAutoRefresh } from "../../../../hooks/useDashboardAutoRefresh";
import { getTicketAgeDays, getTicketTrend, countTicketsByStatus } from "../../../../utils/apiTicketMetrics";
import { getPriorityClass, getPriorityLabel } from "../../../../utils/ticketPriority";
import "./Managementdashboard.css";

function ManagementDashboard() {
  const [searchParams] = useSearchParams();
  const [activePanel, setActivePanel] = useState(null);
  const [activityMessage, setActivityMessage] = useState("");
  const [dateRange, setDateRange] = useDateRange();
  const settings = useWorkspaceSettings();
  const refreshKey = useDashboardAutoRefresh(settings.dashboardAutoRefresh);
  const { activities: managementActivities, error: activityError } = useManagementActivities(refreshKey);
  const { items: tickets, loading, error } = useApiList("/tickets/", {}, refreshKey);
  const {
    data: dashboard,
    loading: dashboardLoading,
    error: dashboardError
  } = useApiData("/dashboard/management/", refreshKey);
  const profile = useProfile();
  const searchQuery = searchParams.get("search") || "";
  const ticketAgeDays = getTicketAgeDays(tickets);
  const periodTickets = tickets.filter((ticket) =>
    ticketAgeDays[`#${ticket.ticketId.replace(/^#/, "")}`] <= dateRange
  ).map((ticket) => [
    `#${ticket.ticketId.replace(/^#/, "")}`,
    ticket.subject,
    ticket.priority,
    ticket.status,
    ticket.employee
  ]);
  const visibleTickets = periodTickets.filter((ticket) =>
    ticket.join(" ").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const recentTickets = visibleTickets.slice(0, settings.ticketsPerPage);
  const counts = countTicketsByStatus(periodTickets.map((row) => ({ status: row[3] })));
  const stats = [
    { title: "Total Tickets", value: String(counts.total), icon: Ticket, type: "purple" },
    { title: "Resolved", value: String(counts.resolved + counts.closed), icon: CheckCircle, type: "green" },
    { title: "Pending", value: String(counts.open + counts.pending + counts.inProgress + counts.onHold), icon: Clock, type: "orange" },
    { title: "Overdue", value: String(counts.overdue), icon: AlertCircle, type: "blue" }
  ].map((item) => ({ ...item, change: "Database total" }));
  const rangeTrend = getTicketTrend(tickets, dateRange);
  const teamStats = [
    { label: "Total Employees", value: dashboard?.teamMembers ?? 0, icon: Users },
    { label: "Active Accounts", value: dashboard?.activeAgents ?? 0, icon: UserCheck },
    { label: "Inactive Accounts", value: dashboard?.inactiveAgents ?? 0, icon: AlertCircle }
  ];
  const trendTotals = rangeTrend.reduce((totals, point) => ({
    created: totals.created + point.created,
    resolved: totals.resolved + point.resolved,
    pending: totals.pending + point.pending
  }), { created: 0, resolved: 0, pending: 0 });
  const resolutionRate = trendTotals.created
    ? Math.round((trendTotals.resolved / trendTotals.created) * 100)
    : 0;
  const rangeTeamData = [
    { name: "Resolved", value: resolutionRate },
    { name: "Remaining", value: 100 - resolutionRate }
  ];
  const displayName = profile.name.trim() || "there";
  const rangeActivities = filterManagementActivities(
    managementActivities,
    dateRange
  );
  const activitySaveError = "This action could not be saved to recent management activity.";

  const openManagementPanel = async (panel) => {
    setActivePanel(panel);

    const panelActivity = {
      report: { action: "opened the ticket trends report", icon: "report" },
      team: { action: "opened team performance details", icon: "team" },
      tickets: { action: "opened the recent ticket list", icon: "tickets" }
    }[panel];

    if (!panelActivity) return;
    try {
      await recordManagementActivity(panelActivity);
      setActivityMessage("");
    } catch (error) {
      console.error("Could not save management activity.", error);
      setActivityMessage(activitySaveError);
    }
  };

  return (
    <div className="management-dashboard">
      <div className="page-heading">
        <div className="dashboard-welcome">
          <h1>
            <span className="welcome-icon management-welcome-icon" aria-hidden="true"><ChartNoAxesCombined /></span>
            Good {getTimeGreeting()}, {displayName}! Here’s your team’s service pulse.
          </h1>
          <p>Track team momentum, ticket trends, and service quality at a glance.</p>
        </div>
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
      </div>

      {loading && <p className="management-dashboard-feedback" role="status">Loading ticket data…</p>}
      {dashboardLoading && <p className="management-dashboard-feedback" role="status">Loading team data…</p>}
      {error && <p className="management-dashboard-feedback is-error" role="alert">{error}</p>}
      {dashboardError && <p className="management-dashboard-feedback is-error" role="alert">{dashboardError}</p>}
      {activityError && <p className="management-dashboard-feedback is-error" role="alert">{activityError}</p>}

      <div className="stat-grid">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <div
              className={`stat-card management-stat ${item.type}`}
              key={item.title}
            >
              <div className="stat-icon"><Icon size={25} /></div>
              <div className="management-stat-copy">
                <h3>{item.title}</h3>
                <strong>{item.value}</strong>
                <small>{item.change}</small>
              </div>
              <StatSparkline type={item.type} />
            </div>
          );
        })}
      </div>

      <div className="content-grid management-charts">
        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>Ticket Trends</h2>
          <button type="button" className="management-panel-link" onClick={() => openManagementPanel("report")}>
            View Report <ArrowRight size={15} aria-hidden="true" />
          </button>
          </div>

          <div className="management-line-chart">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={rangeTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eeeaf8" />
                <XAxis dataKey="day" interval="preserveStartEnd" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="created" stroke="#7138ed" strokeWidth={3} animationDuration={900} animationEasing="ease-in-out" />
                <Line type="monotone" dataKey="resolved" stroke="#268fe9" strokeWidth={3} animationBegin={120} animationDuration={900} animationEasing="ease-in-out" />
                <Line type="monotone" dataKey="pending" stroke="#f39a43" strokeWidth={3} animationBegin={240} animationDuration={900} animationEasing="ease-in-out" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="trend-legend">
            <span>● Created</span>
            <span>● Resolved</span>
            <span>● Pending</span>
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>Team Performance</h2>
          <button type="button" className="management-panel-link" onClick={() => openManagementPanel("team")}>
            View Details <ArrowRight size={15} aria-hidden="true" />
          </button>
          </div>

          <div className="team-performance">
            <div className="team-chart">
              <ResponsiveContainer width="100%" height={210}>
                <PieChart>
                  <Pie
                    data={rangeTeamData}
                    dataKey="value"
                    innerRadius={62}
                    outerRadius={85}
                    startAngle={90}
                    endAngle={-270}
                    animationDuration={1000}
                    animationEasing="ease-in-out"
                  >
                    <Cell fill="#268fe9" />
                    <Cell fill="#e8e4f6" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <strong>{resolutionRate}%<small>Resolution Rate</small></strong>
            </div>

            <div className="agent-counts">
              {teamStats.map(({ icon: Icon, label, value }) => (
                <p key={label}><Icon /> <span><strong>{value}</strong>{label}</span></p>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="content-grid management-bottom">
        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>Recent Tickets</h2>
          <button type="button" className="management-panel-link" onClick={() => openManagementPanel("tickets")}>
            View All <ArrowRight size={15} aria-hidden="true" />
          </button>
          </div>

          <div className="table-scroll">
            <table className="dashboard-table">
              <thead>
                <tr>
                  {settings.showTicketIds && <th>Ticket ID</th>}
                  <th>Subject</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                </tr>
              </thead>
              <tbody>
                {recentTickets.length ? recentTickets.map(ticket => (
                  <tr key={ticket[0]}>
                    {settings.showTicketIds && <td>{ticket[0]}</td>}
                    <td>{ticket[1]}</td>
                    <td>
                      <span className={`priority-pill priority-${getPriorityClass(ticket[2])}`}>
                        {getPriorityLabel(ticket[2])}
                      </span>
                    </td>
                    <td><span className={`status-pill status-${ticket[3].toLowerCase().replace(" ", "-")}`}>{ticket[3]}</span></td>
                    <td>{ticket[4]}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={settings.showTicketIds ? 5 : 4}>No tickets match this date range or search.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className="dashboard-panel management-activity-panel">
          <div className="panel-title">
            <h2>Recent Activity</h2>
            <button type="button" className="management-panel-link" onClick={() => setActivePanel("activity")}>
              View All <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          {activityMessage && <p className="management-activity-error" role="alert">{activityMessage}</p>}
          <ManagementActivityFeed activities={rangeActivities} limit={4} />
        </section>
      </div>

      {activePanel && createPortal(
        <div className="management-detail-backdrop" onClick={() => setActivePanel(null)}>
          <section
            className="management-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="management-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="management-detail-heading">
              <div>
                <span>
                  {activePanel === "report"
                    ? "TICKET REPORT"
                    : activePanel === "team"
                      ? "TEAM PERFORMANCE"
                      : activePanel === "activity"
                        ? "MANAGEMENT ACTIVITY"
                        : "TICKET LIST"}
                </span>
                <h2 id="management-detail-title">
                  {activePanel === "report"
                    ? `Ticket trends · ${dateRange} days`
                    : activePanel === "team"
                      ? "Team performance details"
                      : activePanel === "activity"
                        ? `Recent activity · ${dateRange} days`
                        : `Recent tickets · ${dateRange} days`}
                </h2>
              </div>
              <button type="button" aria-label="Close details" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>

            {activePanel === "report" && (
              <>
                <div className="management-report-stats">
                  {[
                    { label: "Created", value: trendTotals.created, color: "#7138ed" },
                    { label: "Resolved", value: trendTotals.resolved, color: "#268fe9" },
                    { label: "Pending", value: trendTotals.pending, color: "#f39a43" }
                  ].map((item) => (
                    <article key={item.label}>
                      <span style={{ background: item.color }} />
                      <strong>{item.value}</strong>
                      <small>{item.label}</small>
                    </article>
                  ))}
                </div>
                <div className="management-detail-chart">
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={rangeTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eeeaf8" />
                      <XAxis dataKey="day" interval="preserveStartEnd" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="created" stroke="#7138ed" strokeWidth={3} animationDuration={900} animationEasing="ease-in-out" />
                      <Line type="monotone" dataKey="resolved" stroke="#268fe9" strokeWidth={3} animationBegin={120} animationDuration={900} animationEasing="ease-in-out" />
                      <Line type="monotone" dataKey="pending" stroke="#f39a43" strokeWidth={3} animationBegin={240} animationDuration={900} animationEasing="ease-in-out" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}

            {activePanel === "team" && (
              <div className="management-team-detail-grid">
                {teamStats.map(({ icon: Icon, label, value }) => (
                  <article key={label}>
                    <Icon size={20} />
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </article>
                ))}
                <article className="management-resolution-detail">
                  <ChartNoAxesCombined size={20} />
                  <strong>{resolutionRate}%</strong>
                  <span>Resolution Rate</span>
                </article>
              </div>
            )}

            {activePanel === "tickets" && (
              <div className="table-scroll management-detail-table">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      {settings.showTicketIds && <th>Ticket ID</th>}
                      <th>Subject</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Assigned To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTickets.length ? visibleTickets.map((ticket) => (
                      <tr key={ticket[0]}>
                        {settings.showTicketIds && <td>{ticket[0]}</td>}
                        <td>{ticket[1]}</td>
                        <td>
                          <span className={`priority-pill priority-${getPriorityClass(ticket[2])}`}>
                            {getPriorityLabel(ticket[2])}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill status-${ticket[3].toLowerCase().replace(" ", "-")}`}>
                            {ticket[3]}
                          </span>
                        </td>
                        <td>{ticket[4]}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={settings.showTicketIds ? 5 : 4}>No tickets match the current filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activePanel === "activity" && (
              <ManagementActivityFeed activities={rangeActivities} />
            )}
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}

export default ManagementDashboard;
    