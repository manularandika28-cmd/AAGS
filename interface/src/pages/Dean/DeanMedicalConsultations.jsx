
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

    // =========================================================
    // FETCH MEDICAL CONSULTATIONS
    // =========================================================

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

            // TOKEN EXPIRED

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                if (retry) {

                    const newToken =
                        await refreshAccessToken();

                    if (newToken) {
                        return fetchConsultations(
                            false,
                            newToken
                        );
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
                    'Failed to load medical consultations'
                );
            }

            const records = Array.isArray(data)
                ? data
                : [];

            setConsultations(records);

            // Preserve previously entered notes when available.
            setNotesDrafts(previous => {

                const updated = { ...previous };

                records.forEach(item => {

                    if (
                        updated[item.submission_id] === undefined
                    ) {
                        updated[item.submission_id] =
                            item.dean_consultation_notes || '';
                    }

                });

                return updated;
            });

        } catch (err) {

            console.error(
                'Dean medical consultations error:',
                err
            );

            setError(
                err.message ||
                'Failed to load medical consultations'
            );

        } finally {
            setLoading(false);
        }
    };

    // =========================================================
    // LOAD DATA
    // =========================================================

    useEffect(() => {

        if (accessToken) {
            fetchConsultations();
        }

    }, [accessToken]);

    // =========================================================
    // SUBMIT CONSULTATION NOTES
    // =========================================================

    const submitConsultation = async (submissionId) => {

        const notes =
            notesDrafts[submissionId] || '';

        if (!notes.trim()) {

            setError(
                'Please enter consultation notes before submitting.'
            );

            setSuccess('');
            return;
        }

        const confirmed = window.confirm(
            'Submit these medical consultation notes to the Medical Officer?'
        );

        if (!confirmed) {
            return;
        }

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

            // TOKEN EXPIRED

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                const newToken =
                    await refreshAccessToken();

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
                    data.error ||
                    'Failed to submit consultation notes'
                );
            }

            setSuccess(
                `Consultation notes for submission #${submissionId} submitted successfully.`
            );

            await fetchConsultations();

        } catch (err) {

            console.error(
                'Dean consultation submission error:',
                err
            );

            setError(
                err.message ||
                'Failed to submit consultation notes'
            );

        } finally {

            setProcessingId(null);
        }
    };

    // =========================================================
    // SEARCH AND FILTER
    // =========================================================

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
                String(value || '')
                    .toLowerCase()
                    .includes(searchText)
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

    // =========================================================
    // STATISTICS
    // =========================================================

    const pendingCount = consultations.filter(
        item => !item.dean_consulted_at
    ).length;

    const completedCount = consultations.filter(
        item => Boolean(item.dean_consulted_at)
    ).length;

    // =========================================================
    // FORMAT DATE
    // =========================================================

    const formatDate = (date) => {

        if (!date) {
            return '-';
        }

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) {
            return '-';
        }

        return parsed.toLocaleDateString(
            'en-GB',
            {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }
        );
    };

    // =========================================================
    // FORMAT DATE AND TIME
    // =========================================================

    const formatDateTime = (date) => {

        if (!date) {
            return '-';
        }

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) {
            return '-';
        }

        return parsed.toLocaleString(
            'en-GB',
            {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }
        );
    };

    // =========================================================
    // PAGE
    // =========================================================

    return (

        <div className="flex min-h-screen">

            <Sidenavbar
                activeItem="medical-consultations"
                role="Dean"
            />

            <div className="flex-1 flex flex-col">

                <Topnavbar
                    title="Dean Medical Consultations - AAGS"
                    searchPlaceholder="Search consultations..."
                    userName="Prof. N. Perera"
                    userRole="Dean, FOT"
                />

                <main className="flex-1 p-8">

                    {/* =========================================
                        HEADER
                    ========================================= */}

                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">

                        <div>

                            <h1 className="text-2xl font-bold text-white">
                                Medical Consultations
                            </h1>

                            <p className="text-sm text-white/70 mt-1">
                                Review medical submissions referred
                                by the Medical Officer and provide
                                consultation advice.
                            </p>

                        </div>

                        <button
                            type="button"
                            onClick={() => fetchConsultations()}
                            disabled={loading}
                            className="flex items-center justify-center gap-2 bg-[#071B38] hover:bg-[#0a2549] disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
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

                    <hr className="border-slate-200 mb-6" />

                    {/* =========================================
                        POLICY
                    ========================================= */}

                    <div className="mb-6 rounded-xl border border-blue-300/30 bg-blue-500/10 p-4">

                        <div className="flex items-start gap-3">

                            <AlertCircle
                                size={19}
                                className="text-blue-300 mt-0.5 shrink-0"
                            />

                            <div>

                                <p className="text-sm font-semibold text-white">
                                    Medical Consultation Policy
                                </p>

                                <p className="text-xs text-white/70 mt-1 leading-relaxed">
                                    The Dean provides consultation
                                    advice on cases referred by the
                                    Medical Officer. The Medical Officer
                                    retains responsibility for the
                                    final approval or rejection of
                                    every medical submission.
                                </p>

                            </div>

                        </div>

                    </div>

                    {/* =========================================
                        STATISTICS
                    ========================================= */}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">

                        <div className="rounded-xl border border-white/20 bg-white/10 p-5">

                            <div className="flex items-center justify-between">

                                <p className="text-sm text-white/70">
                                    Total Referrals
                                </p>

                                <ClipboardList
                                    size={19}
                                    className="text-blue-300"
                                />

                            </div>

                            <p className="text-3xl font-bold text-white mt-3">
                                {loading ? '...' : consultations.length}
                            </p>

                        </div>

                        <div className="rounded-xl border border-amber-300/20 bg-white/10 p-5">

                            <div className="flex items-center justify-between">

                                <p className="text-sm text-white/70">
                                    Awaiting Consultation
                                </p>

                                <Clock
                                    size={19}
                                    className="text-amber-300"
                                />

                            </div>

                            <p className="text-3xl font-bold text-white mt-3">
                                {loading ? '...' : pendingCount}
                            </p>

                        </div>

                        <div className="rounded-xl border border-emerald-300/20 bg-white/10 p-5">

                            <div className="flex items-center justify-between">

                                <p className="text-sm text-white/70">
                                    Consultation Recorded
                                </p>

                                <CheckCircle2
                                    size={19}
                                    className="text-emerald-300"
                                />

                            </div>

                            <p className="text-3xl font-bold text-white mt-3">
                                {loading ? '...' : completedCount}
                            </p>

                        </div>

                    </div>

                    {/* =========================================
                        SEARCH AND FILTER
                    ========================================= */}

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">

                        <div className="flex flex-wrap items-center gap-2">

                            {[
                                {
                                    value: 'all',
                                    label: 'All Referrals'
                                },
                                {
                                    value: 'pending',
                                    label: 'Awaiting Consultation'
                                },
                                {
                                    value: 'completed',
                                    label: 'Consulted'
                                }
                            ].map(option => (

                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setFilter(option.value)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                                        filter === option.value
                                            ? 'bg-white text-[#071B38]'
                                            : 'bg-white/10 text-white hover:bg-white/20'
                                    }`}
                                >
                                    {option.label}
                                </button>

                            ))}

                        </div>

                        <div className="relative w-full lg:w-80">

                            <Search
                                size={17}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50"
                            />

                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search student or referral..."
                                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-white/40 text-sm outline-none focus:border-blue-300/60"
                            />

                        </div>

                    </div>

                    {/* =========================================
                        ERROR
                    ========================================= */}

                    {error && (

                        <div className="mb-5 rounded-xl border border-red-300/30 bg-red-500/10 p-4">

                            <div className="flex items-center gap-3">

                                <AlertCircle
                                    size={18}
                                    className="text-red-300 shrink-0"
                                />

                                <p className="text-sm text-red-200">
                                    {error}
                                </p>

                            </div>

                        </div>

                    )}

                    {/* =========================================
                        SUCCESS
                    ========================================= */}

                    {success && (

                        <div className="mb-5 rounded-xl border border-emerald-300/30 bg-emerald-500/10 p-4">

                            <div className="flex items-center gap-3">

                                <CheckCircle2
                                    size={18}
                                    className="text-emerald-300 shrink-0"
                                />

                                <p className="text-sm text-emerald-200">
                                    {success}
                                </p>

                            </div>

                        </div>

                    )}

                    {/* =========================================
                        LOADING
                    ========================================= */}

                    {loading && (

                        <div className="rounded-2xl bg-white/10 border border-white/20 p-12 text-center">

                            <RefreshCw
                                size={30}
                                className="animate-spin text-white mx-auto mb-3"
                            />

                            <p className="text-sm text-white/70">
                                Loading medical consultations...
                            </p>

                        </div>

                    )}

                    {/* =========================================
                        EMPTY
                    ========================================= */}

                    {!loading &&
                        filteredConsultations.length === 0 && (

                            <div className="rounded-2xl bg-white/10 border border-white/20 p-12 text-center">

                                <Stethoscope
                                    size={42}
                                    className="text-white/50 mx-auto mb-4"
                                />

                                <h2 className="text-lg font-semibold text-white">
                                    No medical referrals found
                                </h2>

                                <p className="text-sm text-white/60 mt-2">
                                    {search
                                        ? 'Try another search term.'
                                        : 'There are currently no referrals matching this filter.'
                                    }
                                </p>

                            </div>

                        )}

                    {/* =========================================
                        CONSULTATION LIST
                    ========================================= */}

                    {!loading &&
                        filteredConsultations.length > 0 && (

                            <div className="space-y-5">

                                {filteredConsultations.map(item => {

                                    const isProcessing =
                                        processingId === item.submission_id;

                                    const isConsulted =
                                        Boolean(item.dean_consulted_at);

                                    return (

                                        <div
                                            key={item.submission_id}
                                            className="rounded-2xl p-5 shadow-xl backdrop-blur-2xl border border-white/20 bg-white/10"
                                        >

                                            {/* STUDENT INFORMATION */}

                                            <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">

                                                <div className="flex items-start gap-4">

                                                    <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">

                                                        <User
                                                            size={20}
                                                            className="text-white"
                                                        />

                                                    </div>

                                                    <div>

                                                        <div className="flex flex-wrap items-center gap-2">

                                                            <h2 className="text-base font-semibold text-white">
                                                                {item.student_name || 'Unknown Student'}
                                                            </h2>

                                                            <span className="px-2 py-0.5 rounded-full bg-blue-400/15 text-blue-200 text-xs font-medium">
                                                                Student
                                                            </span>

                                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                                                isConsulted
                                                                    ? 'bg-emerald-100 text-emerald-700'
                                                                    : 'bg-amber-100 text-amber-700'
                                                            }`}>
                                                                {isConsulted
                                                                    ? 'Consultation Recorded'
                                                                    : 'Awaiting Consultation'
                                                                }
                                                            </span>

                                                        </div>

                                                        <p className="text-xs text-white/60 mt-1">
                                                            {item.student_email || 'No email available'}
                                                        </p>

                                                        <p className="text-xs text-white/50 mt-1">
                                                            Submission ID: #{item.submission_id}
                                                        </p>

                                                    </div>

                                                </div>

                                            </div>

                                            {/* STUDENT DETAILS */}

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-5 border-t border-white/15">

                                                <div>

                                                    <p className="text-xs text-white/50">
                                                        Department
                                                    </p>

                                                    <p className="text-sm text-white font-medium mt-1">
                                                        {item.department || '-'}
                                                    </p>

                                                </div>

                                                <div>

                                                    <p className="text-xs text-white/50">
                                                        Academic Level
                                                    </p>

                                                    <p className="text-sm text-white font-medium mt-1">
                                                        {item.academic_level || '-'}
                                                    </p>

                                                </div>

                                                <div>

                                                    <p className="text-xs text-white/50">
                                                        Semester
                                                    </p>

                                                    <p className="text-sm text-white font-medium mt-1">
                                                        {item.semester || '-'}
                                                    </p>

                                                </div>

                                                <div>

                                                    <p className="text-xs text-white/50">
                                                        Submitted On
                                                    </p>

                                                    <p className="text-sm text-white font-medium mt-1">
                                                        {formatDate(item.submitted_at)}
                                                    </p>

                                                </div>

                                            </div>

                                            {/* MEDICAL PERIOD */}

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">

                                                <div className="flex items-center gap-3">

                                                    <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">

                                                        <CalendarDays
                                                            size={17}
                                                            className="text-white/80"
                                                        />

                                                    </div>

                                                    <div>

                                                        <p className="text-xs text-white/50">
                                                            Medical Period
                                                        </p>

                                                        <p className="text-sm text-white font-medium mt-0.5">
                                                            {formatDate(item.date_from)}
                                                            {' – '}
                                                            {formatDate(item.date_to)}
                                                        </p>

                                                    </div>

                                                </div>

                                                <div className="flex items-center gap-3">

                                                    <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">

                                                        <Clock
                                                            size={17}
                                                            className="text-white/80"
                                                        />

                                                    </div>

                                                    <div>

                                                        <p className="text-xs text-white/50">
                                                            Referral Status
                                                        </p>

                                                        <p className="text-sm text-white font-medium mt-0.5">
                                                            Forwarded by Medical Officer
                                                        </p>

                                                    </div>

                                                </div>

                                            </div>

                                            {/* MEDICAL DESCRIPTION */}

                                            <div className="mt-5">

                                                <p className="text-xs text-white/50 mb-1">
                                                    Medical Submission Description
                                                </p>

                                                <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap">
                                                    {item.description || 'No description provided.'}
                                                </p>

                                            </div>

                                            {/* REFERRAL REASON */}

                                            <div className="mt-5 p-4 rounded-xl bg-blue-400/10 border border-blue-300/20">

                                                <div className="flex items-center gap-2 mb-2">

                                                    <MessageSquare
                                                        size={16}
                                                        className="text-blue-300"
                                                    />

                                                    <p className="text-sm font-semibold text-white">
                                                        Medical Officer's Referral Reason
                                                    </p>

                                                </div>

                                                <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">
                                                    {item.dean_referral_reason || 'No referral reason provided.'}
                                                </p>

                                            </div>

                                            {/* CERTIFICATE */}

                                            <div className="mt-5 flex flex-wrap items-center gap-3">

                                                <FileText
                                                    size={18}
                                                    className="text-white/70"
                                                />

                                                <span className="text-sm text-white/70">
                                                    Medical Certificate:
                                                </span>

                                                {item.file_path ? (

                                                    <a
                                                        href={`http://localhost:3000${item.file_path}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-sm text-blue-300 hover:text-blue-200 underline underline-offset-4"
                                                    >
                                                        View Certificate
                                                    </a>

                                                ) : (

                                                    <span className="text-sm text-white/40">
                                                        No certificate attached
                                                    </span>

                                                )}

                                            </div>

                                            {/* EXISTING CONSULTATION */}

                                            {isConsulted && (

                                                <div className="mt-5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-300/20">

                                                    <div className="flex items-center gap-2 mb-2">

                                                        <CheckCircle2
                                                            size={17}
                                                            className="text-emerald-300"
                                                        />

                                                        <p className="text-sm font-semibold text-white">
                                                            Recorded Consultation
                                                        </p>

                                                    </div>

                                                    <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">
                                                        {item.dean_consultation_notes}
                                                    </p>

                                                    <p className="text-xs text-white/50 mt-3">
                                                        Recorded on: {formatDateTime(item.dean_consulted_at)}
                                                    </p>

                                                </div>

                                            )}

                                            {/* CONSULTATION NOTES EDITOR */}

                                            <div className="mt-5 pt-5 border-t border-white/15">

                                                <label
                                                    htmlFor={`consultation-${item.submission_id}`}
                                                    className="block text-sm font-semibold text-white mb-2"
                                                >
                                                    {isConsulted
                                                        ? 'Update Consultation Notes'
                                                        : 'Consultation Notes'
                                                    }
                                                </label>

                                                <textarea
                                                    id={`consultation-${item.submission_id}`}
                                                    rows={4}
                                                    value={
                                                        notesDrafts[item.submission_id] ?? ''
                                                    }
                                                    onChange={e =>
                                                        setNotesDrafts(previous => ({
                                                            ...previous,
                                                            [item.submission_id]: e.target.value
                                                        }))
                                                    }
                                                    placeholder="Enter your consultation advice for the Medical Officer..."
                                                    disabled={isProcessing}
                                                    className="w-full rounded-xl bg-white/10 border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none focus:border-blue-300/60 resize-y disabled:opacity-50"
                                                />

                                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3">

                                                    <p className="text-xs text-white/50">
                                                        Your notes will be sent to the Medical Officer.
                                                    </p>

                                                    <button
                                                        type="button"
                                                        disabled={
                                                            isProcessing ||
                                                            !(
                                                                notesDrafts[item.submission_id] || ''
                                                            ).trim()
                                                        }
                                                        onClick={() =>
                                                            submitConsultation(
                                                                item.submission_id
                                                            )
                                                        }
                                                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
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

                </main>

            </div>

        </div>

    );
}
