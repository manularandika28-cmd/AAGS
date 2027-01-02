
import { pool } from "../db.js";

const DEPARTMENTS = [
    { code: "ICT", id: 1 },
    { code: "ET", id: 2 },
    { code: "IAT", id: 3 },
    { code: "AT", id: 4 },
];

const normalizeTime = (value) => {
    const parts = String(value || "").split(":").map(Number);

    if (parts.length < 2 || parts.some(Number.isNaN)) {
        return null;
    }

    return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
};

const getDateString = (value) => {
    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }

    return String(value).slice(0, 10);
};

const getWeekday = (dateString) => {
    const date = new Date(`${dateString}T00:00:00.000Z`);

    return [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
    ][date.getUTCDay()];
};

const getMatchingDates = (startDate, endDate, weekday) => {
    const dates = [];
    const expected = String(weekday || "").trim().toLowerCase();

    const current = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);

    if (
        Number.isNaN(current.getTime()) ||
        Number.isNaN(end.getTime()) ||
        current > end
    ) {
        return dates;
    }

    while (current <= end) {
        const dateString = current.toISOString().slice(0, 10);

        if (getWeekday(dateString).toLowerCase() === expected) {
            dates.push(dateString);
        }

        current.setUTCDate(current.getUTCDate() + 1);
    }

    return dates;
};

const splitAbbreviations = (value) => [
    ...new Set(
        String(value || "")
            .split("/")
            .map((item) => item.trim())
            .filter(Boolean)
    ),
];

