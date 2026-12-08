import { useState, useMemo } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '../../../../api/client';
import { useApiData } from '../../../../hooks/useApiData';
import { useApiList } from '../../../../hooks/useApiList';
import { useProfile } from '../../../../hooks/useProfile';
import { useWorkspaceSettings } from '../../../../hooks/useWorkspaceSettings';
import TicketHeader from './TicketHeader';
import TicketTable from './TicketTable';
import { ViewTicketModal, EditTicketModal } from './TicketModal';
import './Ticket.css';

const FILTER_CONFIG = {
  active: {
    title: 'Active Tickets',
    matches: (t) => ['open', 'pending', 'in progress', 'active'].includes((t.status || '').toLowerCase()),
  },
  'on-hold': {
    title: 'On Hold Tickets',
    matches: (t) => (t.status || '').toLowerCase() === 'on hold',
  },
  overdue: {
    title: 'Overdue Tickets',
    matches: (t) => (t.status || '').toLowerCase() === 'overdue',
  },
  unassigned: {
    title: 'Unassigned Tickets',
    matches: (t) => !t.assignedTo || t.assignedTo.toLowerCase() === 'unassigned',
  },
  assigned: {
    title: 'My Assigned Tickets',
    matches: () => true,
  },
  resolved: {
    title: 'Resolved Tickets',
    matches: (t) => (t.status || '').toLowerCase() === 'resolved',
  },
  closed: {
    title: 'Closed Tickets',
    matches: (t) => (t.status || '').toLowerCase() === 'closed',
  },
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function matchesDateFilter(dateStr, filterValue) {
  if (filterValue === 'All') return true;
  if (!dateStr) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(filterValue)) return dateStr === filterValue;

  const days = Number(filterValue);
  if (!days) return true;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const ticketDate = new Date(`${dateStr}T00:00:00`);
  const diffDays = (today - ticketDate) / MS_PER_DAY;
  return diffDays >= 0 && diffDays < days;
}

