import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import TicketBadge from './TicketBadge';
import { PRIORITY_OPTIONS } from './priorityOptions';
import './TicketModal.css';

const PRIORITY_SELECT_OPTIONS = PRIORITY_OPTIONS.map((option) => ({
  ...option,
  toneClass: `priority-tone-${option.tone}`,
}));

const STATUS_SELECT_OPTIONS = [
  { value: 'Open', label: 'Open', toneClass: 'status-tone-open' },
  { value: 'Pending', label: 'Pending', toneClass: 'status-tone-open' },
  { value: 'In Progress', label: 'In Progress', toneClass: 'status-tone-inprogress' },
  { value: 'Resolved', label: 'Resolved', toneClass: 'status-tone-resolved' },
  { value: 'On Hold', label: 'On Hold', toneClass: 'status-tone-onhold' },
  { value: 'Overdue', label: 'Overdue', toneClass: 'status-tone-overdue' },
  { value: 'Closed', label: 'Closed', toneClass: 'status-tone-closed' },
];

function ColorSelect({ label, value, options, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value) || null;
  const controlId = `ticket-edit-${label.toLowerCase().replace(/\s+/g, "-")}`;

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (!wrapperRef.current?.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  return (
    <div className="modal-select-wrapper" ref={wrapperRef}>
      <label className="modal-field-label" htmlFor={controlId}>{label}</label>
      <button
        id={controlId}
        type="button"
        className={`modal-input modal-select-trigger ${selectedOption ? selectedOption.toneClass : ''}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`${label}: ${selectedOption ? selectedOption.label : value}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="priority-option-row">
          <span className="priority-dot" />
          <span>{selectedOption ? selectedOption.label : value}</span>
        </span>
        <svg
          className={`modal-select-chevron ${isOpen ? 'open' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div className="modal-select-menu" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              className={`modal-select-option priority-option-row ${option.toneClass} ${
                value === option.value ? 'active' : ''
              }`}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
            >
              <span className="priority-dot" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="close-modal-btn" aria-label="Close dialog" onClick={onClose}>
            &times;
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function ViewTicketModal({ ticket, onClose }) {
  if (!ticket) return null;

  return (
    <Modal title={`Ticket Details - ${ticket.ticketId}`} onClose={onClose}>
      <div className="modal-body">
        <div className="modal-row">
          <span className="modal-label">Subject:</span>
          <span className="modal-value">{ticket.subject}</span>
        </div>
        <div className="modal-row">
          <span className="modal-label">Employee:</span>
          <span className="modal-value">{ticket.employee}</span>
        </div>
        <div className="modal-row">
          <span className="modal-label">Date:</span>
          <span className="modal-value">{ticket.date}</span>
        </div>
        <div className="modal-row">
          <span className="modal-label">Category:</span>
          <span className="modal-value">{ticket.category}</span>
        </div>
        <div className="modal-row">
          <span className="modal-label">Priority:</span>
          <TicketBadge variant="priority" value={ticket.priority} />
        </div>
        <div className="modal-row">
          <span className="modal-label">Status:</span>
          <TicketBadge variant="status" value={ticket.status} />
        </div>
        <div className="modal-row">
          <span className="modal-label">Assigned To:</span>
          <span className="modal-value">{ticket.assignedTo}</span>
        </div>
        <div className="modal-row">
          <span className="modal-label">Assigned Team:</span>
          <span className="modal-value">{ticket.assignedTeam?.name || "Unassigned"}</span>
        </div>
        {ticket.resolutionNotes && (
          <div className="modal-row">
            <span className="modal-label">Resolution:</span>
            <span className="modal-value">{ticket.resolutionNotes}</span>
          </div>
        )}
        {ticket.history?.length > 0 && (
          <section className="ticket-history" aria-label="Ticket history">
            <h4>Ticket history</h4>
            <ol>
              {ticket.history.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.actor}</strong>
                  <span>{entry.message || `${entry.kind}: ${entry.newStatus}`}</span>
                  <time dateTime={entry.createdAt}>
                    {new Date(entry.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="modal-btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}

export function EditTicketModal({
  ticket,
  teams = [],
  allowUnassignedTeam = false,
  onSave,
  onClose,
}) {
  const [formData, setFormData] = useState(() => ({
    ...ticket,
    assignedTeamId: ticket.assignedTeam?.id ?? "",
    assignedMemberId: ticket.assignedMember?.id ?? "",
    status: ticket.status === 'open' ? 'Open' : ticket.status,
  }));
  const selectedTeam = teams.find(
    (team) => String(team.id) === String(formData.assignedTeamId)
  );
  const members = selectedTeam?.members || [];

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...formData,
      assignedTeamId: formData.assignedTeamId ? Number(formData.assignedTeamId) : null,
      assignedMemberId: formData.assignedMemberId ? Number(formData.assignedMemberId) : null,
    });
  };

  return (
    <Modal title={`Edit Ticket - ${formData.ticketId}`} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="modal-body modal-form-body">
          <div>
            <label className="modal-field-label" htmlFor="ticket-edit-subject">Subject</label>
            <input
              id="ticket-edit-subject"
              type="text"
              className="modal-input"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              required
            />
          </div>
          <ColorSelect
            label="Priority"
            value={formData.priority}
            options={PRIORITY_SELECT_OPTIONS}
            onChange={(priority) => setFormData({ ...formData, priority })}
          />
          <ColorSelect
            label="Status"
            value={formData.status}
            options={STATUS_SELECT_OPTIONS}
            onChange={(status) => setFormData({ ...formData, status })}
          />
          <div>
            <label className="modal-field-label" htmlFor="ticket-edit-team">Assigned team</label>
            <select
              id="ticket-edit-team"
              className="modal-input"
              value={formData.assignedTeamId}
              onChange={(event) => setFormData({
                ...formData,
                assignedTeamId: event.target.value,
                assignedMemberId: "",
              })}
            >
              {allowUnassignedTeam && <option value="">Unassigned</option>}
              {teams.map((team) => (
                <option key={team.id} value={team.id}>{team.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="modal-field-label" htmlFor="ticket-edit-member">Assigned Management member</label>
            <select
              id="ticket-edit-member"
              className="modal-input"
              value={formData.assignedMemberId}
              disabled={!selectedTeam}
              onChange={(event) => setFormData({
                ...formData,
                assignedMemberId: event.target.value,
              })}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="modal-field-label" htmlFor="ticket-edit-resolution">Resolution notes</label>
            <textarea
              id="ticket-edit-resolution"
              className="modal-input"
              value={formData.resolutionNotes || ""}
              onChange={(event) => setFormData({
                ...formData,
                resolutionNotes: event.target.value,
              })}
            />
          </div>
          {formData.status === "On Hold" && (
            <div>
              <label className="modal-field-label" htmlFor="ticket-edit-hold-reason">On-hold reason</label>
              <textarea
                id="ticket-edit-hold-reason"
                className="modal-input"
                value={formData.holdReason || ""}
                onChange={(event) => setFormData({
                  ...formData,
                  holdReason: event.target.value,
                })}
                required
              />
            </div>
          )}
          {formData.status === "Overdue" && (
            <div>
              <label className="modal-field-label" htmlFor="ticket-edit-delay-reason">Delay reason</label>
              <textarea
                id="ticket-edit-delay-reason"
                className="modal-input"
                value={formData.delayReason || ""}
                onChange={(event) => setFormData({
                  ...formData,
                  delayReason: event.target.value,
                })}
              />
            </div>
          )}
          <div>
            <label className="modal-field-label" htmlFor="ticket-edit-comment">Progress update</label>
            <textarea
              id="ticket-edit-comment"
              className="modal-input"
              value={formData.comment || ""}
              onChange={(event) => setFormData({
                ...formData,
                comment: event.target.value,
              })}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="modal-btn-primary">
            Save Changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
