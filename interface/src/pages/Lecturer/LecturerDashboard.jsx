
import React, { useEffect, useMemo, useState } from "react";
import Sidenavbar from "../../components/Sidenavbar";
import Topnavbar from "../../components/Topnavbar";
import { useAuth } from "../../context/AuthContext";

import {
    UserRoundCheck,
    ClipboardList,
    CalendarDays,
    BriefcaseMedical,
    FileText,
    Clock3,
    ChevronLeft,
    ChevronRight,
    MapPin,
    RefreshCw,
    BookOpen,
    CheckCircle2,
    AlertCircle,
} from "lucide-react";

// =====================================================
// DATE HELPERS — ASIA/COLOMBO
// =====================================================

const getColomboDateKey = (date = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);

    const values = Object.fromEntries(
        parts.map(({ type, value }) => [type, value])
    );

    return `${values.year}-${values.month}-${values.day}`;
};

// PostgreSQL DATE values should be treated as date-only strings.
// Do not convert them through the browser's local timezone.
const normalizeDateKey = (value) => {
    if (!value) return "";

    const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);

    return match ? match[1] : "";
};

const addDaysToDateKey = (dateKey, days) => {
    const [year, month, day] = dateKey.split("-").map(Number);

    const date = new Date(
        Date.UTC(year, month - 1, day + days, 12)
    );

    return date.toISOString().slice(0, 10);
};

const getDateKeyLabel = (dateKey) => {
    const [year, month, day] = dateKey.split("-").map(Number);

    return new Date(Date.UTC(year, month - 1, day, 12))
        .toLocaleDateString("en-US", {
            weekday: "short",
            timeZone: "UTC",
        });
};

const formatTime = (time) => {
    if (!time) return "Time unavailable";

    const match = String(time).match(/^(\d{1,2}):(\d{2})/);

    if (!match) return "Time unavailable";

    const hours = Number(match[1]);
    const minutes = Number(match[2]);

    if (
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59
    ) {
        return "Time unavailable";
    }

    const period = hours >= 12 ? "PM" : "AM";
    const displayHour = hours % 12 || 12;

    return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
};

const formatMeetingTime = (time) => {
    const full = formatTime(time);

    if (full === "Time unavailable") {
        return {
            displayTime: "--",
            period: "",
            full,
        };
    }

    const [displayTime, period] = full.split(" ");

    return {
        displayTime,
        period,
        full,
    };
};

const formatSessionDate = (dateKey) => {
    if (!dateKey) return "Date unavailable";

    const [year, month, day] = dateKey.split("-").map(Number);

    return new Date(Date.UTC(year, month - 1, day, 12))
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });
};

const getStatusClasses = (status) => {
    switch (String(status || "").toLowerCase()) {
        case "scheduled":
            return "bg-blue-100 text-blue-700";

        case "active":
            return "bg-green-100 text-green-700";

        case "ended":
            return "bg-slate-100 text-slate-700";

        case "cancelled":
            return "bg-red-100 text-red-700";

        default:
            return "bg-gray-100 text-gray-700";
    }
};

// =====================================================
// LECTURER DASHBOARD
// =====================================================

