
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

import {
    Search,
    FileText,
    Eye,
    CheckCircle2,
    XCircle,
    CalendarDays,
    User,
    Mail,
    Building2,
    GraduationCap,
    ExternalLink,
    RefreshCw,
    ChevronDown,
    Check,
    MessageSquare,
    Clock,
    Send
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:3000/api/medical-officer';

const STATUS_OPTIONS = [
    { value: 'all', label: 'All statuses' },
    { value: 'pending', label: 'Pending' },
    { value: 'forwarded_to_dean', label: 'Referred to Dean' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }
];

const Button = ({
    children,
    variant = 'secondary',
    type = 'button',
    disabled = false,
    onClick,
    className = ''
}) => (
    <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={`app-button app-button-${variant} ${className}`}
    >
        {children}
    </button>
);

const MoMedicalReviews = () => {
    const [submissions, setSubmissions] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
    const [selectedSubmission, setSelectedSubmission] = useState(null);
    const [loading, setLoading] = useState(true);
    const [reviewing, setReviewing] = useState(false);

    // Dean referral states
    const [referralDialogOpen, setReferralDialogOpen] = useState(false);
    const [referralReason, setReferralReason] = useState('');
    const [referring, setReferring] = useState(false);

    const dropdownRef = useRef(null);

    // Authentication headers
    const getAuthHeaders = () => {
        const authSession = JSON.parse(
            sessionStorage.getItem('authSession') || '{}'
        );

        return {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authSession.accessToken}`
        };
    };

    // Fetch medical submissions
    const fetchSubmissions = useCallback(async () => {
        try {
            setLoading(true);

            const response = await fetch(
                `${API_BASE_URL}/submissions`,
                {
                    headers: getAuthHeaders()
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load medical submissions.');
            }

            const data = await response.json();

            setSubmissions(data);

            // Keep the currently opened modal synchronized
            setSelectedSubmission((current) => {
                if (!current) return null;

                return (
                    data.find(
                        (item) =>
                            item.submission_id === current.submission_id
                    ) || null
                );
            });

        } catch (error) {
            console.error('Medical Reviews Error:', error);
            alert(error.message);

        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSubmissions();
    }, [fetchSubmissions]);

    // Close dropdown when clicking outside or pressing Escape
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
                setStatusDropdownOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setStatusDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    // Search and filter
    const filteredSubmissions = submissions.filter((item) => {
        const search = searchTerm.toLowerCase();

        const matchesSearch =
            item.student_name?.toLowerCase().includes(search) ||
            String(item.student_id).includes(search) ||
            item.student_email?.toLowerCase().includes(search);

        const matchesStatus =
            statusFilter === 'all' || item.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // Update submission status
    const handleReview = async (submissionId, status) => {
        const action = status === 'approved' ? 'approve' : 'reject';

        if (
            !window.confirm(
                `Are you sure you want to ${action} this medical submission?`
            )
        ) {
            return;
        }

        try {
            setReviewing(true);

            const response = await fetch(
                `${API_BASE_URL}/submissions/${submissionId}/${status}`,
                {
                    method: 'PATCH',
                    headers: getAuthHeaders()
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'Failed to update submission.'
                );
            }

            setSelectedSubmission(null);

            await fetchSubmissions();

            alert(data.message);

        } catch (error) {
            console.error('Medical Review Update Error:', error);
            alert(error.message);

        } finally {
            setReviewing(false);
        }
    };

    // Refer a pending submission to the Dean
    const handleReferToDean = async () => {
        const reason = referralReason.trim();

        if (!reason) {
            alert('Please enter a reason for referring this submission to the Dean.');
            return;
        }

        if (!selectedSubmission) return;

        if (
            !window.confirm(
                'Are you sure you want to refer this medical submission to the Dean?'
            )
        ) {
            return;
        }

        try {
            setReferring(true);

            const response = await fetch(
                `${API_BASE_URL}/submissions/${selectedSubmission.submission_id}/refer-to-dean`,
                {
                    method: 'PATCH',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ reason })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'Failed to refer submission to the Dean.'
                );
            }

            setReferralDialogOpen(false);
            setReferralReason('');

            await fetchSubmissions();

            alert(data.message || 'Medical submission successfully referred to the Dean.');

        } catch (error) {
            console.error('Dean Referral Error:', error);
            alert(error.message);

        } finally {
            setReferring(false);
        }
    };

    // Status badge styling
    const getStatusStyle = (status) => {
        switch (status) {
            case 'approved':
                return 'status-badge status-success';

            case 'rejected':
                return 'status-badge status-danger';

            case 'forwarded_to_dean':
                return 'status-badge status-pending';

            default:
                return 'status-badge status-pending';
        }
    };

    // Readable status labels
    const getStatusLabel = (status) => {
        if (status === 'forwarded_to_dean') {
            return 'Referred to Dean';
        }

        return status?.replaceAll('_', ' ') || 'Unknown';
    };

    // Check whether the MO can make the final decision
    const canMakeFinalDecision = (submission) => {
        if (submission.status === 'pending') {
            return true;
        }

        return (
            submission.status === 'forwarded_to_dean' &&
            Boolean(
                submission.dean_consulted_at ||
                submission.dean_consultation_notes?.trim()
            )
        );
    };

    // Shared compact action button styling
    const actionButtonBase = `
        app-button
        app-button-secondary
        inline-flex
        items-center
        justify-center
        whitespace-nowrap
        gap-1.5
        min-h-[36px]
        px-2.5
        py-1.5
        text-xs
        rounded-lg
        active:scale-95
        transition-all
        duration-150
        disabled:opacity-50
        disabled:cursor-not-allowed
    `;

    const refreshButtonStyle = `
        ${actionButtonBase}
        hover:!bg-emerald-600
        hover:!text-white
        hover:!border-emerald-600
    `;

    const approveButtonStyle = `
        ${actionButtonBase}
        hover:!bg-blue-600
        hover:!text-white
        hover:!border-blue-600
    `;

    const rejectButtonStyle = `
        ${actionButtonBase}
        hover:!bg-rose-600
        hover:!text-white
        hover:!border-rose-600
    `;

    const referButtonStyle = `
        ${actionButtonBase}
        hover:!bg-violet-600
        hover:!text-white
        hover:!border-violet-600
    `;

    const selectedStatusLabel =
        STATUS_OPTIONS.find(
            (opt) => opt.value === statusFilter
        )?.label || 'All statuses';

    // Format consultation date
    const formatConsultationDate = (date) => {
        if (!date) return 'Not recorded';

        return new Date(date).toLocaleString('en-GB', {
            dateStyle: 'medium',
            timeStyle: 'short'
        });
    };

    return (
        <div className="app-layout">

            <Sidenavbar />

            <div className="app-main">

                <Topnavbar />

                <main className="page-container admin-page">

                    {/* PAGE HEADER */}

                    <div className="page-header">

                        <div className="page-header-content">

                            <h1 className="page-title">
                                Medical Reviews
                            </h1>

                            <p className="page-description">
                                Review and manage student medical certificate submissions.
                            </p>

                        </div>

                        <div className="page-header-actions">

                            <Button
                                variant="secondary"
                                className={refreshButtonStyle}
                                onClick={fetchSubmissions}
                                disabled={loading}
                            >
                                <RefreshCw
                                    size={16}
                                    className={loading ? 'animate-spin' : ''}
                                />
                                Refresh
                            </Button>

                        </div>

                    </div>

                    {/* MEDICAL SUBMISSION PANEL */}

                    <section className="panel">

                        {/* PANEL HEADER */}

                        <div className="panel-header">

                            <div>

                                <div className="flex items-center gap-2">

                                    <FileText
                                        size={18}
                                        className="panel-icon"
                                    />

                                    <h2 className="panel-title">
                                        Medical Submission Records
                                    </h2>

                                </div>

                                <p className="panel-description">
                                    Review submitted medical certificates and update their status.
                                </p>

                            </div>

                            <span className="panel-count">
                                {filteredSubmissions.length} Records
                            </span>

                        </div>

                        {/* SEARCH AND FILTER */}

                        <div
    className="table-toolbar relative"
    style={{
        zIndex: statusDropdownOpen ? 100 : 1,
        overflow: 'visible'
    }}
>

                            <div className="search-wrapper">

                                <Search size={16} />

                                <input
                                    type="text"
                                    placeholder="Search by student name, ID or email..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="search-input"
                                />

                            </div>

                            {/* CUSTOM STATUS DROPDOWN */}

                            <div
                                className="filter-select relative"
                                ref={dropdownRef}
                            >

                                <button
                                    type="button"
                                    onClick={() =>
                                        setStatusDropdownOpen((prev) => !prev)
                                    }
                                    className="select-trigger app-button app-button-secondary gap-2 min-h-[36px] px-3 py-1.5 text-xs"
                                    aria-expanded={statusDropdownOpen}
                                    aria-haspopup="listbox"
                                >

                                    <span>
                                        {selectedStatusLabel}
                                    </span>

                                    <ChevronDown
                                        size={14}
                                        className={`transition-transform duration-150 ${
                                            statusDropdownOpen ? 'rotate-180' : ''
                                        }`}
                                    />

                                </button>

                                {statusDropdownOpen && (

                                    <div
                                        role="listbox"
                                        className="absolute right-0 top-full mt-1.5 w-44 rounded-lg border shadow-lg z-50 py-1"
                                        style={{
                                            background: 'var(--component-dropdown-bg)',
                                            borderColor: 'var(--component-border)',
                                            color: 'var(--component-text)'
                                        }}
                                    >

                                        {STATUS_OPTIONS.map((option) => (

                                            <button
                                                key={option.value}
                                                type="button"
                                                role="option"
                                                aria-selected={
                                                    statusFilter === option.value
                                                }
                                                onClick={() => {
                                                    setStatusFilter(option.value);
                                                    setStatusDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors"
                                                style={{
                                                    color: 'var(--component-text)',
                                                    background:
                                                        statusFilter === option.value
                                                            ? 'var(--component-subtle-bg)'
                                                            : 'transparent'
                                                }}
                                                onMouseEnter={(e) => {
                                                    if (statusFilter !== option.value) {
                                                        e.currentTarget.style.background =
                                                            'var(--component-card-hover)';
                                                    }
                                                }}
                                                onMouseLeave={(e) => {
                                                    if (statusFilter !== option.value) {
                                                        e.currentTarget.style.background =
                                                            'transparent';
                                                    }
                                                }}
                                            >

                                                <span>
                                                    {option.label}
                                                </span>

                                                {statusFilter === option.value && (
                                                    <Check size={14} />
                                                )}

                                            </button>

                                        ))}

                                    </div>

                                )}

                            </div>

                        </div>

                        {/* LOADING */}

                        {loading && (

                            <div className="loading-state">

                                <div className="loading-spinner" />

                                <p>
                                    Loading medical submissions...
                                </p>

                            </div>

                        )}

                        {/* EMPTY STATE */}

                        {!loading && filteredSubmissions.length === 0 && (

                            <div className="empty-state">

                                <FileText
                                    size={42}
                                    className="panel-icon"
                                />

                                <p className="empty-state-title">
                                    No medical submissions found.
                                </p>

                                <p className="empty-state-description">
                                    Try changing your search or filter.
                                </p>

                            </div>

                        )}

                        {/* TABLE */}

                        {!loading && filteredSubmissions.length > 0 && (

                            <div className="table-wrapper overflow-x-auto">

                                <table className="data-table">

                                    <thead>
                                        <tr>
                                            <th>Student</th>
                                            <th>Medical Period</th>
                                            <th>Department</th>
                                            <th>Status</th>
                                            <th style={{ textAlign: 'right' }}>
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {filteredSubmissions.map((submission) => (

                                            <tr key={submission.submission_id}>

                                                {/* STUDENT */}

                                                <td>
                                                    <div className="user-cell">

                                                        <div className="user-avatar">
                                                            {submission.student_name
                                                                ?.charAt(0)
                                                                ?.toUpperCase() || 'S'}
                                                        </div>

                                                        <div className="user-details">

                                                            <span className="user-name">
                                                                {submission.student_name}
                                                            </span>

                                                            <span className="user-email">
                                                                ID: {submission.student_id}
                                                            </span>

                                                            <span className="user-email">
                                                                {submission.student_email}
                                                            </span>

                                                        </div>

                                                    </div>
                                                </td>

                                                {/* MEDICAL PERIOD */}

                                                <td>
                                                    <div className="flex flex-col gap-1">

                                                        <span className="role-label">
                                                            {submission.date_from}
                                                        </span>

                                                        <span className="user-email">
                                                            to {submission.date_to}
                                                        </span>

                                                    </div>
                                                </td>

                                                {/* DEPARTMENT */}

                                                <td>
                                                    <span className="role-label">
                                                        {submission.department || 'Not specified'}
                                                    </span>
                                                </td>

                                                {/* STATUS */}

                                                <td>
                                                    <span className={`${getStatusStyle(submission.status)} capitalize`}>
                                                        {getStatusLabel(submission.status)}
                                                    </span>
                                                </td>

                                                {/* ACTIONS */}

                                                <td>
                                                    <div className="flex justify-end items-center gap-1.5 flex-nowrap whitespace-nowrap">

                                                        <Button
                                                            variant="secondary"
                                                            className={actionButtonBase}
                                                            onClick={() => {
                                                                setSelectedSubmission(submission);
                                                                setReferralDialogOpen(false);
                                                                setReferralReason('');
                                                            }}
                                                        >
                                                            <Eye size={14} />
                                                            View
                                                        </Button>

                                                        {canMakeFinalDecision(submission) && (
                                                            <>

                                                                <button
                                                                    type="button"
                                                                    disabled={reviewing}
                                                                    onClick={() =>
                                                                        handleReview(
                                                                            submission.submission_id,
                                                                            'approved'
                                                                        )
                                                                    }
                                                                    className={approveButtonStyle}
                                                                >
                                                                    <CheckCircle2 size={14} />
                                                                    Approve
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    disabled={reviewing}
                                                                    onClick={() =>
                                                                        handleReview(
                                                                            submission.submission_id,
                                                                            'rejected'
                                                                        )
                                                                    }
                                                                    className={rejectButtonStyle}
                                                                >
                                                                    <XCircle size={14} />
                                                                    Reject
                                                                </button>

                                                            </>
                                                        )}

                                                    </div>
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                        {/* PANEL FOOTER */}

                        {!loading && (

                            <div className="panel-footer">

                                <p className="table-result-count">
                                    Showing {filteredSubmissions.length} of {submissions.length} submissions
                                </p>

                            </div>

                        )}

                    </section>

                </main>

            </div>

            {/* DETAILS MODAL */}

            {selectedSubmission && (

                <div
                    className="modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !referring) {
                            setSelectedSubmission(null);
                            setReferralDialogOpen(false);
                            setReferralReason('');
                        }
                    }}
                >

                    <div className="modal-container">

                        {/* MODAL HEADER */}

                        <div className="modal-header">

                            <div>

                                <h2 className="modal-title">
                                    Medical Submission Details
                                </h2>

                                <p className="modal-description">
                                    Submission #{selectedSubmission.submission_id}
                                </p>

                            </div>

                            <Button
                                variant="ghost"
                                className="app-button-icon"
                                disabled={referring || reviewing}
                                onClick={() => {
                                    setSelectedSubmission(null);
                                    setReferralDialogOpen(false);
                                    setReferralReason('');
                                }}
                            >
                                <XCircle size={18} />
                            </Button>

                        </div>

                        {/* STUDENT DETAILS */}

                        <div className="space-y-3">

                            <h3 className="stat-card-title">
                                Student Information
                            </h3>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <User size={16} className="panel-icon" />
                                {selectedSubmission.student_name}
                            </div>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <FileText size={16} className="panel-icon" />
                                Student ID: {selectedSubmission.student_id}
                            </div>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <Mail size={16} className="panel-icon" />
                                {selectedSubmission.student_email}
                            </div>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <Building2 size={16} className="panel-icon" />
                                {selectedSubmission.department || 'Not specified'}
                            </div>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <GraduationCap size={16} className="panel-icon" />
                                {selectedSubmission.academic_level || 'Not specified'} / {selectedSubmission.semester || 'Not specified'}
                            </div>

                        </div>

                        <div className="app-divider" style={{ margin: '20px 0' }} />

                        {/* MEDICAL DETAILS */}

                        <div className="space-y-3">

                            <h3 className="stat-card-title">
                                Medical Information
                            </h3>

                            <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--component-text-secondary)' }}>
                                <CalendarDays size={16} className="panel-icon" />
                                {selectedSubmission.date_from} to {selectedSubmission.date_to}
                            </div>

                            <div>

                                <p className="form-label mb-2">
                                    Description
                                </p>

                                <p className="text-sm leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
                                    {selectedSubmission.description || 'No description provided.'}
                                </p>

                            </div>

                            <div>

                                <p className="form-label mb-2">
                                    Medical Certificate
                                </p>

                                {selectedSubmission.file_path ? (

                                    <a
                                        href={`http://localhost:3000${selectedSubmission.file_path}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="app-button app-button-secondary"
                                    >
                                        <FileText size={15} />
                                        Open Medical Certificate
                                        <ExternalLink size={14} />
                                    </a>

                                ) : (

                                    <p className="empty-state-description">
                                        No certificate uploaded.
                                    </p>

                                )}

                            </div>

                            <div>

                                <p className="form-label mb-2">
                                    Current Status
                                </p>

                                <span className={`${getStatusStyle(selectedSubmission.status)} capitalize`}>
                                    {getStatusLabel(selectedSubmission.status)}
                                </span>

                            </div>

                        </div>

                        <div className="app-divider" style={{ margin: '20px 0' }} />

                        {/* DEAN CONSULTATION */}

                        <div className="space-y-3">

                            <div className="flex items-center gap-2">

                                <MessageSquare
                                    size={18}
                                    className="panel-icon"
                                />

                                <h3 className="stat-card-title">
                                    Dean Consultation
                                </h3>

                            </div>

                            {selectedSubmission.status !== 'forwarded_to_dean' &&
                            !selectedSubmission.dean_referral_reason &&
                            !selectedSubmission.dean_consultation_notes ? (

                                <p
                                    className="text-sm"
                                    style={{
                                        color: 'var(--component-text-secondary)'
                                    }}
                                >
                                    This submission has not been referred to the Dean.
                                </p>

                            ) : (

                                <>

                                    {/* REFERRAL REASON */}

                                    <div>

                                        <p className="form-label mb-2">
                                            Medical Officer's Referral Reason
                                        </p>

                                        <div
                                            className="rounded-lg p-3 text-sm leading-relaxed"
                                            style={{
                                                background: 'var(--component-subtle-bg)',
                                                color: 'var(--component-text-secondary)'
                                            }}
                                        >
                                            {selectedSubmission.dean_referral_reason ||
                                                'No referral reason recorded.'}
                                        </div>

                                    </div>

                                    {/* DEAN NOTES */}

                                    <div>

                                        <p className="form-label mb-2">
                                            Dean's Consultation Notes
                                        </p>

                                        {selectedSubmission.dean_consultation_notes?.trim() ? (

                                            <div
                                                className="rounded-lg p-3 text-sm leading-relaxed"
                                                style={{
                                                    background: 'var(--component-subtle-bg)',
                                                    color: 'var(--component-text)'
                                                }}
                                            >

                                                <div className="flex items-center gap-2 mb-2">

                                                    <CheckCircle2
                                                        size={16}
                                                        className="text-emerald-500"
                                                    />

                                                    <span className="font-semibold">
                                                        Consultation Received
                                                    </span>

                                                </div>

                                                {selectedSubmission.dean_consultation_notes}

                                            </div>

                                        ) : (

                                            <div
                                                className="rounded-lg p-3 text-sm"
                                                style={{
                                                    background: 'var(--component-subtle-bg)',
                                                    color: 'var(--component-text-secondary)'
                                                }}
                                            >

                                                <div className="flex items-center gap-2">

                                                    <Clock size={16} />

                                                    Awaiting Dean Consultation

                                                </div>

                                            </div>

                                        )}

                                    </div>

                                    {/* CONSULTATION DATE */}

                                    {selectedSubmission.dean_consulted_at && (

                                        <div className="flex items-center gap-2 text-sm">

                                            <CalendarDays
                                                size={15}
                                                className="panel-icon"
                                            />

                                            <span style={{
                                                color: 'var(--component-text-secondary)'
                                            }}>
                                                Consultation recorded: {
                                                    formatConsultationDate(
                                                        selectedSubmission.dean_consulted_at
                                                    )
                                                }
                                            </span>

                                        </div>

                                    )}

                                    {/* WAITING MESSAGE */}

                                    {!canMakeFinalDecision(selectedSubmission) && (

                                        <p className="text-xs text-amber-500">
                                            The Medical Officer can make the final decision
                                            once the Dean submits consultation notes.
                                        </p>

                                    )}

                                    {/* CONSULTATION COMPLETE MESSAGE */}

                                    {canMakeFinalDecision(selectedSubmission) &&
                                    selectedSubmission.status === 'forwarded_to_dean' && (

                                        <p className="text-xs text-emerald-500">
                                            Dean consultation received. You can now make
                                            the final medical decision.
                                        </p>

                                    )}

                                </>

                            )}

                        </div>

                        {/* REFER TO DEAN FORM */}

                        {selectedSubmission.status === 'pending' && referralDialogOpen && (

                            <>
                                <div className="app-divider" style={{ margin: '20px 0' }} />

                                <div className="space-y-3">

                                    <div className="flex items-center gap-2">

                                        <Send
                                            size={18}
                                            className="panel-icon"
                                        />

                                        <h3 className="stat-card-title">
                                            Refer Submission to Dean
                                        </h3>

                                    </div>

                                    <p
                                        className="text-sm"
                                        style={{
                                            color: 'var(--component-text-secondary)'
                                        }}
                                    >
                                        Explain why this submission requires the Dean's consultation.
                                        The Dean will review your reason and provide consultation notes.
                                    </p>

                                    <div>

                                        <label
                                            htmlFor="deanReferralReason"
                                            className="form-label mb-2 block"
                                        >
                                            Referral Reason <span className="text-rose-500">*</span>
                                        </label>

                                        <textarea
                                            id="deanReferralReason"
                                            value={referralReason}
                                            onChange={(e) => setReferralReason(e.target.value)}
                                            placeholder="Enter the reason for referring this medical submission to the Dean..."
                                            rows={4}
                                            disabled={referring}
                                            required
                                            className="w-full rounded-lg p-3 text-sm resize-y"
                                            style={{
                                                background: 'var(--component-input-bg)',
                                                color: 'var(--component-text)',
                                                border: '1px solid var(--component-border)',
                                                outlineColor: 'var(--accent-primary)'
                                            }}
                                        />

                                        <p className="text-xs mt-1" style={{
                                            color: 'var(--component-text-secondary)'
                                        }}>
                                            A referral reason is required before submission.
                                        </p>

                                    </div>

                                    <div className="flex justify-end gap-2">

                                        <Button
                                            variant="secondary"
                                            disabled={referring}
                                            onClick={() => {
                                                setReferralDialogOpen(false);
                                                setReferralReason('');
                                            }}
                                        >
                                            Cancel
                                        </Button>

                                        <Button
                                            variant="primary"
                                            disabled={referring || !referralReason.trim()}
                                            onClick={handleReferToDean}
                                        >
                                            <Send size={14} />
                                            {referring ? 'Referring...' : 'Submit Referral'}
                                        </Button>

                                    </div>

                                </div>
                            </>

                        )}

                        {/* MODAL ACTIONS */}

                        <div className="modal-actions">

                            <Button
                                variant="secondary"
                                disabled={referring || reviewing}
                                onClick={() => {
                                    setSelectedSubmission(null);
                                    setReferralDialogOpen(false);
                                    setReferralReason('');
                                }}
                            >
                                Close
                            </Button>

                            {/* REFER TO DEAN: ONLY PENDING SUBMISSIONS */}

                            {selectedSubmission.status === 'pending' &&
                            !referralDialogOpen && (

                                <button
                                    type="button"
                                    disabled={reviewing || referring}
                                    onClick={() => {
                                        setReferralReason('');
                                        setReferralDialogOpen(true);
                                    }}
                                    className={referButtonStyle}
                                >
                                    <Send size={14} />
                                    Refer to Dean
                                </button>

                            )}

                            {/* FINAL DECISION */}

                            {canMakeFinalDecision(selectedSubmission) &&
                            !referralDialogOpen && (

                                <>

                                    <button
                                        type="button"
                                        disabled={reviewing || referring}
                                        onClick={() =>
                                            handleReview(
                                                selectedSubmission.submission_id,
                                                'rejected'
                                            )
                                        }
                                        className={rejectButtonStyle}
                                    >
                                        <XCircle size={14} />
                                        Reject
                                    </button>

                                    <button
                                        type="button"
                                        disabled={reviewing || referring}
                                        onClick={() =>
                                            handleReview(
                                                selectedSubmission.submission_id,
                                                'approved'
                                            )
                                        }
                                        className={approveButtonStyle}
                                    >
                                        <CheckCircle2 size={14} />
                                        Approve
                                    </button>

                                </>

                            )}

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
};

export default MoMedicalReviews;
