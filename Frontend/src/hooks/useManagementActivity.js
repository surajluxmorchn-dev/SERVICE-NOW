import { useEffect, useState } from "react";
import { apiClient, getApiErrorMessage } from "../api/client";

const activityIcons = new Set(["report", "team", "tickets"]);

function isValidActivity(activity) {
  return activity &&
    typeof activity === "object" &&
    typeof activity.id === "string" &&
    typeof activity.actor === "string" &&
    typeof activity.action === "string" &&
    activityIcons.has(activity.icon) &&
    typeof activity.createdAt === "string" &&
    Number.isFinite(Date.parse(activity.createdAt));
}

export async function recordManagementActivity({ action, icon }) {
  if (
    typeof action !== "string" ||
    !activityIcons.has(icon)
  ) {
    throw new Error("Management activity details are invalid.");
  }

  const response = await apiClient.post("/activities/", { action, icon });
  window.dispatchEvent(new Event("lux-management-activity-updated"));
  return response.data.data;
}

export function useManagementActivities(refreshKey = 0) {
  const [activities, setActivities] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadActivities = () => {
      apiClient.get("/activities/")
        .then((response) => {
          const items = response.data?.data;
          if (!Array.isArray(items) || !items.every(isValidActivity)) {
            throw new Error("The server returned invalid management activity.");
          }
          if (active) {
            setActivities(items);
            setError("");
          }
        })
        .catch((error) => {
          console.error("Could not load management activity.", error);
          if (active) setError(getApiErrorMessage(error));
        });
    };
    loadActivities();
    window.addEventListener("lux-management-activity-updated", loadActivities);
    return () => {
      active = false;
      window.removeEventListener("lux-management-activity-updated", loadActivities);
    };
  }, [refreshKey]);

  return { activities, error };
}

export function filterManagementActivities(activities, days, now = Date.now()) {
  const rangeStart = now - days * 24 * 60 * 60 * 1000;

  return activities
    .filter(({ createdAt }) => {
      const timestamp = Date.parse(createdAt);
      return Number.isFinite(timestamp) && timestamp >= rangeStart && timestamp <= now;
    })
    .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt));
}

export function formatActivityTime(createdAt, now = Date.now()) {
  const elapsedMinutes = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 60_000));
  if (elapsedMinutes < 1) return "just now";
  if (elapsedMinutes < 60) return `${elapsedMinutes} min ago`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours} hr ago`;

  const elapsedDays = Math.floor(elapsedHours / 24);
  return `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} ago`;
}