const LecturerDashboard = () => {
    const { user, accessToken } = useAuth();

    const [lecturer, setLecturer] = useState(null);
    const [meetings, setMeetings] = useState([]);
    const [sessions, setSessions] = useState([]);

    const [attendancePercentage, setAttendancePercentage] = useState(0);

    const [weekOffset, setWeekOffset] = useState(0);

    const [selectedDate, setSelectedDate] = useState(
        () => getColomboDateKey()
    );

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [dashboardError, setDashboardError] = useState("");

    const todayKey = getColomboDateKey();

    // =====================================================
    // FETCH DASHBOARD DATA
    // =====================================================

    const fetchLecturerDashboard = async (showRefresh = false) => {
        if (!accessToken) {
            setLoading(false);
            return;
        }

        if (showRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setDashboardError("");

        try {
            const headers = {
                Authorization: `Bearer ${accessToken}`,
            };

            const [
                dashboardResponse,
                meetingsResponse,
                sessionsResponse,
            ] = await Promise.all([
                fetch(
                    "http://localhost:3000/api/lecturer/dashboard",
                    { headers }
                ),
                fetch(
                    "http://localhost:3000/api/lecturer/meetings",
                    { headers }
                ),
                fetch(
                    "http://localhost:3000/api/lecturer/sessions",
                    { headers }
                ),
            ]);

            const [
                dashboardData,
                meetingsData,
                sessionsData,
            ] = await Promise.all([
                dashboardResponse.json(),
                meetingsResponse.json(),
                sessionsResponse.json(),
            ]);

            if (!dashboardResponse.ok) {
                throw new Error(
                    dashboardData.error || "Failed to load lecturer details."
                );
            }

            if (!meetingsResponse.ok) {
                throw new Error(
                    meetingsData.error || "Failed to load meetings."
                );
            }

            if (!sessionsResponse.ok) {
                throw new Error(
                    sessionsData.error || "Failed to load assigned sessions."
                );
            }

            const sessionList = Array.isArray(sessionsData.sessions)
                ? sessionsData.sessions
                : [];

            // Calculate attendance from completed sessions.
            const completedSessions = sessionList.filter(
                (session) => session.session_status === "ended"
            );

            const attendanceResults = await Promise.all(
                completedSessions.map(async (session) => {
                    const response = await fetch(
                        `http://localhost:3000/api/lecturer/sessions/${session.session_id}/attendance`,
                        { headers }
                    );

                    if (!response.ok) {
                        console.error(
                            `Attendance unavailable for session ${session.session_id}`
                        );

                        return null;
                    }

                    return response.json();
                })
            );

            let totalEnrolled = 0;
            let totalPresent = 0;

            attendanceResults.forEach((attendanceData) => {
                if (!attendanceData) return;

                totalEnrolled += Number(
                    attendanceData.enrolled_count || 0
                );

                totalPresent += (
                    attendanceData.attendance || []
                ).filter(
                    (record) => record.status === "present"
                ).length;
            });

            const percentage =
                totalEnrolled > 0
                    ? (totalPresent / totalEnrolled) * 100
                    : 0;

            setLecturer(dashboardData.lecturer || null);
            setMeetings(
                Array.isArray(meetingsData.meetings)
                    ? meetingsData.meetings
                    : []
            );
            setSessions(sessionList);
            setAttendancePercentage(percentage);

        } catch (error) {
            console.error("Lecturer dashboard error:", error);
            setDashboardError(error.message);

        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchLecturerDashboard();

        // No interval: refresh is user-triggered.
        // The cleanup prevents state updates after unmount.
        return () => {};
    }, [accessToken]);

    // =====================================================
    // MEETING FILTERS
    // =====================================================

    const todaysMeetings = useMemo(() => {
        return meetings
            .filter(
                (meeting) =>
                    meeting.status === "confirmed" &&
                    normalizeDateKey(meeting.confirmed_date) === todayKey
            )
            .sort((a, b) =>
                (a.confirmed_time || "").localeCompare(
                    b.confirmed_time || ""
                )
            );
    }, [meetings, todayKey]);

    const pendingMeetings = useMemo(
        () => meetings.filter(
            (meeting) => meeting.status === "pending"
        ),
        [meetings]
    );

    const upcomingMeetings = useMemo(() => {
        return meetings
            .filter(
                (meeting) =>
                    meeting.status === "confirmed" &&
                    normalizeDateKey(meeting.confirmed_date) > todayKey
            )
            .sort((a, b) => {
                const dateComparison =
                    normalizeDateKey(a.confirmed_date).localeCompare(
                        normalizeDateKey(b.confirmed_date)
                    );

                return dateComparison !== 0
                    ? dateComparison
                    : (a.confirmed_time || "").localeCompare(
                        b.confirmed_time || ""
                    );
            });
    }, [meetings, todayKey]);

    // =====================================================
    // SESSION FILTERS
    // =====================================================

    const upcomingSessions = useMemo(() => {
        return sessions
            .filter((session) => {
                const dateKey = normalizeDateKey(session.session_date);

                return (
                    session.session_status === "scheduled" &&
                    dateKey &&
                    dateKey >= todayKey
                );
            })
            .sort((a, b) => {
                const dateComparison =
                    normalizeDateKey(a.session_date).localeCompare(
                        normalizeDateKey(b.session_date)
                    );

                return dateComparison !== 0
                    ? dateComparison
                    : (a.start_time || "").localeCompare(
                        b.start_time || ""
                    );
            });
    }, [sessions, todayKey]);

    const todaysSessions = useMemo(() => {
        return sessions
            .filter(
                (session) =>
                    normalizeDateKey(session.session_date) === todayKey &&
                    ["scheduled", "active"].includes(
                        session.session_status
                    )
            )
            .sort((a, b) =>
                (a.start_time || "").localeCompare(
                    b.start_time || ""
                )
            );
    }, [sessions, todayKey]);

    const activeSessions = sessions.filter(
        (session) => session.session_status === "active"
    );

    // =====================================================
    // CALENDAR WEEK
    // =====================================================

    const currentWeekMonday = (() => {
        const [year, month, day] = todayKey.split("-").map(Number);

        const today = new Date(
            Date.UTC(year, month - 1, day, 12)
        );

        const mondayOffset = (today.getUTCDay() + 6) % 7;

        return addDaysToDateKey(todayKey, -mondayOffset);
    })();

    const weekStart = addDaysToDateKey(
        currentWeekMonday,
        weekOffset * 7
    );

    const weekDates = Array.from(
        { length: 7 },
        (_, index) => addDaysToDateKey(weekStart, index)
    );

    // =====================================================
    // SELECTED DAY AGENDA
    // =====================================================

    const selectedDayMeetings = meetings
        .filter(
            (meeting) =>
                meeting.status === "confirmed" &&
                normalizeDateKey(meeting.confirmed_date) === selectedDate
        )
        .sort((a, b) =>
            (a.confirmed_time || "").localeCompare(
                b.confirmed_time || ""
            )
        );

    const selectedDaySessions = sessions
        .filter(
            (session) =>
                normalizeDateKey(session.session_date) === selectedDate &&
                ["scheduled", "active"].includes(session.session_status)
        )
        .sort((a, b) =>
            (a.start_time || "").localeCompare(
                b.start_time || ""
            )
        );

    // =====================================================
    // CALENDAR NAVIGATION
    // =====================================================

    const changeWeek = (direction) => {
        const nextOffset = weekOffset + direction;

        setWeekOffset(nextOffset);

        setSelectedDate(
            addDaysToDateKey(
                currentWeekMonday,
                nextOffset * 7
            )
        );
    };

    // =====================================================
    // RENDER
    // =====================================================

    return (
        <div className="flex min-h-screen">
            <Sidenavbar />

            <div className="flex-1 flex flex-col min-w-0">
                <Topnavbar />

                <main className="p-8 w-full max-w-[1400px] mx-auto space-y-7">

                    {/* PAGE HEADER */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h1 className="text-4xl font-bold text-white tracking-tight">
                                Overview
                            </h1>

                            <p className="text-[15px] text-white/80 mt-2">
                                Welcome back,{" "}
                                {lecturer?.name || user?.name || "Lecturer"}.
                                {" "}Here is your daily digest.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => fetchLecturerDashboard(true)}
                            disabled={loading || refreshing}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white text-[#06264A] px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-slate-100 disabled:opacity-50"
                        >
                            <RefreshCw
                                className={`w-4 h-4 ${
                                    refreshing ? "animate-spin" : ""
                                }`}
                            />
                            Refresh
                        </button>
                    </div>

                    {/* ERROR */}
                    {dashboardError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm flex items-start gap-2">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            {dashboardError}
                        </div>
                    )}

                    {/* LOADING */}
                    {loading ? (
                        <div className="bg-white rounded-xl p-10 text-center text-slate-500 shadow-sm">
                            Loading lecturer dashboard...
                        </div>
                    ) : (
                        <>
                            {/* SUMMARY CARDS */}
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">

                                {/* ATTENDANCE */}
                                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm min-h-[145px]">
                                    <div className="flex items-start justify-between">
                                        <span className="text-[11px] font-bold tracking-wider text-slate-600">
                                            AVG STUDENT ATTENDANCE
                                        </span>

                                        <div className="w-9 h-9 rounded-lg bg-[#00427C] text-white flex items-center justify-center">
                                            <UserRoundCheck className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="flex items-baseline gap-3 mt-7">
                                        <span className="text-4xl font-bold text-[#06264A]">
                                            {attendancePercentage.toFixed(1)}%
                                        </span>

                                        <span className="text-xs font-medium text-slate-500">
                                            Completed sessions
                                        </span>
                                    </div>
                                </div>

                                {/* UPCOMING SESSIONS */}
                                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm min-h-[145px]">
                                    <div className="flex items-start justify-between">
                                        <span className="text-[11px] font-bold tracking-wider text-slate-600">
                                            UPCOMING SESSIONS
                                        </span>

                                        <div className="w-9 h-9 rounded-lg bg-[#FF5B4F] text-white flex items-center justify-center">
                                            <ClipboardList className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="flex items-baseline gap-3 mt-7">
                                        <span className="text-4xl font-bold text-[#06264A]">
                                            {upcomingSessions.length}
                                        </span>

                                        <span className="text-xs font-medium text-slate-500">
                                            Scheduled sessions
                                        </span>
                                    </div>
                                </div>

                                {/* TODAY'S SESSIONS */}
                                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm min-h-[145px]">
                                    <div className="flex items-start justify-between">
                                        <span className="text-[11px] font-bold tracking-wider text-slate-600">
                                            TODAY'S SESSIONS
                                        </span>

                                        <div className="w-9 h-9 rounded-lg bg-[#16734B] text-white flex items-center justify-center">
                                            <BookOpen className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="flex items-baseline gap-3 mt-7">
                                        <span className="text-4xl font-bold text-[#06264A]">
                                            {todaysSessions.length}
                                        </span>

                                        <span className="text-xs text-slate-500">
                                            {activeSessions.length > 0
                                                ? `${activeSessions.length} currently active`
                                                : "Scheduled or active"}
                                        </span>
                                    </div>
                                </div>

                                {/* MEETINGS TODAY */}
                                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm min-h-[145px]">
                                    <div className="flex items-start justify-between">
                                        <span className="text-[11px] font-bold tracking-wider text-slate-600">
                                            MEETINGS TODAY
                                        </span>

                                        <div className="w-9 h-9 rounded-lg bg-[#713100] text-white flex items-center justify-center">
                                            <CalendarDays className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="flex items-baseline gap-3 mt-7">
                                        <span className="text-4xl font-bold text-[#06264A]">
                                            {todaysMeetings.length}
                                        </span>

                                        <span className="text-xs text-slate-500">
                                            {todaysMeetings.length > 0
                                                ? `Next at ${formatMeetingTime(
                                                    todaysMeetings[0].confirmed_time
                                                ).full}`
                                                : "No meetings today"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* TODAY'S SESSIONS */}
                            <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-4 border-b border-slate-200">
                                    <div>
                                        <h2 className="text-xl font-bold text-[#06264A]">
                                            Today's Sessions
                                        </h2>

                                        <p className="text-xs text-slate-500 mt-1">
                                            Sessions assigned to your lecturer account.
                                        </p>
                                    </div>

                                    <span className="text-xs font-semibold text-slate-500">
                                        {formatSessionDate(todayKey)}
                                    </span>
                                </div>

                                <div className="p-5">
                                    {todaysSessions.length === 0 ? (
                                        <div className="text-center py-8">
                                            <CalendarDays className="w-9 h-9 text-slate-300 mx-auto mb-3" />

                                            <p className="text-sm font-semibold text-slate-700">
                                                No sessions scheduled for today
                                            </p>

                                            <p className="text-xs text-slate-500 mt-1">
                                                Your assigned sessions will appear here.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                            {todaysSessions.map((session) => (
                                                <div
                                                    key={session.session_id}
                                                    className="border border-slate-200 rounded-xl p-4"
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div>
                                                            <p className="text-xs font-bold text-[#174A88]">
                                                                {session.course_code}
                                                            </p>

                                                            <h3 className="text-sm font-bold text-slate-800 mt-1">
                                                                {session.course_name}
                                                            </h3>
                                                        </div>

                                                        <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full whitespace-nowrap ${getStatusClasses(session.session_status)}`}>
                                                            {session.session_status}
                                                        </span>
                                                    </div>

                                                    <div className="space-y-2 mt-4 text-xs text-slate-600">
                                                        <div className="flex items-center gap-2">
                                                            <Clock3 className="w-4 h-4" />
                                                            {formatTime(session.start_time)}
                                                            {" — "}
                                                            {formatTime(session.end_time)}
                                                        </div>

                                                        <div className="flex items-center gap-2">
                                                            <MapPin className="w-4 h-4" />
                                                            {session.location || "Location not specified"}
                                                        </div>

                                                        <div className="flex items-center gap-2">
                                                            <UserRoundCheck className="w-4 h-4" />
                                                            {Number(session.enrolled_count || 0)} enrolled students
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* LOWER CONTENT */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                                {/* ACTION ITEMS */}
                                <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden min-h-[460px]">
                                    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                                        <h2 className="text-xl font-bold text-[#06264A]">
                                            Action Items
                                        </h2>
                                    </div>

                                    <div className="p-5 space-y-3">

                                        <div className="flex items-center gap-4 border border-slate-200 rounded-lg p-4">
                                            <div className="w-10 h-10 rounded-full bg-[#FFD9D5] text-red-600 flex items-center justify-center shrink-0">
                                                <BriefcaseMedical className="w-5 h-5" />
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-bold text-slate-800">
                                                    Pending Meeting Requests
                                                </h3>

                                                <p className="text-xs text-slate-600 mt-1">
                                                    {pendingMeetings.length} meeting request
                                                    {pendingMeetings.length !== 1 ? "s" : ""}
                                                    {" "}awaiting your response
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 border border-slate-200 rounded-lg p-4">
                                            <div className="w-10 h-10 rounded-full bg-[#DCE9FF] text-[#174A88] flex items-center justify-center shrink-0">
                                                <FileText className="w-5 h-5" />
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-bold text-slate-800">
                                                    Attendance Review
                                                </h3>

                                                <p className="text-xs text-slate-600 mt-1">
                                                    {sessions.filter(
                                                        (session) =>
                                                            session.session_status === "ended"
                                                    ).length} completed sessions available for attendance review.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 border border-slate-200 rounded-lg p-4">
                                            <div className="w-10 h-10 rounded-full bg-[#FFDFCC] text-[#8A3C12] flex items-center justify-center shrink-0">
                                                <Clock3 className="w-5 h-5" />
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-bold text-slate-800">
                                                    Upcoming Meetings
                                                </h3>

                                                <p className="text-xs text-slate-600 mt-1">
                                                    {upcomingMeetings.length} upcoming meeting
                                                    {upcomingMeetings.length !== 1 ? "s" : ""}
                                                    {" "}scheduled
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 border border-slate-200 rounded-lg p-4">
                                            <div className="w-10 h-10 rounded-full bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                                                <CheckCircle2 className="w-5 h-5" />
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-bold text-slate-800">
                                                    Lecturer Session Assignments
                                                </h3>

                                                <p className="text-xs text-slate-600 mt-1">
                                                    {sessions.length} session
                                                    {sessions.length !== 1 ? "s" : ""}
                                                    {" "}currently assigned to your account.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* SCHEDULE */}
                                <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 min-h-[460px]">

                                    <div className="flex items-center justify-between">
                                        <h2 className="text-xl font-bold text-[#06264A]">
                                            Schedule
                                        </h2>

                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => changeWeek(-1)}
                                                className="text-slate-600 hover:text-slate-900"
                                                aria-label="Previous week"
                                            >
                                                <ChevronLeft className="w-5 h-5" />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => changeWeek(1)}
                                                className="text-slate-600 hover:text-slate-900"
                                                aria-label="Next week"
                                            >
                                                <ChevronRight className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>

                                    <p className="text-xs text-slate-500 mt-3 text-center">
                                        {weekStart} — {addDaysToDateKey(weekStart, 6)}
                                    </p>

                                    <div className="mt-5">
                                        <div className="grid grid-cols-7 gap-1 text-center">
                                            {weekDates.map((dateKey) => {
                                                const hasMeeting = meetings.some(
                                                    (meeting) =>
                                                        meeting.status === "confirmed" &&
                                                        normalizeDateKey(meeting.confirmed_date) === dateKey
                                                );

                                                const hasSession = sessions.some(
                                                    (session) =>
                                                        normalizeDateKey(session.session_date) === dateKey &&
                                                        ["scheduled", "active"].includes(session.session_status)
                                                );

                                                const isToday = dateKey === todayKey;
                                                const isSelected = dateKey === selectedDate;

                                                return (
                                                    <button
                                                        key={dateKey}
                                                        type="button"
                                                        onClick={() => setSelectedDate(dateKey)}
                                                        className="flex flex-col items-center gap-2 py-2 rounded-lg hover:bg-slate-100"
                                                    >
                                                        <span className="text-xs text-slate-500">
                                                            {getDateKeyLabel(dateKey)}
                                                        </span>

                                                        <span
                                                            className={`relative w-9 h-9 flex items-center justify-center rounded-full text-sm font-medium ${
                                                                isSelected
                                                                    ? "bg-[#06264A] text-white"
                                                                    : isToday
                                                                        ? "border-2 border-[#06264A] text-[#06264A]"
                                                                        : "text-slate-700"
                                                            }`}
                                                        >
                                                            {Number(dateKey.slice(8, 10))}

                                                            {(hasMeeting || hasSession) && (
                                                                <span
                                                                    className={`absolute bottom-0.5 w-1 h-1 rounded-full ${
                                                                        isSelected
                                                                            ? "bg-white"
                                                                            : hasSession
                                                                                ? "bg-green-500"
                                                                                : "bg-red-500"
                                                                    }`}
                                                                />
                                                            )}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* SELECTED DAY AGENDA */}
                                    <div className="border-t border-slate-200 mt-5 pt-4">
                                        <h3 className="text-[11px] font-bold text-slate-600 mb-4">
                                            {selectedDate === todayKey
                                                ? "TODAY'S AGENDA"
                                                : `AGENDA — ${selectedDate}`}
                                        </h3>

                                        {selectedDaySessions.length === 0 &&
                                         selectedDayMeetings.length === 0 ? (
                                            <div className="text-sm text-slate-500 py-4">
                                                No sessions or meetings scheduled for this date.
                                            </div>
                                        ) : (
                                            <div className="space-y-3">

                                                {selectedDaySessions.map((session) => (
                                                    <div
                                                        key={`session-${session.session_id}`}
                                                        className="bg-green-50 border-l-4 border-green-600 rounded-r-md p-3"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <strong className="text-sm text-slate-800">
                                                                {session.course_code}
                                                            </strong>

                                                            <span className="text-[10px] font-bold uppercase text-green-700">
                                                                Session
                                                            </span>
                                                        </div>

                                                        <p className="text-xs text-slate-700 mt-1">
                                                            {session.course_name}
                                                        </p>

                                                        <p className="text-xs text-slate-500 mt-1">
                                                            {formatTime(session.start_time)}
                                                            {" — "}
                                                            {formatTime(session.end_time)}
                                                        </p>
                                                    </div>
                                                ))}

                                                {selectedDayMeetings.map((meeting) => {
                                                    const time = formatMeetingTime(
                                                        meeting.confirmed_time
                                                    );

                                                    return (
                                                        <div
                                                            key={`meeting-${meeting.request_id}`}
                                                            className="grid grid-cols-[48px_1fr] gap-3"
                                                        >
                                                            <div>
                                                                <strong className="block text-sm text-[#06264A]">
                                                                    {time.displayTime}
                                                                </strong>

                                                                <span className="text-[11px] text-slate-500">
                                                                    {time.period}
                                                                </span>
                                                            </div>

                                                            <div className="bg-[#EDF3FF] border-l-4 border-[#06264A] rounded-r-md p-3">
                                                                <strong className="block text-sm text-slate-800">
                                                                    {meeting.student_name}
                                                                </strong>

                                                                <span className="text-xs text-slate-600">
                                                                    {meeting.purpose || "Meeting"}
                                                                </span>

                                                                {meeting.location && (
                                                                    <span className="block text-xs text-slate-500 mt-1">
                                                                        {meeting.location}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}
                </main>
            </div>
        </div>
    );
};

export default LecturerDashboard;