export const generateSessions = async (req, res) => {
    let client;

    try {
        const semesterId = Number(req.body.semester_id);

        if (!Number.isInteger(semesterId) || semesterId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid semester_id is required.",
            });
        }

        client = await pool.connect();

        await client.query("BEGIN");

        // Prevent two generation requests for the same semester
        // from running simultaneously.
        await client.query(
            "SELECT pg_advisory_xact_lock($1, $2)",
            [71001, semesterId]
        );

        const semesterResult = await client.query(
            `
            SELECT
                semester_id,
                semester_name,
                academic_year,
                status,
                start_date,
                end_date
            FROM academic_semesters
            WHERE semester_id = $1
            FOR SHARE
            `,
            [semesterId]
        );

        if (!semesterResult.rows.length) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Academic semester not found.",
            });
        }

        const semester = semesterResult.rows[0];

        if (String(semester.status).toLowerCase() !== "active") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Only an active semester can generate sessions.",
            });
        }

        const startDate = getDateString(semester.start_date);
        const endDate = getDateString(semester.end_date);

        const resultSummary = {
            semester_id: semesterId,
            semester_name: semester.semester_name,
            academic_year: semester.academic_year,
            start_date: startDate,
            end_date: endDate,
            departments: [],
            totals: {
                timetable_entries: 0,
                created_sessions: 0,
                reused_sessions: 0,
                lecturer_assignments_created: 0,
                lecturer_assignments_existing: 0,
                skipped_entries: 0,
            },
        };

        for (const department of DEPARTMENTS) {
            const summary = {
                department: department.code,
                timetable_entries: 0,
                created_sessions: 0,
                reused_sessions: 0,
                lecturer_assignments_created: 0,
                lecturer_assignments_existing: 0,
                skipped_entries: [],
                unmapped_abbreviations: [],
            };

            const timetableResult = await client.query(
                `
                SELECT
                    dt.timetable_id,
                    dt.course_code,
                    dt.day_of_week,
                    dt.start_time,
                    dt.end_time,
                    dt.location,
                    dt.lecturer_abbr,
                    dt.semester,
                    c.course_id
                FROM department_timetables dt
                INNER JOIN courses c
                    ON LOWER(TRIM(c.course_code)) =
                       LOWER(TRIM(dt.course_code))
                   AND c.department_id = dt.department_id
                   AND LOWER(TRIM(c.semester)) =
                       CASE
                           WHEN LOWER(TRIM(dt.semester))
                                IN ('sem1', 'semester 1')
                               THEN 'semester 1'
                           WHEN LOWER(TRIM(dt.semester))
                                IN ('sem2', 'semester 2')
                               THEN 'semester 2'
                           ELSE LOWER(TRIM(dt.semester))
                       END
                WHERE dt.department_id = $1
                  AND dt.semester_id = $2
                ORDER BY dt.timetable_id
                `,
                [department.id, semesterId]
            );

            summary.timetable_entries = timetableResult.rows.length;

            const mappingResult = await client.query(
                `
                SELECT
                    lecturer_abbr,
                    lecturer_id,
                    mapping_type,
                    external_label
                FROM timetable_lecturer_mappings
                WHERE department_id = $1
                  AND is_active = TRUE
                `,
                [department.id]
            );

            const mappings = new Map();

            for (const mapping of mappingResult.rows) {
                mappings.set(
                    String(mapping.lecturer_abbr).trim().toLowerCase(),
                    mapping
                );
            }

            for (const timetable of timetableResult.rows) {
                const weekday = String(
                    timetable.day_of_week || ""
                ).trim();

                const startTime = String(timetable.start_time || "");
                const endTime = String(timetable.end_time || "");

                const startSeconds = normalizeTime(startTime);
                const endSeconds = normalizeTime(endTime);

                if (
                    !weekday ||
                    startSeconds === null ||
                    endSeconds === null ||
                    startSeconds >= endSeconds
                ) {
                    summary.skipped_entries.push({
                        timetable_id: timetable.timetable_id,
                        reason: "Invalid weekday or session time.",
                    });

                    continue;
                }

                const dates = getMatchingDates(
                    startDate,
                    endDate,
                    weekday
                );

                if (!dates.length) {
                    summary.skipped_entries.push({
                        timetable_id: timetable.timetable_id,
                        reason: "No matching weekday in semester dates.",
                    });

                    continue;
                }

                const lecturerIds = new Set();

                for (const abbreviation of splitAbbreviations(
                    timetable.lecturer_abbr
                )) {
                    const mapping = mappings.get(
                        abbreviation.toLowerCase()
                    );

                    if (
                        mapping?.mapping_type === "lecturer" &&
                        mapping.lecturer_id
                    ) {
                        lecturerIds.add(Number(mapping.lecturer_id));
                    } else {
                        summary.unmapped_abbreviations.push({
                            timetable_id: timetable.timetable_id,
                            abbreviation,
                            mapping_type:
                                mapping?.mapping_type || "unassigned",
                        });
                    }
                }

                for (const sessionDate of dates) {
                    const existingResult = await client.query(
                        `
                        SELECT session_id
                        FROM sessions
                        WHERE course_id = $1
                          AND session_date = $2
                          AND start_time = $3::time
                          AND end_time = $4::time
                          AND LOWER(TRIM(day_of_week)) =
                              LOWER(TRIM($5))
                          AND location IS NOT DISTINCT FROM $6
                        ORDER BY session_id
                        LIMIT 1
                        `,
                        [
                            timetable.course_id,
                            sessionDate,
                            startTime,
                            endTime,
                            weekday,
                            timetable.location,
                        ]
                    );

                    let sessionId;

                    if (existingResult.rows.length) {
                        sessionId = existingResult.rows[0].session_id;
                        summary.reused_sessions++;
                    } else {
                        const inserted = await client.query(
                            `
                            INSERT INTO sessions (
                                course_id,
                                location,
                                session_date,
                                start_time,
                                end_time,
                                day_of_week,
                                session_status
                            )
                            VALUES ($1, $2, $3, $4, $5, $6, 'scheduled')
                            RETURNING session_id
                            `,
                            [
                                timetable.course_id,
                                timetable.location,
                                sessionDate,
                                startTime,
                                endTime,
                                weekday,
                            ]
                        );

                        sessionId = inserted.rows[0].session_id;
                        summary.created_sessions++;
                    }

                    for (const lecturerId of lecturerIds) {
                        const assignment = await client.query(
                            `
                            INSERT INTO session_lecturers (
                                session_id,
                                lecturer_id,
                                lecturer_abbr
                            )
                            VALUES ($1, $2, $3)
                            ON CONFLICT (session_id, lecturer_id)
                            DO NOTHING
                            RETURNING session_lecturer_id
                            `,
                            [
                                sessionId,
                                lecturerId,
                                timetable.lecturer_abbr,
                            ]
                        );

                        if (assignment.rowCount) {
                            summary.lecturer_assignments_created++;
                        } else {
                            summary.lecturer_assignments_existing++;
                        }
                    }
                }
            }

            resultSummary.totals.timetable_entries +=
                summary.timetable_entries;

            resultSummary.totals.created_sessions +=
                summary.created_sessions;

            resultSummary.totals.reused_sessions +=
                summary.reused_sessions;

            resultSummary.totals.lecturer_assignments_created +=
                summary.lecturer_assignments_created;

            resultSummary.totals.lecturer_assignments_existing +=
                summary.lecturer_assignments_existing;

            resultSummary.totals.skipped_entries +=
                summary.skipped_entries.length;

            resultSummary.departments.push(summary);
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Session generation completed for all departments.",
            summary: resultSummary,
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("generateSessions error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate sessions.",
            error: error.message,
        });

    } finally {
        client?.release();
    }
};
