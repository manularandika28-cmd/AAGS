
import React, { useEffect, useState, useCallback } from "react";
import Sidenavbar from "../../components/Sidenavbar";
import Topnavbar from "../../components/Topnavbar";
import { useAuth } from "../../context/AuthContext";

import {
    CalendarDays,
    CalendarRange,
    Clock,
    Upload,
    FileSpreadsheet,
    FileText,
    GraduationCap,
    RefreshCw,
    CheckCircle2,
    AlertCircle,
    Archive,
    Plus,
    X,
    Eye,
    Play,
    Building2,
    BookOpen,
    Users,
    Loader2,
    Info,
    Save,
    UserCheck,
    UserX,
    Link2,
    RotateCcw,
} from "lucide-react";

const API_BASE = "http://localhost:3000/api/admin/academic-timetable";

const DEPARTMENTS = [
    { id: 1, code: "ICT", name: "Information and Communication Technology" },
    { id: 2, code: "ET", name: "Environmental Technology" },
    { id: 3, code: "IAT", name: "Instrumentation & Automation Technology" },
    { id: 4, code: "AT", name: "Agricultural Technology" },
];

const ACCEPTED_FILES = ".csv,.xlsx,.xls";

const initialSemester = {
    semester_name: "",
    academic_year: "",
    start_date: "",
    end_date: "",
};

const statusStyles = {
    Active: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    Archived: "bg-gray-500/10 text-gray-400 border-gray-500/20",
    Draft: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    Ready: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
};

const inputClass =
    "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-primary)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-blue-500";

function StatusBadge({ status }) {
    const style =
        statusStyles[status] ||
        "bg-blue-500/10 text-blue-500 border-blue-500/20";

    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${style}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {status || "Unknown"}
        </span>
    );
}

function SectionHeading({ icon: Icon, title, description, action }) {
    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-color)]">
                    <Icon size={21} className="text-[var(--text-primary)]" />
                </div>
                <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">{title}</h2>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">{description}</p>
                </div>
            </div>
            {action}
        </div>
    );
}

