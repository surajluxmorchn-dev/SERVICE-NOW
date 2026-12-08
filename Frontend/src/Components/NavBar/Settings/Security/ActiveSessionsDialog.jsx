import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MonitorSmartphone } from "lucide-react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { clearAuthSession } from "../../../../api/session";
import { useProfile } from "../../../../hooks/useProfile";
import SecurityDialog from "./SecurityDialog";

function ActiveSessionsDialog({ onClose }) {
  const navigate = useNavigate();
  const profile = useProfile();
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRevoking, setIsRevoking] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.get("/auth/security/sessions/current/")
      .then((response) => {
        const result = response.data?.data?.sessions;
        if (!Array.isArray(result)) {
          throw new Error("The server returned an invalid session list.");
        }
        if (active) setSessions(result);
      })
      .catch((requestError) => {
        console.error("Could not load active sessions.", requestError);
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, []);

  const signOut = useCallback(async () => {
    if (!window.confirm("Sign out of this session now?")) return;
    setIsRevoking(true);
    setError("");
    try {
      await apiClient.delete("/auth/security/sessions/current/");
      clearAuthSession();
      const role = (profile.role || "employee").toLowerCase();
      navigate(`/sign-in?role=${encodeURIComponent(role)}`, { replace: true });
    } catch (requestError) {
      console.error("Could not revoke the current session.", requestError);
      setError(getApiErrorMessage(requestError));
      setIsRevoking(false);
    }
  }, [navigate, profile.role]);

  return (
    <SecurityDialog
      title="Active session"
      description="Review this signed-in browser or end the session."
      icon={MonitorSmartphone}
      onClose={onClose}
      canClose={!isRevoking}
    >
      <div className="security-modal-content">
        {isLoading && <p role="status">Loading session…</p>}
        {error && <p className="security-modal-error" role="alert">{error}</p>}
        {!isLoading && !error && sessions.map((session) => (
          <article className="security-session-card" key={session.id}>
            <div className="security-session-title">
              <strong>This device · current</strong>
              <span>{session.ipAddress || "IP address unavailable"}</span>
            </div>
            <p className="security-session-agent">
              {session.userAgent || "Browser details unavailable"}
            </p>
            <small>
              Signed in {new Date(session.createdAt).toLocaleString()}
            </small>
          </article>
        ))}
        {!isLoading && !error && sessions.length === 0 && (
          <p>No active session details are available.</p>
        )}
        {sessions.length > 0 && (
          <div className="security-modal-actions">
            <button type="button" className="security-modal-secondary" onClick={onClose} disabled={isRevoking}>
              Close
            </button>
            <button type="button" className="security-modal-danger" onClick={signOut} disabled={isRevoking}>
              {isRevoking ? "Signing out…" : "Sign out this session"}
            </button>
          </div>
        )}
      </div>
    </SecurityDialog>
  );
}

export default ActiveSessionsDialog;
