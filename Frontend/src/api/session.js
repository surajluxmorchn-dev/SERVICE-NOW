import { defaultProfile, saveProfile } from "../hooks/useProfile";
import { authTokenStorageKey } from "./client";

const roleLabels = {
  admin: "Admin",
  management: "Management",
  employee: "Employee"
};

export function getAuthToken() {
  try {
    return sessionStorage.getItem(authTokenStorageKey) || "";
  } catch (error) {
    console.error("Could not read the sign-in session.", error);
    return "";
  }
}

export function saveAuthSession({ token, user }) {
  if (typeof token !== "string" || !token || !user || typeof user !== "object") {
    throw new Error("The sign-in response did not contain a valid session.");
  }

  sessionStorage.setItem(authTokenStorageKey, token);
  saveProfile({
    ...defaultProfile,
    ...user,
    role: roleLabels[user.role] || user.role || defaultProfile.role,
    avatar: user.avatar || ""
  });
}

export function clearAuthSession() {
  try {
    sessionStorage.removeItem(authTokenStorageKey);
    sessionStorage.removeItem("helpdesk-profile");
  } catch (error) {
    console.error("Could not clear the local sign-in session.", error);
  }
}
