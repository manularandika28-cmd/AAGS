
import { pool } from "../db.js";
import { syncMeetingToGoogleCalendars } from "../services/googleCalendarService.js";

// ============================================================
// SESSION AUTHORIZATION
// ============================================================

const getAuthorizedActiveSession = async (sessionId, lecturerId) => {
    const result = await pool.query(
        `SELECT
            s.session_id,
            s.course_id,
            s.session_status,
            s.actual_start_time
         FROM sessions s
         INNER JOIN session_lecturers sl
            ON sl.session_id = s.session_id
         WHERE s.session_id = $1
           AND sl.lecturer_id = $2
         LIMIT 1`,
        [sessionId, lecturerId]
    );

    if (result.rows.length === 0) {
        return {
            error: "Session not found or not assigned to you",
            status: 404,
        };
    }

    const session = result.rows[0];

    if (session.session_status !== "active") {
        return {
            error: "Attendance session is not active",
            status: 400,
        };
    }

    if (!session.actual_start_time) {
        return {
            error: "Attendance session has not been started",
            status: 400,
        };
    }

    return { session };
};

// ============================================================
// ATTENDANCE ALERTS
// ============================================================

const checkAttendanceAlert = async (studentId, courseId) => {
    const attendanceSummary = await pool.query(
        `SELECT
            COUNT(*) FILTER (
                WHERE ar.status = 'present'
            ) AS present_count,
            COUNT(*) AS total_sessions
         FROM sessions s
         LEFT JOIN attendance_records ar
            ON ar.session_id = s.session_id
           AND ar.student_id = $2
         WHERE s.course_id = $1
           AND s.session_status IN ('active', 'ended')`,
        [courseId, studentId]
    );

    const presentCount = Number(
        attendanceSummary.rows[0].present_count
    );

    const totalSessions = Number(
        attendanceSummary.rows[0].total_sessions
    );

    if (totalSessions === 0) return;

    const attendancePercentage =
        (presentCount / totalSessions) * 100;

    console.log(
        `Student ${studentId}, course ${courseId}: ` +
        `${attendancePercentage.toFixed(2)}% attendance`
    );

    if (attendancePercentage >= 75) return;

    const message =
        `Your attendance for course ID ${courseId} ` +
        `has dropped below 75%.`;

    const existingWarning = await pool.query(
        `SELECT n.notification_id
         FROM notifications n
         INNER JOIN notification_students ns
            ON ns.notification_id = n.notification_id
         WHERE ns.student_id = $1
           AND n.title = 'Attendance Warning'
           AND n.message = $2
         LIMIT 1`,
        [studentId, message]
    );

    if (existingWarning.rows.length > 0) return;

    const notificationResult = await pool.query(
        `INSERT INTO notifications
            (title, message, delivery_status, created_at)
         VALUES
            ($1, $2, 'delivered', NOW())
         RETURNING notification_id`,
        ["Attendance Warning", message]
    );

    const notificationId =
        notificationResult.rows[0].notification_id;

    await pool.query(
        `INSERT INTO notification_students
            (notification_id, student_id, received_at, is_read)
         VALUES ($1, $2, NOW(), false)`,
        [notificationId, studentId]
    );

    // Notify lecturers assigned to sessions belonging to this course.
    await pool.query(
        `INSERT INTO notification_lecturers
            (notification_id, lecturer_id, received_at, is_read)
         SELECT DISTINCT
            $1,
            sl.lecturer_id,
            NOW(),
            false
         FROM session_lecturers sl
         INNER JOIN sessions s
            ON s.session_id = sl.session_id
         WHERE s.course_id = $2
         ON CONFLICT DO NOTHING`,
        [notificationId, courseId]
    );
};

// ============================================================
// LECTURER DASHBOARD
// ============================================================

