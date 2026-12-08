import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Clock3,
  LayoutDashboard,
  Mail,
  MessageSquare,
  MonitorCog,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket
} from "lucide-react";
import {
  readWorkspaceSettings,
  saveWorkspaceSettings
} from "../../../utils/settingsStore";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import SecuritySettings from "./Security/SecuritySettings";
import "./Settings.css";

const generalToggleOptions = [
  {
    key: "dashboardAutoRefresh",
    title: "Dashboard auto-refresh",
    description: "Preference for periodically refreshing dashboard information.",
    icon: RefreshCw
  },
  {
    key: "confirmBeforeTicketSubmission",
    title: "Confirm before ticket submission",
    description: "Preference to confirm a new ticket before it is submitted.",
    icon: ShieldCheck
  },
  {
    key: "showTicketIds",
    title: "Show ticket IDs",
    description: "Preference to show ticket reference numbers in lists.",
    icon: Ticket
  }
];

function MagneticIcon({ icon: Icon, size = 18, className = "" }) {
  const handlePointerMove = (event) => {
    if (
      event.pointerType !== "mouse" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const offsetX = (event.clientX - (bounds.left + bounds.width / 2)) / bounds.width;
    const offsetY = (event.clientY - (bounds.top + bounds.height / 2)) / bounds.height;
    event.currentTarget.style.setProperty("--settings-magnetic-x", `${offsetX * 5}px`);
    event.currentTarget.style.setProperty("--settings-magnetic-y", `${offsetY * 5}px`);
  };

  const resetPointer = (event) => {
    event.currentTarget.style.removeProperty("--settings-magnetic-x");
    event.currentTarget.style.removeProperty("--settings-magnetic-y");
  };

  return (
    <span
      className={`settings-magnetic-icon ${className}`}
      aria-hidden="true"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
    >
      <Icon size={size} />
    </span>
  );
}

function Settings() {
  const [preferences, setPreferences] = useState(readWorkspaceSettings);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.get("/settings/")
      .then((response) => {
        if (active) {
          setPreferences(response.data.data);
          saveWorkspaceSettings(response.data.data);
        }
      })
      .catch((error) => {
        console.error("Could not load workspace settings.", error);
        if (active) setSaveError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setSettingsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updatePreference = (key, value) => {
    setPreferences((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setSaveError("");
  };

  const savePreferences = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await apiClient.patch("/settings/", preferences);
      setPreferences(response.data.data);
      saveWorkspaceSettings(response.data.data);
      setSaveError("");
      setSaved(true);
    } catch (error) {
      console.error("Could not save workspace settings.", error);
      setSaveError(getApiErrorMessage(error));
      setSaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="page-heading settings-page-heading settings-hero">
        <div className="settings-hero-copy">
          <span className="settings-eyebrow">
            <MagneticIcon icon={Sparkles} size={13} /> YOUR WORKSPACE
          </span>
          <h1>Settings</h1>
          <p>Manage your workspace, notifications, and account security.</p>
        </div>
        <div className="settings-hero-mark" aria-hidden="true">
          <MagneticIcon icon={MonitorCog} size={38} />
        </div>
      </div>

      <form className="settings-form" onSubmit={savePreferences}>
        {settingsLoading && <p role="status">Loading your saved settings…</p>}
        <div className="settings-sections">
          <section className="settings-section">
            <div className="settings-section-heading">
              <span className="settings-heading-icon general-icon">
                <MagneticIcon icon={LayoutDashboard} size={20} />
              </span>
              <div>
                <h2>General Settings</h2>
                <p>Manage workspace display and interaction preferences saved on this device.</p>
              </div>
            </div>

            <label className="settings-option settings-select-option">
              <span className="settings-option-icon">
                <MagneticIcon icon={Clock3} />
              </span>
              <span className="settings-option-copy">
                <strong>Time format</strong>
                <small>Choose how times are displayed.</small>
              </span>
              <select
                className="settings-select-control"
                value={preferences.timeFormat}
                onChange={(event) => updatePreference("timeFormat", event.target.value)}
                aria-label="Time format"
              >
                <option value="12-hour">12-hour</option>
                <option value="24-hour">24-hour</option>
              </select>
            </label>

            <label className="settings-option settings-select-option">
              <span className="settings-option-icon">
                <MagneticIcon icon={LayoutDashboard} />
              </span>
              <span className="settings-option-copy">
                <strong>Tickets per page</strong>
                <small>Choose the preferred ticket list page size.</small>
              </span>
              <select
                className="settings-select-control"
                value={preferences.ticketsPerPage}
                onChange={(event) => updatePreference("ticketsPerPage", Number(event.target.value))}
                aria-label="Tickets per page"
              >
                <option value={10}>10 tickets</option>
                <option value={20}>20 tickets</option>
                <option value={50}>50 tickets</option>
              </select>
            </label>

            {generalToggleOptions.map(({ key, title, description, icon }) => (
              <label className="settings-option" key={key}>
                <span className="settings-option-icon">
                  <MagneticIcon icon={icon} />
                </span>
                <span className="settings-option-copy">
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <input
                  type="checkbox"
                  checked={preferences[key]}
                  onChange={(event) => updatePreference(key, event.target.checked)}
                  aria-label={title}
                />
              </label>
            ))}
          </section>

          <section className="settings-section">
            <div className="settings-section-heading">
              <span className="settings-heading-icon notifications-icon">
                <MagneticIcon icon={Bell} size={20} />
              </span>
              <div>
                <h2>Notification Settings</h2>
                <p>Save your notification preferences for this device.</p>
              </div>
            </div>

            <label className="settings-option">
              <span className="settings-option-icon">
                <MagneticIcon icon={Mail} />
              </span>
              <span className="settings-option-copy">
                <strong>Email notifications</strong>
                <small>Preference for important updates sent to your inbox.</small>
              </span>
              <input
                type="checkbox"
                checked={preferences.emailNotifications}
                onChange={(event) => updatePreference("emailNotifications", event.target.checked)}
              />
            </label>

            <label className="settings-option">
              <span className="settings-option-icon">
                <MagneticIcon icon={MessageSquare} />
              </span>
              <span className="settings-option-copy">
                <strong>Ticket updates</strong>
                <small>Preference for ticket assignment and status notifications.</small>
              </span>
              <input
                type="checkbox"
                checked={preferences.ticketUpdates}
                onChange={(event) => updatePreference("ticketUpdates", event.target.checked)}
              />
            </label>
          </section>

          <SecuritySettings />
        </div>

        <div className="settings-footer">
          <span className={`settings-saved ${saveError ? "is-error" : ""}`} role="status">
            {saveError || (saved ? "Your settings are saved." : "")}
          </span>
          <button type="submit" className="settings-save" disabled={settingsLoading || isSaving}>
            <MagneticIcon icon={Check} size={16} />
            {isSaving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </form>

    </div>
  );
}

export default Settings;
