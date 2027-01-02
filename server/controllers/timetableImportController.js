import crypto from "crypto";
import XLSX from "xlsx";
import { pool } from "../db.js";

const DEPARTMENTS = {
    ICT: 1,
    ET: 2,
    IAT: 3,
    AT: 4,
};

const VALID_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const DAY_ORDER = new Map(
    VALID_DAYS.map((day, index) => [day, index])
);

const HEADER_ALIASES = {
    level: ["level", "academiclevel", "year"],
    semester: ["semester", "semestername"],
    day: ["day", "dayofweek"],
    time: ["time", "duration", "sessiontime"],
    courseCode: ["coursecode", "code"],
    courseTitle: ["coursetitle", "coursename", "subject"],
    sessionType: ["sessiontype", "type"],
    lecturerAbbr: [
        "lecturerabbreviation",
        "lecturerabbr",
        "lecturerabbrev",
        "abbr",
    ],
    lecturerName: ["lecturername", "lecturers"],
    room: ["room", "location", "venue"],
};

const REQUIRED_FIELDS = [
    "level",
    "semester",
    "day",
    "time",
    "courseCode",
    "courseTitle",
];

const normalizeText = (value) =>
    String(value ?? "").trim().replace(/\s+/g, " ");

const normalizeHeader = (value) =>
    normalizeText(value).toLowerCase().replace(/[^a-z0-9]/g, "");

const getUserId = (user) => {
    const value = Number(user?.id ?? user?.user_id);

    return Number.isInteger(value) && value > 0 ? value : null;
};

const normalizeLevel = (value) => {
    const text = normalizeText(value);
    const match = text.match(/^Level\s+(.+)$/i);

    if (!match) return text;

    const roman = {
        I: "1",
        II: "2",
        III: "3",
        IV: "4",
    };

    const level = match[1].trim().toUpperCase();

    return `Level ${roman[level] || level}`;
};

const normalizeSemester = (value) => {
    const text = normalizeText(value);
    const match = text.match(/^Semester\s+(.+)$/i);

    return match ? `Semester ${match[1].trim()}` : text;
};

const normalizeDay = (value) => {
    const text = normalizeText(value).toLowerCase();

    return (
        VALID_DAYS.find((day) => day.toLowerCase() === text) || null
    );
};

/**
 * Converts a 12-hour time into HH:mm.
 *
 * Examples:
 * 8.00 AM -> 08:00
 * 12.00 PM -> 12:00
 * 1.30 PM -> 13:30
 */
const parseClock = (value, inheritedMeridiem = null) => {
    const text = normalizeText(value).toUpperCase();

    const match = text.match(
        /^(\d{1,2})(?:[.:](\d{1,2}))?\s*(AM|PM)?$/
    );

    if (!match) return null;

    let hour = Number(match[1]);
    const minute = Number(match[2] || 0);
    const meridiem = match[3] || inheritedMeridiem;

    if (
        !Number.isInteger(hour) ||
        hour < 1 ||
        hour > 12 ||
        !Number.isInteger(minute) ||
        minute < 0 ||
        minute > 59
    ) {
        return null;
    }

    if (meridiem === "AM") {
        hour = hour === 12 ? 0 : hour;
    } else if (meridiem === "PM") {
        hour = hour === 12 ? 12 : hour + 12;
    } else {
        return null;
    }

    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
};

/**
 * Supports formats such as:
 * 8.00-9.00 AM
 * 11.00-12.00 PM
 * 1.00-2.30 PM
 * 8:00 AM - 9:00 AM
 */
const parseTimeRange = (value) => {
    const text = normalizeText(value)
        .replace(/[–—]/g, "-")
        .replace(/\s*-\s*/g, "-");

    const match = text.match(/^(.+)-(.+)$/);

    if (!match) return null;

    const startText = match[1].trim();
    const endText = match[2].trim();

    const endMeridiem = endText
        .match(/(AM|PM)\s*$/i)?.[1]?.toUpperCase();

    let startMeridiem = startText
        .match(/(AM|PM)\s*$/i)?.[1]?.toUpperCase();

    if (!startMeridiem && endMeridiem) {
        const startHour = Number(
            startText.match(/^\s*(\d{1,2})/)?.[1]
        );

        const endHour = Number(
            endText.match(/^\s*(\d{1,2})/)?.[1]
        );

        // 11.00-12.00 PM means 11 AM to 12 PM.
        if (
            endMeridiem === "PM" &&
            endHour === 12 &&
            startHour === 11
        ) {
            startMeridiem = "AM";
        } else {
            startMeridiem = endMeridiem;
        }
    }

    const start = parseClock(startText, startMeridiem);
    const end = parseClock(endText, endMeridiem || startMeridiem);

    if (!start || !end || start >= end) {
        return null;
    }

    return { start, end };
};

