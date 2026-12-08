const millisecondsPerDay = 86_400_000;

export function getTicketAgeDays(tickets, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  return Object.fromEntries(tickets.map((ticket) => {
    const ticketId = Array.isArray(ticket) ? ticket[0] : ticket.ticketId;
    const date = Array.isArray(ticket) ? ticket[5] : ticket.date;
    const ticketDate = new Date(`${date}T00:00:00`);
    const age = Math.floor((today - ticketDate) / millisecondsPerDay);
    return [`#${String(ticketId).replace(/^#/, "")}`, Math.max(0, age)];
  }));
}

export function toDashboardTicketRow(ticket) {
  return [
    `#${ticket.ticketId.replace(/^#/, "")}`,
    ticket.subject,
    ticket.category,
    ticket.priority,
    ticket.status,
    ticket.date,
    ticket.description || "",
    ticket.impact || "",
    ticket.affectedService || "",
    ticket.contactMethod || ""
  ];
}

export function getTicketTrend(tickets, rangeDays, now = new Date()) {
  const trend = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const ticketDates = new Map();

  for (const ticket of tickets) {
    const key = ticket.date;
    const dateTickets = ticketDates.get(key) || [];
    dateTickets.push(ticket);
    ticketDates.set(key, dateTickets);
  }

  for (let daysAgo = rangeDays - 1; daysAgo >= 0; daysAgo -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - daysAgo);
    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
    const onDate = ticketDates.get(key) || [];
    trend.push({
      day: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date),
      created: onDate.length,
      resolved: onDate.filter((ticket) =>
        ["Resolved", "Closed"].includes(ticket.status)
      ).length,
      pending: onDate.filter((ticket) =>
        ["Open", "Pending", "In Progress", "On Hold", "Overdue"].includes(ticket.status)
      ).length
    });
  }

  return trend;
}

export function countTicketsByStatus(tickets) {
  return tickets.reduce((counts, ticket) => {
    const status = ticket.status.toLowerCase();
    if (status === "open") counts.open += 1;
    else if (status === "pending") counts.pending += 1;
    else if (status === "in progress") counts.inProgress += 1;
    else if (status === "resolved") counts.resolved += 1;
    else if (status === "on hold") counts.onHold += 1;
    else if (status === "overdue") counts.overdue += 1;
    else if (status === "closed") counts.closed += 1;
    return counts;
  }, {
    total: tickets.length,
    open: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    onHold: 0,
    overdue: 0,
    closed: 0
  });
}