export default function Ticket() {
  const { filter } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMyTickets = location.pathname.startsWith('/my-tickets');
  const activeFilter = FILTER_CONFIG[filter];
  const selectedTitle = activeFilter ? activeFilter.title : 'All Tickets';
  const settings = useWorkspaceSettings();

  const [refreshKey, setRefreshKey] = useState(0);
  const { items: loadedTickets, loading, error } = useApiList('/tickets/', {}, refreshKey);
  const profile = useProfile();
  const canManageTickets = ['Admin', 'Management'].includes(profile.role);
  const {
    data: teamData,
    error: teamError,
  } = useApiData('/teams/', 0, canManageTickets);
  const teams = Array.isArray(teamData) ? teamData : [];
  const tickets = useMemo(() => loadedTickets.map((ticket) => ({
    ...ticket,
    ticketId: `#${ticket.ticketId.replace(/^#/, '')}`
  })), [loadedTickets]);
  const [actionError, setActionError] = useState('');
  const searchQuery = searchParams.get('search') || '';
  const [activePriorityFilter, setActivePriorityFilter] = useState('All');
  const [activeDateFilter, setActiveDateFilter] = useState('All');
  const [activeTeamFilter, setActiveTeamFilter] = useState('All');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('All');
  const [viewTicket, setViewTicket] = useState(null);
  const [editTicket, setEditTicket] = useState(null);

  const setSearchQuery = (value) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) {
      nextParams.set('search', value);
    } else {
      nextParams.delete('search');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const filteredTickets = useMemo(() => {
    const matchesMenu = activeFilter ? activeFilter.matches : () => true;
    const query = searchQuery.trim().toLowerCase();

    return tickets.filter((t) => {
      if (!matchesMenu(t)) return false;
      if (filter === 'assigned' && t.assignedTo !== profile.name) return false;
      if (activePriorityFilter !== 'All' && t.priority !== activePriorityFilter) return false;
      if (!matchesDateFilter(t.date, activeDateFilter)) return false;
      if (activeTeamFilter !== 'All' && String(t.assignedTeam?.id) !== String(activeTeamFilter)) return false;
      if (activeCategoryFilter !== 'All' && t.category !== activeCategoryFilter) return false;
      if (!query) return true;

      return [t.ticketId, t.subject, t.employee, t.date, t.category, t.assignedTo, t.status].some(
        (field) => (field || '').toLowerCase().includes(query)
      );
    });
  }, [tickets, activeFilter, activePriorityFilter, activeDateFilter, activeTeamFilter, activeCategoryFilter, searchQuery, filter, profile.name]);

  const assignedStats = useMemo(() => {
    const assigned = tickets.filter((ticket) =>
      ticket.assignedMember?.name === profile.name || ticket.assignedTo === profile.name
    );
    const countStatus = (status) =>
      assigned.filter((ticket) => ticket.status?.toLowerCase() === status).length;
    const resolutionTimes = assigned
      .map((ticket) => ticket.resolutionMinutes)
      .filter((value) => Number.isFinite(value));
    const averageResolution = resolutionTimes.length
      ? Math.round(resolutionTimes.reduce((sum, value) => sum + value, 0) / resolutionTimes.length)
      : null;

    return {
      total: assigned.length,
      resolved: countStatus("resolved") + countStatus("closed"),
      inProgress: countStatus("in progress"),
      pending: countStatus("pending") + countStatus("open"),
      onHold: countStatus("on hold"),
      overdue: countStatus("overdue"),
      closed: countStatus("closed"),
      averageResolution,
    };
  }, [tickets, profile.name]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setActivePriorityFilter('All');
    setActiveDateFilter('All');
    setActiveTeamFilter('All');
    setActiveCategoryFilter('All');
    if (filter) {
      navigate(isMyTickets ? '/my-tickets' : '/tickets');
    }
  };

  const handleExport = () => {
    const escapeCsvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const headers = ['#', 'Ticket ID', 'Subject', 'Employee', 'Date', 'Priority', 'Status', 'Category', 'Assigned To'];
    const rows = filteredTickets.map((t, idx) => [
      idx + 1,
      t.ticketId,
      t.subject,
      t.employee,
      t.date,
      t.priority,
      t.status,
      t.category,
      t.assignedTo,
    ].map(escapeCsvCell));

    const csvString = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedTitle.toLowerCase().replace(/\s+/g, '_')}_export.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSaveEdit = async (updatedTicket) => {
    try {
      await apiClient.patch(
        `/tickets/${updatedTicket.ticketId.replace(/^#/, '')}/`,
        {
          subject: updatedTicket.subject,
          priority: updatedTicket.priority,
          status: updatedTicket.status,
          assignedTo: updatedTicket.assignedTo,
          assignedTeamId: updatedTicket.assignedTeamId || null,
          assignedMemberId: updatedTicket.assignedMemberId || null,
          resolutionNotes: updatedTicket.resolutionNotes,
          holdReason: updatedTicket.holdReason,
          delayReason: updatedTicket.delayReason,
          comment: updatedTicket.comment
        }
      );
      setRefreshKey((key) => key + 1);
      setActionError('');
      setEditTicket(null);
    } catch (requestError) {
      console.error('Could not update ticket.', requestError);
      setActionError(getApiErrorMessage(requestError));
    }
  };

  const handleDeleteTicket = async (ticket) => {
    try {
      await apiClient.delete(`/tickets/${ticket.ticketId.replace(/^#/, '')}/`);
      setRefreshKey((key) => key + 1);
      setActionError('');
    } catch (requestError) {
      console.error('Could not delete ticket.', requestError);
      setActionError(getApiErrorMessage(requestError));
    }
  };

  return (
    <div className="ticket-dashboard-container">
      <div className="ticket-main-content">
        {filter === 'assigned' && profile.role === 'Management' && (
          <section className="ticket-assigned-stats" aria-label="My assigned ticket analytics">
            {[
              ["Total", assignedStats.total],
              ["Solved", assignedStats.resolved],
              ["In Progress", assignedStats.inProgress],
              ["Pending", assignedStats.pending],
              ["On Hold", assignedStats.onHold],
              ["Overdue", assignedStats.overdue],
              ["Closed", assignedStats.closed],
              ["Avg. resolution", assignedStats.averageResolution === null ? "—" : `${assignedStats.averageResolution} min`],
            ].map(([label, value]) => (
              <article key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
          </section>
        )}
        <div className="ticket-card">
          {(error || teamError || actionError) && (
            <p className="ticket-data-error" role="alert">{actionError || error || teamError}</p>
          )}
          <TicketHeader
            title={selectedTitle}
            ticketCount={filteredTickets.length}
            searchableTickets={tickets}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activePriorityFilter={activePriorityFilter}
            onPriorityFilterChange={setActivePriorityFilter}
            activeDateFilter={activeDateFilter}
            onDateFilterChange={setActiveDateFilter}
            teams={canManageTickets ? teams : []}
            activeTeamFilter={activeTeamFilter}
            onTeamFilterChange={setActiveTeamFilter}
            categories={[...new Set(tickets.map((ticket) => ticket.category).filter(Boolean))].sort()}
            activeCategoryFilter={activeCategoryFilter}
            onCategoryFilterChange={setActiveCategoryFilter}
            onExport={handleExport}
            showTicketIds={settings.showTicketIds}
          />

          <TicketTable
            key={`${selectedTitle}-${searchQuery}-${activePriorityFilter}-${activeDateFilter}`}
            tickets={loading ? [] : filteredTickets}
            loading={loading}
            canManageTickets={canManageTickets}
            onViewTicket={setViewTicket}
            onEditTicket={setEditTicket}
            onDeleteTicket={handleDeleteTicket}
            onResetFilters={handleResetFilters}
            pageSize={settings.ticketsPerPage}
            showTicketIds={settings.showTicketIds}
            timeFormat={settings.timeFormat}
          />
        </div>
      </div>

      <ViewTicketModal ticket={viewTicket} onClose={() => setViewTicket(null)} />

      {editTicket && (
        <EditTicketModal
          key={editTicket.id}
          ticket={editTicket}
          teams={teams}
          allowUnassignedTeam={profile.role === 'Admin'}
          onSave={handleSaveEdit}
          onClose={() => setEditTicket(null)}
        />
      )}
    </div>
  );
}
