import { useState } from "react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { useApiData } from "../../../../hooks/useApiData";
import "./AccessRequest.css";

export default function AccessRequest() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const { data: requestData, loading, error: loadError } = useApiData(
    "/auth/access-requests/",
    refreshKey
  );
  const requests = Array.isArray(requestData) ? requestData : [];
  const pendingRequest = requests.find((request) => request.status === "pending");

  const submitRequest = async () => {
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await apiClient.post("/auth/access-requests/", {
        requestedRole: "management",
      });
      setNotice("Your Management access request has been submitted.");
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      console.error("Could not submit Management access request.", requestError);
      setError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="access-request-page">
      <header>
        <span>ACCOUNT ACCESS</span>
        <h1>Request Management access</h1>
        <p>Submit a request for an Admin to review. Your account remains Employee until approved.</p>
      </header>

      {loadError && <p role="alert">{loadError}</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading ? (
        <p role="status">Loading your request status…</p>
      ) : (
        <div className="access-request-card">
          {requests.length > 0 && (
            <ol className="access-request-history">
              {requests.map((request) => (
                <li key={request.id}>
                  <strong>{request.requestedRole} access — {request.status}</strong>
                  <span>Submitted {new Date(request.createdAt).toLocaleString()}</span>
                  {request.reviewComment && <p>{request.reviewComment}</p>}
                </li>
              ))}
            </ol>
          )}
          {pendingRequest ? (
            <p className="access-request-pending" role="status">
              Your request is pending Admin review.
            </p>
          ) : (
            <button type="button" onClick={submitRequest} disabled={submitting}>
              {submitting ? "Submitting…" : "Request Management access"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
