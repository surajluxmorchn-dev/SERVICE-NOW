import { useState } from 'react';
import TicketBadge from './TicketBadge';
import { formatDateTime } from '../../../../utils/dateTime';
import './TicketTable.css';

export default function TicketTable({
  tickets,
  onViewTicket,
  onEditTicket,
  onDeleteTicket,
  onResetFilters,
  loading = false,
  canManageTickets = true,
  pageSize = 10,
  showTicketIds = true,
  timeFormat = '12-hour',
}) {
  const [deletingIds, setDeletingIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(tickets.length / pageSize));
  const visiblePage = Math.min(currentPage, pageCount - 1);
  const pageTickets = tickets.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize);

  const handleDeleteClick = (ticket) => {
    if (deletingIds.includes(ticket.id)) return;
    setDeletingIds((prev) => [...prev, ticket.id]);
  };

  const handleDeleteAnimationEnd = (ticket) => {
    setDeletingIds((prev) => prev.filter((id) => id !== ticket.id));
    onDeleteTicket(ticket);
  };

  return (
    <div className="table-responsive">
      <table className="ticket-table">
        <thead>
          <tr>
            <th className="col-num">#</th>
            {showTicketIds && <th>Ticket ID</th>}
            <th>Subject</th>
            <th>Employee</th>
            <th>Date</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Category</th>
            <th>Team / Assigned To</th>
            <th className="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tickets.length > 0 ? (
            pageTickets.map((t, index) => {
              const isDeleting = deletingIds.includes(t.id);
              const rowNumber = visiblePage * pageSize + index + 1;

              return (
                <tr
                  key={t.id}
                  className={isDeleting ? 'ticket-row-deleting' : 'ticket-row-wave'}
                  style={isDeleting ? undefined : { animationDelay: `${index * 55}ms` }}
                  onAnimationEnd={(e) => {
                    if (isDeleting && e.animationName === 'row-slide-out-left') {
                      handleDeleteAnimationEnd(t);
                    }
                  }}
                >
                  <td className="col-num">{rowNumber}</td>
                  {showTicketIds && <td className="col-id">{t.ticketId}</td>}
                  <td className="col-subject">{t.subject}</td>
                  <td className="col-employee">{t.employee}</td>
                  <td className="col-date">{formatDateTime(t.createdAt || t.date, timeFormat)}</td>
                  <td>
                    <TicketBadge variant="priority" value={t.priority} />
                  </td>
                  <td>
                    <TicketBadge variant="status" value={t.status} />
                  </td>
                  <td className="col-category">{t.category}</td>
                  <td className="col-assigned">
                    {t.assignedTeam?.name && <strong>{t.assignedTeam.name}<br /></strong>}
                    {t.assignedMember?.name || t.assignedTo}
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        type="button"
                        className="action-icon-btn"
                        title="View Ticket"
                        aria-label={`View ${t.ticketId}`}
                        onClick={() => onViewTicket(t)}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>

                      {canManageTickets && (
                        <>
                          <button
                            type="button"
                            className="action-icon-btn"
                            title={t.status === 'Closed' ? 'Closed tickets cannot be edited' : 'Edit Ticket'}
                            aria-label={`Edit ${t.ticketId}`}
                            disabled={t.status === 'Closed'}
                            onClick={() => onEditTicket(t)}
                          >
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className={`action-icon-btn action-delete-btn ${isDeleting ? 'deleting' : ''}`}
                            title="Delete Ticket"
                            aria-label={`Delete ${t.ticketId}`}
                            disabled={isDeleting}
                            onClick={() => handleDeleteClick(t)}
                          >
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <g className="trash-lid">
                                <path d="M3 6h18" />
                                <path d="M8 6V4h8v2" />
                              </g>
                              <path d="m19 6-1 14H6L5 6" />
                              <path d="M10 11v6M14 11v6" />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={showTicketIds ? 10 : 9}>
                <div className="empty-table-state ticket-row-wave">
                  <p>{loading ? "Loading tickets…" : "No tickets found matching your selection."}</p>
                  <button
                    type="button"
                    className="reset-filter-btn"
                    onClick={onResetFilters}
                  >
                    Reset Filters
                  </button>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {tickets.length > 0 && (
        <div className="ticket-pagination">
          <span>
            Showing {visiblePage * pageSize + 1}–{Math.min((visiblePage + 1) * pageSize, tickets.length)} of {tickets.length}
          </span>
          <div>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(0, visiblePage - 1))}
              disabled={visiblePage === 0}
            >
              Previous
            </button>
            <span>Page {visiblePage + 1} of {pageCount}</span>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(pageCount - 1, visiblePage + 1))}
              disabled={visiblePage >= pageCount - 1}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