const timeToMinutes = (time) => {
    const [hours, minutes] = String(time)
        .slice(0, 5)
        .split(":")
        .map(Number);

    return hours * 60 + minutes;
};

const overlaps = (aStart, aEnd, bStart, bEnd) =>
    timeToMinutes(aStart) < timeToMinutes(bEnd) &&
    timeToMinutes(bStart) < timeToMinutes(aEnd);

const splitLabels = (value) =>
    normalizeText(value)
        .split("/")
        .map((item) => item.trim())
        .filter(Boolean);

/**
 * These values identify units/visiting categories rather than
 * individual lecturers, so they are not used as lecturer identities.
 */
const normalizeLecturerLabels = (value) =>
    splitLabels(value)
        .map((item) => item.toLowerCase())
        .filter(
            (item) =>
                !["v", "etu", "visiting", "visiting lecturer"].includes(item)
        );

const findHeaderColumns = (headers) => {
    const normalized = headers.map(normalizeHeader);
    const result = {};

    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
        const index = normalized.findIndex((header) =>
            aliases.includes(header)
        );

        if (index !== -1) {
            result[field] = index;
        }
    }

    return result;
};

const rowValue = (row, index) =>
    index === undefined ? "" : row[index];

const sameSessionAttributes = (a, b) =>
    Number(a.department_id) === Number(b.department_id) &&
    normalizeLevel(a.academic_level) === normalizeLevel(b.academic_level) &&
    normalizeSemester(a.semester) === normalizeSemester(b.semester) &&
    a.day_of_week === b.day_of_week &&
    normalizeText(a.course_code).toUpperCase() ===
        normalizeText(b.course_code).toUpperCase() &&
    normalizeText(a.course_name) === normalizeText(b.course_name) &&
    (a.session_type || null) === (b.session_type || null) &&
    (a.lecturer_abbr || null) === (b.lecturer_abbr || null) &&
    (a.lecturer_name || null) === (b.lecturer_name || null) &&
    (a.location || null) === (b.location || null);

const mergeConsecutiveRows = (rows) => {
    const sorted = [...rows].sort((a, b) => {
        const dayDifference =
            DAY_ORDER.get(a.day_of_week) - DAY_ORDER.get(b.day_of_week);

        if (dayDifference !== 0) return dayDifference;

        return (
            a.start_time.localeCompare(b.start_time) ||
            a.course_code.localeCompare(b.course_code)
        );
    });

    const merged = [];

    for (const current of sorted) {
        const previous = merged[merged.length - 1];

        if (
            previous &&
            sameSessionAttributes(previous, current) &&
            previous.end_time === current.start_time
        ) {
            previous.end_time = current.end_time;
            previous.source_row_numbers.push(
                ...current.source_row_numbers
            );
        } else {
            merged.push({
                ...current,
                source_row_numbers: [...current.source_row_numbers],
            });
        }
    }

    return merged;
};

const addError = (errors, row, field, message) => {
    errors.push({ row, field, message });
};

