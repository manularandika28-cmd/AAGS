import React, { useEffect, useMemo, useState } from 'react';

import {
    Stethoscope,
    User,
    CalendarDays,
    Clock,
    FileText,
    RefreshCw,
    Search,
    AlertCircle,
    MessageSquare,
    Send,
    CheckCircle2,
    ClipboardList
} from 'lucide-react';

import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import { useAuth } from '../../context/AuthContext';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

const API_BASE = 'http://localhost:3000/api/dean';

export default function DeanMedicalConsultations() {

    const { accessToken, refreshAccessToken } = useAuth();

    const [consultations, setConsultations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [notesDrafts, setNotesDrafts] = useState({});

    const fetchConsultations = async (
        retry = true,
        token = accessToken
    ) => {

        setLoading(true);
        setError('');
        setSuccess('');

        try {

            const response = await fetch(
                `${API_BASE}/medical-consultations`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                if (retry) {

                    const newToken = await refreshAccessToken();

                    if (newToken) {
                        return fetchConsultations(false, newToken);
                    }
                }

                throw new Error(
                    'Your session has expired. Please log in again.'
                );
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'Failed to load medical consultations'
                );
            }

            const records = Array.isArray(data) ? data : [];

            setConsultations(records);

            setNotesDrafts(previous => {

                const updated = { ...previous };

                records.forEach(item => {

                    if (updated[item.submission_id] === undefined) {
                        updated[item.submission_id] =
                            item.dean_consultation_notes || '';
                    }

                });

                return updated;
            });

        } catch (err) {

            console.error('Dean medical consultations error:', err);

            setError(
                err.message || 'Failed to load medical consultations'
            );

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {

        if (accessToken) {
            fetchConsultations();
        }

    }, [accessToken]);

    const submitConsultation = async (submissionId) => {

        const notes = notesDrafts[submissionId] || '';

        if (!notes.trim()) {
            setError('Please enter consultation notes before submitting.');
            setSuccess('');
            return;
        }

        const confirmed = window.confirm(
            'Submit these medical consultation notes to the Medical Officer?'
        );

        if (!confirmed) return;

        setProcessingId(submissionId);
        setError('');
        setSuccess('');

        try {

            const sendRequest = async (token) => {

                return fetch(
                    `${API_BASE}/medical-consultations/${submissionId}`,
                    {
                        method: 'PATCH',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            notes: notes.trim()
                        })
                    }
                );
            };

            let response = await sendRequest(accessToken);

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                const newToken = await refreshAccessToken();

                if (!newToken) {
                    throw new Error(
                        'Your session has expired. Please log in again.'
                    );
                }

                response = await sendRequest(newToken);
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'Failed to submit consultation notes'
                );
            }

            setSuccess(
                `Consultation notes for submission #${submissionId} submitted successfully.`
            );

            await fetchConsultations();

        } catch (err) {

            console.error('Dean consultation submission error:', err);

            setError(
                err.message || 'Failed to submit consultation notes'
            );

        } finally {
            setProcessingId(null);
        }
    };

    const filteredConsultations = useMemo(() => {

        return consultations.filter(item => {

            const searchText = search.toLowerCase();

            const matchesSearch = [
                item.student_name,
                item.student_id,
                item.student_email,
                item.department,
                item.dean_referral_reason
            ].some(value =>
                String(value || '').toLowerCase().includes(searchText)
            );

            const matchesFilter =
                filter === 'all' ||
                (
                    filter === 'pending' &&
                    !item.dean_consulted_at
                ) ||
                (
                    filter === 'completed' &&
                    Boolean(item.dean_consulted_at)
                );

            return matchesSearch && matchesFilter;

        });

    }, [consultations, search, filter]);

    const pendingCount = consultations.filter(
        item => !item.dean_consulted_at
    ).length;

    const completedCount = consultations.filter(
        item => Boolean(item.dean_consulted_at)
    ).length;

    const STAT_CARDS = [
        {
            id: 'total',
            label: 'Total Referrals',
            value: loading ? '...' : consultations.length.toLocaleString(),
            icon: ClipboardList,
            description: 'Medical cases referred by the Medical Officer'
        },
        {
            id: 'pending',
            label: 'Awaiting Consultation',
            value: loading ? '...' : pendingCount.toLocaleString(),
            icon: Clock,
            description: 'Cases awaiting Dean consultation',
            highlight: pendingCount > 0
        },
        {
            id: 'completed',
            label: 'Consultation Recorded',
            value: loading ? '...' : completedCount.toLocaleString(),
            icon: CheckCircle2,
            description: 'Consultation advice recorded'
        }
    ];

    const formatDate = (date) => {

        if (!date) return '-';

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return '-';

        return parsed.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    const formatDateTime = (date) => {

        if (!date) return '-';

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return '-';

        return parsed.toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (

        <div className="app-layout">

            <Sidenavbar
                activeItem="medical-consultations"
                role="Dean"
            />

            <div className="app-main">

                <Topnavbar
                    title="Dean Medical Consultations - AAGS"
                    searchPlaceholder="Search consultations..."
                    userName="Prof. N. Perera"
                    userRole="Dean, FOT"
                />

                <main className="page-container admin-page">

                    <div className="page-header">

                        <div className="page-header-content">

                            <h1 className="page-title">
                                Medical Consultations
                            </h1>

                            <p className="page-description">
                                Review medical submissions referred by the
                                Medical Officer and provide consultation advice.
                            </p>

                        </div>

                        <div className="page-header-actions">

                            <button
                                type="button"
                                onClick={() => fetchConsultations()}
                                disabled={loading}
                                className="app-button app-button-secondary"
                            >
                                <RefreshCw
                                    size={16}
                                    className={loading ? 'animate-spin' : ''}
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
                                    Medical Consultation Policy
                                </p>

                                <p className="text-xs text-[var(--component-text-secondary)] mt-1 leading-relaxed">
                                    The Dean provides consultation advice on
                                    cases referred by the Medical Officer.
                                    The Medical Officer retains responsibility
                                    for the final approval or rejection of
                                    every medical submission.
                                </p>

                            </div>

                        </div>

                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-6">

                        {STAT_CARDS.map(stat => {

                            const Icon = stat.icon;

                            return (

                                <div
                                    key={stat.id}
                                    className={`stat-card ${
                                        stat.highlight ? 'stat-card-highlight' : ''
                                    }`}
                                >

                                    <div className="flex items-center justify-between gap-3">

                                        <p className="text-sm font-medium text-[var(--component-text-secondary)]">
                                            {stat.label}
                                        </p>

                                        <div className="panel-icon">
                                            <Icon size={19} />
                                        </div>

                                    </div>

                                    <div className="mt-4">

                                        <h2 className="text-3xl font-bold text-[var(--component-text)]">
                                            {stat.value}
                                        </h2>

                                    </div>

                                    <p className="text-xs font-medium text-[var(--component-text-muted)] mt-3">
                                        {stat.description}
                                    </p>

                                </div>

                            );

                        })}

                    </div>

                    {error && (

                        <div className="feedback-error mb-5">

                            <div className="flex items-center gap-3">

                                <AlertCircle size={18} className="shrink-0" />

                                <p className="text-sm">
                                    {error}
                                </p>

                            </div>

                        </div>

                    )}

                    {success && (

                        <div className="feedback-success mb-5">

                            <div className="flex items-center gap-3">

                                <CheckCircle2 size={18} className="shrink-0" />

                                <p className="text-sm">
                                    {success}
                                </p>

                            </div>

                        </div>

                    )}

                    <div className="stat-card">

                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--component-border)]">

                            <div className="flex flex-wrap items-center gap-2">

                                {[
                                    { value: 'all', label: 'All Referrals' },
                                    { value: 'pending', label: 'Awaiting Consultation' },
                                    { value: 'completed', label: 'Consulted' }
                                ].map(option => (

                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setFilter(option.value)}
                                        className={`app-button ${
                                            filter === option.value
                                                ? 'app-button-primary'
                                                : 'app-button-secondary'
                                        }`}
                                    >
                                        {option.label}
                                    </button>

                                ))}

                            </div>

                            <div className="relative w-full lg:w-80">

                                <Search
                                    size={17}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--component-text-muted)]"
                                />

                                <input
                                    type="text"
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                    placeholder="Search student or referral..."
                                    className="app-input w-full pl-10"
                                />

                            </div>

                        </div>

                        {loading && (

                            <div className="p-12 text-center">

                                <RefreshCw
                                    size={30}
                                    className="animate-spin text-[var(--component-text-secondary)] mx-auto mb-3"
                                />

                                <p className="text-sm text-[var(--component-text-secondary)]">
                                    Loading medical consultations...
                                </p>

                            </div>

                        )}

                        {!loading && filteredConsultations.length === 0 && (

                            <div className="p-10 text-center">

                                <div className="panel-icon mx-auto mb-4">
                                    <Stethoscope size={32} />
                                </div>

                                <h2 className="text-lg font-semibold text-[var(--component-text)]">
                                    No medical referrals found
                                </h2>

                                <p className="text-sm text-[var(--component-text-muted)] mt-2">
                                    {search
                                        ? 'Try another search term.'
                                        : 'There are currently no referrals matching this filter.'
                                    }
                                </p>

                            </div>

                        )}

                        {!loading && filteredConsultations.length > 0 && (

                            <div className="space-y-5 mt-5">

                                {filteredConsultations.map(item => {

                                    const isProcessing =
                                        processingId === item.submission_id;

                                    const isConsulted =
                                        Boolean(item.dean_consulted_at);

                                    return (

                                        <div
                                            key={item.submission_id}
                                            className="app-panel p-5"
                                        >

                                            <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">

                                                <div className="flex items-start gap-4">

                                                    <div className="panel-icon w-11 h-11 flex items-center justify-center shrink-0">
                                                        <User size={20} />
                                                    </div>

                                                    <div>

                                                        <div className="flex flex-wrap items-center gap-2">

                                                            <h2 className="text-base font-semibold text-[var(--component-text)]">
                                                                {item.student_name || 'Unknown Student'}
                                                            </h2>

                                                            <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-medium">
                                                                Student
                                                            </span>

                                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                                                isConsulted
                                                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                                            }`}>
                                                                {isConsulted
                                                                    ? 'Consultation Recorded'
                                                                    : 'Awaiting Consultation'
                                                                }
                                                            </span>

                                                        </div>

                                                        <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                                            {item.student_email || 'No email available'}
                                                        </p>

                                                        <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                                            Submission ID: #{item.submission_id}
                                                        </p>

                                                    </div>

                                                </div>

                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-5 border-t border-[var(--component-border)]">

                                                <div>
                                                    <p className="text-xs text-[var(--component-text-muted)]">
                                                        Department
                                                    </p>

                                                    <p className="text-sm text-[var(--component-text)] font-medium mt-1">
                                                        {item.department || '-'}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-[var(--component-text-muted)]">
                                                        Academic Level
                                                    </p>

                                                    <p className="text-sm text-[var(--component-text)] font-medium mt-1">
                                                        {item.academic_level || '-'}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-[var(--component-text-muted)]">
                                                        Semester
                                                    </p>

                                                    <p className="text-sm text-[var(--component-text)] font-medium mt-1">
                                                        {item.semester || '-'}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-[var(--component-text-muted)]">
                                                        Submitted On
                                                    </p>

                                                    <p className="text-sm text-[var(--component-text)] font-medium mt-1">
                                                        {formatDate(item.submitted_at)}
                                                    </p>
                                                </div>

                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">

                                                <div className="flex items-center gap-3">

                                                    <div className="panel-icon">
                                                        <CalendarDays size={17} />
                                                    </div>

                                                    <div>
                                                        <p className="text-xs text-[var(--component-text-muted)]">
                                                            Medical Period
                                                        </p>

                                                        <p className="text-sm text-[var(--component-text)] font-medium mt-0.5">
                                                            {formatDate(item.date_from)}
                                                            {' – '}
                                                            {formatDate(item.date_to)}
                                                        </p>
                                                    </div>

                                                </div>

                                                <div className="flex items-center gap-3">

                                                    <div className="panel-icon">
                                                        <Clock size={17} />
                                                    </div>

                                                    <div>
                                                        <p className="text-xs text-[var(--component-text-muted)]">
                                                            Referral Status
                                                        </p>

                                                        <p className="text-sm text-[var(--component-text)] font-medium mt-0.5">
                                                            Forwarded by Medical Officer
                                                        </p>
                                                    </div>

                                                </div>

                                            </div>

                                            <div className="mt-5">

                                                <p className="text-xs font-medium text-[var(--component-text-muted)] mb-1">
                                                    Medical Submission Description
                                                </p>

                                                <p className="text-sm text-[var(--component-text)] leading-relaxed whitespace-pre-wrap">
                                                    {item.description || 'No description provided.'}
                                                </p>

                                            </div>

                                            <div className="mt-5 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

                                                <div className="flex items-center gap-2 mb-2">

                                                    <MessageSquare
                                                        size={16}
                                                        className="text-blue-500"
                                                    />

                                                    <p className="text-sm font-semibold text-[var(--component-text)]">
                                                        Medical Officer's Referral Reason
                                                    </p>

                                                </div>

                                                <p className="text-sm text-[var(--component-text-secondary)] leading-relaxed whitespace-pre-wrap">
                                                    {item.dean_referral_reason || 'No referral reason provided.'}
                                                </p>

                                            </div>

                                            <div className="mt-5 flex flex-wrap items-center gap-3">

                                                <FileText
                                                    size={18}
                                                    className="text-[var(--component-text-muted)]"
                                                />

                                                <span className="text-sm text-[var(--component-text-secondary)]">
                                                    Medical Certificate:
                                                </span>

                                                {item.file_path ? (

                                                    <a
                                                        href={`http://localhost:3000${item.file_path}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-sm text-blue-500 hover:text-blue-600 underline underline-offset-4"
                                                    >
                                                        View Certificate
                                                    </a>

                                                ) : (

                                                    <span className="text-sm text-[var(--component-text-muted)]">
                                                        No certificate attached
                                                    </span>

                                                )}

                                            </div>

                                            {isConsulted && (

                                                <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

                                                    <div className="flex items-center gap-2 mb-2">

                                                        <CheckCircle2
                                                            size={17}
                                                            className="text-emerald-500"
                                                        />

                                                        <p className="text-sm font-semibold text-[var(--component-text)]">
                                                            Recorded Consultation
                                                        </p>

                                                    </div>

                                                    <p className="text-sm text-[var(--component-text-secondary)] leading-relaxed whitespace-pre-wrap">
                                                        {item.dean_consultation_notes}
                                                    </p>

                                                    <p className="text-xs text-[var(--component-text-muted)] mt-3">
                                                        Recorded on: {formatDateTime(item.dean_consulted_at)}
                                                    </p>

                                                </div>

                                            )}

                                            <div className="mt-5 pt-5 border-t border-[var(--component-border)]">

                                                <label
                                                    htmlFor={`consultation-${item.submission_id}`}
                                                    className="block text-sm font-semibold text-[var(--component-text)] mb-2"
                                                >
                                                    {isConsulted
                                                        ? 'Update Consultation Notes'
                                                        : 'Consultation Notes'
                                                    }
                                                </label>

                                                <textarea
                                                    id={`consultation-${item.submission_id}`}
                                                    rows={4}
                                                    value={notesDrafts[item.submission_id] ?? ''}
                                                    onChange={e =>
                                                        setNotesDrafts(previous => ({
                                                            ...previous,
                                                            [item.submission_id]: e.target.value
                                                        }))
                                                    }
                                                    placeholder="Enter your consultation advice for the Medical Officer..."
                                                    disabled={isProcessing}
                                                    className="app-input w-full resize-y"
                                                />

                                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3">

                                                    <p className="text-xs text-[var(--component-text-muted)]">
                                                        Your notes will be sent to the Medical Officer.
                                                    </p>

                                                    <button
                                                        type="button"
                                                        disabled={
                                                            isProcessing ||
                                                            !(notesDrafts[item.submission_id] || '').trim()
                                                        }
                                                        onClick={() =>
                                                            submitConsultation(item.submission_id)
                                                        }
                                                        className="app-button app-button-primary"
                                                    >

                                                        {isProcessing ? (
                                                            <RefreshCw
                                                                size={16}
                                                                className="animate-spin"
                                                            />
                                                        ) : (
                                                            <Send size={16} />
                                                        )}

                                                        {isProcessing
                                                            ? 'Submitting...'
                                                            : isConsulted
                                                                ? 'Update Notes'
                                                                : 'Submit Consultation'
                                                        }

                                                    </button>

                                                </div>

                                            </div>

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