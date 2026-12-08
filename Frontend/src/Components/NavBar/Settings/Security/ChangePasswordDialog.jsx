import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { clearAuthSession } from "../../../../api/session";
import { useProfile } from "../../../../hooks/useProfile";
import SecurityDialog from "./SecurityDialog";

function ChangePasswordDialog({ onClose }) {
  const navigate = useNavigate();
  const profile = useProfile();
  const [values, setValues] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const redirectTimer = useRef(null);

  useEffect(() => () => {
    if (redirectTimer.current !== null) window.clearTimeout(redirectTimer.current);
  }, []);

  const updateValue = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsSaving(true);
    setError("");
    try {
      await apiClient.post("/auth/security/change-password/", values);
      setIsRedirecting(true);
      redirectTimer.current = window.setTimeout(() => {
        clearAuthSession();
        const role = (profile.role || "employee").toLowerCase();
        navigate(`/sign-in?role=${encodeURIComponent(role)}`, { replace: true });
      }, 1000);
    } catch (requestError) {
      console.error("Could not change the account password.", requestError);
      setError(getApiErrorMessage(requestError));
      setIsSaving(false);
    }
  };

  return (
    <SecurityDialog
      title="Change password"
      description="Verify your current password and choose a new one."
      icon={KeyRound}
      onClose={onClose}
      canClose={!isSaving}
    >
      <form className="security-modal-form" onSubmit={submit}>
        <label>
          Current password
          <input
            type="password"
            name="currentPassword"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={updateValue}
            required
            disabled={isSaving}
          />
        </label>
        <label>
          New password
          <input
            type="password"
            name="newPassword"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={updateValue}
            required
            disabled={isSaving}
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={updateValue}
            required
            disabled={isSaving}
          />
        </label>
        {error && <p className="security-modal-error" role="alert">{error}</p>}
        {isRedirecting && (
          <p className="security-modal-success" role="status">
            Password changed. Redirecting you to sign in…
          </p>
        )}
        <div className="security-modal-actions">
          <button type="button" className="security-modal-secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </button>
          <button type="submit" className="security-modal-primary" disabled={isSaving}>
            {isSaving ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </SecurityDialog>
  );
}

export default ChangePasswordDialog;