function DepartmentUploadCard({
    department,
    selectedFile,
    preview,
    loading,
    onFileChange,
    onPreview,
    onConfirm,
    onClear,
    onMappings,
}) {
    const hasErrors = (preview?.errors?.length || 0) > 0;
    const hasConflicts = (preview?.conflicts?.length || 0) > 0;

    return (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center border border-[var(--border-color)]">
                        <Building2 size={21} className="text-[var(--text-primary)]" />
                    </div>
                    <div>
                        <h3 className="font-bold text-[var(--text-primary)]">{department.code}</h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-5">{department.name}</p>
                    </div>
                </div>
                {preview && (
                    <StatusBadge status={hasErrors || hasConflicts ? "Draft" : "Ready"} />
                )}
            </div>

            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 text-center hover:border-blue-500/50 transition">
                <Upload size={24} className="mx-auto mb-2 text-[var(--text-secondary)]" />
                <p className="text-sm font-semibold text-[var(--text-primary)]">Select timetable file</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">CSV, XLS or XLSX</p>
                <input
                    type="file"
                    accept={ACCEPTED_FILES}
                    className="hidden"
                    onChange={(event) => onFileChange(department.code, event.target.files?.[0])}
                />
            </label>

            {selectedFile && (
                <div className="flex items-center gap-2 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-color)] p-3">
                    <FileSpreadsheet size={18} className="text-blue-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">{selectedFile.name}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <button type="button" onClick={() => onClear(department.code)} className="p-1 rounded-md hover:bg-[var(--surface-primary)] text-[var(--text-secondary)]" title="Remove file">
                        <X size={16} />
                    </button>
                </div>
            )}

            {preview && (
                <div className="grid grid-cols-3 gap-2">
                    {[
                        ["Rows", preview.total_rows ?? 0, "text-[var(--text-primary)]"],
                        ["Valid", preview.valid_rows ?? 0, "text-emerald-500"],
                        ["Issues", (preview.errors?.length || 0) + (preview.conflicts?.length || 0), "text-red-500"],
                    ].map(([label, value, color]) => (
                        <div key={label} className="rounded-lg bg-[var(--surface-secondary)] p-3 text-center">
                            <p className={`text-lg font-bold ${color}`}>{value}</p>
                            <p className="text-xs text-[var(--text-secondary)]">{label}</p>
                        </div>
                    ))}
                </div>
            )}

            {preview && (hasErrors || hasConflicts) && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                    <div className="flex items-center gap-2 text-red-500 text-sm font-semibold">
                        <AlertCircle size={16} />
                        Import validation failed
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                        {[...(preview.errors || []), ...(preview.conflicts || [])].slice(0, 5).map((issue, index) => (
                            <li key={index}>
                                • {typeof issue === "string" ? issue : issue.message || JSON.stringify(issue)}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {preview && !hasErrors && !hasConflicts && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-500 flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    File validated successfully
                </div>
            )}

            <div className="grid grid-cols-2 gap-2 mt-auto">
                <button
                    type="button"
                    disabled={!selectedFile || loading}
                    onClick={() => onPreview(department.code)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold bg-[var(--surface-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] hover:opacity-80 disabled:opacity-40"
                >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Eye size={16} />}
                    Preview
                </button>
                <button
                    type="button"
                    disabled={!preview?.import_id || hasErrors || hasConflicts || loading}
                    onClick={() => onConfirm(department.code)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
                >
                    <CheckCircle2 size={16} />
                    Confirm Import
                </button>
            </div>

            <button
                type="button"
                onClick={() => onMappings(department)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
            >
                <Users size={16} />
                Manage Lecturer Abbreviations
            </button>
        </div>
    );
}

function LecturerMappingPanel({
    department,
    mappings,
    lecturers,
    loading,
    saving,
    onChange,
    onSave,
    onClose,
    onReload,
}) {
    const resolvedCount = mappings.filter(
        (mapping) => mapping.mapping_type !== "unassigned"
    ).length;

    const unresolvedCount = mappings.length - resolvedCount;

    const updateMapping = (abbr, changes) => {
        onChange((previous) =>
            previous.map((mapping) =>
                mapping.lecturer_abbr === abbr
                    ? { ...mapping, ...changes }
                    : mapping
            )
        );
    };

    return (
        <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-color)]">
                        <Link2 size={21} />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-[var(--text-primary)]">
                            Lecturer Abbreviation Mapping — {department.code}
                        </h2>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Connect timetable abbreviations to lecturer accounts or identify visiting lecturers and external units.
                        </p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={onReload} disabled={loading} className="p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]">
                        <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
                    </button>
                    <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]">
                        <X size={17} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
                    <p className="text-2xl font-bold text-emerald-500">{resolvedCount}</p>
                    <p className="text-xs text-[var(--text-secondary)]">Resolved abbreviations</p>
                </div>
                <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
                    <p className="text-2xl font-bold text-amber-500">{unresolvedCount}</p>
                    <p className="text-xs text-[var(--text-secondary)]">Awaiting classification</p>
                </div>
            </div>

            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 mb-5">
                <div className="flex gap-2 items-start text-sm text-[var(--text-secondary)]">
                    <Info size={17} className="text-blue-500 shrink-0 mt-0.5" />
                    <p>
                        Mapping identifies who an abbreviation represents. It does not automatically assign that lecturer to a course or modify the existing course_lecturers table. Do not guess unknown identities.
                    </p>
                </div>
            </div>

            {loading ? (
                <div className="py-12 text-center text-[var(--text-secondary)]">
                    <Loader2 size={25} className="animate-spin mx-auto mb-2" />
                    Loading lecturer abbreviations...
                </div>
            ) : mappings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-color)] p-8 text-center">
                    <Users size={28} className="mx-auto mb-3 text-[var(--text-secondary)]" />
                    <p className="font-semibold text-[var(--text-primary)]">No abbreviations found</p>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                        Import timetable rows for this department before configuring mappings.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {mappings.map((mapping) => (
                        <div key={mapping.lecturer_abbr} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-4">
                            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                                <div className="lg:w-24 shrink-0">
                                    <p className="text-xs text-[var(--text-secondary)] mb-1">Abbreviation</p>
                                    <p className="font-bold text-lg text-[var(--text-primary)]">{mapping.lecturer_abbr}</p>
                                </div>

                                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                                            Mapping Type
                                        </label>
                                        <select
                                            value={mapping.mapping_type || "unassigned"}
                                            onChange={(event) => updateMapping(mapping.lecturer_abbr, {
                                                mapping_type: event.target.value,
                                                lecturer_id: "",
                                                external_label: "",
                                            })}
                                            className={inputClass}
                                        >
                                            <option value="unassigned">Unassigned / Unknown</option>
                                            <option value="lecturer">Existing Lecturer Account</option>
                                            <option value="visiting">Visiting Lecturer</option>
                                            <option value="external_unit">External Unit / Department</option>
                                        </select>
                                    </div>

                                    {mapping.mapping_type === "lecturer" ? (
                                        <div>
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                                                Lecturer Account
                                            </label>
                                            <select
                                                value={mapping.lecturer_id || ""}
                                                onChange={(event) => updateMapping(mapping.lecturer_abbr, {
                                                    lecturer_id: event.target.value,
                                                })}
                                                className={inputClass}
                                            >
                                                <option value="">Select lecturer</option>
                                                {lecturers.map((lecturer) => (
                                                    <option key={lecturer.lecturer_id} value={lecturer.lecturer_id}>
                                                        {lecturer.name} — {lecturer.email}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    ) : mapping.mapping_type === "visiting" || mapping.mapping_type === "external_unit" ? (
                                        <div>
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                                                {mapping.mapping_type === "visiting" ? "Visiting Lecturer Name" : "External Unit Name"}
                                            </label>
                                            <input
                                                value={mapping.external_label || ""}
                                                onChange={(event) => updateMapping(mapping.lecturer_abbr, {
                                                    external_label: event.target.value,
                                                })}
                                                placeholder={mapping.mapping_type === "visiting" ? "Enter verified lecturer name" : "Enter unit name"}
                                                className={inputClass}
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex items-center text-xs text-[var(--text-secondary)]">
                                            <UserX size={16} className="mr-2 shrink-0" />
                                            Identity has not been established.
                                        </div>
                                    )}
                                </div>

                                <div className="lg:w-28 shrink-0">
                                    {mapping.mapping_type !== "unassigned" ? (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                                            <UserCheck size={15} /> Classified
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-500">
                                            <AlertCircle size={15} /> Unresolved
                                        </span>
                                    )}
                                </div>
                            </div>
                            {mapping.department_name && (
                                <p className="text-xs text-[var(--text-secondary)] mt-3">
                                    Account department: {mapping.department_name}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {mappings.length > 0 && (
                <div className="flex flex-col sm:flex-row justify-end gap-3 mt-6">
                    <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-[var(--border-color)] text-sm font-semibold text-[var(--text-primary)]">
                        Close
                    </button>
                    <button
                        type="button"
                        onClick={onSave}
                        disabled={saving || loading}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
                    >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                        Save Lecturer Mappings
                    </button>
                </div>
            )}
        </section>
    );
}

export default function AcademicTimetable() {
    const { user } = useAuth();

    const [semesters, setSemesters] = useState([]);
    const [semesterForm, setSemesterForm] = useState(initialSemester);
    const [showSemesterForm, setShowSemesterForm] = useState(false);

    const [calendarFile, setCalendarFile] = useState(null);
    const [calendarPreview, setCalendarPreview] = useState(null);

    const [departmentFiles, setDepartmentFiles] = useState({});
    const [departmentPreviews, setDepartmentPreviews] = useState({});
    const [loadingDepartments, setLoadingDepartments] = useState({});

    const [selectedSemester, setSelectedSemester] = useState("");
    const [syncStrategy, setSyncStrategy] = useState("replace_future");

    const [loading, setLoading] = useState(false);
    const [loadingSemesters, setLoadingSemesters] = useState(true);
    const [message, setMessage] = useState(null);

    const [mappingDepartment, setMappingDepartment] = useState(null);
    const [lecturerMappings, setLecturerMappings] = useState([]);
    const [lecturers, setLecturers] = useState([]);
    const [loadingMappings, setLoadingMappings] = useState(false);
    const [savingMappings, setSavingMappings] = useState(false);

    const accessToken =
        user?.accessToken ||
        JSON.parse(sessionStorage.getItem("authSession") || "{}")?.accessToken;

    const request = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                ...options.headers,
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || data.error || `Request failed (${response.status})`);
        }

        return data;
    }, [accessToken]);

    const showMessage = (type, text) => {
        setMessage({ type, text });
        window.setTimeout(() => setMessage(null), 5000);
    };

    const loadSemesters = async () => {
        setLoadingSemesters(true);
        try {
            const data = await request(`${API_BASE}/semesters`);
            const list = data.semesters || data.data?.semesters || [];
            setSemesters(list);

            const active = list.find((semester) => semester.status === "Active");
            if (active && !selectedSemester) {
                setSelectedSemester(String(active.semester_id));
            }
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoadingSemesters(false);
        }
    };

    useEffect(() => {
        loadSemesters();
    }, []);

    const createSemester = async (event) => {
        event.preventDefault();

        if (new Date(semesterForm.start_date) > new Date(semesterForm.end_date)) {
            showMessage("error", "Semester end date must be after its start date.");
            return;
        }

        setLoading(true);
        try {
            await request(`${API_BASE}/semesters`, {
                method: "POST",
                body: JSON.stringify(semesterForm),
            });

            showMessage("success", "Semester created successfully.");
            setSemesterForm(initialSemester);
            setShowSemesterForm(false);
            await loadSemesters();
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoading(false);
        }
    };

    const activateSemester = async (semesterId) => {
        setLoading(true);
        try {
            await request(`${API_BASE}/semesters/${semesterId}/activate`, { method: "PUT" });
            showMessage("success", "Semester activated.");
            await loadSemesters();
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoading(false);
        }
    };

    const archiveSemester = async (semesterId) => {
        if (!window.confirm("Archive this semester? Existing sessions and attendance must be preserved.")) return;

        setLoading(true);
        try {
            await request(`${API_BASE}/semesters/${semesterId}/archive`, { method: "PUT" });
            showMessage("success", "Semester archived.");
            await loadSemesters();
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDepartmentFile = (code, file) => {
        if (!file) return;

        setDepartmentFiles((previous) => ({ ...previous, [code]: file }));
        setDepartmentPreviews((previous) => ({ ...previous, [code]: null }));
    };

    const clearDepartmentFile = (code) => {
        setDepartmentFiles((previous) => ({ ...previous, [code]: null }));
        setDepartmentPreviews((previous) => ({ ...previous, [code]: null }));
    };

    const previewDepartment = async (code) => {
        const file = departmentFiles[code];

        if (!file || !selectedSemester) {
            showMessage("error", "Select a semester and timetable file first.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("semester_id", selectedSemester);
        formData.append("sync_strategy", syncStrategy);

        setLoadingDepartments((previous) => ({ ...previous, [code]: true }));

        try {
            const data = await request(`${API_BASE}/timetables/${code}/preview`, {
                method: "POST",
                body: formData,
            });

            const previewData = data.preview || data;
            const importId = data.import_id ?? previewData.import_id ?? null;

            if (!importId) {
                throw new Error("The preview response did not contain an import_id. Check timetableImportController.js.");
            }

            setDepartmentPreviews((previous) => ({
                ...previous,
                [code]: { ...previewData, import_id: importId },
            }));

            showMessage("success", `${code} timetable preview generated.`);
        } catch (error) {
            setDepartmentPreviews((previous) => ({ ...previous, [code]: null }));
            showMessage("error", error.message);
        } finally {
            setLoadingDepartments((previous) => ({ ...previous, [code]: false }));
        }
    };

    const confirmDepartmentImport = async (code) => {
        const preview = departmentPreviews[code];

        if (!preview?.import_id) {
            showMessage("error", "Generate a timetable preview before confirming.");
            return;
        }

        if (!window.confirm(
            `Confirm importing the ${code} timetable?\n\nImport ID: ${preview.import_id}\n\nThe server will recheck conflicts before saving.`
        )) return;

        setLoadingDepartments((previous) => ({ ...previous, [code]: true }));

        try {
            const data = await request(`${API_BASE}/timetables/${code}/confirm`, {
                method: "POST",
                body: JSON.stringify({ import_id: preview.import_id }),
            });

            showMessage("success", data.message || `${code} timetable imported successfully.`);
            setDepartmentPreviews((previous) => ({ ...previous, [code]: null }));
            setDepartmentFiles((previous) => ({ ...previous, [code]: null }));
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoadingDepartments((previous) => ({ ...previous, [code]: false }));
        }
    };

    const previewCalendar = async () => {
        if (!calendarFile) {
            showMessage("error", "Select an academic calendar file.");
            return;
        }

        const formData = new FormData();
        formData.append("file", calendarFile);

        setLoading(true);
        try {
            const data = await request(`${API_BASE}/calendar/preview`, {
                method: "POST",
                body: formData,
            });
            setCalendarPreview(data.preview || data);
            showMessage("success", "Calendar preview generated.");
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoading(false);
        }
    };

   

const generateSessions = async () => {
    if (!selectedSemester) {
        showMessage("error", "Select an academic semester.");
        return;
    }

    if (!window.confirm(
        "Generate dated sessions for ICT, ET, IAT and AT using the confirmed timetable entries? Existing sessions and attendance records will be preserved."
    )) {
        return;
    }

    setLoading(true);

    try {
        const data = await request(
            `${API_BASE}/sessions/generate`,
            {
                method: "POST",
                body: JSON.stringify({
                    semester_id: Number(selectedSemester),
                }),
            }
        );

        if (!data.success) {
            throw new Error(
                data.message || "Session generation failed."
            );
        }

        const totals = data.summary?.totals || {};

        showMessage(
            "success",
            `Generation completed. Created: ${totals.created_sessions || 0}, reused: ${totals.reused_sessions || 0}, lecturer assignments: ${totals.lecturer_assignments_created || 0}.`
        );

    } catch (error) {
        showMessage(
            "error",
            error.message || "Failed to generate sessions."
        );
    } finally {
        setLoading(false);
    }
};



    const loadLecturerMappings = async (department) => {
        setMappingDepartment(department);
        setLoadingMappings(true);
        setLecturerMappings([]);
        setLecturers([]);

        try {
            const data = await request(
                `${API_BASE}/timetables/${department.code}/lecturer-mappings`
            );

            setLecturerMappings(data.mappings || data.data?.mappings || []);
            setLecturers(data.lecturers || data.data?.lecturers || []);
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setLoadingMappings(false);
        }
    };

    const saveLecturerMappings = async () => {
        if (!mappingDepartment) return;

        for (const mapping of lecturerMappings) {
            if (
                mapping.mapping_type === "lecturer" &&
                !mapping.lecturer_id
            ) {
                showMessage("error", `Select a lecturer account for ${mapping.lecturer_abbr}.`);
                return;
            }

            if (
                ["visiting", "external_unit"].includes(mapping.mapping_type) &&
                !mapping.external_label?.trim()
            ) {
                showMessage("error", `Enter a name or label for ${mapping.lecturer_abbr}.`);
                return;
            }
        }

        setSavingMappings(true);

        try {
            await request(
                `${API_BASE}/timetables/${mappingDepartment.code}/lecturer-mappings`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        mappings: lecturerMappings.map((mapping) => ({
                            lecturer_abbr: mapping.lecturer_abbr,
                            mapping_type: mapping.mapping_type || "unassigned",
                            lecturer_id: mapping.mapping_type === "lecturer"
                                ? Number(mapping.lecturer_id)
                                : null,
                            external_label: ["visiting", "external_unit"].includes(mapping.mapping_type)
                                ? mapping.external_label?.trim() || null
                                : null,
                        })),
                    }),
                }
            );

            showMessage("success", `${mappingDepartment.code} lecturer mappings saved.`);
            await loadLecturerMappings(mappingDepartment);
        } catch (error) {
            showMessage("error", error.message);
        } finally {
            setSavingMappings(false);
        }
    };

    const activeSemester = semesters.find(
        (semester) => String(semester.semester_id) === selectedSemester
    );

    return (
        <div className="app-layout min-h-screen text-[var(--text-primary)] font-sans antialiased">
            <Sidenavbar />

            <div className="app-main min-w-0 min-h-screen">
                <Topnavbar />

                <main className="page-container admin-page p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-8 flex-1">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                        <div>
                            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] mb-2">
                                <GraduationCap size={17} />
                                Administration
                                <span>/</span>
                                Academic Management
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                                Academic Timetable & Sessions
                            </h1>
                            <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
                                Manage semesters, import department timetables, map lecturer identities and generate dated sessions.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={loadSemesters}
                            disabled={loadingSemesters}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-primary)] text-sm font-semibold text-[var(--text-primary)] hover:opacity-80"
                        >
                            <RefreshCw size={16} className={loadingSemesters ? "animate-spin" : ""} />
                            Refresh
                        </button>
                    </div>

                    {message && (
                        <div className={`flex items-start gap-3 p-4 rounded-xl border ${
                            message.type === "error"
                                ? "border-red-500/20 bg-red-500/5 text-red-500"
                                : "border-emerald-500/20 bg-emerald-500/5 text-emerald-500"
                        }`}>
                            {message.type === "error" ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
                            <p className="text-sm font-medium">{message.text}</p>
                            <button type="button" onClick={() => setMessage(null)} className="ml-auto">
                                <X size={17} />
                            </button>
                        </div>
                    )}

                    {mappingDepartment && (
                        <LecturerMappingPanel
                            department={mappingDepartment}
                            mappings={lecturerMappings}
                            lecturers={lecturers}
                            loading={loadingMappings}
                            saving={savingMappings}
                            onChange={setLecturerMappings}
                            onSave={saveLecturerMappings}
                            onClose={() => setMappingDepartment(null)}
                            onReload={() => loadLecturerMappings(mappingDepartment)}
                        />
                    )}

                    <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
                        <SectionHeading
                            icon={CalendarRange}
                            title="Academic Semester Management"
                            description="Create, activate, and archive academic semesters."
                            action={
                                <button
                                    type="button"
                                    onClick={() => setShowSemesterForm(!showSemesterForm)}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                                >
                                    <Plus size={17} />
                                    Create Semester
                                </button>
                            }
                        />

                        {showSemesterForm && (
                            <form onSubmit={createSemester} className="mb-6 rounded-xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5">
                                <h3 className="font-bold text-[var(--text-primary)] mb-4">New Academic Semester</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {[
                                        ["Semester Name", "semester_name", "text", "Semester 1"],
                                        ["Academic Year", "academic_year", "text", "2026-2027"],
                                        ["Start Date", "start_date", "date", ""],
                                        ["End Date", "end_date", "date", ""],
                                    ].map(([label, field, type, placeholder]) => (
                                        <div key={field}>
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">{label}</label>
                                            <input
                                                required
                                                type={type}
                                                placeholder={placeholder}
                                                min={field === "end_date" ? semesterForm.start_date || undefined : undefined}
                                                value={semesterForm[field]}
                                                onChange={(event) => setSemesterForm((previous) => ({
                                                    ...previous,
                                                    [field]: event.target.value,
                                                }))}
                                                className={inputClass}
                                            />
                                        </div>
                                    ))}
                                </div>
                                <div className="flex justify-end gap-3 mt-5">
                                    <button type="button" onClick={() => setShowSemesterForm(false)} className="px-4 py-2 rounded-xl border border-[var(--border-color)] text-sm font-semibold">Cancel</button>
                                    <button type="submit" disabled={loading} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-50">
                                        {loading ? "Saving..." : "Create Semester"}
                                    </button>
                                </div>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {loadingSemesters ? (
                                <div className="col-span-full py-10 text-center text-[var(--text-secondary)]">
                                    <Loader2 size={24} className="animate-spin mx-auto mb-2" />
                                    Loading semesters...
                                </div>
                            ) : semesters.length === 0 ? (
                                <div className="col-span-full rounded-xl border border-dashed border-[var(--border-color)] p-8 text-center">
                                    <CalendarDays size={30} className="mx-auto text-[var(--text-secondary)] mb-3" />
                                    <p className="font-semibold text-[var(--text-primary)]">No academic semesters found</p>
                                    <p className="text-sm text-[var(--text-secondary)] mt-1">Create a semester to begin timetable management.</p>
                                </div>
                            ) : semesters.map((semester) => (
                                <div key={semester.semester_id} className={`rounded-xl border p-4 ${
                                    String(semester.semester_id) === selectedSemester
                                        ? "border-blue-500/50 bg-blue-500/5"
                                        : "border-[var(--border-color)] bg-[var(--surface-secondary)]"
                                }`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="font-bold text-[var(--text-primary)]">{semester.semester_name}</h3>
                                            <p className="text-xs text-[var(--text-secondary)] mt-1">Academic Year {semester.academic_year}</p>
                                        </div>
                                        <StatusBadge status={semester.status} />
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-4">
                                        <CalendarDays size={14} />
                                        {semester.start_date ? new Date(semester.start_date).toLocaleDateString() : "—"}
                                        <span>to</span>
                                        {semester.end_date ? new Date(semester.end_date).toLocaleDateString() : "—"}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 mt-4">
                                        <button type="button" onClick={() => setSelectedSemester(String(semester.semester_id))} className="px-3 py-2 rounded-lg text-xs font-semibold border border-[var(--border-color)] text-[var(--text-primary)]">
                                            Select
                                        </button>
                                        {semester.status !== "Active" && (
                                            <button type="button" onClick={() => activateSemester(semester.semester_id)} disabled={loading} className="px-3 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white disabled:opacity-50">
                                                Activate
                                            </button>
                                        )}
                                        {semester.status !== "Archived" && (
                                            <button type="button" onClick={() => archiveSemester(semester.semester_id)} disabled={loading} className="px-3 py-2 rounded-lg text-xs font-semibold text-amber-500 border border-amber-500/20">
                                                <Archive size={13} className="inline mr-1" />
                                                Archive
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
                        <SectionHeading
                            icon={FileText}
                            title="University Academic Calendar"
                            description="Preview the official academic calendar."
                        />
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-center">
                            <label className="cursor-pointer rounded-xl border-2 border-dashed border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 flex items-center gap-4 hover:border-blue-500/50">
                                <div className="p-3 rounded-xl bg-[var(--surface-primary)] border border-[var(--border-color)]">
                                    <FileText size={24} className="text-blue-500" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                                        {calendarFile ? calendarFile.name : "Choose Academic Calendar PDF"}
                                    </p>
                                    <p className="text-xs text-[var(--text-secondary)] mt-1">PDF or spreadsheet containing the official university schedule</p>
                                </div>
                                <input
                                    type="file"
                                    accept=".pdf,.xlsx,.xls,.csv"
                                    className="hidden"
                                    onChange={(event) => {
                                        setCalendarFile(event.target.files?.[0] || null);
                                        setCalendarPreview(null);
                                    }}
                                />
                            </label>
                            <button type="button" onClick={previewCalendar} disabled={!calendarFile || loading} className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-40">
                                {loading ? <Loader2 size={17} className="animate-spin" /> : <Eye size={17} />}
                                Preview Calendar
                            </button>
                        </div>
                        {calendarPreview && (
                            <div className="mt-5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-4">
                                <div className="flex items-center gap-2 text-emerald-500 font-semibold text-sm mb-3">
                                    <CheckCircle2 size={17} />
                                    Calendar Preview
                                </div>
                                <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                                    {JSON.stringify(calendarPreview, null, 2)}
                                </pre>
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
                        <SectionHeading
                            icon={FileSpreadsheet}
                            title="Department Timetable Import"
                            description="Upload each department timetable separately and validate its recurring timetable rules."
                        />

                        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 mb-6">
                            <div className="flex items-start gap-3">
                                <Info size={19} className="text-blue-500 mt-0.5" />
                                <div className="text-sm text-[var(--text-secondary)]">
                                    <p className="font-semibold text-[var(--text-primary)] mb-1">Import workflow</p>
                                    <p>
                                        Select a semester, upload a department timetable, preview the parsed schedule, resolve validation errors and conflicts, then confirm the import. Lecturer abbreviations can be classified separately. Existing sessions and attendance records must be preserved.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                            <div>
                                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Target Academic Semester</label>
                                <select
                                    value={selectedSemester}
                                    onChange={(event) => {
                                        setSelectedSemester(event.target.value);
                                        setDepartmentPreviews({});
                                    }}
                                    className={inputClass}
                                >
                                    <option value="">Select semester</option>
                                    {semesters.map((semester) => (
                                        <option key={semester.semester_id} value={semester.semester_id}>
                                            {semester.semester_name} - {semester.academic_year} ({semester.status})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">Synchronization Strategy</label>
                                <select
                                    value={syncStrategy}
                                    onChange={(event) => {
                                        setSyncStrategy(event.target.value);
                                        setDepartmentPreviews({});
                                    }}
                                    className={inputClass}
                                >
                                    <option value="replace_future">Replace future timetable rules</option>
                                    <option value="merge">Merge with existing timetable rules</option>
                                    <option value="append">Add new timetable rules only</option>
                                </select>
                            </div>
                        </div>

                        {activeSemester && (
                            <p className="text-xs text-emerald-500 mb-5 flex items-center gap-2">
                                <CheckCircle2 size={14} />
                                Selected: {activeSemester.semester_name} ({activeSemester.academic_year})
                            </p>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {DEPARTMENTS.map((department) => (
                                <DepartmentUploadCard
                                    key={department.code}
                                    department={department}
                                    selectedFile={departmentFiles[department.code]}
                                    preview={departmentPreviews[department.code]}
                                    loading={loadingDepartments[department.code]}
                                    onFileChange={handleDepartmentFile}
                                    onPreview={previewDepartment}
                                    onConfirm={confirmDepartmentImport}
                                    onClear={clearDepartmentFile}
                                    onMappings={loadLecturerMappings}
                                />
                            ))}
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
                        <SectionHeading
                            icon={Clock}
                            title="Generate Actual Sessions"
                            description="Convert confirmed recurring timetable rules into dated sessions."
                        />
                        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-center">
                            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5">
                                <div className="flex items-start gap-3">
                                    <div className="p-3 rounded-xl bg-[var(--surface-primary)] border border-[var(--border-color)]">
                                        <CalendarDays size={23} />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-[var(--text-primary)]">Recurring Rules → Dated Sessions</h3>
                                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                                            Generate scheduled sessions using the semester date range, teaching weeks, holidays and confirmed department timetable rules.
                                        </p>
                                        <p className="text-xs text-amber-500 mt-3">
                                            Generation should be idempotent and preserve existing session attendance history.
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={generateSessions}
                                disabled={!selectedSemester || loading}
                                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-40"
                            >
                                {loading ? <Loader2 size={17} className="animate-spin" /> : <Play size={17} />}
                                Generate Sessions
                            </button>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-primary)] p-5 sm:p-6">
                        <SectionHeading
                            icon={BookOpen}
                            title="Academic Scheduling Workflow"
                            description="Recommended order of operations for semester setup."
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                            {[
                                {
                                    step: "01",
                                    title: "Create Semester",
                                    text: "Set the academic year, semester name and teaching date range.",
                                },
                                {
                                    step: "02",
                                    title: "Import Calendar",
                                    text: "Identify university holidays, teaching periods and examination weeks.",
                                },
                                {
                                    step: "03",
                                    title: "Import & Map",
                                    text: "Upload ICT, ET, IAT and AT timetables and classify lecturer abbreviations.",
                                },
                                {
                                    step: "04",
                                    title: "Generate Sessions",
                                    text: "Create dated sessions for lecturer and student timetables.",
                                },
                            ].map((item) => (
                                <div key={item.step} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-4">
                                    <span className="text-xs font-bold text-blue-500">STEP {item.step}</span>
                                    <h3 className="font-bold text-sm text-[var(--text-primary)] mt-2">{item.title}</h3>
                                    <p className="text-xs text-[var(--text-secondary)] mt-2 leading-5">{item.text}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </main>
            </div>
        </div>
    );
}