const parseWorkbook = (buffer, departmentId) => {
    const workbook = XLSX.read(buffer, {
        type: "buffer",
        cellDates: false,
    });

    if (!workbook.SheetNames.length) {
        throw new Error("The uploaded workbook contains no worksheets.");
    }

    // The first worksheet is treated as the timetable worksheet.
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: "",
        raw: false,
        blankrows: false,
    });

    if (matrix.length < 2) {
        throw new Error("The worksheet does not contain timetable rows.");
    }

    const columns = findHeaderColumns(matrix[0]);

    const missing = REQUIRED_FIELDS.filter(
        (field) => columns[field] === undefined
    );

    if (missing.length) {
        throw new Error(
            `Missing required columns: ${missing.join(", ")}.`
        );
    }

    const errors = [];
    const rows = [];

    for (let index = 1; index < matrix.length; index++) {
        const source = matrix[index];
        const sourceRow = index + 1;

        if (!source.some((value) => normalizeText(value))) {
            continue;
        }

        const level = normalizeLevel(
            rowValue(source, columns.level)
        );

        const semester = normalizeSemester(
            rowValue(source, columns.semester)
        );

        const day = normalizeDay(
            rowValue(source, columns.day)
        );

        const time = parseTimeRange(
            rowValue(source, columns.time)
        );

        const courseCode = normalizeText(
            rowValue(source, columns.courseCode)
        ).toUpperCase();

        const courseName = normalizeText(
            rowValue(source, columns.courseTitle)
        );

        const sessionType =
            normalizeText(rowValue(source, columns.sessionType)) || null;

        const lecturerAbbr =
            normalizeText(rowValue(source, columns.lecturerAbbr)) || null;

        const lecturerName =
            normalizeText(rowValue(source, columns.lecturerName)) || null;

        const location =
            normalizeText(rowValue(source, columns.room)) || null;

        let invalid = false;

        if (!/^Level\s+[1-4]$/i.test(level)) {
            addError(
                errors,
                sourceRow,
                "Level",
                `Invalid academic level: ${level}`
            );
            invalid = true;
        }

        if (!/^Semester\s+\S+$/i.test(semester)) {
            addError(
                errors,
                sourceRow,
                "Semester",
                "Invalid semester value."
            );
            invalid = true;
        }

        if (!day) {
            addError(
                errors,
                sourceRow,
                "Day",
                "Invalid day of week."
            );
            invalid = true;
        }

        if (!time) {
            addError(
                errors,
                sourceRow,
                "Time",
                "Invalid time range. Use formats such as 8.00-9.00 AM."
            );
            invalid = true;
        }

        if (!courseCode || !courseName) {
            addError(
                errors,
                sourceRow,
                "Course",
                "Course code and course title are required."
            );
            invalid = true;
        }

        if (invalid) continue;

        rows.push({
            department_id: departmentId,
            academic_level: level,
            semester,
            day_of_week: day,
            start_time: time.start,
            end_time: time.end,
            course_code: courseCode,
            course_name: courseName,
            session_type: sessionType,
            lecturer_abbr: lecturerAbbr,
            lecturer_name: lecturerName,
            location,
            source_row_numbers: [sourceRow],
        });
    }

    return {
        rows: mergeConsecutiveRows(rows),
        errors,
        totalRows: matrix.length - 1,
    };
};

/**
 * Checks conflicts within the uploaded timetable and against
 * existing entries for the selected academic semester.
 */
