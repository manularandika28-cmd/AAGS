
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from 'react';

import {
    AlertCircle,
    Bug,
    CheckCircle2,
    Clock,
    FileText,
    Filter,
    LoaderCircle,
    MessageSquare,
    RefreshCw,
    Search,
    ShieldAlert,
    XCircle,
    Moon,
    Sun,
    ChevronDown,
    ChevronUp,
    CalendarDays,
    UserRound,
    Tag,
    ExternalLink
} from 'lucide-react';

import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';

import { useAuth } from '../../context/AuthContext';
import useTheme from '../../hooks/useTheme';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import '../../styles/bugs-reports.css';

const API_BASE = 'http://localhost:3000/api/support';

const STATUS_OPTIONS = [
    { value: 'Open', label: 'Open' },
    { value: 'Under Review', label: 'Under Review' },
    { value: 'Resolved', label: 'Resolved' },
    { value: 'Closed', label: 'Closed' }
];

const FILTER_OPTIONS = [
    { value: 'All', label: 'All Tickets' },
    ...STATUS_OPTIONS
];

const formatDate = (date) => {
    if (!date) return 'Unknown date';

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
        return 'Unknown date';
    }

    return parsed.toLocaleString('en-GB', {
        timeZone: 'Asia/Colombo',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
};

const getStatusClass = (status) => {
    switch (status) {
        case 'Open':
            return 'ticket-status-open';

        case 'Under Review':
            return 'ticket-status-review';

        case 'Resolved':
            return 'ticket-status-resolved';

        case 'Closed':
            return 'ticket-status-closed';

        default:
            return 'ticket-status-open';
    }
};

const getStatusIcon = (status) => {
    switch (status) {
        case 'Open':
            return AlertCircle;

        case 'Under Review':
            return Clock;

        case 'Resolved':
            return CheckCircle2;

        case 'Closed':
            return XCircle;

        default:
            return AlertCircle;
    }
};

const getInitials = (name = '') => {
    return name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || '?';
};

/* =========================================
   REUSABLE COMPONENTS
========================================= */

const PageHeader = ({
    title,
    description,
    children
}) => (
    <div className="page-header">
        <div className="page-header-content">
            <h1 className="page-title">{title}</h1>

            <p className="page-description">
                {description}
            </p>
        </div>

        <div className="page-header-actions">
            {children}
        </div>
    </div>
);

const StatCard = ({
    title,
    value,
    description,
    icon: Icon,
    variant = 'default'
}) => (
    <div className="stat-card">
        <div className="stat-card-header">
            <span className="stat-card-title">
                {title}
            </span>

            <div className={`stat-card-icon stat-icon-${variant}`}>
                <Icon size={19} strokeWidth={1.8} />
            </div>
        </div>

        <div className="stat-card-value">
            {value}
        </div>

        <p className="stat-card-description">
            {description}
        </p>
    </div>
);

const FeedbackMessage = ({
    message,
    type = 'error'
}) => {
    if (!message) return null;

    const Icon = type === 'success'
        ? CheckCircle2
        : AlertCircle;

    return (
        <div
            className={`feedback-message feedback-${type}`}
            role="alert"
        >
            <Icon size={16} />
            <span>{message}</span>
        </div>
    );
};

const LoadingState = () => (
    <div className="loading-state">
        <LoaderCircle
            className="loading-spinner"
            size={28}
        />

        <p>Loading support tickets...</p>
    </div>
);

const EmptyState = ({ message }) => (
    <div className="empty-state">
        <FileText size={30} strokeWidth={1.5} />
        <p>{message}</p>
    </div>
);

/* =========================================
   TICKET STATUS BADGE
========================================= */

const TicketStatusBadge = ({ status }) => {
    const Icon = getStatusIcon(status);

    return (
        <span className={`ticket-status-badge ${getStatusClass(status)}`}>
            <Icon size={13} />
            {status || 'Open'}
        </span>
    );
};

/* =========================================
   MAIN PAGE
========================================= */

export default function BugsAndReports() {
    const { user, accessToken } = useAuth();
    const { isLight, toggle } = useTheme();

    /* -------------------------------------
       DATA
    ------------------------------------- */

    const [tickets, setTickets] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [pageError, setPageError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    /* -------------------------------------
       FILTERS
    ------------------------------------- */

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');

    /* -------------------------------------
       TICKET MANAGEMENT
    ------------------------------------- */

    const [ticketStatuses, setTicketStatuses] = useState({});
    const [adminResponses, setAdminResponses] = useState({});

    const [expandedTicket, setExpandedTicket] = useState(null);
    const [updatingTicket, setUpdatingTicket] = useState(null);

    const isAdmin =
        String(user?.role || '').toLowerCase() === 'admin';

    /* =========================================
       API REQUEST
    ========================================= */

    const supportFetch = useCallback(async (
        endpoint,
        options = {}
    ) => {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',

                ...(accessToken
                    ? {
                        Authorization: `Bearer ${accessToken}`
                    }
                    : {}),

                ...options.headers
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                `Support request failed (${response.status}).`
            );
        }

        return data;
    }, [accessToken]);

    /* =========================================
       FETCH ALL SUPPORT TICKETS
    ========================================= */

    const fetchTickets = useCallback(async (showRefresh = false) => {
        if (showRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setPageError('');

        try {
            const data = await supportFetch('/admin');

            const ticketList = Array.isArray(data)
                ? data
                : data.tickets || [];

            setTickets(ticketList);

            setTicketStatuses(
                Object.fromEntries(
                    ticketList.map((ticket) => [
                        ticket.ticket_id,
                        ticket.status || 'Open'
                    ])
                )
            );

            setAdminResponses(
                Object.fromEntries(
                    ticketList.map((ticket) => [
                        ticket.ticket_id,
                        ticket.admin_response || ''
                    ])
                )
            );

        } catch (error) {
            console.error('Support ticket fetch error:', error);

            setPageError(
                error.message || 'Unable to load support tickets.'
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [supportFetch]);

    /* =========================================
       INITIAL LOAD
    ========================================= */

    useEffect(() => {
        if (!accessToken || !isAdmin) {
            setLoading(false);
            return;
        }

        fetchTickets();
    }, [accessToken, isAdmin, fetchTickets]);

    /* =========================================
       UPDATE TICKET
    ========================================= */

    const handleUpdateTicket = async (ticketId) => {
        setUpdatingTicket(ticketId);
        setPageError('');
        setSuccessMessage('');

        try {
            await supportFetch(`/admin/${ticketId}`, {
                method: 'PATCH',

                body: JSON.stringify({
                    status: ticketStatuses[ticketId] || 'Open',

                    adminResponse:
                        adminResponses[ticketId] || ''
                })
            });

            setSuccessMessage(
    `Ticket #${ticketId} updated successfully.`
);

setTimeout(() => {
    setSuccessMessage('');
}, 3000);

            await fetchTickets();

        } catch (error) {
            console.error('Ticket update error:', error);

            setPageError(
                error.message || 'Unable to update this ticket.'
            );

        } finally {
            setUpdatingTicket(null);
        }
    };

    /* =========================================
       FILTER TICKETS
    ========================================= */

    const filteredTickets = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        return tickets.filter((ticket) => {
            const matchesStatus =
                statusFilter === 'All' ||
                (ticket.status || 'Open') === statusFilter;

            const searchableText = [
                ticket.ticket_id,
                ticket.subject,
                ticket.description,
                ticket.category,
                ticket.role,
                ticket.user_id,
                ticket.user_name,
                ticket.name,
                ticket.email,
                ticket.affected_page
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            const matchesSearch =
                !query || searchableText.includes(query);

            return matchesStatus && matchesSearch;
        });
    }, [tickets, searchTerm, statusFilter]);

    /* =========================================
       SUMMARY STATISTICS
    ========================================= */

    const totalTickets = tickets.length;

    const openTickets = tickets.filter(
        (ticket) => ticket.status === 'Open'
    ).length;

    const underReviewTickets = tickets.filter(
        (ticket) => ticket.status === 'Under Review'
    ).length;

    const resolvedTickets = tickets.filter(
        (ticket) =>
            ticket.status === 'Resolved' ||
            ticket.status === 'Closed'
    ).length;

    /* =========================================
       TICKET DISPLAY
    ========================================= */

    const getTicketUser = (ticket) => {
        return (
            ticket.user_name ||
            ticket.name ||
            ticket.email ||
            `${ticket.role || 'User'} #${ticket.user_id ?? '—'}`
        );
    };

    const getTicketInitials = (ticket) => {
        return getInitials(
            ticket.user_name ||
            ticket.name ||
            ticket.role ||
            'User'
        );
    };

    /* =========================================
       ACCESS CONTROL
    ========================================= */

    if (!isAdmin) {
        return (
            <div className="app-layout">
                <Sidenavbar />

                <div className="app-main">
                    <Topnavbar />

                    <main className="page-container admin-page">
                        <div className="panel">
                            <EmptyState message="You do not have permission to access this page." />
                        </div>
                    </main>
                </div>
            </div>
        );
    }

    /* =========================================
       RENDER
    ========================================= */

    return (
        <div className="app-layout">

            {/* SIDEBAR */}

            <Sidenavbar />

            <div className="app-main">

                {/* TOP NAVBAR */}

                <Topnavbar />

                <main className="page-container admin-page">

                    {/* PAGE HEADER */}

                    <PageHeader
                        title="Bugs & Reports"
                        description="Review user-reported issues, investigate problems and manage support requests."
                    >
                        

                        <button
                            type="button"
                            onClick={() => fetchTickets(true)}
                            disabled={refreshing}
                            className="app-button app-button-secondary"
                        >
                            <RefreshCw
                                size={16}
                                className={refreshing ? 'loading-spinner' : ''}
                            />

                            {refreshing ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </PageHeader>

                    {/* FEEDBACK */}

                    <FeedbackMessage
                        message={pageError}
                        type="error"
                    />

                    <FeedbackMessage
                        message={successMessage}
                        type="success"
                    />

                    {/* SUMMARY CARDS */}

                    <section className="stats-grid">

                        <StatCard
                            title="Total Reports"
                            value={totalTickets.toLocaleString()}
                            description="All submitted support tickets"
                            icon={FileText}
                            variant="blue"
                        />

                        <StatCard
                            title="Open Reports"
                            value={openTickets.toLocaleString()}
                            description="Waiting for administrator review"
                            icon={AlertCircle}
                            variant="amber"
                        />

                        <StatCard
                            title="Under Review"
                            value={underReviewTickets.toLocaleString()}
                            description="Currently being investigated"
                            icon={Clock}
                            variant="purple"
                        />

                        <StatCard
                            title="Resolved"
                            value={resolvedTickets.toLocaleString()}
                            description="Resolved or closed reports"
                            icon={CheckCircle2}
                            variant="green"
                        />

                    </section>

                    {/* MAIN CONTENT */}

                    <section className="panel bugs-reports-panel">

                        {/* PANEL HEADER */}

                        <div className="panel-header">
                            <div>
                                <h2 className="panel-title">
                                    Submitted Reports
                                </h2>

                                <p className="panel-description">
                                    Review issue details and respond to users.
                                </p>
                            </div>

                            <span className="panel-count">
                                {filteredTickets.length} reports
                            </span>
                        </div>

                        {/* FILTER TOOLBAR */}

                        <div className="table-toolbar">

                            <div className="search-wrapper">
                                <Search size={16} />

                                <input
                                    type="search"
                                    placeholder="Search tickets, users or descriptions..."
                                    value={searchTerm}
                                    onChange={(event) =>
                                        setSearchTerm(event.target.value)
                                    }
                                    className="search-input"
                                />
                            </div>

                            <div className="bugs-filter">
                                <Filter size={16} />

                                <select
                                    value={statusFilter}
                                    onChange={(event) =>
                                        setStatusFilter(event.target.value)
                                    }
                                    aria-label="Filter tickets by status"
                                >
                                    {FILTER_OPTIONS.map((option) => (
                                        <option
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </option>
                                    ))}
                                </select>

                                <ChevronDown size={15} />
                            </div>

                        </div>

                        {/* TICKET LIST */}

                        {loading ? (
                            <LoadingState />
                        ) : filteredTickets.length === 0 ? (
                            <EmptyState
                                message={
                                    tickets.length === 0
                                        ? 'No support tickets have been submitted yet.'
                                        : 'No reports match your search or selected filter.'
                                }
                            />
                        ) : (

                            <div className="bugs-ticket-list">

                                {filteredTickets.map((ticket) => {
                                    const ticketId = ticket.ticket_id;

                                    const isExpanded =
                                        expandedTicket === ticketId;

                                    const currentStatus =
                                        ticketStatuses[ticketId] ||
                                        ticket.status ||
                                        'Open';

                                    const isUpdating =
                                        updatingTicket === ticketId;

                                    return (
                                        <article
                                            key={ticketId}
                                            className={`bugs-ticket-card ${
                                                isExpanded
                                                    ? 'bugs-ticket-expanded'
                                                    : ''
                                            }`}
                                        >

                                            {/* TICKET SUMMARY */}

                                            <div className="bugs-ticket-main">

                                                <div className="bugs-ticket-content">

                                                    <div className="bugs-ticket-topline">

                                                        <span className="bugs-ticket-id">
                                                            #{ticketId}
                                                        </span>

                                                        <TicketStatusBadge
                                                            status={ticket.status}
                                                        />

                                                        <span className="bugs-ticket-category">
                                                            {ticket.category || 'General'}
                                                        </span>

                                                    </div>

                                                    <h3 className="bugs-ticket-title">
                                                        {ticket.subject || 'Untitled report'}
                                                    </h3>

                                                    <p className="bugs-ticket-description">
                                                        {ticket.description || 'No description provided.'}
                                                    </p>

                                                    <div className="bugs-ticket-meta">

                                                        <span>
                                                            <UserRound size={14} />
                                                            {getTicketUser(ticket)}
                                                        </span>

                                                        <span>
                                                            <ShieldAlert size={14} />
                                                            {ticket.role || 'Unknown role'}
                                                        </span>

                                                        <span>
                                                            <CalendarDays size={14} />
                                                            {formatDate(ticket.created_at)}
                                                        </span>

                                                    </div>

                                                </div>

                                                <button
                                                    type="button"
                                                    className="bugs-ticket-expand"
                                                    onClick={() =>
                                                        setExpandedTicket(
                                                            isExpanded
                                                                ? null
                                                                : ticketId
                                                        )
                                                    }
                                                    aria-expanded={isExpanded}
                                                >
                                                    {isExpanded
                                                        ? 'Hide details'
                                                        : 'Manage report'
                                                    }

                                                    {isExpanded
                                                        ? <ChevronUp size={16} />
                                                        : <ChevronDown size={16} />
                                                    }
                                                </button>

                                            </div>

                                            {/* EXPANDED MANAGEMENT AREA */}

                                            {isExpanded && (

                                                <div className="bugs-ticket-management">

                                                    <div className="bugs-ticket-details-grid">

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                Ticket ID
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                #{ticketId}
                                                            </span>
                                                        </div>

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                Submitted by
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                {getTicketUser(ticket)}
                                                            </span>
                                                        </div>

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                User ID
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                {ticket.user_id ?? '—'}
                                                            </span>
                                                        </div>

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                Affected page
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                {ticket.affected_page || 'Not specified'}
                                                            </span>
                                                        </div>

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                Last updated
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                {formatDate(ticket.updated_at)}
                                                            </span>
                                                        </div>

                                                        <div className="bugs-detail-item">
                                                            <span className="bugs-detail-label">
                                                                Created
                                                            </span>

                                                            <span className="bugs-detail-value">
                                                                {formatDate(ticket.created_at)}
                                                            </span>
                                                        </div>

                                                    </div>

                                                    {/* FULL DESCRIPTION */}

                                                    <div className="bugs-full-description">
                                                        <h4>
                                                            <FileText size={16} />
                                                            Full issue description
                                                        </h4>

                                                        <p>
                                                            {ticket.description || 'No description provided.'}
                                                        </p>
                                                    </div>

                                                    {/* ADMIN RESPONSE */}

                                                    {ticket.admin_response && (
                                                        <div className="bugs-existing-response">
                                                            <h4>
                                                                <MessageSquare size={16} />
                                                                Previous administrator response
                                                            </h4>

                                                            <p>
                                                                {ticket.admin_response}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* MANAGEMENT FORM */}

                                                    <div className="bugs-management-form">

                                                        <div className="bugs-form-heading">
                                                            <div>
                                                                <h4>
                                                                    Manage this report
                                                                </h4>

                                                                <p>
                                                                    Update the ticket status and provide a response to the user.
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="bugs-form-grid">

                                                            <div className="bugs-form-field">
                                                                <label htmlFor={`ticket-status-${ticketId}`}>
                                                                    Ticket status
                                                                </label>

                                                                <select
                                                                    id={`ticket-status-${ticketId}`}
                                                                    value={currentStatus}
                                                                    onChange={(event) =>
                                                                        setTicketStatuses((current) => ({
                                                                            ...current,
                                                                            [ticketId]: event.target.value
                                                                        }))
                                                                    }
                                                                >
                                                                    {STATUS_OPTIONS.map((option) => (
                                                                        <option
                                                                            key={option.value}
                                                                            value={option.value}
                                                                        >
                                                                            {option.label}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </div>

                                                        </div>

                                                        <div className="bugs-form-field bugs-response-field">
                                                            <label htmlFor={`ticket-response-${ticketId}`}>
                                                                Administrator response
                                                            </label>

                                                            <textarea
                                                                id={`ticket-response-${ticketId}`}
                                                                rows={4}
                                                                placeholder="Write an update or response for the user..."
                                                                value={adminResponses[ticketId] ?? ''}
                                                                onChange={(event) =>
                                                                    setAdminResponses((current) => ({
                                                                        ...current,
                                                                        [ticketId]: event.target.value
                                                                    }))
                                                                }
                                                            />

                                                            <span className="bugs-field-hint">
                                                                This response will be saved with the ticket and can be displayed to the original user.
                                                            </span>
                                                        </div>

                                                        <div className="bugs-form-actions">

                                                            <button
                                                                type="button"
                                                                className="app-button app-button-secondary"
                                                                onClick={() =>
                                                                    setExpandedTicket(null)
                                                                }
                                                                disabled={isUpdating}
                                                            >
                                                                Cancel
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="app-button app-button-primary"
                                                                onClick={() =>
                                                                    handleUpdateTicket(ticketId)
                                                                }
                                                                disabled={isUpdating}
                                                            >
                                                                {isUpdating ? (
                                                                    <>
                                                                        <LoaderCircle
                                                                            size={16}
                                                                            className="loading-spinner"
                                                                        />

                                                                        Saving...
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <CheckCircle2 size={16} />
                                                                        Save Changes
                                                                    </>
                                                                )}
                                                            </button>

                                                        </div>

                                                    </div>

                                                </div>
                                            )}

                                        </article>
                                    );
                                })}

                            </div>
                        )}

                        {/* FOOTER */}

                        {!loading && tickets.length > 0 && (
                            <div className="panel-footer">
                                <span className="table-result-count">
                                    Showing {filteredTickets.length} of {tickets.length} reports
                                </span>

                                <span className="table-result-count">
                                    {statusFilter === 'All'
                                        ? 'All statuses'
                                        : `Status: ${statusFilter}`
                                    }
                                </span>
                            </div>
                        )}

                    </section>

                </main>
            </div>
        </div>
    );
}
