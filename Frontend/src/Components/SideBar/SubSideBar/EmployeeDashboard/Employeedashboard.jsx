
import { useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
  BookOpen,
  Clock,
  CheckCircle,
  Eye,
  ArrowRight,
  Plus,
  Headset,
  X,
  TicketCheck
} from "lucide-react";

import RouteTransitionContext from "../../../../utils/routeTransitionContext";
import DateRangeFilter from "../../MainSideBar/Dashboard/DateRangeFilter";
import { useDateRange } from "../../../../hooks/useDateRange";
import { useApiList } from "../../../../hooks/useApiList";
import { useWorkspaceSettings } from "../../../../hooks/useWorkspaceSettings";
import { useDashboardAutoRefresh } from "../../../../hooks/useDashboardAutoRefresh";
import { formatDateTime } from "../../../../utils/dateTime";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { getTimeGreeting, useProfile } from "../../../../hooks/useProfile";
import { getTicketAgeDays } from "../../../../utils/apiTicketMetrics";
import { getPriorityClass, getPriorityLabel, ticketPriorities } from "../../../../utils/ticketPriority";
import { ticketCategoryGroupNames, ticketCategoryGroups } from "../../../../utils/ticketCategories";
import "./Employeedashboard.css";

const statusData = [
  { name: "In Progress", value: 0, color: "#278ef0" },
  { name: "Resolved", value: 0, color: "#16be91" },
  { name: "Pending", value: 0, color: "#f49b48" },
  { name: "On Hold", value: 0, color: "#7138ed" }
];
const storedSummaries = [
  { title: "Total Tickets", icon: "ticket", type: "purple" },
  { title: "In Progress", icon: "clock", type: "blue" },
  { title: "Resolved", icon: "check", type: "green" },
  { title: "Pending", icon: "clock", type: "orange" }
];
const summaryIcons = { ticket: Ticket, check: CheckCircle, clock: Clock };
const employeeWelcomeStorageKey = "lux-employee-dashboard-welcome";
const employeeWelcomeMessages = [
  { emoji: "🌟", text: "Let’s make today count!" },
  { emoji: "🚀", text: "Your next win starts here!" },
  { emoji: "✨", text: "Fresh focus. Bright possibilities!" },
  { emoji: "💪", text: "Bring your best—you’ve got this!" },
  { emoji: "🌱", text: "Small steps, great progress!" },
  { emoji: "☀️", text: "Make today a good one!" },
  { emoji: "🎯", text: "Ready, set, make an impact!" }
];

function createDefaultTicketForm() {
  const categoryGroup = ticketCategoryGroupNames[0];

  return {
    subject: "",
    description: "",
    categoryGroup,
    category: ticketCategoryGroups[categoryGroup][0],
    priority: "Medium",
    impact: "One person",
    affectedService: "",
    contactMethod: "Email"
  };
}

function getWelcomeMessageIndex() {
  try {
    const savedIndex = localStorage.getItem(employeeWelcomeStorageKey);
    const previousIndex = savedIndex === null ? -1 : Number(savedIndex);
    const choices = employeeWelcomeMessages
      .map((_, index) => index)
      .filter((index) => index !== previousIndex);

    return choices[Math.floor(Math.random() * choices.length)];
  } catch (error) {
    console.error("Could not load the previous employee welcome message.", error);
    return Math.floor(Math.random() * employeeWelcomeMessages.length);
  }
}

function animateTicketFieldChange(event) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  event.currentTarget.animate(
    [
      { transform: "translateY(0)", boxShadow: "0 0 0 0 rgb(113 56 237 / 0%)" },
      { transform: "translateY(-1px)", boxShadow: "0 0 0 4px rgb(113 56 237 / 18%)" },
      { transform: "translateY(0)", boxShadow: "0 0 0 0 rgb(113 56 237 / 0%)" }
    ],
    { duration: 380, easing: "ease-out" }
  );
}