export const getLecturerDashboard = async (req, res) => {
    try {
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `SELECT
                lecturer_id,
                name,
                email,
                department_id,
                role_id,
                is_active
             FROM lecturers
             WHERE lecturer_id = $1`,
            [lecturerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Lecturer not found",
            });
        }

        return res.status(200).json({
            lecturer: result.rows[0],
        });

    } catch (error) {
        console.error("Lecturer dashboard error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// LECTURER SESSIONS
// ============================================================

export const getLecturerSessions = async (req, res) => {
    try {
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `SELECT
                s.session_id,
                s.course_id,
                c.course_code,
                c.course_name,
                s.location,
                s.session_date,
                s.start_time,
                s.end_time,
                s.day_of_week,
                s.session_status,
                s.actual_start_time,
                s.actual_end_time,
                sl.lecturer_abbr,
                (
                    SELECT COUNT(DISTINCT e.student_id)
                    FROM enrollments e
                    WHERE e.course_id = s.course_id
                ) AS enrolled_count
             FROM sessions s
             INNER JOIN session_lecturers sl
                ON sl.session_id = s.session_id
             INNER JOIN courses c
                ON c.course_id = s.course_id
             WHERE sl.lecturer_id = $1
             ORDER BY s.session_date, s.start_time`,
            [lecturerId]
        );

        return res.status(200).json({
            sessions: result.rows,
        });

    } catch (error) {
        console.error("Lecturer sessions error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// GET SESSION ATTENDANCE
// ============================================================

export const getSessionAttendance = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const lecturerId = req.user.userId;

        // Verify that the lecturer owns this session.
        const ownership = await pool.query(
            `SELECT session_id
             FROM session_lecturers
             WHERE session_id = $1
               AND lecturer_id = $2
             LIMIT 1`,
            [sessionId, lecturerId]
        );

        if (ownership.rows.length === 0) {
            return res.status(404).json({
                error: "Session not found or not assigned to you",
            });
        }

        const result = await pool.query(
            `SELECT
                s.session_id,
                s.course_id,
                s.session_status,
                st.student_id,
                st.student_name,
                ar.attendance_id,
                ar.status,
                ar.changed_reason,
                ar.marked_at,
                ar.changed_at,
                ar.changed_by
             FROM sessions s
             INNER JOIN enrollments e
                ON e.course_id = s.course_id
             INNER JOIN students st
                ON st.student_id = e.student_id
             LEFT JOIN attendance_records ar
                ON ar.session_id = s.session_id
               AND ar.student_id = st.student_id
             WHERE s.session_id = $1
             ORDER BY st.student_name`,
            [sessionId]
        );

        return res.status(200).json({
            attendance: result.rows,
            enrolled_count: result.rows.length,
        });

    } catch (error) {
        console.error("Session attendance error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// MANUAL ATTENDANCE
// ============================================================

export const markAttendanceManually = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { studentId, reason } = req.body;
        const lecturerId = req.user.userId;

        if (
            !studentId ||
            !Number.isInteger(Number(studentId))
        ) {
            return res.status(400).json({
                error: "A valid student ID is required",
            });
        }

        const sessionCheck = await getAuthorizedActiveSession(
            sessionId,
            lecturerId
        );

        if (sessionCheck.error) {
            return res.status(sessionCheck.status).json({
                error: sessionCheck.error,
            });
        }

        const session = sessionCheck.session;

        // Verify that the student is enrolled in this course.
        const studentResult = await pool.query(
            `SELECT
                s.student_id,
                s.student_name
             FROM students s
             INNER JOIN enrollments e
                ON e.student_id = s.student_id
             WHERE s.student_id = $1
               AND e.course_id = $2`,
            [studentId, session.course_id]
        );

        if (studentResult.rows.length === 0) {
            return res.status(404).json({
                error: "Student not found or not enrolled in this course",
            });
        }

        const correctionReason =
            typeof reason === "string" && reason.trim()
                ? reason.trim()
                : null;

        const result = await pool.query(
            `INSERT INTO attendance_records (
                session_id,
                student_id,
                status,
                marked_at,
                changed_by,
                changed_reason,
                changed_at
             )
             VALUES ($1, $2, 'present', NOW(), $3, $4, NOW())
             ON CONFLICT (session_id, student_id)
             DO UPDATE SET
                status = 'present',
                marked_at = NOW(),
                changed_by = EXCLUDED.changed_by,
                changed_reason = EXCLUDED.changed_reason,
                changed_at = NOW()
             RETURNING *`,
            [
                sessionId,
                studentId,
                lecturerId,
                correctionReason,
            ]
        );

        try {
            await checkAttendanceAlert(
                studentId,
                session.course_id
            );
        } catch (alertError) {
            console.error(
                "Attendance alert processing failed:",
                alertError
            );
        }

        return res.status(200).json({
            message: "Attendance marked manually",
            attendance: result.rows[0],
        });

    } catch (error) {
        console.error("Manual attendance error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// START ATTENDANCE SESSION
// ============================================================

export const startAttendanceSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `UPDATE sessions s
             SET session_status = 'active',
                 actual_start_time = NOW(),
                 actual_end_time = NULL
             WHERE s.session_id = $1
               AND s.session_status = 'scheduled'
               AND EXISTS (
                   SELECT 1
                   FROM session_lecturers sl
                   WHERE sl.session_id = s.session_id
                     AND sl.lecturer_id = $2
               )
             RETURNING s.*`,
            [sessionId, lecturerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error:
                    "Session not found, not assigned to you, or already started.",
            });
        }

        return res.status(200).json({
            message: "Attendance session started",
            session: result.rows[0],
        });

    } catch (error) {
        console.error("Start attendance session error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// END ATTENDANCE SESSION
// ============================================================

export const endAttendanceSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `UPDATE sessions s
             SET session_status = 'ended',
                 actual_end_time = NOW()
             WHERE s.session_id = $1
               AND s.session_status = 'active'
               AND EXISTS (
                   SELECT 1
                   FROM session_lecturers sl
                   WHERE sl.session_id = s.session_id
                     AND sl.lecturer_id = $2
               )
             RETURNING s.*`,
            [sessionId, lecturerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error:
                    "Session not found, not assigned to you, or not active.",
            });
        }

        return res.status(200).json({
            message: "Attendance session ended",
            session: result.rows[0],
        });

    } catch (error) {
        console.error("End attendance session error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// FINGERPRINT ATTENDANCE
// ============================================================

export const markAttendanceByFingerprint = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { fingerprintId } = req.body;
        const lecturerId = req.user.userId;

        if (
            fingerprintId === undefined ||
            fingerprintId === null ||
            String(fingerprintId).trim() === ""
        ) {
            return res.status(400).json({
                error: "Fingerprint ID is required",
            });
        }

        const sessionCheck = await getAuthorizedActiveSession(
            sessionId,
            lecturerId
        );

        if (sessionCheck.error) {
            return res.status(sessionCheck.status).json({
                error: sessionCheck.error,
            });
        }

        const session = sessionCheck.session;

        const studentResult = await pool.query(
            `SELECT
                s.student_id,
                s.student_name,
                s.fingerprint_id
             FROM students s
             INNER JOIN enrollments e
                ON e.student_id = s.student_id
             WHERE s.fingerprint_id = $1
               AND e.course_id = $2`,
            [fingerprintId, session.course_id]
        );

        if (studentResult.rows.length === 0) {
            return res.status(404).json({
                error: "No enrolled student found for this fingerprint",
            });
        }

        const student = studentResult.rows[0];

        const result = await pool.query(
            `INSERT INTO attendance_records (
                session_id,
                student_id,
                status,
                marked_at
             )
             VALUES ($1, $2, 'present', NOW())
             ON CONFLICT (session_id, student_id)
             DO NOTHING
             RETURNING *`,
            [sessionId, student.student_id]
        );

        if (result.rows.length === 0) {
            return res.status(409).json({
                error: "Attendance has already been marked for this student",
            });
        }

        try {
            await checkAttendanceAlert(
                student.student_id,
                session.course_id
            );
        } catch (alertError) {
            console.error(
                "Attendance alert processing failed:",
                alertError
            );
        }

        return res.status(201).json({
            message: "Fingerprint attendance marked successfully",
            student: {
                student_id: student.student_id,
                student_name: student.student_name,
                fingerprint_id: student.fingerprint_id,
            },
            attendance: result.rows[0],
        });

    } catch (error) {
        console.error("Fingerprint attendance error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// LECTURER MEETINGS
// ============================================================

export const getLecturerMeetings = async (req, res) => {
    try {
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `SELECT
                mr.request_id,
                mr.student_id,
                s.student_name,
                mr.lecturer_id,
                l.name AS lecturer_name,
                mr.preferred_date,
                mr.preferred_time,
                mr.purpose,
                mr.response,
                mr.confirmed_date::text AS confirmed_date,
                mr.confirmed_time,
                mr.location,
                mr.status
             FROM meeting_requests mr
             INNER JOIN students s
                ON mr.student_id = s.student_id
             INNER JOIN lecturers l
                ON mr.lecturer_id = l.lecturer_id
             WHERE mr.lecturer_id = $1
             ORDER BY mr.preferred_date, mr.preferred_time`,
            [lecturerId]
        );

        return res.status(200).json({
            meetings: result.rows,
        });

    } catch (error) {
        console.error("Lecturer meetings error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// APPROVE MEETING REQUEST
// ============================================================

export const approveMeetingRequest = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        const { requestId } = req.params;
        const lecturerId = req.user.userId;

        await client.query("BEGIN");
        transactionStarted = true;

        // Serialize meeting approvals for this lecturer.
        await client.query(
            "SELECT pg_advisory_xact_lock($1::integer, 1)",
            [lecturerId]
        );

        const requestResult = await client.query(
            `SELECT *
             FROM meeting_requests
             WHERE request_id = $1
               AND lecturer_id = $2
               AND status = 'pending'
             FOR UPDATE`,
            [requestId, lecturerId]
        );

        if (requestResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                error: "Pending meeting request not found",
            });
        }

        const meeting = requestResult.rows[0];

        // Check lecturer availability.
        const availabilityCheck = await client.query(
            `SELECT request_id
             FROM meeting_requests
             WHERE lecturer_id = $1
               AND status = 'confirmed'
               AND request_id != $2
               AND confirmed_date IS NOT NULL
               AND confirmed_time IS NOT NULL
               AND (confirmed_date + confirmed_time)
                    < ($3::date + $4::time + INTERVAL '30 minutes')
               AND (confirmed_date + confirmed_time + INTERVAL '30 minutes')
                    > ($3::date + $4::time)
             LIMIT 1`,
            [
                lecturerId,
                requestId,
                meeting.preferred_date,
                meeting.preferred_time,
            ]
        );

        if (availabilityCheck.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(409).json({
                error:
                    "This time slot overlaps with another confirmed meeting.",
            });
        }

        const result = await client.query(
            `UPDATE meeting_requests
             SET status = 'confirmed',
                 response = 'Meeting request approved.',
                 confirmed_date = preferred_date,
                 confirmed_time = preferred_time
             WHERE request_id = $1
               AND lecturer_id = $2
               AND status = 'pending'
             RETURNING *`,
            [requestId, lecturerId]
        );

        // Create student notification.
        const notificationResult = await client.query(
            `INSERT INTO notifications
                (title, message)
             VALUES ($1, $2)
             RETURNING notification_id`,
            [
                "Meeting Confirmed",
                "Your meeting request has been approved.",
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        await client.query(
            `INSERT INTO notification_students
                (notification_id, student_id, received_at, is_read)
             VALUES ($1, $2, NOW(), false)`,
            [notificationId, meeting.student_id]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        // Synchronize Google Calendars independently.
        try {
            await syncMeetingToGoogleCalendars(requestId);
        } catch (syncError) {
            console.error(
                "Google Calendar synchronization failed:",
                syncError
            );
        }

        return res.status(200).json({
            message: "Meeting request approved",
            meeting: result.rows[0],
        });

    } catch (error) {
        if (transactionStarted && client) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Meeting rollback error:",
                    rollbackError
                );
            }
        }

        console.error("Approve meeting error:", {
            message: error.message,
            code: error.code,
            detail: error.detail,
            stack: error.stack,
        });

        return res.status(500).json({
            error: "Internal server error",
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

// ============================================================
// DECLINE MEETING REQUEST
// ============================================================

export const declineMeetingRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `UPDATE meeting_requests
             SET status = 'rejected',
                 response = 'Meeting request declined.'
             WHERE request_id = $1
               AND lecturer_id = $2
               AND status = 'pending'
             RETURNING *`,
            [requestId, lecturerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Pending meeting request not found",
            });
        }

        const notificationResult = await pool.query(
            `INSERT INTO notifications
                (title, message, delivery_status, created_at)
             VALUES
                ($1, $2, 'delivered', NOW())
             RETURNING notification_id`,
            [
                "Meeting Declined",
                "Your meeting request has been declined.",
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        await pool.query(
            `INSERT INTO notification_students
                (notification_id, student_id, received_at, is_read)
             VALUES
                ($1, $2, NOW(), false)`,
            [
                notificationId,
                result.rows[0].student_id,
            ]
        );

        return res.status(200).json({
            message: "Meeting request declined",
            meeting: result.rows[0],
        });

    } catch (error) {
        console.error("Decline meeting error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};

// ============================================================
// PROPOSE ALTERNATIVE MEETING TIME
// ============================================================

export const proposeMeetingAlternative = async (req, res) => {
    try {
        const { requestId } = req.params;
        const lecturerId = req.user.userId;
        const { alternativeDate, alternativeTime } = req.body;

        if (!alternativeDate || !alternativeTime) {
            return res.status(400).json({
                error: "Alternative date and time are required",
            });
        }

        const result = await pool.query(
            `UPDATE meeting_requests
             SET alternative_date = $1::date,
                 alternative_time = $2::time,
                 response = $3
             WHERE request_id = $4
               AND lecturer_id = $5
               AND status = 'pending'
             RETURNING *`,
            [
                alternativeDate,
                alternativeTime,
                `Alternative time proposed: ${alternativeDate} at ${alternativeTime}`,
                requestId,
                lecturerId,
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Pending meeting request not found",
            });
        }

        const notificationResult = await pool.query(
            `INSERT INTO notifications
                (title, message)
             VALUES ($1, $2)
             RETURNING notification_id`,
            [
                "Alternative Meeting Time",
                `The lecturer proposed an alternative meeting time: ${alternativeDate} at ${alternativeTime}.`,
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        await pool.query(
            `INSERT INTO notification_students
                (notification_id, student_id, received_at, is_read)
             VALUES
                ($1, $2, NOW(), false)`,
            [
                notificationId,
                result.rows[0].student_id,
            ]
        );

        return res.status(200).json({
            message: "Alternative meeting time proposed",
            meeting: result.rows[0],
        });

    } catch (error) {
        console.error("Alternative meeting error:", error);

        return res.status(500).json({
            error: "Internal server error",
        });
    }
};
