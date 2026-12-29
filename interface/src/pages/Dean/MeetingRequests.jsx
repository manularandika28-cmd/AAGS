import React, { useEffect, useState } from 'react';
import {
    CalendarDays,
    Clock,
    User,
    Check,
    X,
    RefreshCw,
    MessageSquare,
    AlertCircle,
    Bell
} from 'lucide-react';

import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import { useAuth } from '../../context/AuthContext';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

const API_BASE = 'http://localhost:3000/api/dean';

export default function DeanMeetingRequests() {

    const { accessToken, refreshAccessToken } = useAuth();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('pending');
    const [notification, setNotification] = useState({
        show: false,
        message: ''
    });

    useEffect(() => {
        if (notification.show) {
            const timer = setTimeout(() => {
                setNotification((prev) => ({ ...prev, show: false }));
            }, 4000);
            return () => clearTimeout(timer);
        }
    }, [notification.show]);

    const fetchMeetingRequests = async (retry = true) => {
        setLoading(true);
        setError('');

        try {
            const response = await fetch(
                `${API_BASE}/meeting-requests?status=${filter}`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                if (retry) {
                    const newToken =
                        await refreshAccessToken();

                    if (newToken) {
                        return fetchMeetingRequests(false);
                    }
                }

                throw new Error(
                    'Your session has expired. Please log in again.'
                );
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error ||
                    'Failed to load meeting requests'
                );
            }

            setRequests(
                Array.isArray(data)
                    ? data
                    : []
            );
            setNotification({
                show: true,
                message: 'Meeting requests refreshed successfully!'
            });

        } catch (err) {

            console.error(
                'Dean meeting requests error:',
                err
            );

            setError(
                err.message ||
                'Failed to load meeting requests'
            );

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {

        if (accessToken) {
            fetchMeetingRequests();
        }

    }, [accessToken, filter]);

    const updateRequestStatus = async (
        requestId,
        status
    ) => {

        const actionText =
            status === 'accepted'
                ? 'accept'
                : 'reject';

        const confirmed = window.confirm(
            `Are you sure you want to ${actionText} this meeting request?`
        );

        if (!confirmed) {
            return;
        }

        setProcessingId(requestId);
        setError('');

        try {

            const response = await fetch(
                `${API_BASE}/meeting-requests/${requestId}/${status}`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type':
                            'application/json',

                        Authorization:
                            `Bearer ${accessToken}`,
                    },
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                const newToken =
                    await refreshAccessToken();

                if (newToken) {

                    const retryResponse =
                        await fetch(
                            `${API_BASE}/meeting-requests/${requestId}/${status}`,
                            {
                                method: 'PATCH',

                                headers: {
                                    'Content-Type':
                                        'application/json',

                                    Authorization:
                                        `Bearer ${newToken}`,
                                },
                            }
                        );

                    const retryData =
                        await retryResponse.json();

                    if (!retryResponse.ok) {

                        throw new Error(
                            retryData.error ||
                            `Failed to ${actionText} meeting request`
                        );
                    }

                    await fetchMeetingRequests(false);

                    return;
                }

                throw new Error(
                    'Your session has expired. Please log in again.'
                );
            }

            const data =
                await response.json();

            if (!response.ok) {

                throw new Error(
                    data.error ||
                    `Failed to ${actionText} meeting request`
                );
            }

            await fetchMeetingRequests(false);

        } catch (err) {

            console.error(
                `Dean meeting request ${status} error:`,
                err
            );

            setError(
                err.message ||
                `Failed to ${actionText} meeting request`
            );

        } finally {

            setProcessingId(null);
        }
    };

    const formatDate = (date) => {

        if (!date) {
            return '-';
        }

        return new Date(date).toLocaleDateString(
            'en-GB',
            {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }
        );
    };

    const formatTime = (time) => {

        if (!time) {
            return '-';
        }

        const [hours, minutes] =
            time.split(':');

        const date = new Date();

        date.setHours(
            Number(hours),
            Number(minutes),
            0,
            0
        );

        return date.toLocaleTimeString(
            'en-US',
            {
                hour: 'numeric',
                minute: '2-digit'
            }
        );
    };

    const getRequesterRole = (request) => {

        if (
            request.requester_role === 'HOD' ||
            request.role === 'HOD'
        ) {
            return 'HOD';
        }

        return 'Lecturer';
    };

    const getRequesterName = (request) => {

        return (
            request.requester_name ||
            request.name ||
            request.lecturer_name ||
            request.hod_name ||
            'Unknown User'
        );
    };

    const getStatusStyle = (status) => {

        switch (
            String(status).toLowerCase()
        ) {

            case 'accepted':
                return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';

            case 'rejected':
            case 'cancelled':
                return 'bg-red-500/10 text-red-600 dark:text-red-400';

            case 'completed':
                return 'bg-blue-500/10 text-blue-600 dark:text-blue-400';

            case 'pending':
            default:
                return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
        }
    };

    // =========================================================
    // PAGE
    // =========================================================

   return (

        <div className="flex min-h-screen relative">

            {/* Center Notification Toast */}
            {notification.show && (
                <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-[#071B38]/95 text-white backdrop-blur-xl border border-white/20 shadow-2xl px-5 py-3 rounded-2xl transition-all duration-300">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <Bell size={18} />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-white/90">Notification</p>
                        <p className="text-xs text-white/70">{notification.message}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotification((prev) => ({ ...prev, show: false }))}
                        className="ml-3 text-white/50 hover:text-white transition-colors cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            <Sidenavbar
                activeItem="meeting-requests"
                role="Dean"
            />

            <div className="app-main">

                <Topnavbar
                    title="Dean Meeting Requests - AAGS"
                    searchPlaceholder="Search requests..."
                    userName="Prof. N. Perera"
                    userRole="Dean, FOT"
                />

                <main className="page-container admin-page">

                    <div className="page-header">

                        <div className="page-header-content">

                            <h1 className="page-title">
                                Meeting Requests
                            </h1>

                            <p className="page-description">
                                Review meeting requests submitted
                                by Lecturers and Heads of Department.
                            </p>

                        </div>

                        <div className="page-header-actions">

                            <button
                                type="button"
                                onClick={() =>
                                    fetchMeetingRequests()
                                }
                                disabled={loading}
                                className="app-button app-button-secondary"
                            >
                                <RefreshCw
                                    size={16}
                                    className={
                                        loading
                                            ? 'animate-spin'
                                            : ''
                                    }
                                />
                                Refresh
                            </button>

                        </div>

                    </div>

                    <div className="app-panel p-4 mb-6">

                        <div className="flex items-start gap-3">

                            <AlertCircle
                                size={19}
                                className="text-blue-500 mt-0.5 shrink-0"
                            />

                            <div>

                                <p className="text-sm font-semibold text-[var(--component-text)]">
                                    Dean Meeting Policy
                                </p>

                                <p className="text-xs text-[var(--component-text-secondary)] mt-1 leading-relaxed">
                                    Only Lecturers and Heads of
                                    Department can submit meeting
                                    requests to the Dean. Student
                                    meeting requests are not displayed
                                    or processed on this page.
                                </p>

                            </div>

                        </div>

                    </div>

                    {error && (

                        <div className="feedback-error mb-5">

                            <div className="flex items-center gap-3">

                                <AlertCircle
                                    size={18}
                                    className="shrink-0"
                                />

                                <p className="text-sm">
                                    {error}
                                </p>

                            </div>

                        </div>

                    )}

                    <div className="stat-card">

                        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--component-border)]">

                            <div className="flex items-center gap-2">

                                <button
                                    type="button"
                                    onClick={() =>
                                        setFilter('pending')
                                    }
                                    className={`app-button ${
                                        filter === 'pending'
                                            ? 'app-button-primary'
                                            : 'app-button-secondary'
                                    }`}
                                >
                                    Pending
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setFilter('all')
                                    }
                                    className={`app-button ${
                                        filter === 'all'
                                            ? 'app-button-primary'
                                            : 'app-button-secondary'
                                    }`}
                                >
                                    All Requests
                                </button>

                            </div>

                            <div className="text-sm text-[var(--component-text-secondary)]">

                                {requests.length}{' '}

                                {requests.length === 1
                                    ? 'request'
                                    : 'requests'}

                            </div>

                        </div>

                        {loading && (

                            <div className="p-12 text-center">

                                <RefreshCw
                                    size={30}
                                    className="animate-spin text-[var(--component-text-secondary)] mx-auto mb-3"
                                />

                                <p className="text-sm text-[var(--component-text-secondary)]">
                                    Loading meeting requests...
                                </p>

                            </div>

                        )}

                        {!loading &&
                            requests.length === 0 && (

                                <div className="p-12 text-center">

                                    <div className="panel-icon mx-auto mb-4">
                                        <CalendarDays size={32} />
                                    </div>

                                    <h2 className="text-lg font-semibold text-[var(--component-text)]">
                                        No meeting requests
                                    </h2>

                                    <p className="text-sm text-[var(--component-text-muted)] mt-2">
                                        There are currently no meeting
                                        requests matching this filter.
                                    </p>

                                </div>

                            )}

                        {!loading &&
                            requests.length > 0 && (

                                <div className="space-y-4 mt-5">

                                    {requests.map((request) => {

                                        const requesterRole =
                                            getRequesterRole(
                                                request
                                            );

                                        const requesterName =
                                            getRequesterName(
                                                request
                                            );

                                        const status =
                                            String(
                                                request.status ||
                                                'pending'
                                            ).toLowerCase();

                                        const isPending =
                                            status === 'pending';

                                        return (

                                            <div
                                                key={
                                                    request.request_id
                                                }
                                                className="app-panel p-5"
                                            >

                                                <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-5">

                                                    <div className="flex items-start gap-4">

                                                        <div className="panel-icon w-11 h-11 flex items-center justify-center shrink-0">
                                                            <User size={19} />
                                                        </div>

                                                        <div>

                                                            <div className="flex flex-wrap items-center gap-2">

                                                                <h2 className="text-base font-semibold text-[var(--component-text)]">
                                                                    {
                                                                        requesterName
                                                                    }
                                                                </h2>

                                                                <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-medium">
                                                                    {
                                                                        requesterRole
                                                                    }
                                                                </span>

                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusStyle(status)}`}
                                                                >
                                                                    {status
                                                                        .charAt(
                                                                            0
                                                                        )
                                                                        .toUpperCase() +
                                                                        status.slice(
                                                                            1
                                                                        )}
                                                                </span>

                                                            </div>

                                                            {requesterRole ===
                                                                'Lecturer' &&
                                                                request.lecturer_email && (

                                                                    <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                                                        {
                                                                            request.lecturer_email
                                                                        }
                                                                    </p>

                                                                )}

                                                            {requesterRole ===
                                                                'HOD' &&
                                                                request.hod_email && (

                                                                    <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                                                        {
                                                                            request.hod_email
                                                                        }
                                                                    </p>

                                                                )}

                                                        </div>

                                                    </div>

                                                    {isPending && (

                                                        <div className="flex items-center gap-2">

                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    processingId ===
                                                                    request.request_id
                                                                }
                                                                onClick={() =>
                                                                    updateRequestStatus(
                                                                        request.request_id,
                                                                        'accepted'
                                                                    )
                                                                }
                                                                className="app-button app-button-primary"
                                                            >
                                                                <Check size={16} />
                                                                Approve
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    processingId ===
                                                                    request.request_id
                                                                }
                                                                onClick={() =>
                                                                    updateRequestStatus(
                                                                        request.request_id,
                                                                        'rejected'
                                                                    )
                                                                }
                                                                className="app-button app-button-secondary"
                                                            >
                                                                <X size={16} />
                                                                Reject
                                                            </button>

                                                        </div>

                                                    )}

                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 pt-5 border-t border-[var(--component-border)]">

                                                    <div className="flex items-center gap-3">

                                                        <div className="panel-icon">
                                                            <CalendarDays size={17} />
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-[var(--component-text-muted)]">
                                                                Preferred Date
                                                            </p>

                                                            <p className="text-sm text-[var(--component-text)] font-medium mt-0.5">
                                                                {
                                                                    formatDate(
                                                                        request.preferred_date
                                                                    )
                                                                }
                                                            </p>
                                                        </div>

                                                    </div>

                                                    <div className="flex items-center gap-3">

                                                        <div className="panel-icon">
                                                            <Clock size={17} />
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-[var(--component-text-muted)]">
                                                                Preferred Time
                                                            </p>

                                                            <p className="text-sm text-[var(--component-text)] font-medium mt-0.5">
                                                                {
                                                                    formatTime(
                                                                        request.preferred_time
                                                                    )
                                                                }
                                                            </p>
                                                        </div>

                                                    </div>

                                                    <div className="flex items-center gap-3">

                                                        <div className="panel-icon">
                                                            <MessageSquare size={17} />
                                                        </div>

                                                        <div>
                                                            <p className="text-xs text-[var(--component-text-muted)]">
                                                                Request ID
                                                            </p>

                                                            <p className="text-sm text-[var(--component-text)] font-medium mt-0.5">
                                                                #
                                                                {
                                                                    request.request_id
                                                                }
                                                            </p>
                                                        </div>

                                                    </div>

                                                </div>

                                                <div className="mt-5">

                                                    <p className="text-xs text-[var(--component-text-muted)] mb-1">
                                                        Purpose
                                                    </p>

                                                    <p className="text-sm text-[var(--component-text)] leading-relaxed">
                                                        {
                                                            request.purpose ||
                                                            'No purpose provided.'
                                                        }
                                                    </p>

                                                </div>

                                                {request.response && (

                                                    <div className="mt-4 p-3 rounded-lg bg-[var(--component-bg)] border border-[var(--component-border)]">

                                                        <p className="text-xs text-[var(--component-text-muted)] mb-1">
                                                            Response
                                                        </p>

                                                        <p className="text-sm text-[var(--component-text-secondary)]">
                                                            {
                                                                request.response
                                                            }
                                                        </p>

                                                    </div>

                                                )}

                                            </div>

                                        );

                                    })}

                                </div>

                            )}

                    </div>

                </main>

            </div>

        </div>

    );
}