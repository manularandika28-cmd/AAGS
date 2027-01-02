import React, {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import Sidenavbar from "../../components/Sidenavbar";
import Topnavbar from "../../components/Topnavbar";
import { useAuth } from "../../context/AuthContext";

import {
    Search,
    Fingerprint,
    CirclePlay,
    CircleStop,
    CheckCircle2,
    Timer,
    RefreshCw,
    Info,
    UserRoundCheck,
    ChevronDown,
    AlertCircle,
} from "lucide-react";

const API_URL = "http://localhost:3000/api/lecturer";

const AttendanceManager = () => {
    const { accessToken, user } = useAuth();

    // =====================================================
    // STATE
    // =====================================================

    const [sessions, setSessions] = useState([]);
    const [selectedSessionId, setSelectedSessionId] = useState("");

    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [enrolledCount, setEnrolledCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [attendanceLoading, setAttendanceLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const [error, setError] = useState("");

    const [elapsedTime, setElapsedTime] = useState(0);

    const [studentRegistrationNumber, setStudentRegistrationNumber] =
        useState("");

    const [manualReason, setManualReason] = useState(
        "Fingerprint Not Recognized"
    );

    const [searchTerm, setSearchTerm] = useState("");

    // Prevent outdated attendance responses from overwriting newer ones.
    const attendanceRequestRef = useRef(0);

    // =====================================================
    // DERIVED SESSION DATA
    // =====================================================

    const selectedSession = useMemo(
        () =>
            sessions.find(
                (session) =>
                    String(session.session_id) ===
                    String(selectedSessionId)
            ) || null,
        [sessions, selectedSessionId]
    );

    const isSessionStarted =
        selectedSession?.session_status === "active";

    const isSessionEnded =
        selectedSession?.session_status === "ended";

    const isSessionScheduled =
        selectedSession?.session_status === "scheduled";

    const presentCount = attendanceRecords.filter(
        (record) => record.status === "present"
    ).length;

    const sessionProgress =
        enrolledCount > 0
            ? Math.min((presentCount / enrolledCount) * 100, 100)
            : 0;

    const filteredAttendance = attendanceRecords.filter((record) => {
        const search = searchTerm.trim().toLowerCase();

        if (!search) return true;

        return (
            String(record.student_id).toLowerCase().includes(search) ||
            (record.student_name || "").toLowerCase().includes(search)
        );
    });

    // =====================================================
    // AUTHENTICATED REQUEST HELPER
    // =====================================================

    
const apiRequest = async (url, options = {}) => {
    if (!accessToken) {
        throw new Error("Authentication required. Please log in again.");
    }

    const response = await fetch(`${API_URL}${url}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...options.headers,
        },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
        throw new Error(
            data.message ||
            data.error ||
            `Request failed with status ${response.status}.`
        );
    }

    return data;
};


    // =====================================================
    // FETCH LECTURER SESSIONS
    // =====================================================

    const fetchSessions = async (preferredSessionId = null) => {
        const data = await apiRequest("/sessions");

        const sessionList = data.sessions || [];

        setSessions(sessionList);

        if (sessionList.length === 0) {
            setSelectedSessionId("");
            return "";
        }

        const preferred = preferredSessionId
            ? sessionList.find(
                (session) =>
                    String(session.session_id) ===
                    String(preferredSessionId)
            )
            : null;

        const current = sessionList.find(
            (session) =>
                String(session.session_id) ===
                String(selectedSessionId)
        );

        // Selection priority:
        // 1. Preferred session
        // 2. Active session
        // 3. Previously selected session
        // 4. Scheduled session
        // 5. First available session

        const nextSession =
            preferred ||
            sessionList.find(
                (session) => session.session_status === "active"
            ) ||
            current ||
            sessionList.find(
                (session) => session.session_status === "scheduled"
            ) ||
            sessionList[0];

        const nextSessionId = String(nextSession.session_id);

        setSelectedSessionId(nextSessionId);

        return nextSessionId;
    };

    // =====================================================
    // FETCH SESSION ATTENDANCE
    // =====================================================

    const fetchAttendance = async (
        sessionId,
        showLoading = true
    ) => {
        const requestId = ++attendanceRequestRef.current;

        if (!sessionId) {
            setAttendanceRecords([]);
            setEnrolledCount(0);
            setAttendanceLoading(false);
            return;
        }

        if (showLoading) {
            setAttendanceLoading(true);
        }

        try {
            const data = await apiRequest(
                `/sessions/${sessionId}/attendance`
            );

            // Ignore outdated requests.
            if (requestId !== attendanceRequestRef.current) {
                return;
            }

            setAttendanceRecords(data.attendance || []);

            setEnrolledCount(
                Number(data.enrolled_count || 0)
            );

        } catch (error) {
            if (requestId !== attendanceRequestRef.current) {
                return;
            }

            console.error("Attendance fetch error:", error);
            setError(error.message);

        } finally {
            if (requestId === attendanceRequestRef.current) {
                setAttendanceLoading(false);
            }
        }
    };

    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {
        if (!accessToken) {
            setLoading(false);
            setSessions([]);
            setSelectedSessionId("");
            setAttendanceRecords([]);
            setEnrolledCount(0);
            return;
        }

        let cancelled = false;

        const loadDashboard = async () => {
            setLoading(true);
            setError("");

            try {
                const data = await apiRequest("/sessions");

                if (cancelled) return;

                const sessionList = data.sessions || [];

                setSessions(sessionList);

                if (sessionList.length > 0) {
                    const activeSession = sessionList.find(
                        (session) =>
                            session.session_status === "active"
                    );

                    const nextScheduled = sessionList.find(
                        (session) =>
                            session.session_status === "scheduled"
                    );

                    const initialSession =
                        activeSession ||
                        nextScheduled ||
                        sessionList[0];

                    setSelectedSessionId(
                        String(initialSession.session_id)
                    );
                } else {
                    setSelectedSessionId("");
                }

            } catch (error) {
                if (!cancelled) {
                    console.error("Session loading error:", error);
                    setError(error.message);
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadDashboard();

        return () => {
            cancelled = true;
        };
    }, [accessToken]);

    // =====================================================
    // LOAD ATTENDANCE WHEN SESSION CHANGES
    // =====================================================

    useEffect(() => {
        if (!selectedSessionId || !accessToken) {
            attendanceRequestRef.current++;

            setAttendanceRecords([]);
            setEnrolledCount(0);
            setAttendanceLoading(false);

            return;
        }

        fetchAttendance(selectedSessionId);
    }, [selectedSessionId, accessToken]);

    // =====================================================
    // AUTOMATIC ATTENDANCE REFRESH
    // =====================================================

    useEffect(() => {
        if (
            !selectedSessionId ||
            !accessToken ||
            !isSessionStarted
        ) {
            return;
        }

        const interval = setInterval(() => {
            fetchAttendance(selectedSessionId, false);
        }, 5000);

        return () => clearInterval(interval);
    }, [
        selectedSessionId,
        accessToken,
        isSessionStarted,
    ]);

    // =====================================================
    // TIMER — BACKEND TIMESTAMPS
    // =====================================================

    useEffect(() => {
        if (!selectedSession) {
            setElapsedTime(0);
            return;
        }

        const calculateElapsedTime = () => {
            if (!selectedSession.actual_start_time) {
                setElapsedTime(0);
                return;
            }

            const start = new Date(
                selectedSession.actual_start_time
            ).getTime();

            const end = selectedSession.actual_end_time
                ? new Date(
                    selectedSession.actual_end_time
                ).getTime()
                : Date.now();

            if (
                Number.isNaN(start) ||
                Number.isNaN(end)
            ) {
                setElapsedTime(0);
                return;
            }

            setElapsedTime(
                Math.max(
                    0,
                    Math.floor((end - start) / 1000)
                )
            );
        };

        calculateElapsedTime();

        if (!isSessionStarted) return;

        const timer = setInterval(
            calculateElapsedTime,
            1000
        );

        return () => clearInterval(timer);
    }, [
        selectedSession?.session_id,
        selectedSession?.actual_start_time,
        selectedSession?.actual_end_time,
        isSessionStarted,
    ]);

    // =====================================================
    // REFRESH
    // =====================================================

    const refreshData = async () => {
        setError("");

        try {
            const nextSessionId =
                await fetchSessions(selectedSessionId);

            if (nextSessionId) {
                await fetchAttendance(nextSessionId, false);
            }

        } catch (error) {
            console.error("Refresh error:", error);
            setError(error.message);
        }
    };

    // =====================================================
    // START SESSION
    // =====================================================

    const handleStartSession = async () => {
        if (!selectedSession) {
            alert("Please select a session.");
            return;
        }

        if (!isSessionScheduled) {
            alert("Only scheduled sessions can be started.");
            return;
        }

        setActionLoading(true);
        setError("");

        try {
            await apiRequest(
                `/sessions/${selectedSession.session_id}/start`,
                { method: "POST" }
            );

            await fetchSessions(selectedSession.session_id);

            await fetchAttendance(
                selectedSession.session_id,
                false
            );

            alert("Attendance session started.");

        } catch (error) {
            console.error("Start session error:", error);
            setError(error.message);
            alert(error.message);

        } finally {
            setActionLoading(false);
        }
    };

    // =====================================================
    // END SESSION
    // =====================================================

    const handleEndSession = async () => {
        if (!selectedSession || !isSessionStarted) {
            alert("There is no active session to end.");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to end this attendance session?"
        );

        if (!confirmed) return;

        setActionLoading(true);
        setError("");

        try {
            await apiRequest(
                `/sessions/${selectedSession.session_id}/end`,
                { method: "POST" }
            );

            await fetchSessions(selectedSession.session_id);

            await fetchAttendance(
                selectedSession.session_id,
                false
            );

            alert("Attendance session ended.");

        } catch (error) {
            console.error("End session error:", error);
            setError(error.message);
            alert(error.message);

        } finally {
            setActionLoading(false);
        }
    };

    // =====================================================
    // MANUAL ATTENDANCE
    // =====================================================

    
const handleManualAttendance = async () => {
    const studentId = studentRegistrationNumber.trim();

    if (!studentId) {
        alert("Enter the student's database ID.");
        return;
    }

    if (!/^\d+$/.test(studentId)) {
        alert("Student ID must contain numbers only.");
        return;
    }

    if (!selectedSession) {
        alert("Select a session first.");
        return;
    }

    if (!isSessionStarted) {
        alert("Start the attendance session before marking attendance.");
        return;
    }

    if (actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
        const data = await apiRequest(
            `/sessions/${selectedSession.session_id}/attendance/manual`,
            {
                method: "POST",
                body: JSON.stringify({
                    studentId: Number(studentId),
                    reason: manualReason,
                }),
            }
        );

        // Refresh the attendance records after the backend confirms.
        await fetchAttendance(
            selectedSession.session_id,
            false
        );

        setStudentRegistrationNumber("");

        alert(data.message || "Attendance marked successfully.");

    } catch (error) {
        console.error("Manual attendance error:", error);

        setError(error.message);
        alert(error.message);

    } finally {
        setActionLoading(false);
    }
};


    // =====================================================
    // FINGERPRINT SCANNER
    // =====================================================

    const [scanner, setScanner] = useState({
        scanning: false,
        deviceOnline: false,
        lastScan: null,
    });
    const lastSeqRef = useRef(0);

    useEffect(() => {
        setScanner({ scanning: false, deviceOnline: false, lastScan: null });

        if (!selectedSessionId || !accessToken || !isSessionStarted) return;

        let cancelled = false;

        const poll = async () => {
            try {
                const data = await apiRequest(
                    `/sessions/${selectedSessionId}/scanner`
                );

                if (cancelled) return;

                setScanner(data);

                if (data.lastScan && data.lastScan.seq !== lastSeqRef.current) {
                    lastSeqRef.current = data.lastScan.seq;
                    fetchAttendance(selectedSessionId, false);
                }
            } catch (error) {
                if (!cancelled) setError(error.message);
            }
        };

        poll();
        const interval = setInterval(poll, 1500);

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [selectedSessionId, accessToken, isSessionStarted]);

    const toggleScanner = async () => {
        setError("");

        try {
            const action = scanner.scanning ? "stop" : "start";

            setScanner(
                await apiRequest(
                    `/sessions/${selectedSessionId}/scanner/${action}`,
                    { method: "POST" }
                )
            );
        } catch (error) {
            setError(error.message);
        }
    };

    // =====================================================
    // TIMER DISPLAY
    // =====================================================

    const formattedElapsedTime = [
        Math.floor(elapsedTime / 3600),
        Math.floor((elapsedTime % 3600) / 60),
        elapsedTime % 60,
    ]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");

    const formatTimestamp = (timestamp) => {
        if (!timestamp) return "-";

        const date = new Date(timestamp);

        if (Number.isNaN(date.getTime())) return "-";

        return date.toLocaleTimeString("en-US", {
            timeZone: "Asia/Colombo",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    };

    // =====================================================
    // RENDER
    // =====================================================

    return (
        <div className="min-h-screen flex text-[#071B38]">

            <Sidenavbar />

            <div className="flex-1 min-w-0 flex flex-col">

                <Topnavbar />

                <main className="px-8 py-8">

                    {/* ERROR */}

                    {error && (
                        <div className="mb-5 flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">
                            <AlertCircle size={18} />

                            <span className="text-sm">
                                {error}
                            </span>

                            <button
                                type="button"
                                onClick={() => setError("")}
                                className="ml-auto text-xs font-semibold"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {loading ? (
                        <div className="bg-white rounded-xl p-10 text-center text-slate-500">
                            Loading attendance sessions...
                        </div>
                    ) : sessions.length === 0 ? (

                        <div className="bg-white rounded-xl p-10 text-center">

                            <h2 className="text-xl font-bold text-[#071B38]">
                                No sessions available
                            </h2>

                            <p className="text-sm text-slate-500 mt-2">
                                No courses or sessions are currently assigned to your lecturer account.
                            </p>

                            <button
                                type="button"
                                onClick={refreshData}
                                className="mt-5 bg-[#00427C] text-white px-5 py-2 rounded-lg"
                            >
                                Refresh
                            </button>

                        </div>

                    ) : (

                        <>
                            {/* SESSION HEADER */}

                            <div className="flex flex-wrap items-end justify-between gap-5 mb-6">

                                <div className="min-w-0">

                                    <div className="flex items-center gap-3 mb-3">

                                        <span
                                            className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wider ${
                                                isSessionStarted
                                                    ? "bg-[#00427C] text-white"
                                                    : isSessionEnded
                                                        ? "bg-slate-600 text-white"
                                                        : "bg-amber-100 text-amber-800"
                                            }`}
                                        >
                                            {isSessionStarted
                                                ? "LIVE SESSION"
                                                : isSessionEnded
                                                    ? "SESSION ENDED"
                                                    : "SCHEDULED SESSION"}
                                        </span>

                                        <span
                                            className={`w-3 h-3 rounded-full ${
                                                isSessionStarted
                                                    ? "bg-[#12B76A]"
                                                    : isSessionEnded
                                                        ? "bg-slate-400"
                                                        : "bg-amber-400"
                                            }`}
                                        />

                                    </div>

                                    <h2 className="text-[36px] leading-tight font-bold text-white max-w-[650px]">
                                        {selectedSession?.course_code || "Course"}:{" "}
                                        {selectedSession?.course_name || "Session"}
                                    </h2>

                                    <p className="mt-3 text-[15px] text-white/70">
                                        Lecture • {selectedSession?.day_of_week || "Schedule"} •{" "}
                                        {user?.name || "Lecturer"}
                                    </p>

                                    {/* SESSION SELECTOR */}

                                    <div className="mt-4">

                                        <label className="text-xs text-white/70 block mb-2">
                                            Select Session
                                        </label>

                                        <div className="relative max-w-[420px]">

                                            <select
                                                value={selectedSessionId}
                                                onChange={(event) =>
                                                    setSelectedSessionId(
                                                        event.target.value
                                                    )
                                                }
                                                className="appearance-none w-full h-11 rounded-lg border border-white/20 bg-[#102C4D] text-white px-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                                            >

                                                {sessions.map((session) => (
                                                    <option
                                                        key={session.session_id}
                                                        value={session.session_id}
                                                        className="text-slate-900 bg-white"
                                                    >
                                                        {session.course_code} —{" "}
                                                        {session.course_name} —{" "}
                                                        {session.session_date
                                                            ? new Date(
                                                                session.session_date
                                                            ).toLocaleDateString(
                                                                "en-GB",
                                                                {
                                                                    timeZone: "Asia/Colombo",
                                                                }
                                                            )
                                                            : "No date"}{" "}
                                                        ({session.session_status})
                                                    </option>
                                                ))}

                                            </select>

                                            <ChevronDown
                                                size={17}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-white pointer-events-none"
                                            />

                                        </div>
                                    </div>

                                </div>

                                {/* SESSION CONTROLS */}

                                <div className="flex flex-wrap items-center gap-3 pb-1">

                                    <button
                                        type="button"
                                        disabled={
                                            !isSessionScheduled ||
                                            actionLoading
                                        }
                                        onClick={handleStartSession}
                                        className="w-[140px] h-[58px] rounded-lg bg-[#12B76A] text-white flex items-center justify-center gap-3 shadow-sm hover:bg-[#0FA563] disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        <CirclePlay
                                            size={21}
                                            fill="currentColor"
                                        />

                                        <span className="text-[13px] font-semibold leading-tight">
                                            Start
                                            <br />
                                            Session
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={
                                            !isSessionStarted ||
                                            actionLoading
                                        }
                                        onClick={handleEndSession}
                                        className="w-[140px] h-[58px] rounded-lg bg-[#F04444] text-white flex items-center justify-center gap-3 shadow-sm hover:bg-[#DC3838] disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        <CircleStop size={21} />

                                        <span className="text-[13px] font-semibold leading-tight">
                                            End
                                            <br />
                                            Session
                                        </span>
                                    </button>

                                </div>
                            </div>

                            {/* MAIN CONTENT */}

                            <div className="space-y-6">

                                {/* FINGERPRINT SCANNER */}

                                <section
                                    className={`rounded-xl border-2 p-6 flex flex-wrap items-center gap-5 shadow-sm ${
                                        scanner.scanning
                                            ? "bg-[#ECFDF3] border-[#12B76A]"
                                            : "bg-white border-[#D0D5DD]"
                                    }`}
                                >
                                    <div className="w-20 h-20 rounded-2xl bg-[#EAF1F9] text-[#00427C] flex items-center justify-center shrink-0">
                                        <Fingerprint
                                            size={42}
                                            className={scanner.scanning ? "animate-pulse" : ""}
                                        />
                                    </div>

                                    <div className="flex-1 min-w-[220px]">
                                        <h2 className="text-[20px] font-bold text-[#071B38]">
                                            {scanner.scanning
                                                ? "Ready. Place a finger on the scanner"
                                                : "Fingerprint attendance"}
                                        </h2>

                                        <p className="text-sm text-[#475467] mt-1">
                                            {!isSessionStarted
                                                ? "Start the session first."
                                                : scanner.deviceOnline
                                                    ? "Scanner online"
                                                    : "Scanner offline. Check its power and Wi-Fi."}
                                        </p>

                                        {scanner.lastScan && (
                                            <p
                                                role="status"
                                                className={`mt-3 text-base font-semibold ${
                                                    scanner.lastScan.ok
                                                        ? "text-green-700"
                                                        : "text-red-600"
                                                }`}
                                            >
                                                {scanner.lastScan.studentName
                                                    ? `${scanner.lastScan.studentName} (${scanner.lastScan.studentId}): `
                                                    : ""}
                                                {scanner.lastScan.message}
                                            </p>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={toggleScanner}
                                        disabled={!isSessionStarted}
                                        className={`h-[52px] px-7 rounded-lg text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed ${
                                            scanner.scanning
                                                ? "bg-[#F04444] hover:bg-[#DC3838]"
                                                : "bg-[#00427C] hover:bg-[#003560]"
                                        }`}
                                    >
                                        {scanner.scanning ? "Stop scanning" : "Mark attendance"}
                                    </button>
                                </section>

                                {/* STAT CARDS */}

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">

                                    {/* MARKED */}

                                    <div className="bg-white border border-[#D0D5DD] rounded-xl p-4 shadow-sm min-h-[130px]">

                                        <div className="flex justify-between items-start">

                                            <span className="text-[11px] font-semibold tracking-wide text-[#475467]">
                                                Currently Marked
                                            </span>

                                            <Fingerprint
                                                size={24}
                                                className="text-[#00427C]"
                                            />

                                        </div>

                                        <div className="mt-4">

                                            <div className="text-[36px] leading-none font-bold text-[#071B38]">
                                                {presentCount}
                                            </div>

                                            <p className="text-[13px] text-[#475467] mt-2">
                                                out of {enrolledCount} enrolled
                                            </p>

                                        </div>
                                    </div>

                                    {/* PROGRESS */}

                                    <div className="bg-white border border-[#D0D5DD] rounded-xl p-4 shadow-sm min-h-[130px]">

                                        <div className="flex justify-between items-start">

                                            <span className="text-[11px] font-semibold tracking-wide text-[#475467]">
                                                Session Progress
                                            </span>

                                            <CheckCircle2
                                                size={23}
                                                className="text-[#12B76A]"
                                            />

                                        </div>

                                        <div className="mt-4">

                                            <div className="text-[36px] leading-none font-bold text-[#071B38]">
                                                {sessionProgress.toFixed(1)}%
                                            </div>

                                            <div className="mt-3 w-full h-[9px] bg-[#D5E3F8] rounded-full overflow-hidden">

                                                <div
                                                    className="h-full bg-[#12B76A] rounded-full"
                                                    style={{
                                                        width: `${sessionProgress}%`,
                                                    }}
                                                />

                                            </div>

                                        </div>
                                    </div>

                                    {/* TIMER */}

                                    <div className="bg-white border border-[#D0D5DD] rounded-xl p-4 shadow-sm min-h-[130px]">

                                        <div className="flex justify-between items-start">

                                            <span className="text-[11px] font-semibold tracking-wide text-[#475467]">
                                                Elapsed Time
                                            </span>

                                            <Timer
                                                size={23}
                                                className="text-[#F79009]"
                                            />

                                        </div>

                                        <div className="mt-4">

                                            <div className="text-[36px] leading-none font-bold text-[#071B38]">
                                                {formattedElapsedTime}
                                            </div>

                                            <p className="text-[13px] text-[#475467] mt-2">
                                                {isSessionStarted
                                                    ? "Session in progress"
                                                    : isSessionEnded
                                                        ? "Session completed"
                                                        : "Not started"}
                                            </p>

                                        </div>
                                    </div>

                                </div>

                                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

                                    <div className="xl:col-span-2 min-w-0">

                                {/* LIVE VERIFICATION FEED */}

                                <section className="bg-white border border-[#D0D5DD] rounded-xl overflow-hidden shadow-sm">

                                    <div className="min-h-[62px] px-4 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#D0D5DD]">

                                        <div className="flex items-center gap-2">

                                            <h2 className="text-[20px] font-bold text-[#071B38]">
                                                Attendance Verification Feed
                                            </h2>

                                            {isSessionStarted && (
                                                <span className="text-[10px] bg-green-100 text-green-700 rounded-full px-2 py-1">
                                                    LIVE
                                                </span>
                                            )}

                                        </div>

                                        <div className="flex items-center gap-3">

                                            <span className="text-xs text-slate-500">
                                                {attendanceRecords.length} students
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    fetchAttendance(
                                                        selectedSessionId
                                                    )
                                                }
                                                disabled={attendanceLoading}
                                                className="text-[#00427C] hover:text-[#003560] disabled:opacity-50"
                                                title="Refresh attendance"
                                            >
                                                <RefreshCw
                                                    size={16}
                                                    className={
                                                        attendanceLoading
                                                            ? "animate-spin"
                                                            : ""
                                                    }
                                                />
                                            </button>

                                            <div className="relative w-[192px]">

                                                <Search
                                                    size={15}
                                                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#667085]"
                                                />

                                                <input
                                                    type="text"
                                                    placeholder="Filter by ID or name..."
                                                    value={searchTerm}
                                                    onChange={(event) =>
                                                        setSearchTerm(
                                                            event.target.value
                                                        )
                                                    }
                                                    className="w-full h-[31px] pl-8 pr-3 rounded-md border border-[#D0D5DD] bg-white text-[12px] outline-none focus:ring-2 focus:ring-[#00427C]/20"
                                                />

                                            </div>
                                        </div>
                                    </div>

                                    <div className="overflow-x-auto">
                                    <div className="min-w-[640px]">

                                    {/* TABLE HEADER */}

                                    <div className="grid grid-cols-[103px_125px_1fr_155px_100px] bg-[#F8F9FC] border-b border-[#E5E7EB] px-4 py-3">

                                        <span className="text-[11px] font-semibold text-[#475467]">
                                            Timestamp
                                        </span>

                                        <span className="text-[11px] font-semibold text-[#475467]">
                                            Student ID
                                        </span>

                                        <span className="text-[11px] font-semibold text-[#475467]">
                                            Name
                                        </span>

                                        <span className="text-[11px] font-semibold text-[#475467]">
                                            Method
                                        </span>

                                        <span className="text-[11px] font-semibold text-[#475467]">
                                            Status
                                        </span>

                                    </div>

                                    {/* TABLE ROWS */}

                                    {attendanceLoading ? (

                                        <div className="p-10 text-center text-sm text-slate-500">
                                            Loading attendance records...
                                        </div>

                                    ) : filteredAttendance.length === 0 ? (

                                        <div className="p-10 text-center text-sm text-slate-500">
                                            {searchTerm
                                                ? "No matching students."
                                                : "No enrolled students found for this session."}
                                        </div>

                                    ) : (

                                        filteredAttendance.map((record) => (

                                            <div
                                                key={`${record.session_id}-${record.student_id}`}
                                                className="grid grid-cols-[103px_125px_1fr_155px_100px] items-center px-4 py-4 border-b border-[#D0D5DD] min-h-[72px]"
                                            >

                                                <span className="text-[13px] text-[#475467]">
                                                    {formatTimestamp(
                                                        record.marked_at
                                                    )}
                                                </span>

                                                <span className="text-[13px] font-semibold text-[#071B38]">
                                                    {record.student_id}
                                                </span>

                                                <span className="text-[14px] text-[#071B38]">
                                                    {record.student_name}
                                                </span>

                                                <span className="text-[13px] text-[#475467] flex items-center gap-2">

                                                    {record.attendance_id
                                                        ? record.changed_reason
                                                            ? "Manual Entry"
                                                            : "Fingerprint"
                                                        : "Not Recorded"}

                                                </span>

                                                <span
                                                    className={`justify-self-start rounded-full px-3 py-1 text-[12px] font-medium whitespace-nowrap ${
                                                        record.status === "present"
                                                            ? "bg-[#ECFDF3] text-[#12B76A]"
                                                            : record.status === "late"
                                                                ? "bg-amber-100 text-amber-800"
                                                                : record.status === "excused"
                                                                    ? "bg-blue-100 text-blue-800"
                                                                    : record.status === "absent"
                                                                        ? "bg-[#FEF3F2] text-[#F04438]"
                                                                        : "bg-slate-100 text-slate-600"
                                                    }`}
                                                >

                                                    {record.status === "present"
                                                        ? "✓ Present"
                                                        : record.status === "late"
                                                            ? "Late"
                                                            : record.status === "excused"
                                                                ? "Excused"
                                                                : record.status === "absent"
                                                                    ? "✕ Absent"
                                                                    : "Not Marked"}

                                                </span>

                                            </div>

                                        ))

                                    )}

                                </div>
                                    </div>
                                </section>

                                    </div>

                                    <div className="space-y-6">

                                    {/* MANUAL OVERRIDE */}

                                    <section className="bg-white border border-[#D0D5DD] rounded-xl p-4 shadow-sm">

                                        <h2 className="text-[20px] font-bold text-[#071B38]">
                                            Manual Override
                                        </h2>

                                        <div className="border-t border-[#D0D5DD] mt-3 pt-4 space-y-4">

                                            <div>

                                                <label className="block text-[12px] font-semibold text-[#475467] mb-2">
                                                    Student ID
                                                </label>

                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    placeholder="e.g. 2"
                                                    value={studentRegistrationNumber}
                                                    onChange={(event) =>
                                                        setStudentRegistrationNumber(
                                                            event.target.value
                                                        )
                                                    }
                                                    disabled={
                                                        !isSessionStarted ||
                                                        actionLoading
                                                    }
                                                    className="w-full h-[41px] rounded-lg border border-[#D0D5DD] bg-[#F8FAFC] px-3 text-[14px] text-[#344054] outline-none focus:ring-2 focus:ring-[#00427C]/20 disabled:opacity-50"
                                                />

                                            </div>

                                            <div>

                                                <label className="block text-[12px] font-semibold text-[#475467] mb-2">
                                                    Reason for Manual Entry
                                                </label>

                                                <div className="relative">

                                                    <select
                                                        value={manualReason}
                                                        onChange={(event) =>
                                                            setManualReason(
                                                                event.target.value
                                                            )
                                                        }
                                                        disabled={
                                                            !isSessionStarted ||
                                                            actionLoading
                                                        }
                                                        className="appearance-none w-full h-[41px] rounded-lg border border-[#D0D5DD] bg-[#F8FAFC] px-3 pr-9 text-[14px] text-[#344054] outline-none focus:ring-2 focus:ring-[#00427C]/20 disabled:opacity-50"
                                                    >

                                                        <option>
                                                            Fingerprint Not Recognized
                                                        </option>

                                                        <option>
                                                            Scanner Error
                                                        </option>

                                                        <option>
                                                            Student ID Issue
                                                        </option>

                                                        <option>
                                                            Other
                                                        </option>

                                                    </select>

                                                    <ChevronDown
                                                        size={17}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085] pointer-events-none"
                                                    />

                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={handleManualAttendance}
                                                disabled={
                                                    !isSessionStarted ||
                                                    actionLoading ||
                                                    !studentRegistrationNumber.trim()
                                                }
                                                className="w-full h-[37px] rounded-lg bg-[#00427C] text-white text-[12px] font-semibold flex items-center justify-center gap-2 hover:bg-[#003560] disabled:opacity-40 disabled:cursor-not-allowed"
                                            >

                                                <UserRoundCheck size={16} />

                                                {actionLoading
                                                    ? "Processing..."
                                                    : "Mark Present Manually"}

                                            </button>

                                            {!isSessionStarted && (

                                                <p className="text-xs text-amber-700">
                                                    Start an attendance session before using manual override.
                                                </p>

                                            )}

                                        </div>
                                    </section>

                                    {/* ATTENDANCE ANALYSIS */}

                                    <section className="bg-white border border-[#D0D5DD] rounded-xl p-4 shadow-sm">

                                        <h2 className="text-[20px] font-bold text-[#071B38]">
                                            Attendance Analysis
                                        </h2>

                                        <div className="border-t border-[#D0D5DD] mt-3 pt-4">

                                            <div className="flex items-baseline gap-3">

                                                <span className="text-[36px] font-bold text-[#071B38]">
                                                    {sessionProgress.toFixed(1)}%
                                                </span>

                                                <span className="text-[13px] text-[#475467]">
                                                    Current Session
                                                </span>

                                            </div>

                                            <div className="flex justify-between mt-4">

                                                <span className="text-[13px] text-[#475467]">
                                                    Target Threshold (75%)
                                                </span>

                                                <span className="text-[13px] text-[#F79009]">
                                                    {Math.max(
                                                        0,
                                                        75 - sessionProgress
                                                    ).toFixed(1)}% short
                                                </span>

                                            </div>

                                            <div className="relative mt-2 h-[8px] rounded-full bg-[#D5E3F8] overflow-visible">

                                                <div
                                                    className="h-full bg-[#062746] rounded-full"
                                                    style={{
                                                        width: `${sessionProgress}%`,
                                                    }}
                                                />

                                                <div className="absolute top-[-4px] left-[75%] w-[2px] h-[16px] bg-[#B54708]" />

                                            </div>

                                            <div className="mt-4 bg-[#EFF4FC] border border-[#D8E3F3] rounded-lg p-3 flex gap-2">

                                                <Info
                                                    size={16}
                                                    className="text-[#062746] mt-0.5 shrink-0"
                                                />

                                                <p className="text-[13px] leading-5 text-[#475467]">

                                                    Need{" "}

                                                    <strong>
                                                        {Math.max(
                                                            0,
                                                            Math.ceil(
                                                                enrolledCount * 0.75 -
                                                                presentCount
                                                            )
                                                        )} more students
                                                    </strong>{" "}

                                                    to reach 75% attendance for this session.

                                                </p>

                                            </div>

                                        </div>
                                    </section>

                                    </div>

                                </div>

                            </div>
                        </>
                    )}

                </main>
            </div>
        </div>
    );
};

export default AttendanceManager;