const checkConflicts = (incoming, existing) => {
    const conflicts = [];

    // Conflicts between rows in the uploaded file.
    for (let i = 0; i < incoming.length; i++) {
        const a = incoming[i];

        for (let j = i + 1; j < incoming.length; j++) {
            const b = incoming[j];

            if (
                a.day_of_week !== b.day_of_week ||
                !overlaps(
                    a.start_time,
                    a.end_time,
                    b.start_time,
                    b.end_time
                )
            ) {
                continue;
            }

            const sameCohort =
                a.department_id === b.department_id &&
                a.academic_level === b.academic_level &&
                a.semester === b.semester;

            const sameRoom =
                a.location &&
                b.location &&
                a.location.toLowerCase() === b.location.toLowerCase();

            const aLecturers = normalizeLecturerLabels(
                a.lecturer_abbr || ""
            );

            const bLecturers = normalizeLecturerLabels(
                b.lecturer_abbr || ""
            );

            const sharedLecturer = aLecturers.some((value) =>
                bLecturers.includes(value)
            );

            const sourceRows = [
                ...a.source_row_numbers,
                ...b.source_row_numbers,
            ];

            if (sameCohort) {
                conflicts.push({
                    type: "cohort_overlap",
                    rows: sourceRows,
                    message: `${a.academic_level} has overlapping sessions on ${a.day_of_week}: ${a.course_code} and ${b.course_code}.`,
                });
            }

            if (sameRoom) {
                conflicts.push({
                    type: "room_overlap",
                    rows: sourceRows,
                    message: `Room ${a.location} is assigned to overlapping sessions on ${a.day_of_week}.`,
                });
            }

            if (sharedLecturer) {
                conflicts.push({
                    type: "lecturer_overlap",
                    rows: sourceRows,
                    message: `Lecturer ${a.lecturer_abbr} has overlapping sessions on ${a.day_of_week}.`,
                });
            }
        }
    }

    // Conflicts against timetable entries already in the database.
    for (const a of incoming) {
        for (const b of existing) {
            const existingStart = String(b.start_time).slice(0, 5);
            const existingEnd = String(b.end_time).slice(0, 5);

            if (
                a.day_of_week !== b.day_of_week ||
                !overlaps(
                    a.start_time,
                    a.end_time,
                    existingStart,
                    existingEnd
                )
            ) {
                continue;
            }

            const sameRoom =
                a.location &&
                b.location &&
                a.location.toLowerCase() ===
                    String(b.location).toLowerCase();

            const aLecturers = normalizeLecturerLabels(
                a.lecturer_abbr || ""
            );

            const bLecturers = normalizeLecturerLabels(
                b.lecturer_abbr || ""
            );

            const sharedLecturer = aLecturers.some((value) =>
                bLecturers.includes(value)
            );

            const sameCohort =
                Number(a.department_id) === Number(b.department_id) &&
                a.academic_level === normalizeLevel(b.academic_level) &&
                a.semester === normalizeSemester(b.semester);

            const existingComparable = {
                department_id: Number(b.department_id),
                academic_level: normalizeLevel(b.academic_level),
                semester: normalizeSemester(b.semester),
                day_of_week: b.day_of_week,
                course_code: normalizeText(b.course_code).toUpperCase(),
                course_name: normalizeText(b.course_name),
                session_type: b.session_type || null,
                lecturer_abbr: b.lecturer_abbr || null,
                lecturer_name: b.lecturer_name || null,
                location: b.location || null,
            };

            const exactDuplicate =
                sameSessionAttributes(a, existingComparable) &&
                String(a.start_time).slice(0, 5) === existingStart &&
String(a.end_time).slice(0, 5) === existingEnd;

            if (exactDuplicate) {
                continue;
            }

            if (sameCohort || sameRoom || sharedLecturer) {
                let type = "cohort_overlap";

                if (!sameCohort && sameRoom) {
                    type = "room_overlap";
                } else if (!sameCohort && !sameRoom && sharedLecturer) {
                    type = "lecturer_overlap";
                }

                conflicts.push({
                    type,
                    rows: a.source_row_numbers,
                    message: `Conflicts with an existing timetable entry (${b.course_code}) on ${a.day_of_week}.`,
                });
            }
        }
    }

    return conflicts;
};

const validateCourses = async (rows, departmentId, db = pool) => {
    const result = await db.query(
        `
        SELECT
            course_id,
            course_code,
            course_name,
            academic_level,
            semester,
            department_id
        FROM courses
        WHERE department_id = $1
        `,
        [departmentId]
    );

    const courseMap = new Map(
        result.rows.map((course) => [
            normalizeText(course.course_code).toUpperCase(),
            course,
        ])
    );

    const errors = [];

    for (const row of rows) {
        const course = courseMap.get(row.course_code);

        if (!course) {
            errors.push({
                rows: row.source_row_numbers,
                field: "Course Code",
                message: `Course ${row.course_code} does not exist in this department.`,
            });
            continue;
        }

        if (
            normalizeLevel(course.academic_level) !== row.academic_level
        ) {
            errors.push({
                rows: row.source_row_numbers,
                field: "Level",
                message: `${row.course_code} belongs to ${course.academic_level}, not ${row.academic_level}.`,
            });
        }

        if (
            normalizeSemester(course.semester) !== row.semester
        ) {
            errors.push({
                rows: row.source_row_numbers,
                field: "Semester",
                message: `${row.course_code} is recorded as ${course.semester}, not ${row.semester}.`,
            });
        }

        // Use the canonical course title stored in the database.
        row.course_name = course.course_name;
    }

    return errors;
};

const getExistingTimetableRows = async (semesterId, db = pool) => {
    const result = await db.query(
        `
        SELECT
            department_id,
            academic_level,
            semester,
            day_of_week,
            start_time,
            end_time,
            course_code,
            course_name,
            location,
            lecturer_abbr,
            session_type,
            lecturer_name
        FROM department_timetables
        WHERE semester_id = $1
        `,
        [semesterId]
    );

    return result.rows;
};

