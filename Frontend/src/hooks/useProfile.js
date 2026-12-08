import { useEffect, useState } from "react";

export const defaultProfile = {
  name: "Stuart",
  email: "stuart@helpdesk.example",
  employeeId: "SD-001",
  role: "Employee",
  jobTitle: "Service Desk Analyst",
  phone: "",
  location: "Bengaluru",
  joinedDate: "2023-04-17",
  updatedDate: "",
  bio: "",
  avatar: ""
};

const profileStorageKey = "helpdesk-profile";

export function readProfile() {
  try {
    const savedProfile = sessionStorage.getItem(profileStorageKey);
    if (!savedProfile) return defaultProfile;

    const parsedProfile = JSON.parse(savedProfile);
    const profile = Object.fromEntries(
      Object.entries(defaultProfile).map(([key, defaultValue]) => [
        key,
        typeof parsedProfile?.[key] === typeof defaultValue
          ? parsedProfile[key]
          : defaultValue
      ])
    );
    const savedEmployeeId = typeof parsedProfile?.employeeId === "string"
      ? parsedProfile.employeeId.trim().toUpperCase().replace(/^LUX-/, "")
      : "";
    const legacyEmployeeId = savedEmployeeId.match(/^EMP-(\d+)$/);
    const normalizedEmployeeId = legacyEmployeeId
      ? `SD-${legacyEmployeeId[1].slice(-3).padStart(3, "0")}`
      : savedEmployeeId;
    const joinedDate = typeof parsedProfile?.joinedDate === "string"
      ? parsedProfile.joinedDate
      : typeof parsedProfile?.startDate === "string"
        ? parsedProfile.startDate
        : defaultProfile.joinedDate;

    return {
      ...profile,
      employeeId: /^(?:[A-Z]{2}-\d{3}|[A-Z]{2,6}-(?:CHN|BNG|HYD)-\d{3}|DEMO-[A-F0-9]{12})$/.test(normalizedEmployeeId)
        ? normalizedEmployeeId
        : defaultProfile.employeeId,
      joinedDate
    };
  } catch (error) {
    console.error("Could not load saved profile.", error);
    return defaultProfile;
  }
}

export function saveProfile(profile) {
  sessionStorage.setItem(profileStorageKey, JSON.stringify(profile));
  window.dispatchEvent(
    new CustomEvent("helpdesk-profile-updated", { detail: profile })
  );
}

export function useProfile() {
  const [profile, setProfile] = useState(readProfile);

  useEffect(() => {
    const handleProfileUpdate = (event) => {
      if (event.detail && typeof event.detail === "object") {
        setProfile((current) => ({ ...current, ...event.detail }));
      }
    };

    window.addEventListener("helpdesk-profile-updated", handleProfileUpdate);
    return () =>
      window.removeEventListener("helpdesk-profile-updated", handleProfileUpdate);
  }, []);

  return profile;
}

export function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}
