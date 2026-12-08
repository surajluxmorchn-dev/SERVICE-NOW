import { useState } from "react";
import { Clock3, KeyRound, MonitorSmartphone } from "lucide-react";
import ChangePasswordDialog from "./ChangePasswordDialog";
import ActiveSessionsDialog from "./ActiveSessionsDialog";
import LoginHistoryDialog from "./LoginHistoryDialog";
import "./SecuritySettings.css";

const securityOptions = [
  {
    key: "password",
    title: "Change password",
    description: "Update the password used to access your account.",
    action: "Change password",
    icon: KeyRound,
  },
  {
    key: "sessions",
    title: "Active sessions",
    description: "Review this browser session and sign out when needed.",
    action: "Manage sessions",
    icon: MonitorSmartphone,
  },
  {
    key: "history",
    title: "Login history",
    description: "Review recent successful and unsuccessful sign-ins.",
    action: "View history",
    icon: Clock3,
  },
];

function SecuritySettings() {
  const [activeDialog, setActiveDialog] = useState("");

  return (
    <>
      <section className="settings-section security-section">
        <div className="settings-section-heading">
          <span className="settings-heading-icon security-icon">
            <span className="settings-magnetic-icon" aria-hidden="true">
              <KeyRound size={20} />
            </span>
          </span>
          <div>
            <h2>Security Settings</h2>
            <p>Manage your password and review sign-in activity.</p>
          </div>
        </div>

        <div className="security-options">
          {securityOptions.map(({ key, title, description, action, icon: Icon }) => (
            <div className="security-option" key={key}>
              <span className="settings-option-icon">
                <Icon size={18} />
              </span>
              <span className="settings-option-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <button
                className="security-action"
                type="button"
                onClick={() => setActiveDialog(key)}
              >
                {action}
              </button>
            </div>
          ))}
        </div>
      </section>

      {activeDialog === "password" && (
        <ChangePasswordDialog onClose={() => setActiveDialog("")} />
      )}
      {activeDialog === "sessions" && (
        <ActiveSessionsDialog onClose={() => setActiveDialog("")} />
      )}
      {activeDialog === "history" && (
        <LoginHistoryDialog onClose={() => setActiveDialog("")} />
      )}
    </>
  );
}

export default SecuritySettings;