// POST /api/admin/academic-timetable/timetables/:code/preview
export const previewTimetableImport = async (req, res) => {
    try {
        const departmentCode = String(
            req.params.code || ""
        ).toUpperCase();

        const departmentId = DEPARTMENTS[departmentCode];

        if (!departmentId) {
            return res.status(400).json({
                success: false,
                message: "Invalid department code.",
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an Excel or CSV timetable file.",
            });
        }

        const semesterId = Number(req.body.semester_id);

        if (!Number.isInteger(semesterId) || semesterId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid academic semester is required.",
            });
        }

        const semesterResult = await pool.query(
            `
            SELECT semester_id, status, start_date, end_date
            FROM academic_semesters
            WHERE semester_id = $1
            `,
            [semesterId]
        );

        if (!semesterResult.rows.length) {
            return res.status(404).json({
                success: false,
                message: "Academic semester not found.",
            });
        }

        if (semesterResult.rows[0].status === "Archived") {
            return res.status(400).json({
                success: false,
                message: "Cannot import a timetable into an archived semester.",
            });
        }

        const requestedStrategy = String(
            req.body.sync_strategy || "merge"
        ).toLowerCase();

        if (
            !["merge", "append", "replace_future"].includes(
                requestedStrategy
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid timetable import strategy.",
            });
        }

        // Replacement is deliberately non-destructive for this version.
        const syncStrategy =
            requestedStrategy === "append" ? "append" : "merge";

        const parsed = parseWorkbook(
            req.file.buffer,
            departmentId
        );

        const courseErrors = await validateCourses(
            parsed.rows,
            departmentId
        );

        const existingRows = await getExistingTimetableRows(
            semesterId
        );

        const conflicts = checkConflicts(
            parsed.rows,
            existingRows
        );

        const allErrors = [
            ...parsed.errors,
            ...courseErrors,
        ];

        const previewData = parsed.rows.map((row) => ({
            ...row,
            start_time: `${row.start_time}:00`,
            end_time: `${row.end_time}:00`,
        }));

        const hash = crypto
            .createHash("sha256")
            .update(req.file.buffer)
            .digest("hex");

        const importResult = await pool.query(
            `
            INSERT INTO timetable_imports (
                department_id,
                semester_id,
                file_name,
                file_type,
                file_size,
                file_data,
                file_sha256,
                sync_strategy,
                status,
                total_rows,
                valid_rows,
                invalid_rows,
                conflict_count,
                preview_data,
                error_report,
                uploaded_by
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7,
                $8, 'Preview', $9, $10, $11, $12,
                $13::jsonb, $14::jsonb, $15
            )
            RETURNING import_id
            `,
            [
                departmentId,
                semesterId,
                req.file.originalname,
                req.file.mimetype,
                req.file.size,
                req.file.buffer,
                hash,
                syncStrategy,
                parsed.totalRows,
                previewData.length,
                allErrors.length,
                conflicts.length,
                JSON.stringify(previewData),
                JSON.stringify({
                    errors: allErrors,
                    conflicts,
                }),
                getUserId(req.user),
            ]
        );

        const importId = importResult.rows[0].import_id;

        return res.status(200).json({
            success: true,
            message: "Timetable preview generated.",
            import_id: importId,
            department_code: departmentCode,
            semester_id: semesterId,
            sync_strategy: syncStrategy,
            total_rows: parsed.totalRows,
            valid_rows: previewData.length,
            invalid_rows: allErrors.length,
            conflict_count: conflicts.length,
            errors: allErrors,
            conflicts,
            rows: previewData,
            can_confirm:
                allErrors.length === 0 &&
                conflicts.length === 0,
            warnings:
                requestedStrategy === "replace_future"
                    ? [
                          "Replace future is not implemented yet. This import will use safe merge behavior; existing timetable entries and sessions will not be deleted.",
                      ]
                    : [],
        });
    } catch (error) {
        console.error("previewTimetableImport error:", error);

        return res.status(400).json({
            success: false,
            message:
                error.message || "Failed to preview timetable.",
        });
    }
};

