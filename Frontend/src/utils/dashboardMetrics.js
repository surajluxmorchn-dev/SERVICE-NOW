export function filterTicketsByRange(tickets, daysByTicketId, rangeDays) {
  return tickets.filter((ticket) =>
    (daysByTicketId[ticket[0]] ?? 0) <= rangeDays
  );
}

export function scaleStatsToRange(stats, rangeDays, baselineDays = 30) {
  const scaledStats = stats.map((item) => ({
    ...item,
    value: String(Math.round(Number(item.value) * rangeDays / baselineDays))
  }));
  const total = scaledStats
    .filter((item) => item.title !== "Total Tickets")
    .reduce((sum, item) => sum + Number(item.value), 0);

  return scaledStats.map((item) =>
    item.title === "Total Tickets" ? { ...item, value: String(total) } : item
  );
}

export function getTrendForRange(weeklyTrend, rangeDays) {
  const today = new Date();

  return Array.from({ length: rangeDays }, (_, index) => {
    const daysAgo = rangeDays - index - 1;
    const date = new Date(today);
    date.setDate(today.getDate() - daysAgo);
    const weekdayIndex = (date.getDay() + 6) % 7;
    const source = weeklyTrend[weekdayIndex];

    return {
      ...source,
      day: new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric"
      }).format(date)
    };
  });
}

export function getTicketStatusCounts(tickets) {
  return tickets.reduce((counts, ticket) => {
    const status = ticket[4];
    if (status === "In Progress") counts.inProgress += 1;
    else if (status === "Resolved") counts.resolved += 1;
    else if (status === "Pending" || status === "Open") counts.pending += 1;
    else if (status === "On Hold") counts.onHold += 1;
    return counts;
  }, { inProgress: 0, resolved: 0, pending: 0, onHold: 0 });
}
