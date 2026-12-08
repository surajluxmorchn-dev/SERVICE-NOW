import { useEffect, useRef, useState } from "react";
import { Search, ShieldCheck, UserRoundCog } from "lucide-react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { useApiData } from "../../../../hooks/useApiData";
import { useApiList } from "../../../../hooks/useApiList";
import "./AdminAccountAccess.css";

const roles = [
  { value: "employee", label: "Employee" },
  { value: "management", label: "Management" },
  { value: "admin", label: "Admin" },
];

function AdminAccountAccess() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");
  const [pendingRoles, setPendingRoles] = useState({});
  const [pendingTeams, setPendingTeams] = useState({});
  const [reviewTeams, setReviewTeams] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchContainerRef = useRef(null);
  const { items: accounts, loading, error } = useApiList(
    "/auth/users/",
    {},
    refreshKey
  );
  const { data: teamData, error: teamsError } = useApiData("/teams/");
  const teams = Array.isArray(teamData) ? teamData : [];
  const {
    data: accessRequestData,
    loading: requestsLoading,
    error: requestsError,
  } = useApiData("/auth/access-requests/", refreshKey);
  const accessRequests = Array.isArray(accessRequestData) ? accessRequestData : [];
  const pendingRequests = accessRequests.filter(
    (request) => request.status === "pending"
  );

  const query = search.trim().toLowerCase();
  const visibleAccounts = accounts.filter((account) =>
    [account.name, account.email, account.role, account.requestedRole]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(query))
  );
  const suggestions = query ? visibleAccounts.slice(0, 6) : [];

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!searchContainerRef.current?.contains(event.target)) {
        setSuggestionsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const handleSearchKeyDown = (event) => {
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((index) => index <= 0 ? suggestions.length - 1 : index - 1);
    } else if (event.key === "Enter" && suggestions.length) {
      event.preventDefault();
      const selected = suggestions[activeSuggestion < 0 ? 0 : activeSuggestion];
      setSearch(selected.email);
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    } else if (event.key === "Escape") {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  const saveRole = async (account) => {
    const role = pendingRoles[account.id] || account.role;
    const teamIds = pendingTeams[account.id] || account.teamIds || [];
    const teamsChanged = JSON.stringify([...teamIds].sort()) !==
      JSON.stringify([...(account.teamIds || [])].sort());
    if (
      (role === account.role && !teamsChanged) ||
      account.isSuperuser
    ) return;

    setSavingId(account.id);
    setNotice("");
    try {
      await apiClient.patch(`/auth/users/${account.id}/role/`, {
        role,
        teamIds: role === "management" ? teamIds : [],
      });
      setPendingRoles((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      setPendingTeams((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      setNoticeIsError(false);
      setNotice(`Updated access for ${account.email}.`);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      console.error("Could not update account access.", requestError);
      setNoticeIsError(true);
      setNotice(getApiErrorMessage(requestError));
    } finally {
      setSavingId(null);
    }
  };

  const reviewRequest = async (request, decision) => {
    const account = accounts.find((item) => item.id === request.userId);
    const teamIds = reviewTeams[request.id] || account?.teamIds || [];
    if (decision === "approved" && !teamIds.length) {
      setNoticeIsError(true);
      setNotice("Select at least one team before approving Management access.");
      return;
    }

    setSavingId(`request-${request.id}`);
    setNotice("");
    try {
      await apiClient.post(`/auth/access-requests/${request.id}/review/`, {
        decision,
        teamIds: decision === "approved" ? teamIds : [],
      });
      setNoticeIsError(false);
      setNotice(`${request.email}'s request was ${decision}.`);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      console.error("Could not review Management access request.", requestError);
      setNoticeIsError(true);
      setNotice(getApiErrorMessage(requestError));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="admin-account-access">
      <header className="admin-account-access-heading">
        <div>
          <span className="admin-account-access-eyebrow">
            <ShieldCheck size={15} aria-hidden="true" /> ADMINISTRATOR
          </span>
          <h1>Account access</h1>
          <p>Review registrations and grant Employee, Management, or Admin access.</p>
        </div>
        <div className="admin-account-access-count">
          <UserRoundCog size={19} aria-hidden="true" />
          <span>{accounts.length} accounts</span>
        </div>
      </header>

      <div className="admin-account-access-search-wrap" ref={searchContainerRef}>
        <label className="admin-account-access-search">
          <Search size={17} aria-hidden="true" />
          <span className="admin-account-access-visually-hidden">Search accounts</span>
          <input
            type="search"
            value={search}
            placeholder="Search by name, email, or requested role"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen && Boolean(query)}
            aria-controls="admin-account-access-suggestions"
            aria-activedescendant={activeSuggestion >= 0
              ? `admin-account-access-suggestion-${suggestions[activeSuggestion]?.id}`
              : undefined}
            onFocus={() => setSuggestionsOpen(true)}
            onChange={(event) => {
              setSearch(event.target.value);
              setActiveSuggestion(-1);
              setSuggestionsOpen(true);
            }}
            onKeyDown={handleSearchKeyDown}
          />
        </label>
        {suggestionsOpen && query && (
          <div
            className="admin-account-access-suggestions"
            id="admin-account-access-suggestions"
            role="listbox"
            aria-label="Account suggestions"
          >
            {suggestions.length ? suggestions.map((account, index) => (
              <button
                type="button"
                id={`admin-account-access-suggestion-${account.id}`}
                className={`admin-account-access-suggestion${activeSuggestion === index ? " is-active" : ""}`}
                role="option"
                aria-selected={activeSuggestion === index}
                key={account.id}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setSearch(account.email);
                  setSuggestionsOpen(false);
                  setActiveSuggestion(-1);
                }}
              >
                <strong>{account.name}</strong>
                <span>{account.email}</span>
                <small>{account.role}</small>
              </button>
            )) : (
              <p className="admin-account-access-no-suggestions">No matching accounts.</p>
            )}
          </div>
        )}
      </div>

      {notice && (
        <p
          className={`admin-account-access-notice${noticeIsError ? " is-error" : ""}`}
          role={noticeIsError ? "alert" : "status"}
        >
          {notice}
        </p>
      )}
      {loading && <p role="status">Loading accounts…</p>}
      {error && <p className="admin-account-access-error" role="alert">{error}</p>}
      {teamsError && <p className="admin-account-access-error" role="alert">{teamsError}</p>}
      {requestsError && <p className="admin-account-access-error" role="alert">{requestsError}</p>}

      <section className="admin-access-requests" aria-labelledby="access-requests-heading">
        <div>
          <h2 id="access-requests-heading">Management access requests</h2>
          <p>Approve requests by assigning one or more teams.</p>
        </div>
        {requestsLoading ? (
          <p role="status">Loading access requests…</p>
        ) : pendingRequests.length ? (
          <div className="admin-access-request-list">
            {pendingRequests.map((request) => {
              const account = accounts.find((item) => item.id === request.userId);
              const selectedTeams = reviewTeams[request.id] || account?.teamIds || [];
              return (
                <article className="admin-access-request" key={request.id}>
                  <div>
                    <strong>{request.userName}</strong>
                    <span>{request.email}</span>
                  </div>
                  <fieldset>
                    <legend>Assign teams</legend>
                    {teams.map((team) => (
                      <label key={team.id}>
                        <input
                          type="checkbox"
                          checked={selectedTeams.includes(team.id)}
                          onChange={(event) => {
                            setReviewTeams((current) => ({
                              ...current,
                              [request.id]: event.target.checked
                                ? [...selectedTeams, team.id]
                                : selectedTeams.filter((id) => id !== team.id),
                            }));
                          }}
                        />
                        {team.name}
                      </label>
                    ))}
                  </fieldset>
                  <div className="admin-access-request-actions">
                    <button
                      type="button"
                      disabled={savingId === `request-${request.id}`}
                      onClick={() => reviewRequest(request, "approved")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="is-secondary"
                      disabled={savingId === `request-${request.id}`}
                      onClick={() => reviewRequest(request, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p>No pending Management access requests.</p>
        )}
      </section>

      {!loading && !error && (
        <div className="admin-account-access-table-wrap">
          <table className="admin-account-access-table">
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Email</th>
                <th scope="col">Access role</th>
                <th scope="col">Management teams</th>
                <th scope="col">Registration request</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleAccounts.map((account) => {
                const selectedRole = pendingRoles[account.id] || account.role;
                const selectedTeams = pendingTeams[account.id] || account.teamIds || [];
                const hasChanged = selectedRole !== account.role ||
                  JSON.stringify([...selectedTeams].sort()) !==
                    JSON.stringify([...(account.teamIds || [])].sort());
                const roleLabel = (value) =>
                  roles.find((option) => option.value === value)?.label || value;

                return (
                  <tr key={account.id}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td>
                      <select
                        aria-label={`Access role for ${account.email}`}
                        value={selectedRole}
                        disabled={account.isSuperuser || savingId === account.id}
                        onChange={(event) => {
                          setPendingRoles((current) => ({
                            ...current,
                            [account.id]: event.target.value,
                          }));
                          setNotice("");
                        }}
                      >
                        {roles.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                      {account.isSuperuser && (
                        <small className="admin-account-access-protected">
                          Protected bootstrap Admin
                        </small>
                      )}
                    </td>
                    <td>
                      {selectedRole === "management" ? (
                        <fieldset className="admin-account-team-options">
                          <legend className="admin-account-access-visually-hidden">
                            Management teams for {account.email}
                          </legend>
                          {teams.map((team) => (
                            <label key={team.id}>
                              <input
                                type="checkbox"
                                checked={selectedTeams.includes(team.id)}
                                disabled={savingId === account.id}
                                onChange={(event) => {
                                  setPendingTeams((current) => ({
                                    ...current,
                                    [account.id]: event.target.checked
                                      ? [...selectedTeams, team.id]
                                      : selectedTeams.filter((id) => id !== team.id),
                                  }));
                                }}
                              />
                              {team.name}
                            </label>
                          ))}
                        </fieldset>
                      ) : "—"}
                    </td>
                    <td>
                      {account.requestedRole
                        ? `Requested ${roleLabel(account.requestedRole)}`
                        : "—"}
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={!hasChanged || account.isSuperuser || savingId === account.id}
                        onClick={() => saveRole(account)}
                      >
                        {savingId === account.id ? "Saving…" : "Save"}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visibleAccounts.length === 0 && (
                <tr>
                  <td colSpan="6">No accounts match your search.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default AdminAccountAccess;
