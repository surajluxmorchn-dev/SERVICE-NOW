export const defaultWorkspaceSettings = {
  emailNotifications: true,
  ticketUpdates: true,
  timeFormat: "12-hour",
  dashboardAutoRefresh: false,
  ticketsPerPage: 10,
  confirmBeforeTicketSubmission: true,
  showTicketIds: true
};

const workspaceSettingsKey = "lux-workspace-settings";
export const workspaceSettingsUpdatedEvent = "lux-workspace-settings-updated";

export function readWorkspaceSettings() {
  try {
    const storedSettings = localStorage.getItem(workspaceSettingsKey);
    const legacySettings = storedSettings
      ? null
      : localStorage.getItem("helpdesk-settings");
    const settingsText = storedSettings || legacySettings;
    if (!settingsText) return { ...defaultWorkspaceSettings };

    const settings = JSON.parse(settingsText);
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      throw new Error("Saved workspace settings have an invalid format.");
    }

    return {
      ...defaultWorkspaceSettings,
      emailNotifications: typeof settings.emailNotifications === "boolean"
        ? settings.emailNotifications
        : defaultWorkspaceSettings.emailNotifications,
      ticketUpdates: typeof settings.ticketUpdates === "boolean"
        ? settings.ticketUpdates
        : defaultWorkspaceSettings.ticketUpdates,
      timeFormat: ["12-hour", "24-hour"].includes(settings.timeFormat)
        ? settings.timeFormat
        : defaultWorkspaceSettings.timeFormat,
      dashboardAutoRefresh: typeof settings.dashboardAutoRefresh === "boolean"
        ? settings.dashboardAutoRefresh
        : defaultWorkspaceSettings.dashboardAutoRefresh,
      ticketsPerPage: [10, 20, 50].includes(settings.ticketsPerPage)
        ? settings.ticketsPerPage
        : defaultWorkspaceSettings.ticketsPerPage,
      confirmBeforeTicketSubmission: typeof settings.confirmBeforeTicketSubmission === "boolean"
        ? settings.confirmBeforeTicketSubmission
        : defaultWorkspaceSettings.confirmBeforeTicketSubmission,
      showTicketIds: typeof settings.showTicketIds === "boolean"
        ? settings.showTicketIds
        : defaultWorkspaceSettings.showTicketIds
    };
  } catch (error) {
    console.error("Could not load workspace settings.", error);
    return { ...defaultWorkspaceSettings };
  }
}

export function saveWorkspaceSettings(settings) {
  localStorage.setItem(workspaceSettingsKey, JSON.stringify(settings));
  localStorage.removeItem("helpdesk-settings");
  window.dispatchEvent(new Event(workspaceSettingsUpdatedEvent));
}