// POST /api/admin/academic-timetable/timetables/:code/confirm
export const confirmTimetableImport = async (req, res) => {
    const importId = Number(req.body.import_id);

    if (!Number.isInteger(importId) || importId <= 0) {
        return res.status(400).json({
            success: false,
            message: "A valid import ID is required.",
        });
    }

    const requestedDepartment = String(
        req.params.code || ""
    ).toUpperCase();

    const requestedDepartmentId =
        DEPARTMENTS[requestedDepartment];

    if (!requestedDepartmentId) {
        return res.status(400).json({
            success: false,
            message: "Invalid department code.",
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const importResult = await client.query(
            `
            SELECT *
            FROM timetable_imports
            WHERE import_id = $1
            FOR UPDATE
            `,
            [importId]
        );

        if (!importResult.rows.length) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Timetable import not found.",
            });
        }

        const timetableImport = importResult.rows[0];

        if (
            Number(timetableImport.department_id) !==
            requestedDepartmentId
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message:
                    "This import does not belong to the requested department.",
            });
        }

        if (timetableImport.status !== "Preview") {
            await client.query("ROLLBACK");

            return res.status(409).json({
                success: false,
                message:
                    "This import has already been processed or is no longer available.",
            });
        }

        if (
            Number(timetableImport.invalid_rows) > 0 ||
            Number(timetableImport.conflict_count) > 0
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message:
                    "This timetable contains validation errors or conflicts. Correct them before confirmation.",
            });
        }

        const semesterResult = await client.query(
            `
            SELECT status
            FROM academic_semesters
            WHERE semester_id = $1
            FOR SHARE
            `,
            [timetableImport.semester_id]
        );

        if (
            !semesterResult.rows.length ||
            semesterResult.rows[0].status === "Archived"
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message:
                    "The selected academic semester is unavailable or archived.",
            });
        }

        /*
         * Serialize timetable imports while checking and inserting.
         * This prevents two concurrent imports from both passing
         * conflict validation against the same old timetable state.
         */
        await client.query(
            "LOCK TABLE department_timetables IN SHARE ROW EXCLUSIVE MODE"
        );

        const rows = Array.isArray(timetableImport.preview_data)
            ? timetableImport.preview_data
            : [];

        if (!rows.length) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "There are no timetable rows to import.",
            });
        }

        // Recheck existing timetable entries immediately before insertion.
        const existingRows = await getExistingTimetableRows(
            timetableImport.semester_id,
            client
        );

        const latestConflicts = checkConflicts(
            rows,
            existingRows
        );

        if (latestConflicts.length > 0) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                success: false,
                message:
                    "The timetable has conflicts with entries added after the preview was generated. Generate a new preview before confirming.",
                conflicts: latestConflicts,
            });
        }

        let inserted = 0;
        let skipped = 0;

        for (const row of rows) {
            const duplicate = await client.query(
                `
                SELECT timetable_id
                FROM department_timetables
                WHERE department_id = $1
                  AND semester_id = $2
                  AND academic_level = $3
                  AND semester = $4
                  AND day_of_week = $5
                  AND start_time = $6::time
                  AND end_time = $7::time
                  AND course_code = $8
                  AND COALESCE(location, '') = COALESCE($9, '')
                  AND COALESCE(lecturer_abbr, '') = COALESCE($10, '')
                LIMIT 1
                `,
                [
                    row.department_id,
                    timetableImport.semester_id,
                    row.academic_level,
                    row.semester,
                    row.day_of_week,
                    row.start_time,
                    row.end_time,
                    row.course_code,
                    row.location,
                    row.lecturer_abbr,
                ]
            );

            if (duplicate.rows.length) {
                skipped++;
                continue;
            }

            await client.query(
                `
                INSERT INTO department_timetables (
                    department_id,
                    academic_level,
                    semester,
                    day_of_week,
                    start_time,
                    end_time,
                    course_code,
                    course_name,
                    location,
                    lecturer_abbr,
                    semester_id,
                    session_type,
                    lecturer_name,
                    import_id,
                    source_row_numbers
                )
                VALUES (
                    $1, $2, $3, $4, $5::time, $6::time,
                    $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb
                )
                `,
                [
                    row.department_id,
                    row.academic_level,
                    row.semester,
                    row.day_of_week,
                    row.start_time,
                    row.end_time,
                    row.course_code,
                    row.course_name,
                    row.location,
                    row.lecturer_abbr,
                    timetableImport.semester_id,
                    row.session_type,
                    row.lecturer_name,
                    importId,
                    JSON.stringify(row.source_row_numbers || []),
                ]
            );

            inserted++;
        }

        await client.query(
            `
            UPDATE timetable_imports
            SET status = 'Confirmed',
                confirmed_by = $2,
                confirmed_at = NOW()
            WHERE import_id = $1
            `,
            [importId, getUserId(req.user)]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Timetable imported successfully.",
            import_id: importId,
            inserted,
            skipped,
        });
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error(
                "Timetable import rollback error:",
                rollbackError
            );
        }

        console.error("confirmTimetableImport error:", error);

        return res.status(500).json({
            success: false,
            message:
                "Failed to confirm timetable import. No partial changes were committed.",
        });
    } finally {
        client.release();
    }
};