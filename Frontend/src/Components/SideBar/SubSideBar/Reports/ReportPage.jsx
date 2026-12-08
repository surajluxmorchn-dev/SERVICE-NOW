import { Link } from "react-router-dom";
import { Activity, ArrowRight, Clock, Users } from "lucide-react";
import DateRangeFilter from "../../MainSideBar/Dashboard/DateRangeFilter";
import { useDateRange } from "../../../../hooks/useDateRange";
import { useApiList } from "../../../../hooks/useApiList";
import { useApiData } from "../../../../hooks/useApiData";
import { useProfile } from "../../../../hooks/useProfile";
import "./ReportPage.css";

const reportLinks = [
  {
    title: "Ticket Analytics",
    description: "Review ticket volume, resolution progress, and workload.",
    path: "/reports/tickets",
    icon: Activity,
  },
  {
    title: "Team Performance",
    description: "Compare team workload and resolution outcomes.",
    path: "/reports/team",
    icon: Users,
  },
];

function getDateParams(range) {
  if (range === "All") return {};
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - Number(range) + 1);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

function ReportPage({ page }) {
  const [dateRange, setDateRange] = useDateRange();
  const profile = useProfile();
  const basePath = profile.role === "Admin"
    ? "/admin-reports"
    : "/management-reports";
  const params = getDateParams(dateRange);
  const search = new URLSearchParams(params).toString();
  const reportUrl = `${basePath}/${page === "team" ? "teams" : "overview"}/` +
    (search ? `?${search}` : "");
  const {
    data: report,
    loading: reportLoading,
    error: reportError,
  } = useApiData(reportUrl, 0, page !== "tickets");
  const {
    items: ticketRows,
    loading: ticketsLoading,
    error: ticketsError,
  } = useApiList(`${basePath}/tickets/`, params, 0, page === "tickets");
  const title = {
    overview: "All Reports",
    tickets: "Ticket Analytics",
    team: "Team Performance",
  }[page];
  const loading = page === "tickets" ? ticketsLoading : reportLoading;
  const error = page === "tickets" ? ticketsError : reportError;
  const summary = page === "tickets" ? null : report;
  const teams = page === "team" ? report?.teams || [] : [];
  const individuals = page === "team" ? report?.individuals || [] : [];
  const categories = page === "overview" ? report?.byCategory || [] : [];
  const daily = page === "overview" ? report?.byDay || [] : [];

  return (
    <div className="reports-page">
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading report data…</p>}
      <div className="page-heading reports-heading">
        <div>
          <span className="reports-eyebrow">
            {profile.role === "Admin" ? "ADMIN REPORTING" : "MANAGEMENT REPORTING"}
          </span>
          <h1>{title}</h1>
          <p>
            {page === "overview"
              ? "Operational insights for ticket trends and team performance."
              : page === "tickets"
                ? "Review ticket timing, status, assignment, and resolution details."
                : "Compare the teams and Management members you are authorized to view."}
          </p>
        </div>
        {page !== "overview" && (
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        )}
      </div>

      {summary?.slaMessage && <p className="reports-sla-note">{summary.slaMessage}</p>}

      {page === "overview" && summary && (
        <>
          <div className="reports-metric-grid">
            {[
              ["Total tickets", summary.total],
              ["Resolved", summary.resolved],
              ["Active", summary.active],
              ["Overdue", summary.overdue],
              ["On hold", summary.onHold],
              ["Pending", summary.pending],
              ["Unassigned", summary.unassigned],
            ].map(([label, value]) => (
              <article className="reports-metric" key={label}>
                <span>{label}</span>
                <strong>{value ?? 0}</strong>
                <small>Current report scope</small>
              </article>
            ))}
          </div>
          {(categories.length > 0 || daily.length > 0) && (
            <div className="reports-overview-grid">
              {categories.length > 0 && (
                <section className="dashboard-panel reports-data-panel">
                  <div className="panel-title"><h2>Category distribution</h2></div>
                  <div className="reports-category-list">
                    {categories.map((item) => (
                      <p key={item.category}>
                        <span>{item.category}</span><strong>{item.count}</strong>
                      </p>
                    ))}
                  </div>
                </section>
              )}
              {daily.length > 0 && (
                <section className="dashboard-panel reports-data-panel">
                  <div className="panel-title"><h2>Tickets by day</h2></div>
                  <div className="reports-category-list">
                    {daily.slice(-14).map((item) => (
                      <p key={item.date}>
                        <span>{item.date}</span><strong>{item.count}</strong>
                      </p>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
          <div className="reports-overview-grid">
            {reportLinks.map(({ title: linkTitle, description, path, icon: Icon }) => (
              <Link className="reports-link-card" key={path} to={path}>
                <span className="reports-link-icon"><Icon size={22} /></span>
                <span className="reports-link-copy">
                  <strong>{linkTitle}</strong>
                  <small>{description}</small>
                  <span className="reports-link-action">Open report <ArrowRight size={15} /></span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}

      {page === "tickets" && (
        <section className="dashboard-panel reports-data-panel">
          <div className="panel-title">
            <h2>Ticket details</h2>
            <span>{ticketRows.length} records</span>
          </div>
          <div className="reports-data-table-wrap">
            <table className="reports-data-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Employee</th>
                  <th>Category</th>
                  <th>Team / Member</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Processing (min)</th>
                  <th>Resolution (min)</th>
                  <th>Resolution / delay details</th>
                </tr>
              </thead>
              <tbody>
                {ticketRows.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>{ticket.ticketId}<br />{ticket.subject}</td>
                    <td>{ticket.employee}</td>
                    <td>{ticket.categoryGroup || ticket.category}</td>
                    <td>{ticket.assignedTeam || "Unassigned"}<br />{ticket.assignedMember}</td>
                    <td>{ticket.status}</td>
                    <td>{new Date(ticket.createdAt).toLocaleDateString()}</td>
                    <td>{ticket.processingMinutes ?? "—"}</td>
                    <td>{ticket.resolutionMinutes ?? "—"}</td>
                    <td>{ticket.resolutionDetails || ticket.holdReason || ticket.delayReason || "—"}</td>
                  </tr>
                ))}
                {!loading && ticketRows.length === 0 && (
                  <tr><td colSpan="9">No tickets found for this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {page === "team" && report && (
        <>
          <section className="dashboard-panel reports-data-panel">
            <div className="panel-title">
              <h2>Team performance</h2>
              <span><Users size={15} /> {teams.length} teams</span>
            </div>
            <div className="reports-team-grid">
              {teams.map((team) => (
                <article key={team.id}>
                  <h3>{team.name}</h3>
                  <p>{team.description}</p>
                  <dl>
                    <div><dt>Tickets</dt><dd>{team.total}</dd></div>
                    <div><dt>Resolved</dt><dd>{team.resolved}</dd></div>
                    <div><dt>Overdue</dt><dd>{team.overdue}</dd></div>
                    <div><dt>Average processing</dt><dd>{team.averageProcessingMinutes ?? "—"} min</dd></div>
                    <div><dt>Average resolution</dt><dd>{team.averageResolutionMinutes ?? "—"} min</dd></div>
                  </dl>
                  <small>Members: {team.members?.join(", ") || "No members assigned"}</small>
                </article>
              ))}
              {!loading && teams.length === 0 && <p>No team data available.</p>}
            </div>
          </section>
          <section className="dashboard-panel reports-data-panel">
            <div className="panel-title">
              <h2>Management member performance</h2>
              <span><Clock size={15} /> {individuals.length} members</span>
            </div>
            <div className="reports-data-table-wrap">
              <table className="reports-data-table">
                <thead>
                  <tr><th>Member</th><th>Teams</th><th>Tickets</th><th>Resolved</th><th>Overdue</th><th>Avg. processing (min)</th><th>Avg. resolution (min)</th></tr>
                </thead>
                <tbody>
                  {individuals.map((member) => (
                    <tr key={member.id}>
                      <td>{member.name}<br />{member.email}</td>
                      <td>{member.teams?.join(", ")}</td>
                      <td>{member.total}</td>
                      <td>{member.resolved}</td>
                      <td>{member.overdue}</td>
                      <td>{member.averageProcessingMinutes ?? "—"}</td>
                      <td>{member.averageResolutionMinutes ?? "—"}</td>
                    </tr>
                  ))}
                  {!loading && individuals.length === 0 && (
                    <tr><td colSpan="7">No Management member data available.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default ReportPage;
