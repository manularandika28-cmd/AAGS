import { pool } from '../db.js';
import { syncMeetingToGoogleCalendars } from '../services/googleCalendarService.js';
const checkAttendanceAlert = async (studentId, courseId) => {
    const attendanceSummary = await pool.query(
        `SELECT
            (
                SELECT COUNT(*)
                FROM attendance_records ar
                INNER JOIN sessions s
                    ON ar.session_id = s.session_id
                WHERE s.course_id = $1
                  AND ar.student_id = $2
                  AND ar.status = 'present'
            ) AS present_count,
            (
                SELECT COUNT(*)
                FROM sessions
                WHERE course_id = $1
            ) AS total_sessions`,
        [courseId, studentId]
    );

    const presentCount = Number(
        attendanceSummary.rows[0].present_count
    );

    const totalSessions = Number(
        attendanceSummary.rows[0].total_sessions
    );

    const attendancePercentage =
        totalSessions > 0
            ? (presentCount / totalSessions) * 100
            : 0;

    console.log(
        `Student ${studentId} attendance: ${attendancePercentage.toFixed(2)}%`
    );

    if (attendancePercentage < 75) {
                const existingWarning = await pool.query(
            `SELECT n.notification_id
             FROM notifications n
             INNER JOIN notification_students ns
                ON n.notification_id = ns.notification_id
             WHERE ns.student_id = $1
               AND n.title = 'Attendance Warning'
             LIMIT 1`,
            [studentId]
        );

        if (existingWarning.rows.length === 0) {

            const notificationResult = await pool.query(
                `INSERT INTO notifications
                    (title, message, delivery_status, created_at)
                 VALUES
                    ($1, $2, 'delivered', NOW())
                 RETURNING notification_id`,
                [
                    'Attendance Warning',
                    'Your attendance for this course has dropped below 75%.'
                ]
            );

            const notificationId =
                notificationResult.rows[0].notification_id;

            await pool.query(
                `INSERT INTO notification_students
                    (notification_id, student_id, received_at, is_read)
                 VALUES
                    ($1, $2, NOW(), false)`,
                [notificationId, studentId]
            );

            const lecturerResult = await pool.query(
                `SELECT lecturer_id
                 FROM course_lecturers
                 WHERE course_id = $1
                 LIMIT 1`,
                [courseId]
            );

            if (lecturerResult.rows.length > 0) {

                await pool.query(
                    `INSERT INTO notification_lecturers
                        (notification_id, lecturer_id, received_at, is_read)
                     VALUES
                        ($1, $2, NOW(), false)`,
                    [
                        notificationId,
                        lecturerResult.rows[0].lecturer_id
                    ]
                );
            }
        }
    }
};
export const getLecturerDashboard = async (req, res) => {
    try {
        const lecturerId = req.user.userId;

        const result = await pool.query(
            `SELECT lecturer_id, name, email, department_id, role_id, is_active
             FROM lecturers
             WHERE lecturer_id = $1`,
            [lecturerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Lecturer not found'
            });
        }

        return res.status(200).json({
            lecturer: result.rows[0]
        });

    } catch (error) {
        console.error('Lecturer dashboard error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};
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
        (
            SELECT COUNT(*)
            FROM enrollments e
            WHERE e.course_id = s.course_id
        ) AS enrolled_count
     FROM sessions s
     INNER JOIN course_lecturers cl
        ON s.course_id = cl.course_id
     INNER JOIN courses c
        ON s.course_id = c.course_id
     WHERE cl.lecturer_id = $1
     ORDER BY s.session_date, s.start_time`,
    [lecturerId]
);

        return res.status(200).json({
            sessions: result.rows
        });

    } catch (error) {
        console.error('Lecturer sessions error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};
export const getSessionAttendance = async (req, res) => {
    try {
        const { sessionId } = req.params;

        const result = await pool.query(
            `SELECT
                ar.attendance_id,
                ar.session_id,
                ar.student_id,
                s.student_name,
                ar.status,
                ar.changed_reason,
                ar.marked_at
             FROM attendance_records ar
             INNER JOIN students s
                ON ar.student_id = s.student_id
             WHERE ar.session_id = $1
             ORDER BY s.student_name`,
            [sessionId]
        );

        const enrolledResult = await pool.query(
    `SELECT COUNT(*) AS enrolled_count
     FROM enrollments e
     INNER JOIN sessions s
        ON e.course_id = s.course_id
     WHERE s.session_id = $1`,
    [sessionId]
);

return res.status(200).json({
    attendance: result.rows,
    enrolled_count: Number(enrolledResult.rows[0].enrolled_count)
});

    } catch (error) {
        console.error('Session attendance error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};

export const markAttendanceManually = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { studentId, reason } = req.body;
        const sessionResult = await pool.query(
            `SELECT session_id, session_status
            FROM sessions
            WHERE session_id = $1`,
            [sessionId]
        );


        if (sessionResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Session not found'
            });
        }

        if (sessionResult.rows[0].session_status !== 'active') {
            return res.status(400).json({
                error: 'Attendance session is not active'
            });
        }

        if (!studentId) {
            return res.status(400).json({
                error: 'Student ID is required'
            });
        }
        const timeResult = await pool.query(
            `SELECT actual_start_time
            FROM sessions
            WHERE session_id = $1`,
            [sessionId]
        );

        const sessionStartTime = timeResult.rows[0].actual_start_time;

                if (!sessionStartTime) {
                    return res.status(400).json({
                        error: 'Attendance session has not been started'
                    });
                }

                const hoursSinceStart =
                    (Date.now() - new Date(sessionStartTime).getTime()) /
                    (1000 * 60 * 60);

                if (hoursSinceStart > 24) {
                    return res.status(400).json({
                        error: 'Attendance can only be corrected within 24 hours of the session'
                    });
        }

        const studentResult = await pool.query(
            `SELECT student_id, student_name
             FROM students
             WHERE student_id = $1`,
            [studentId]
        );

        if (studentResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Student not found'
            });
        }

        const existingResult = await pool.query(
            `SELECT attendance_id
            FROM attendance_records
            WHERE session_id = $1 AND student_id = $2`,
            [sessionId, studentId]
        );

let result;

if (existingResult.rows.length > 0) {
    result = await pool.query(
        `UPDATE attendance_records
         SET status = 'present',
             marked_at = NOW(),
             changed_by = $2,
             changed_reason = $3,
             changed_at = NOW()
         WHERE attendance_id = $1
         RETURNING *`,
        [
            existingResult.rows[0].attendance_id,
            req.user.userId,
            reason
        ]
    );
} else {
    result = await pool.query(
        `INSERT INTO attendance_records
            (session_id, student_id, status, marked_at, changed_by, changed_reason)
         VALUES
            ($1, $2, 'present', NOW(), $3, $4)
         RETURNING *`,
        [sessionId, studentId, req.user.userId, reason]
    );
}
const courseResult = await pool.query(
    `SELECT course_id
     FROM sessions
     WHERE session_id = $1`,
    [sessionId]
);

const courseId = courseResult.rows[0].course_id;

await checkAttendanceAlert(studentId, courseId);

        return res.status(201).json({
            message: 'Attendance marked manually',
            attendance: result.rows[0]
        });

    } catch (error) {
    console.error('Manual attendance error:', error);

    if (error.code === '23505') {
        return res.status(409).json({
            error: 'Attendance has already been marked for this student in this session.'
        });
    }

    return res.status(500).json({
        error: 'Internal server error'
    });
}
};
export const startAttendanceSession = async (req, res) => {
    try {
        const { sessionId } = req.params;

        const result = await pool.query(
            `UPDATE sessions
             SET session_status = 'active',
                 actual_start_time = NOW()
             WHERE session_id = $1
             RETURNING *`,
            [sessionId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Session not found'
            });
        }

        return res.status(200).json({
            message: 'Attendance session started',
            session: result.rows[0]
        });

    } catch (error) {
        console.error('Start attendance session error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};
export const endAttendanceSession = async (req, res) => {
    try {
        const { sessionId } = req.params;

        const result = await pool.query(
            `UPDATE sessions
             SET session_status = 'ended',
                 actual_end_time = NOW()
             WHERE session_id = $1
             RETURNING *`,
            [sessionId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Session not found'
            });
        }

        return res.status(200).json({
            message: 'Attendance session ended',
            session: result.rows[0]
        });

    } catch (error) {
        console.error('End attendance session error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};
export const markAttendanceByFingerprint = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { fingerprintId } = req.body;

        if (!fingerprintId) {
            return res.status(400).json({
                error: 'Fingerprint ID is required'
            });
        }

        const sessionResult = await pool.query(
            `SELECT session_id, course_id, session_status
            FROM sessions
            WHERE session_id = $1`,
            [sessionId]
        );
        if (sessionResult.rows.length === 0) {
            return res.status(404).json({
                error: 'Session not found'
            });
        }

        if (sessionResult.rows[0].session_status !== 'active') {
            return res.status(400).json({
                error: 'Attendance session is not active'
            });
        }

        const studentResult = await pool.query(
            `SELECT student_id, student_name, fingerprint_id
             FROM students
             WHERE fingerprint_id = $1`,
            [fingerprintId]
        );

        if (studentResult.rows.length === 0) {
            return res.status(404).json({
                error: 'No student found for this fingerprint'
            });
        }

        const student = studentResult.rows[0];

        const existingResult = await pool.query(
            `SELECT attendance_id
             FROM attendance_records
             WHERE session_id = $1 AND student_id = $2`,
            [sessionId, student.student_id]
        );

        if (existingResult.rows.length > 0) {
            return res.status(409).json({
                error: 'Attendance has already been marked for this student'
            });
        }

        const result = await pool.query(
            `INSERT INTO attendance_records
                (session_id, student_id, status, marked_at)
             VALUES
                ($1, $2, 'present', NOW())
             RETURNING *`,
            [sessionId, student.student_id]
        );
       await checkAttendanceAlert(
            student.student_id,
            sessionResult.rows[0].course_id
        );
        return res.status(201).json({
            message: 'Fingerprint attendance marked successfully',
            student: {
                student_id: student.student_id,
                student_name: student.student_name,
                fingerprint_id: student.fingerprint_id
            },
            attendance: result.rows[0]
        });

    
}
    
    catch (error) {
        console.error('Fingerprint attendance error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }

};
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
            meetings: result.rows
        });

    } catch (error) {
        console.error('Lecturer meetings error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};


export const approveMeetingRequest = async (req, res) => {
     console.log('>>> APPROVE MEETING CONTROLLER REACHED <<<');
    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        const { requestId } = req.params;
        const lecturerId = req.user.userId;

        await client.query('BEGIN');
        transactionStarted = true;

        // Serialize meeting approvals for this lecturer.
        await client.query(
            'SELECT pg_advisory_xact_lock($1::integer, 1)',
            [lecturerId]
        );

        // 1. Verify pending meeting request.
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
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                error: 'Pending meeting request not found'
            });
        }

        const meeting = requestResult.rows[0];

        // 2. Check lecturer availability.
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
                meeting.preferred_time
            ]
        );

        if (availabilityCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                error: 'This time slot overlaps with another confirmed meeting.'
            });
        }

        // 3. Confirm the meeting.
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

        // 4. Create student notification.
        const notificationResult = await client.query(
    `INSERT INTO notifications
        (title, message)
     VALUES ($1, $2)
     RETURNING notification_id`,
    [
        'Meeting Confirmed',
        'Your meeting request has been approved.'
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

        // 5. Commit AAGS meeting confirmation.
        await client.query('COMMIT');
        transactionStarted = false;

        // 6. Synchronize Google Calendars independently.
        try {
            await syncMeetingToGoogleCalendars(requestId);
        } catch (syncError) {
            console.error(
                'Google Calendar synchronization failed:',
                syncError
            );
        }

        return res.status(200).json({
            message: 'Meeting request approved',
            meeting: result.rows[0]
        });

    } catch (error) {
        if (transactionStarted && client) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Meeting rollback error:', rollbackError);
            }
        }

        console.error('Approve meeting error:', {
            message: error.message,
            code: error.code,
            detail: error.detail,
            stack: error.stack
        });

        return res.status(500).json({
            error: 'Internal server error'
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};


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
                error: 'Pending meeting request not found'
            });
        }

        // Create notification for the student
        const notificationResult = await pool.query(
            `INSERT INTO notifications
                (title, message, delivery_status, created_at)
             VALUES
                ($1, $2, 'delivered', NOW())
             RETURNING notification_id`,
            [
                'Meeting Declined',
                'Your meeting request has been declined.'
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        // Link notification to the student
        await pool.query(
            `INSERT INTO notification_students
                (notification_id, student_id, received_at, is_read)
             VALUES
                ($1, $2, NOW(), false)`,
            [
                notificationId,
                result.rows[0].student_id
            ]
        );

        return res.status(200).json({
            message: 'Meeting request declined',
            meeting: result.rows[0]
        });

    } catch (error) {
        console.error('Decline meeting error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};
export const proposeMeetingAlternative = async (req, res) => {
    try {
        const { requestId } = req.params;
        const lecturerId = req.user.userId;
        const { alternativeDate, alternativeTime } = req.body;

        if (!alternativeDate || !alternativeTime) {
            return res.status(400).json({
                error: 'Alternative date and time are required'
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
                lecturerId
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Pending meeting request not found'
            });
        }

        // Create notification for the student
        const notificationResult = await pool.query(
            `INSERT INTO notifications
    (title, message)
VALUES ($1, $2)
RETURNING notification_id
             RETURNING notification_id`,
            [
                'Alternative Meeting Time',
                `The lecturer proposed an alternative meeting time: ${alternativeDate} at ${alternativeTime}.`
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        // Link notification to the student
        await pool.query(
            `INSERT INTO notification_students
                (notification_id, student_id, received_at, is_read)
             VALUES
                ($1, $2, NOW(), false)`,
            [
                notificationId,
                result.rows[0].student_id
            ]
        );

        return res.status(200).json({
            message: 'Alternative meeting time proposed',
            meeting: result.rows[0]
        });

    } catch (error) {
        console.error('Alternative meeting error:', error);

        return res.status(500).json({
            error: 'Internal server error'
        });
    }
};