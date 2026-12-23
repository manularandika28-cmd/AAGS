
import React, { useState, useEffect, useCallback } from 'react';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

import {
    Clock,
    CheckCircle2,
    XCircle,
    FileText,
    ArrowRight,
    RefreshCw,
    Activity,
    CalendarDays,
    ClipboardList,
    Stethoscope,
    TrendingUp
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:3000/api/medical-officer';

const getAuthHeaders = () => {
    const authSession = JSON.parse(
        sessionStorage.getItem('authSession') || '{}'
    );

    return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authSession.accessToken}`
    };
};

const formatDate = (date) => {
    if (!date) return 'Not available';

    return new Date(date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Colombo'
    });
};

const Button = ({
    children,
    variant = 'secondary',
    onClick,
    disabled = false,
    className = ''
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`app-button app-button-${variant} ${className}`}
    >
        {children}
    </button>
);

const MoDashboard = () => {
    const [submissions, setSubmissions] = useState([]);

    const [stats, setStats] = useState({
        pending: 0,
        approved: 0,
        total: 0
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    // Fetch dashboard information
    const fetchDashboard = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const [statsResponse, submissionsResponse] = await Promise.all([
                fetch(`${API_BASE_URL}/dashboard-stats`, {
                    credentials: 'include',
                    headers: getAuthHeaders()
                }),

                fetch(`${API_BASE_URL}/submissions`, {
                    credentials: 'include',
                    headers: getAuthHeaders()
                })
            ]);

            if (!statsResponse.ok || !submissionsResponse.ok) {
                throw new Error('Unable to load dashboard information.');
            }

            const statsData = await statsResponse.json();
            const submissionsData = await submissionsResponse.json();

            setStats({
                pending: Number(statsData.pending || 0),
                approved: Number(statsData.approved || 0),
                total: Number(statsData.total || 0)
            });

            setSubmissions(
                Array.isArray(submissionsData) ? submissionsData : []
            );

        } catch (err) {
            console.error('Medical Officer Dashboard Error:', err);
            setError(err.message || 'Something went wrong.');

        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const rejectedCount = submissions.filter(
        item => item.status === 'rejected'
    ).length;

    const recentSubmissions = submissions.slice(0, 5);

    // Status badge styling
    const getStatusStyle = (status) => {
        switch (status) {
            case 'approved':
                return 'status-badge status-success';

            case 'rejected':
                return 'status-badge status-danger';

            default:
                return 'status-badge status-pending';
        }
    };

    // Dashboard statistics
    const statCards = [
        {
            title: 'Pending Reviews',
            value: stats.pending,
            description: 'Require your attention',
            icon: Clock,
            color: '#d97706',
            background: 'color-mix(in srgb, #f59e0b 12%, var(--component-card-bg))'
        },
        {
            title: 'Approved',
            value: stats.approved,
            description: 'Successfully verified',
            icon: CheckCircle2,
            color: '#059669',
            background: 'color-mix(in srgb, #10b981 12%, var(--component-card-bg))'
        },
        {
            title: 'Rejected',
            value: rejectedCount,
            description: 'Not approved',
            icon: XCircle,
            color: '#e11d48',
            background: 'color-mix(in srgb, #f43f5e 12%, var(--component-card-bg))'
        },
        {
            title: 'Total Submissions',
            value: stats.total,
            description: 'All medical records',
            icon: FileText,
            color: '#2563eb',
            background: 'color-mix(in srgb, #3b82f6 12%, var(--component-card-bg))'
        }
    ];

    // Workload breakdown
    const workloadItems = [
        {
            label: 'Pending',
            value: stats.pending,
            color: '#d97706'
        },
        {
            label: 'Approved',
            value: stats.approved,
            color: '#059669'
        },
        {
            label: 'Rejected',
            value: rejectedCount,
            color: '#e11d48'
        }
    ];

    return (
        <div className="app-layout">

            <Sidenavbar />

            <div className="app-main">

                <Topnavbar />

                <main className="page-container admin-page">

                    {/* PAGE HEADER */}

                    <div className="page-header">

                        <div className="page-header-content">

                            <div className="flex items-center gap-2 mb-2">
                                <Stethoscope
                                    size={17}
                                    style={{ color: 'var(--component-text-secondary)' }}
                                />

                                <span
                                    className="text-xs font-semibold uppercase tracking-wider"
                                    style={{ color: 'var(--component-text-muted)' }}
                                >
                                    Medical Administration
                                </span>
                            </div>

                            <h1 className="page-title">
                                Medical Officer Dashboard
                            </h1>

                            <p className="page-description">
                                Monitor student medical submissions and manage verification activities.
                            </p>

                        </div>

                        <div className="page-header-actions">

                            <Button
                                variant="secondary"
                                onClick={() => fetchDashboard(true)}
                                disabled={loading || refreshing}
                            >
                                <RefreshCw
                                    size={16}
                                    className={refreshing ? 'animate-spin' : ''}
                                />
                                {refreshing ? 'Refreshing...' : 'Refresh'}
                            </Button>

                            <a
                                href="/medical-officer/medical-reviews"
                                className="app-button app-button-primary"
                            >
                                <ClipboardList size={16} />
                                Medical Reviews
                                <ArrowRight size={15} />
                            </a>

                        </div>

                    </div>

                    {/* ERROR STATE */}

                    {error && (

                        <div className="feedback-error">
                            <div className="flex items-center justify-between gap-3">

                                <p className="text-sm">
                                    {error}
                                </p>

                                <Button
                                    variant="secondary"
                                    onClick={() => fetchDashboard(true)}
                                >
                                    Try again
                                </Button>

                            </div>
                        </div>

                    )}

                    {/* STATISTICS */}

                    <section>

                        <div className="flex items-center justify-between mb-3">

                            <div>
                                <h2 className="text-base font-bold"
                                    style={{ color: 'var(--component-text)' }}
                                >
                                    Submission Overview
                                </h2>

                                <p className="text-xs mt-1"
                                    style={{ color: 'var(--component-text-muted)' }}
                                >
                                    Current medical submission statistics
                                </p>
                            </div>

                            <TrendingUp
                                size={19}
                                style={{ color: 'var(--component-text-muted)' }}
                            />

                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                            {statCards.map((card) => {
                                const Icon = card.icon;

                                return (

                                    <div
                                        key={card.title}
                                        className="stat-card"
                                        style={{
                                            borderLeft: `3px solid ${card.color}`
                                        }}
                                    >

                                        <div className="flex items-start justify-between gap-3">

                                            <div className="min-w-0">

                                                <p
                                                    className="text-xs font-semibold"
                                                    style={{
                                                        color: 'var(--component-text-secondary)'
                                                    }}
                                                >
                                                    {card.title}
                                                </p>

                                                <p
                                                    className="text-2xl font-bold mt-2"
                                                    style={{
                                                        color: 'var(--component-text)'
                                                    }}
                                                >
                                                    {loading ? '—' : card.value}
                                                </p>

                                                <p
                                                    className="text-xs mt-1"
                                                    style={{
                                                        color: 'var(--component-text-muted)'
                                                    }}
                                                >
                                                    {card.description}
                                                </p>

                                            </div>

                                            <div
                                                className="p-2.5 rounded-xl shrink-0"
                                                style={{
                                                    background: card.background,
                                                    color: card.color
                                                }}
                                            >
                                                <Icon size={20} />
                                            </div>

                                        </div>

                                    </div>

                                );
                            })}

                        </div>

                    </section>

                    {/* WORKLOAD AND PENDING REVIEWS */}

                    <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                        {/* WORKLOAD */}

                        <div className="panel lg:col-span-2">

                            <div className="panel-header">

                                <div>
                                    <h2 className="panel-title">
                                        Review Workload
                                    </h2>

                                    <p className="panel-description">
                                        Distribution of medical submission statuses
                                    </p>
                                </div>

                                <Activity
                                    size={19}
                                    className="panel-icon"
                                />

                            </div>

                            <div className="p-5 space-y-5">

                                {workloadItems.map((item) => {

                                    const percentage = stats.total > 0
                                        ? Math.round(
                                            (item.value / stats.total) * 100
                                        )
                                        : 0;

                                    return (

                                        <div key={item.label}>

                                            <div className="flex items-center justify-between mb-2">

                                                <span
                                                    className="text-sm font-medium"
                                                    style={{
                                                        color: 'var(--component-text-secondary)'
                                                    }}
                                                >
                                                    {item.label}
                                                </span>

                                                <span
                                                    className="text-sm font-semibold"
                                                    style={{
                                                        color: 'var(--component-text)'
                                                    }}
                                                >
                                                    {loading
                                                        ? '—'
                                                        : `${item.value} (${percentage}%)`
                                                    }
                                                </span>

                                            </div>

                                            <div
                                                className="h-2 rounded-full overflow-hidden"
                                                style={{
                                                    background: 'var(--component-subtle-bg)'
                                                }}
                                            >

                                                <div
                                                    className="h-full rounded-full transition-all duration-500"
                                                    style={{
                                                        width: `${loading ? 0 : percentage}%`,
                                                        background: item.color
                                                    }}
                                                />

                                            </div>

                                        </div>

                                    );

                                })}

                            </div>

                        </div>

                        {/* PENDING REVIEW SUMMARY */}

                        <div className="panel flex flex-col">

                            <div className="panel-header">

                                <div>
                                    <h2 className="panel-title">
                                        Outstanding Reviews
                                    </h2>

                                    <p className="panel-description">
                                        Submissions awaiting a decision
                                    </p>
                                </div>

                                <Clock
                                    size={19}
                                    style={{ color: '#d97706' }}
                                />

                            </div>

                            <div className="p-5 flex-1 flex flex-col justify-between gap-5">

                                <div>

                                    <p
                                        className="text-4xl font-bold"
                                        style={{ color: 'var(--component-text)' }}
                                    >
                                        {loading ? '—' : stats.pending}
                                    </p>

                                    <p
                                        className="text-xs mt-2"
                                        style={{ color: 'var(--component-text-muted)' }}
                                    >
                                        Medical submissions currently waiting for verification.
                                    </p>

                                </div>

                                <a
                                    href="/medical-officer/medical-reviews"
                                    className="app-button app-button-secondary w-full justify-center"
                                >
                                    Review Submissions
                                    <ArrowRight size={15} />
                                </a>

                            </div>

                        </div>

                    </section>

                    {/* RECENT SUBMISSIONS */}

                    <section className="panel">

                        <div className="panel-header">

                            <div>
                                <h2 className="panel-title">
                                    Recent Medical Submissions
                                </h2>

                                <p className="panel-description">
                                    Latest student medical records received by the system
                                </p>
                            </div>

                            <div className="flex items-center gap-2">

                                <span className="panel-count">
                                    {recentSubmissions.length} Records
                                </span>

                            </div>

                        </div>

                        {loading ? (

                            <div className="loading-state">
                                <div className="loading-spinner" />
                                <p>Loading recent submissions...</p>
                            </div>

                        ) : recentSubmissions.length === 0 ? (

                            <div className="empty-state">

                                <FileText
                                    size={40}
                                    className="panel-icon"
                                />

                                <p className="empty-state-title">
                                    No medical submissions yet
                                </p>

                                <p className="empty-state-description">
                                    New student submissions will appear here.
                                </p>

                            </div>

                        ) : (

                            <div className="table-wrapper">

                                <table className="data-table">

                                    <thead>
                                        <tr>
                                            <th>Student</th>
                                            <th>Department</th>
                                            <th>Medical Period</th>
                                            <th>Submitted</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {recentSubmissions.map((submission) => (

                                            <tr key={submission.submission_id}>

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

                                                        </div>

                                                    </div>
                                                </td>

                                                <td>
                                                    <span className="role-label">
                                                        {submission.department || 'Not specified'}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="flex flex-col gap-1">

                                                        <span className="role-label">
                                                            {formatDate(submission.date_from)}
                                                        </span>

                                                        <span className="user-email">
                                                            to {formatDate(submission.date_to)}
                                                        </span>

                                                    </div>
                                                </td>

                                                <td>
                                                    <span className="inline-flex items-center gap-1.5 role-label">
                                                        <CalendarDays size={13} />
                                                        {formatDate(submission.submitted_at)}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className={`${getStatusStyle(submission.status)} capitalize`}>
                                                        {submission.status}
                                                    </span>
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                        {!loading && (

                            <div className="panel-footer">

                                <p className="table-result-count">
                                    Showing {recentSubmissions.length} of {submissions.length} submissions
                                </p>

                                <a
                                    href="/medical-officer/medical-reviews"
                                    className="text-action"
                                >
                                    View all reviews
                                    <ArrowRight size={14} />
                                </a>

                            </div>

                        )}

                    </section>

                    {/* FOOTER */}

                    <div
                        className="flex flex-col sm:flex-row items-center justify-between gap-2 py-2 text-xs"
                        style={{
                            color: 'var(--component-text-muted)'
                        }}
                    >
                        <p>
                            Medical Officer Portal · Faculty of Technology
                        </p>

                        <p>
                            Student Medical Verification System
                        </p>

                    </div>

                </main>

            </div>

        </div>
    );
};

export default MoDashboard;
