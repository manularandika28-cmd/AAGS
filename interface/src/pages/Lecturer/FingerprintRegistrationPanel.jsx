import React, { useCallback, useEffect, useRef, useState } from "react";

import Sidenavbar from "../../components/Sidenavbar";
import Topnavbar from "../../components/Topnavbar";
import ScannerSetup from "./ScannerSetup";

import {
    Fingerprint,
    Search,
    UserRound,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    LoaderCircle,
    X,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

const API_URL = "http://localhost:3000/api/lecturer";

const TERMINAL_STATUSES = ["completed", "failed", "cancelled"];

const STATUS_LABELS = {
    pending: "Waiting for scanner",
    placing_first: "Place finger on scanner",
    removing: "Remove your finger",
    placing_second: "Place the same finger again",
    processing: "Processing fingerprint",
    completed: "Registration completed",
    failed: "Registration failed",
    cancelled: "Registration cancelled",
};

const FingerprintRegistrationPanel = () => {
    const { accessToken } = useAuth();

    const [students, setStudents] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedStudent, setSelectedStudent] = useState(null);
    const [enrollment, setEnrollment] = useState(null);
    const [enrollmentLoading, setEnrollmentLoading] = useState(false);

    const studentsRequestRef = useRef(0);
    const enrollmentRequestRef = useRef(0);

    const apiRequest = useCallback(async (endpoint, options = {}) => {
        if (!accessToken) {
            throw new Error("Authentication required. Please log in again.");
        }

        const response = await fetch(`${API_URL}${endpoint}`, {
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
    }, [accessToken]);

    const fetchStudents = useCallback(async (showLoading = true) => {
        const requestId = ++studentsRequestRef.current;

        if (!accessToken) {
            setStudents([]);
            setLoading(false);
            return;
        }

        if (showLoading) {
            setLoading(true);
        }

        setError("");

        try {
            const data = await apiRequest("/fingerprint/students");

            if (requestId !== studentsRequestRef.current) return;

            setStudents(data.students || []);
        } catch (err) {
            if (requestId !== studentsRequestRef.current) return;

            console.error("Student fetch error:", err);
            setError(err.message);
        } finally {
            if (requestId === studentsRequestRef.current) {
                setLoading(false);
            }
        }
    }, [accessToken, apiRequest]);

    useEffect(() => {
        fetchStudents(true);
    }, [fetchStudents]);

    const fetchEnrollmentStatus = useCallback(async (jobId) => {
        const requestId = ++enrollmentRequestRef.current;

        try {
            const data = await apiRequest(`/fingerprint/enrollments/${jobId}`);

            if (requestId !== enrollmentRequestRef.current) return;

            const nextEnrollment = data.enrollment || null;
            setEnrollment(nextEnrollment);

            if (
                nextEnrollment &&
                TERMINAL_STATUSES.includes(nextEnrollment.status)
            ) {
                await fetchStudents(false);
            }
        } catch (err) {
            if (requestId !== enrollmentRequestRef.current) return;

            console.error("Enrollment status error:", err);
            setError(err.message);
        }
    }, [apiRequest, fetchStudents]);

    useEffect(() => {
        if (!enrollment?.job_id) return;
        if (TERMINAL_STATUSES.includes(enrollment.status)) return;

        let cancelled = false;

        const poll = async () => {
            if (cancelled) return;
            await fetchEnrollmentStatus(enrollment.job_id);
        };

        const timer = setInterval(poll, 2000);

        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [enrollment?.job_id, enrollment?.status, fetchEnrollmentStatus]);

    const handleStartEnrollment = async () => {
        if (!selectedStudent || enrollmentLoading) return;

        setEnrollmentLoading(true);
        setError("");
        setEnrollment(null);
        enrollmentRequestRef.current++;

        try {
            const data = await apiRequest("/fingerprint/enrollments", {
                method: "POST",
                body: JSON.stringify({
                    studentId: selectedStudent.student_id,
                }),
            });

            setEnrollment(data.enrollment || null);
        } catch (err) {
            console.error("Start enrollment error:", err);
            setError(err.message);
        } finally {
            setEnrollmentLoading(false);
        }
    };

    const handleCancelEnrollment = async () => {
        if (!enrollment?.job_id) return;

        setError("");

        try {
            await apiRequest(`/fingerprint/enrollments/${enrollment.job_id}/cancel`, {
                method: "POST",
            });
            enrollmentRequestRef.current++;
            setEnrollment(null);
            setSelectedStudent(null);
        } catch (err) {
            console.error("Cancel enrollment error:", err);
            setError(err.message);
        }
    };

    const isEnrollmentActive =
        Boolean(enrollment) && !TERMINAL_STATUSES.includes(enrollment.status);

    const closeEnrollmentPanel = () => {
        if (isEnrollmentActive) return;
        enrollmentRequestRef.current++;
        setSelectedStudent(null);
        setEnrollment(null);
        setError("");
    };

    const filteredStudents = students.filter((student) => {
        const term = search.trim().toLowerCase();

        if (!term) return true;

        return (
            String(student.student_id).toLowerCase().includes(term) ||
            (student.student_name || "").toLowerCase().includes(term) ||
            (student.email || "").toLowerCase().includes(term)
        );
    });

    const registeredCount = students.filter(
        (student) =>
            student.fingerprint_id !== null &&
            student.fingerprint_id !== undefined
    ).length;

    const pendingCount = students.length - registeredCount;

    return (
        <div className="flex min-h-screen overflow-x-hidden text-[#071B38]">
            <Sidenavbar />

            <div className="flex-1 flex flex-col min-w-0">
                <Topnavbar />

                <main className="px-5 sm:px-7 lg:px-10 pt-8 pb-12">
                    <div className="max-w-[1400px] mx-auto">
                        <div className="mb-8">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl bg-[#EAF1F9] flex items-center justify-center shrink-0">
                                    <Fingerprint
                                        size={28}
                                        className="text-[#00427C]"
                                    />
                                </div>

                                <div>
                                    <h1 className="text-2xl sm:text-3xl font-bold text-[#071B38]">
                                        Fingerprint Registration
                                    </h1>

                                    <p className="text-sm text-[#667085] mt-1">
                                        Manage and register student fingerprints through the R307S scanner.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <ScannerSetup />

                        {selectedStudent && (
                            <div className="mb-6">
                                <div className="bg-white w-full border-2 border-[#00427C] rounded-2xl shadow-sm overflow-hidden">
                                    <div className="px-6 py-5 border-b border-[#EAECF0] flex justify-between items-center">
                                        <div>
                                            <h3 className="font-bold text-lg text-[#071B38]">
                                                Register fingerprint
                                            </h3>

                                            <p className="text-xs text-[#667085] mt-1">
                                                Student ID: {selectedStudent.student_id}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={closeEnrollmentPanel}
                                            disabled={isEnrollmentActive}
                                            className="text-[#667085] hover:text-slate-900 disabled:opacity-30"
                                        >
                                            <X size={20} />
                                        </button>
                                    </div>

                                    <div className="p-6">
                                        <div className="bg-[#F8FAFC] border border-[#EAECF0] rounded-xl p-4 mb-6">
                                            <p className="text-xs text-[#667085]">
                                                Selected student
                                            </p>

                                            <p className="font-semibold text-[#071B38] mt-1">
                                                {selectedStudent.student_name}
                                            </p>

                                            <p className="text-sm text-[#667085] mt-1">
                                                {selectedStudent.email}
                                            </p>
                                        </div>

                                        {error && (
                                            <p className="mb-4 text-sm text-red-600">{error}</p>
                                        )}

                                        {!enrollment ? (
                                            <>
                                                <div className="text-center py-5">
                                                    <div className="w-20 h-20 rounded-2xl bg-[#EAF1F9] text-[#00427C] mx-auto flex items-center justify-center">
                                                        <Fingerprint size={42} />
                                                    </div>

                                                    <h4 className="font-bold text-[#071B38] mt-5">
                                                        Ready to scan
                                                    </h4>

                                                    <p className="text-sm text-[#667085] mt-2 leading-6 max-w-sm mx-auto">
                                                        Make sure the ESP32 and R307S scanner are powered on and connected to AAGS. The student will scan the same finger twice.
                                                    </p>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={handleStartEnrollment}
                                                    disabled={enrollmentLoading}
                                                    className="w-full h-12 rounded-xl bg-[#00427C] text-white font-semibold flex items-center justify-center gap-2 hover:bg-[#003560] disabled:opacity-50 transition"
                                                >
                                                    {enrollmentLoading ? (
                                                        <LoaderCircle
                                                            size={18}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Fingerprint size={19} />
                                                    )}

                                                    {enrollmentLoading
                                                        ? "Starting..."
                                                        : "Start fingerprint registration"}
                                                </button>
                                            </>
                                        ) : (
                                            <div className="text-center py-5">
                                                <div className="w-20 h-20 rounded-2xl bg-[#EAF1F9] text-[#00427C] mx-auto flex items-center justify-center">
                                                    {enrollment.status === "completed" ? (
                                                        <CheckCircle2
                                                            size={42}
                                                            className="text-green-600"
                                                        />
                                                    ) : enrollment.status === "failed" ? (
                                                        <AlertCircle
                                                            size={42}
                                                            className="text-red-600"
                                                        />
                                                    ) : (
                                                        <Fingerprint size={42} />
                                                    )}
                                                </div>

                                                <h4 className="font-bold text-[#071B38] mt-5">
                                                    {STATUS_LABELS[enrollment.status] || "Waiting for scanner"}
                                                </h4>

                                                <p className="text-sm text-[#667085] mt-2">
                                                    {enrollment.message ||
                                                        "Follow the instructions from the scanner."}
                                                </p>

                                                {isEnrollmentActive && (
                                                    <div className="mt-6 flex items-center justify-center gap-2 text-sm text-[#00427C]">
                                                        <LoaderCircle
                                                            size={17}
                                                            className="animate-spin"
                                                        />
                                                        Waiting for scanner response...
                                                    </div>
                                                )}

                                                {isEnrollmentActive && (
                                                    <button
                                                        type="button"
                                                        onClick={handleCancelEnrollment}
                                                        className="mt-4 text-sm font-semibold text-red-600 hover:underline"
                                                    >
                                                        Cancel registration
                                                    </button>
                                                )}

                                                {enrollment.status === "completed" && (
                                                    <p className="mt-5 text-sm font-semibold text-green-700">
                                                        Fingerprint ID: {enrollment.fingerprint_id}
                                                    </p>
                                                )}

                                                {enrollment.status === "failed" && (
                                                    <p className="mt-4 text-sm text-red-600">
                                                        {enrollment.error ||
                                                            "The fingerprint could not be registered."}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {enrollment && !isEnrollmentActive && (
                                        <div className="p-5 border-t border-[#EAECF0]">
                                            <button
                                                type="button"
                                                onClick={closeEnrollmentPanel}
                                                className="w-full h-11 rounded-xl bg-[#00427C] text-white text-sm font-semibold hover:bg-[#003560] transition"
                                            >
                                                Close
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <section className="bg-white border border-[#D0D5DD] rounded-2xl shadow-sm overflow-hidden">
                            <div className="px-6 py-5 border-b border-[#EAECF0] flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-lg font-bold text-[#071B38]">
                                        Student Fingerprint Records
                                    </h2>

                                    <p className="text-sm text-[#667085] mt-1">
                                        View registration status and enroll fingerprints.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => fetchStudents(true)}
                                    disabled={loading}
                                    className="h-10 px-4 rounded-lg border border-[#D0D5DD] text-sm text-[#344054] flex items-center gap-2 hover:bg-slate-50 disabled:opacity-50 transition"
                                >
                                    <RefreshCw
                                        size={15}
                                        className={loading ? "animate-spin" : ""}
                                    />
                                    Refresh
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-6 bg-[#F8FAFC]">
                                <div className="bg-white border border-[#EAECF0] rounded-xl p-5">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-[#667085] font-medium">
                                            Total students
                                        </p>
                                        <UserRound size={20} className="text-[#00427C]" />
                                    </div>

                                    <p className="text-3xl font-bold text-[#071B38] mt-3">
                                        {students.length}
                                    </p>
                                </div>

                                <div className="bg-white border border-[#EAECF0] rounded-xl p-5">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-[#667085] font-medium">
                                            Registered
                                        </p>
                                        <CheckCircle2
                                            size={20}
                                            className="text-[#039855]"
                                        />
                                    </div>

                                    <p className="text-3xl font-bold text-[#039855] mt-3">
                                        {registeredCount}
                                    </p>
                                </div>

                                <div className="bg-white border border-[#EAECF0] rounded-xl p-5">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm text-[#667085] font-medium">
                                            Not registered
                                        </p>
                                        <AlertCircle
                                            size={20}
                                            className="text-[#B54708]"
                                        />
                                    </div>

                                    <p className="text-3xl font-bold text-[#B54708] mt-3">
                                        {pendingCount}
                                    </p>
                                </div>
                            </div>

                            {error && (
                                <div className="mx-6 mt-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3 text-sm">
                                    <AlertCircle
                                        size={18}
                                        className="mt-0.5 shrink-0"
                                    />

                                    <span className="flex-1">
                                        {error}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => setError("")}
                                        className="hover:text-red-900"
                                    >
                                        <X size={17} />
                                    </button>
                                </div>
                            )}

                            <div className="p-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                                    <div>
                                        <h3 className="text-base font-bold text-[#071B38]">
                                            Student Directory
                                        </h3>

                                        <p className="text-xs text-[#667085] mt-1">
                                            Search and select a student to register a fingerprint.
                                        </p>
                                    </div>

                                    <div className="relative w-full sm:max-w-sm">
                                        <Search
                                            size={17}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]"
                                        />

                                        <input
                                            value={search}
                                            onChange={(event) =>
                                                setSearch(event.target.value)
                                            }
                                            placeholder="Search by ID, name or email..."
                                            className="w-full h-11 pl-10 pr-3 border border-[#D0D5DD] rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#00427C]/20"
                                        />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="py-16 text-center text-sm text-slate-500">
                                        <LoaderCircle
                                            size={25}
                                            className="animate-spin mx-auto mb-3"
                                        />
                                        Loading students...
                                    </div>
                                ) : filteredStudents.length === 0 ? (
                                    <div className="py-16 text-center">
                                        <UserRound
                                            size={32}
                                            className="mx-auto text-slate-300 mb-3"
                                        />

                                        <p className="text-sm font-semibold text-slate-600">
                                            No students found
                                        </p>

                                        <p className="text-xs text-slate-400 mt-1">
                                            Try another search term.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto border border-[#EAECF0] rounded-xl">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="bg-[#F9FAFB] border-b border-[#EAECF0]">
                                                    <th className="px-5 py-4 text-xs font-semibold text-[#667085]">
                                                        Student
                                                    </th>

                                                    <th className="px-5 py-4 text-xs font-semibold text-[#667085]">
                                                        Student ID
                                                    </th>

                                                    <th className="px-5 py-4 text-xs font-semibold text-[#667085]">
                                                        Fingerprint Status
                                                    </th>

                                                    <th className="px-5 py-4 text-xs font-semibold text-[#667085] text-right">
                                                        Action
                                                    </th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {filteredStudents.map((student) => {
                                                    const registered =
                                                        student.fingerprint_id !== null &&
                                                        student.fingerprint_id !== undefined;

                                                    return (
                                                        <tr
                                                            key={student.student_id}
                                                            className="border-b border-[#EAECF0] last:border-0 hover:bg-[#F9FAFB] transition-colors"
                                                        >
                                                            <td className="px-5 py-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="w-10 h-10 rounded-xl bg-[#EAF1F9] flex items-center justify-center text-[#00427C] shrink-0">
                                                                        <UserRound size={19} />
                                                                    </div>

                                                                    <div className="min-w-0">
                                                                        <p className="text-sm font-semibold text-[#071B38]">
                                                                            {student.student_name}
                                                                        </p>

                                                                        <p className="text-xs text-[#667085] mt-1">
                                                                            {student.email}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            <td className="px-5 py-4 text-sm text-[#344054] font-medium">
                                                                {student.student_id}
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                {registered ? (
                                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-700 px-3 py-1.5 text-xs font-medium">
                                                                        <CheckCircle2 size={14} />
                                                                        Registered · ID {student.fingerprint_id}
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 px-3 py-1.5 text-xs font-medium">
                                                                        Not registered
                                                                    </span>
                                                                )}
                                                            </td>

                                                            <td className="px-5 py-4 text-right">
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        registered ||
                                                                        isEnrollmentActive
                                                                    }
                                                                    onClick={() => {
                                                                        enrollmentRequestRef.current++;
                                                                        setError("");
                                                                        setEnrollment(null);
                                                                        setSelectedStudent(student);
                                                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                                                    }}
                                                                    className="px-4 py-2.5 rounded-lg bg-[#00427C] text-white text-xs font-semibold hover:bg-[#003560] disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                                >
                                                                    {registered
                                                                        ? "Already registered"
                                                                        : "Register fingerprint"}
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default FingerprintRegistrationPanel;