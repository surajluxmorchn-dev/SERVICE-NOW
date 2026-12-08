import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import SecurityDialog from "./SecurityDialog";

function LoginHistoryDialog({ onClose }) {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient.get("/auth/security/login-history/")
      .then((response) => {
        const result = response.data?.data?.events;
        if (!Array.isArray(result)) {
          throw new Error("The server returned invalid login history.");
        }
        if (active) setEvents(result);
      })
      .catch((requestError) => {
        console.error("Could not load login history.", requestError);
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <SecurityDialog
      title="Login history"
      description="Recent sign-in activity for your account."
      icon={Clock3}
      onClose={onClose}
    >
      <div className="security-modal-content security-history-list">
        {isLoading && <p role="status">Loading login history…</p>}
        {error && <p className="security-modal-error" role="alert">{error}</p>}
        {!isLoading && !error && events.map((event) => (
          <article className="security-history-item" key={event.id}>
            <span className={`security-history-status${event.successful ? " is-success" : " is-failed"}`}>
              {event.successful ? "Successful sign-in" : "Unsuccessful sign-in"}
            </span>
            <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
            <small>{event.ipAddress || "IP address unavailable"}</small>
            {event.userAgent && <small className="security-history-agent">{event.userAgent}</small>}
          </article>
        ))}
        {!isLoading && !error && events.length === 0 && (
          <p>No sign-in activity has been recorded yet.</p>
        )}
      </div>
    </SecurityDialog>
  );
}

export default LoginHistoryDialog;