function EmployeeDashboard() {
  const startRouteTransition = useContext(RouteTransitionContext);
  const [searchParams] = useSearchParams();
  const [refreshKey, setRefreshKey] = useState(0);
  const settings = useWorkspaceSettings();
  const autoRefreshKey = useDashboardAutoRefresh(settings.dashboardAutoRefresh);
  const { items: apiTickets, loading: ticketsLoading, error: ticketsError } =
    useApiList("/tickets/", {}, `${autoRefreshKey}:${refreshKey}`);
  const employeeTickets = apiTickets.map((ticket) => [
    `#${ticket.ticketId.replace(/^#/, "")}`,
    ticket.subject,
    ticket.category,
    ticket.priority,
    ticket.status,
    ticket.date,
    ticket.description || "",
    ticket.impact || "",
    ticket.affectedService || "",
    ticket.contactMethod || "",
    ticket.createdAt || ""
  ]);
  const [isCreateTicketOpen, setIsCreateTicketOpen] = useState(false);
  const [ticketDialog, setTicketDialog] = useState(null);
  const [ticketForm, setTicketForm] = useState(createDefaultTicketForm);
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketMessageIsError, setTicketMessageIsError] = useState(false);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [dateRange, setDateRange] = useDateRange();
  const [welcomeMessageIndex] = useState(getWelcomeMessageIndex);
  const profile = useProfile();
  const ticketAgeDays = getTicketAgeDays(employeeTickets);
  const searchQuery = searchParams.get("search") || "";
  const periodTickets = employeeTickets.filter((ticket) =>
    (ticketAgeDays[ticket[0]] ?? Infinity) <= dateRange
  );
  const visibleTickets = periodTickets.filter((ticket) =>
    ticket.join(" ").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const recentTickets = visibleTickets.slice(0, settings.ticketsPerPage);
  const dialogStatuses = {
    Pending: ["open", "pending"],
    Resolved: ["resolved", "closed"]
  }[ticketDialog?.status] || (ticketDialog?.status
    ? [ticketDialog.status.toLowerCase()]
    : null);
  const dialogTickets = dialogStatuses
    ? visibleTickets.filter((ticket) =>
      dialogStatuses.includes(ticket[4].toLowerCase())
    )
    : visibleTickets;
  const ticketCounts = periodTickets.reduce((counts, ticket) => {
    if (ticket[4] === "In Progress") counts.inProgress += 1;
    else if (ticket[4] === "Resolved" || ticket[4] === "Closed") counts.resolved += 1;
    else if (["Pending", "Open"].includes(ticket[4])) counts.pending += 1;
    else if (ticket[4] === "On Hold") counts.onHold += 1;
    return counts;
  }, { inProgress: 0, resolved: 0, pending: 0, onHold: 0 });
  const statusTotal = periodTickets.length;
  const rangeStatusData = statusData.map((item) => {
    const countByStatus = {
      "In Progress": ticketCounts.inProgress,
      Resolved: ticketCounts.resolved,
      Pending: ticketCounts.pending,
      "On Hold": ticketCounts.onHold
    };
    const value = countByStatus[item.name] || 0;
    return {
      ...item,
      value,
      percentage: statusTotal ? Math.round((value / statusTotal) * 100) : 0
    };
  });

  const summaries = storedSummaries.map((item) => ({
    ...item,
    value: String({
      "Total Tickets": statusTotal,
      "In Progress": ticketCounts.inProgress,
      Resolved: ticketCounts.resolved,
      Pending: ticketCounts.pending
    }[item.title] ?? 0),
    icon: summaryIcons[item.icon]
  }));
  const displayName = profile.name.trim() || "there";
  const welcomeMessage = employeeWelcomeMessages[welcomeMessageIndex];

  useEffect(() => {
    try {
      localStorage.setItem(employeeWelcomeStorageKey, String(welcomeMessageIndex));
    } catch (error) {
      console.error("Could not save the employee welcome message.", error);
    }
  }, [welcomeMessageIndex]);

  const updateTicketField = (event, update) => {
    animateTicketFieldChange(event);
    setTicketForm(update);
    setTicketMessage("");
    setTicketMessageIsError(false);
  };

  const createTicket = async (event) => {
    event.preventDefault();
    if (!ticketForm.subject.trim()) {
      setTicketMessageIsError(true);
      setTicketMessage("Add a short summary before creating the ticket.");
      return;
    }
    if (
      settings.confirmBeforeTicketSubmission &&
      !window.confirm(`Submit the ticket "${ticketForm.subject.trim()}"?`)
    ) return;

    setIsCreatingTicket(true);
    try {
      const response = await apiClient.post("/tickets/", {
        subject: ticketForm.subject.trim(),
        description: ticketForm.description.trim(),
        category: ticketForm.category?.trim() || "Other",
        priority: ticketForm.priority,
        impact: ticketForm.impact,
        affectedService: ticketForm.affectedService.trim(),
        contactMethod: ticketForm.contactMethod
      });
      const ticket = response.data.data;
      const newTicket = [
        `#${ticket.ticketId.replace(/^#/, "")}`,
        ticket.subject,
        ticket.category,
        ticket.priority,
        ticket.status,
        ticket.date,
        ticket.description || "",
        ticket.impact || "",
        ticket.affectedService || "",
        ticket.contactMethod || "",
        ticket.createdAt || ""
      ];
      setRefreshKey((key) => key + 1);
      setTicketMessageIsError(false);
      setTicketMessage(`${newTicket[0]} was created.`);
      setTicketForm(createDefaultTicketForm());
      setIsCreateTicketOpen(false);
    } catch (error) {
      console.error("Could not create employee ticket.", error);
      setTicketMessageIsError(true);
      setTicketMessage(getApiErrorMessage(error));
    } finally {
      setIsCreatingTicket(false);
    }
  };

  return (
    <div className="employee-dashboard">
      <div className="page-heading">
        <div className="dashboard-welcome">
          <h1>
            <span className="welcome-icon employee-welcome-icon" aria-hidden="true"><TicketCheck /></span>
            Good {getTimeGreeting()}, {displayName}!{" "}
            <span className="employee-welcome-message">
              <span className="employee-welcome-emoji" aria-hidden="true">{welcomeMessage.emoji}</span>
              {welcomeMessage.text}
            </span>
          </h1>
          <p>Check your requests, get help, or raise a ticket whenever you need it.</p>
        </div>
        <div className="employee-heading-actions">
          <span className="employee-role">Employee Role</span>
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      <div className="employee-tools-grid">
        <section className="employee-quick-actions" id="employee-quick-actions">
          <h2>⚡ Quick Actions</h2>
          <p>Get things done faster.</p>
          <button type="button" onClick={() => {
            setTicketMessage("");
            setTicketMessageIsError(false);
            setIsCreateTicketOpen(true);
          }} className="employee-ticket-raise-button">
            <Plus size={17} /> Raise Ticket <ArrowRight size={16} />
          </button>
          <div className="quick-action-links">
            <a href="#employee-tickets"><Ticket /> View Tickets</a>
            <Link to="/knowledge" onClick={() => startRouteTransition?.("/knowledge")}>
              <BookOpen /> Knowledge Base
            </Link>
            <button type="button" onClick={() => {
              setTicketMessage("");
              setTicketMessageIsError(false);
              setIsCreateTicketOpen(true);
            }}>
              <Headset /> Support
            </button>
          </div>
          {(ticketsLoading || ticketsError) && (
            <p role={ticketsError ? "alert" : "status"}>
              {ticketsError || "Loading your tickets…"}
            </p>
          )}
          <p
            className={`employee-ticket-message${ticketMessageIsError ? " is-error" : ""}`}
            role={ticketMessageIsError ? "alert" : "status"}
          >
            {ticketMessage}
          </p>
        </section>
      </div>

      <div className="content-grid employee-summary-grid">
        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>🎫 My Ticket Summary</h2>
            <button type="button" className="employee-panel-link" onClick={() => setTicketDialog({ type: "all" })}>
              View All →
            </button>
          </div>

          <div className="employee-summary-cards">
            {summaries.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  type="button"
                  className={`employee-summary-card ${item.type}`}
                  key={item.title}
                  onClick={() => setTicketDialog({
                    type: "all",
                    status: item.title === "Total Tickets" ? "" : item.title
                  })}
                >
                  <Icon size={27} />
                  <strong>{item.value}</strong>
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="panel-title">
            <h2>Ticket Status Overview</h2>
          </div>

          <div className="employee-status-chart">
            <div className="employee-pie">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={rangeStatusData}
                    dataKey="value"
                    innerRadius={55}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {statusData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <strong>{statusTotal}<small>Total</small></strong>
            </div>

            <div className="employee-status-legend">
              {rangeStatusData.map((item) => (
                <p key={item.name}>
                  <span style={{ background: item.color }} />
                  {item.name}
                  <strong>{item.percentage}% · {item.value}</strong>
                </p>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="employee-bottom-grid">
        <section className="dashboard-panel" id="employee-tickets">
          <div className="panel-title">
            <h2>Recent Tickets</h2>
            <button type="button" className="employee-panel-link" onClick={() => setTicketDialog({ type: "all" })}>
              View All →
            </button>
          </div>

          <div className="table-scroll">
            <table className="dashboard-table">
              <thead>
                <tr>
                  {settings.showTicketIds && <th>Ticket ID</th>}
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created On</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentTickets.length ? recentTickets.map((ticket) => (
                  <tr key={ticket[0]}>
                    {settings.showTicketIds && <td>{ticket[0]}</td>}
                    <td>{ticket[1]}</td>
                    <td>{ticket[2]}</td>
                    <td>
                      <span className={`priority-pill priority-${getPriorityClass(ticket[3])}`}>
                        {getPriorityLabel(ticket[3])}
                      </span>
                    </td>
                    <td>
                      <span className={`status-pill status-${ticket[4].toLowerCase().replace(" ", "-")}`}>
                        {ticket[4]}
                      </span>
                    </td>
                    <td>{formatDateTime(ticket[10] || ticket[5], settings.timeFormat)}</td>
                    <td>
                      <button
                        type="button"
                        className="employee-ticket-view"
                        aria-label={`View ticket ${ticket[0]}`}
                        onClick={() => setTicketDialog({ type: "details", ticket })}
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={settings.showTicketIds ? 7 : 6}>No tickets match this date range or search.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {ticketDialog && createPortal(
        <div className="employee-ticket-modal-backdrop" onClick={() => setTicketDialog(null)}>
          <section
            className={`employee-ticket-modal employee-ticket-browser-modal ${ticketDialog.type === "all" ? "employee-ticket-list-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-ticket-browser-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="employee-ticket-modal-heading">
              <div>
                <span>
                  {ticketDialog.type === "details"
                    ? "REQUEST DETAILS"
                    : ticketDialog.type === "knowledge"
                      ? "KNOWLEDGE BASE"
                      : "MY REQUESTS"}
                </span>
                <h2 id="employee-ticket-browser-title">
                  {ticketDialog.type === "details"
                    ? ticketDialog.ticket[1]
                    : ticketDialog.type === "knowledge"
                      ? "Helpful ticketing tips"
                      : ticketDialog.status
                        ? `${ticketDialog.status} tickets`
                        : "All matching tickets"}
                </h2>
              </div>
              <button type="button" aria-label="Close dialog" onClick={() => setTicketDialog(null)}>
                <X size={20} />
              </button>
            </div>

            {ticketDialog.type === "knowledge" ? (
              <div className="employee-knowledge-guides">
                <article>
                  <h3>Track a request</h3>
                  <p>Use View Tickets to check the latest status and open a request for its details.</p>
                </article>
                <article>
                  <h3>Describe the issue</h3>
                  <p>Include the affected service, what you expected, and any error message you saw.</p>
                </article>
                <article>
                  <h3>Choose a priority</h3>
                  <p>Set priority based on urgency and how many people or services are affected.</p>
                </article>
              </div>
            ) : ticketDialog.type === "details" ? (
              <dl className="employee-ticket-details-grid">
                {[
                  ...(settings.showTicketIds ? [{ label: "Ticket ID", value: ticketDialog.ticket[0] }] : []),
                  { label: "Category", value: ticketDialog.ticket[2] },
                  { label: "Priority", value: getPriorityLabel(ticketDialog.ticket[3]) },
                  { label: "Status", value: ticketDialog.ticket[4] },
                  { label: "Created on", value: ticketDialog.ticket[5] },
                  ...(ticketDialog.ticket[6] ? [{ label: "Description", value: ticketDialog.ticket[6] }] : []),
                  ...(ticketDialog.ticket[7] ? [{ label: "Impact", value: ticketDialog.ticket[7] }] : []),
                  ...(ticketDialog.ticket[8] ? [{ label: "Affected service", value: ticketDialog.ticket[8] }] : []),
                  ...(ticketDialog.ticket[9] ? [{ label: "Preferred contact", value: ticketDialog.ticket[9] }] : [])
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="table-scroll employee-all-tickets-table">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      {settings.showTicketIds && <th>Ticket ID</th>}
                      <th>Subject</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Created On</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dialogTickets.length ? dialogTickets.map((ticket) => (
                      <tr key={ticket[0]}>
                        {settings.showTicketIds && <td>{ticket[0]}</td>}
                        <td>{ticket[1]}</td>
                        <td>{ticket[2]}</td>
                        <td>
                          <span className={`priority-pill priority-${getPriorityClass(ticket[3])}`}>
                            {getPriorityLabel(ticket[3])}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill status-${ticket[4].toLowerCase().replace(" ", "-")}`}>
                            {ticket[4]}
                          </span>
                        </td>
                        <td>{formatDateTime(ticket[10] || ticket[5], settings.timeFormat)}</td>
                        <td>
                          <button
                            type="button"
                            className="employee-ticket-view"
                            aria-label={`View ticket ${ticket[0]}`}
                            onClick={() => setTicketDialog({ type: "details", ticket })}
                          >
                            <Eye size={16} />
                          </button>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={settings.showTicketIds ? 7 : 6}>No tickets match the current filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>,
        document.body
      )}

      {isCreateTicketOpen && createPortal(
        <div className="employee-ticket-modal-backdrop">
          <section
            className="employee-ticket-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-ticket-title"
          >
            <div className="employee-ticket-modal-heading">
              <div>
                <span>NEW REQUEST</span>
                <h2 id="create-ticket-title">Raise a ticket</h2>
              </div>
              <button type="button" aria-label="Close create ticket" disabled={isCreatingTicket} onClick={() => setIsCreateTicketOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={createTicket}>
              <label>
                Summary
                <input
                  autoFocus
                  required
                  maxLength={120}
                  value={ticketForm.subject}
                  onChange={(event) => updateTicketField(event, (current) => ({ ...current, subject: event.target.value }))}
                  placeholder="Briefly describe the issue"
                />
              </label>
              <label>
                Description
                <textarea
                  required
                  maxLength={1000}
                  rows={4}
                  value={ticketForm.description}
                  onChange={(event) => updateTicketField(event, (current) => ({ ...current, description: event.target.value }))}
                  placeholder="What happened, and what have you tried?"
                />
              </label>
              {ticketMessage && (
                <p className="employee-ticket-modal-feedback" role="alert">
                  {ticketMessage}
                </p>
              )}
              <div className="employee-ticket-form-row">
                <label>
                  Category group
                  <select
                    value={ticketForm.categoryGroup}
                    onChange={(event) => {
                      const categoryGroup = event.target.value;
                      updateTicketField(event, (current) => ({
                        ...current,
                        categoryGroup,
                        category: ticketCategoryGroups[categoryGroup][0]
                      }));
                    }}
                  >
                    {ticketCategoryGroupNames.map((categoryGroup) => (
                      <option key={categoryGroup}>{categoryGroup}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Category
                  <select
                    value={ticketForm.category}
                    onChange={(event) => updateTicketField(event, (current) => ({ ...current, category: event.target.value }))}
                  >
                    {ticketCategoryGroups[ticketForm.categoryGroup].map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Priority
                  <select
                    className={`priority-select priority-${getPriorityClass(ticketForm.priority)}`}
                    value={ticketForm.priority}
                    onChange={(event) => updateTicketField(event, (current) => ({ ...current, priority: event.target.value }))}
                  >
                    {ticketPriorities.map(({ value, code, className }) => (
                      <option key={value} value={value} className={`priority-${className}`}>
                        {code} — {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="employee-ticket-form-row">
                <label>
                  Impact
                  <select
                    value={ticketForm.impact}
                    onChange={(event) => updateTicketField(event, (current) => ({ ...current, impact: event.target.value }))}
                  >
                    {["One person", "Several users", "Entire team"].map((impact) => (
                      <option key={impact}>{impact}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Preferred contact
                  <select
                    value={ticketForm.contactMethod}
                    onChange={(event) => updateTicketField(event, (current) => ({ ...current, contactMethod: event.target.value }))}
                  >
                    {["Email", "Phone"].map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Affected service or device
                <input
                  value={ticketForm.affectedService}
                  maxLength={100}
                  onChange={(event) => updateTicketField(event, (current) => ({ ...current, affectedService: event.target.value }))}
                  placeholder="Optional"
                />
              </label>
              <div className="employee-ticket-modal-actions">
                <button type="button" className="employee-ticket-cancel" disabled={isCreatingTicket} onClick={() => setIsCreateTicketOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="employee-ticket-submit" disabled={isCreatingTicket}>
                  <Plus size={16} /> {isCreatingTicket ? "Submitting…" : "Raise ticket"}
                </button>
              </div>
            </form>
          </section>
        </div>
      , document.body)}
    </div>
  );
}

export default EmployeeDashboard;
