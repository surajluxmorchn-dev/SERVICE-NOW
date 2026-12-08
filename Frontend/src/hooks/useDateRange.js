import { useState } from "react";

const availableRanges = [7, 15, 30, 90];
const storageKey = "lux-dashboard-date-range";

function readDateRange() {
  try {
    const savedRange = Number(localStorage.getItem(storageKey));
    return availableRanges.includes(savedRange) ? savedRange : 30;
  } catch (error) {
    console.error("Could not load the dashboard date range.", error);
    return 30;
  }
}

export function useDateRange() {
  const [dateRange, setDateRange] = useState(readDateRange);

  const updateDateRange = (nextRange) => {
    if (!availableRanges.includes(nextRange)) {
      console.error(`Unsupported dashboard date range: ${nextRange}`);
      return;
    }

    try {
      localStorage.setItem(storageKey, String(nextRange));
    } catch (error) {
      console.error("Could not save the dashboard date range.", error);
    }
    setDateRange(nextRange);
  };

  return [dateRange, updateDateRange];
}
