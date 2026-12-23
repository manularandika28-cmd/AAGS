import { pool } from '../db.js';

// ============================================================
// DEAN DASHBOARD STATISTICS
// ============================================================


export const getDeanDashboardStats = async (req, res) => {
    try {

        // ======================================================
        // 1. FACULTY OVERVIEW
        // ======================================================

        const overviewQuery = `
            SELECT
                COUNT(DISTINCT s.student_id) AS total_students,

                COUNT(DISTINCT s.student_id) FILTER (
                    WHERE s.is_active = TRUE
                ) AS active_students,

                COUNT(DISTINCT s.student_id) FILTER (
                    WHERE s.is_active = FALSE
                ) AS inactive_students,

                COUNT(DISTINCT s.student_id) FILTER (
                    WHERE s.department_id IS NULL
                ) AS unassigned_students,

                (
                    SELECT COUNT(*)
                    FROM attendance_records
                ) AS attendance_records,

                (
                    SELECT COUNT(DISTINCT student_id)
                    FROM attendance_records
                ) AS students_with_attendance,

                (
                    SELECT COUNT(*)
                    FROM attendance_records
                    WHERE status::text = 'present'
                ) AS present_count,

                (
                    SELECT COUNT(*)
                    FROM attendance_records
                    WHERE status::text = 'absent'
                ) AS absent_count,

                (
                    SELECT COUNT(*)
                    FROM attendance_records
                    WHERE status::text = 'late'
                ) AS late_count,

                (
                    SELECT COUNT(*)
                    FROM attendance_records
                    WHERE status::text = 'excused'
                ) AS excused_count,

                COALESCE(
                    (
                        SELECT ROUND(
                            100.0 * COUNT(*) FILTER (
                                WHERE status::text IN ('present', 'late')
                            ) /
                            NULLIF(
                                COUNT(*) FILTER (
                                    WHERE status::text IN (
                                        'present',
                                        'absent',
                                        'late'
                                    )
                                ),
                                0
                            ),
                            2
                        )
                        FROM attendance_records
                    ),
                    0
                ) AS attendance_percentage

            FROM students s
        `;

        // ======================================================
        // 2. PENDING MEETING REQUESTS
        // ======================================================

        const meetingQuery = `
            SELECT COUNT(*) AS total
            FROM dean_meeting_requests
            WHERE LOWER(status::text) = 'pending'
        `;

        // ======================================================
        // 3. MEDICAL CONSULTATIONS AWAITING DEAN
        // ======================================================

        const medicalQuery = `
            SELECT COUNT(*) AS total
            FROM medical_submissions
            WHERE
                NULLIF(BTRIM(dean_referral_reason), '') IS NOT NULL
                AND dean_consulted_at IS NULL
        `;

        // ======================================================
        // 4. STUDENT DISTRIBUTION BY DEPARTMENT
        // ======================================================

        const departmentDistributionQuery = `
            SELECT
                d.department_id,
                d.dep_name AS department,

                COUNT(s.student_id) AS total_students,

                COUNT(s.student_id) FILTER (
                    WHERE s.is_active = TRUE
                ) AS active_students

            FROM departments d

            LEFT JOIN students s
                ON s.department_id = d.department_id

            GROUP BY
                d.department_id,
                d.dep_name

            UNION ALL

            SELECT
                NULL::integer AS department_id,
                'Unassigned Department' AS department,

                COUNT(*) AS total_students,

                COUNT(*) FILTER (
                    WHERE is_active = TRUE
                ) AS active_students

            FROM students
            WHERE department_id IS NULL

            HAVING COUNT(*) > 0

            ORDER BY active_students DESC
        `;

        // ======================================================
        // 5. DEPARTMENT-WISE ATTENDANCE
        // ======================================================

        const departmentAttendanceQuery = `
            SELECT
                d.department_id,
                d.dep_name AS department,

                COUNT(ar.attendance_id) AS total_records,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'present'
                ) AS present_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'absent'
                ) AS absent_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'late'
                ) AS late_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'excused'
                ) AS excused_count,

                ROUND(
                    100.0 * COUNT(ar.attendance_id) FILTER (
                        WHERE ar.status::text IN ('present', 'late')
                    ) /
                    NULLIF(
                        COUNT(ar.attendance_id) FILTER (
                            WHERE ar.status::text IN (
                                'present',
                                'absent',
                                'late'
                            )
                        ),
                        0
                    ),
                    2
                ) AS attendance_percentage

            FROM departments d

            LEFT JOIN students s
                ON s.department_id = d.department_id

            LEFT JOIN attendance_records ar
                ON ar.student_id = s.student_id

            GROUP BY
                d.department_id,
                d.dep_name

            ORDER BY d.dep_name
        `;

        // ======================================================
        // 6. MONTHLY ATTENDANCE TREND
        // ======================================================

        const monthlyAttendanceQuery = `
            SELECT
                TO_CHAR(
                    DATE_TRUNC('month', se.session_date),
                    'YYYY-MM'
                ) AS month,

                COUNT(ar.attendance_id) AS total_records,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'present'
                ) AS present_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'absent'
                ) AS absent_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'late'
                ) AS late_count,

                COUNT(ar.attendance_id) FILTER (
                    WHERE ar.status::text = 'excused'
                ) AS excused_count,

                ROUND(
                    100.0 * COUNT(ar.attendance_id) FILTER (
                        WHERE ar.status::text IN ('present', 'late')
                    ) /
                    NULLIF(
                        COUNT(ar.attendance_id) FILTER (
                            WHERE ar.status::text IN (
                                'present',
                                'absent',
                                'late'
                            )
                        ),
                        0
                    ),
                    2
                ) AS attendance_percentage

            FROM sessions se

            JOIN attendance_records ar
                ON ar.session_id = se.session_id

            GROUP BY DATE_TRUNC('month', se.session_date)

            ORDER BY DATE_TRUNC('month', se.session_date)
        `;

        // ======================================================
        // 7. EXECUTE ALL QUERIES
        // ======================================================

        const [
            overviewResult,
            meetingResult,
            medicalResult,
            departmentDistributionResult,
            departmentAttendanceResult,
            monthlyAttendanceResult
        ] = await Promise.all([

            pool.query(overviewQuery),

            pool.query(meetingQuery),

            pool.query(medicalQuery),

            pool.query(departmentDistributionQuery),

            pool.query(departmentAttendanceQuery),

            pool.query(monthlyAttendanceQuery)

        ]);

        // ======================================================
        // 8. ATTENDANCE BREAKDOWN
        // ======================================================

        const overview = overviewResult.rows[0];

        const attendanceBreakdown = [
            {
                status: 'Present',
                count: Number(overview.present_count)
            },
            {
                status: 'Absent',
                count: Number(overview.absent_count)
            },
            {
                status: 'Late',
                count: Number(overview.late_count)
            },
            {
                status: 'Excused',
                count: Number(overview.excused_count)
            }
        ];

        // ======================================================
        // 9. RESPONSE
        // ======================================================

        res.json({

            stats: {

                totalStudents:
                    Number(overview.total_students),

                activeStudents:
                    Number(overview.active_students),

                inactiveStudents:
                    Number(overview.inactive_students),

                unassignedStudents:
                    Number(overview.unassigned_students),

                attendanceRecords:
                    Number(overview.attendance_records),

                studentsWithAttendance:
                    Number(overview.students_with_attendance),

                attendancePercentage:
                    Number(overview.attendance_percentage),

                pendingMeetingRequests:
                    Number(meetingResult.rows[0].total),

                awaitingDeanConsultations:
                    Number(medicalResult.rows[0].total)

            },

            attendanceBreakdown,

            departmentDistribution:
                departmentDistributionResult.rows.map(row => ({
                    ...row,
                    total_students: Number(row.total_students),
                    active_students: Number(row.active_students)
                })),

            departmentAttendance:
                departmentAttendanceResult.rows.map(row => ({
                    ...row,
                    total_records: Number(row.total_records),
                    present_count: Number(row.present_count),
                    absent_count: Number(row.absent_count),
                    late_count: Number(row.late_count),
                    excused_count: Number(row.excused_count),
                    attendance_percentage:
                        row.attendance_percentage === null
                            ? null
                            : Number(row.attendance_percentage)
                })),

            monthlyAttendance:
                monthlyAttendanceResult.rows.map(row => ({
                    ...row,
                    total_records: Number(row.total_records),
                    present_count: Number(row.present_count),
                    absent_count: Number(row.absent_count),
                    late_count: Number(row.late_count),
                    excused_count: Number(row.excused_count),
                    attendance_percentage:
                        row.attendance_percentage === null
                            ? null
                            : Number(row.attendance_percentage)
                }))

        });

    } catch (error) {

        console.error(
            'Dean dashboard stats error:',
            error
        );

        res.status(500).json({

            error: 'Failed to load Dean dashboard statistics',

            details: error.message

        });
    }
};



// ============================================================
// GET DEAN MEETING REQUESTS
// ============================================================

export const getDeanMeetingRequests = async (
    req,
    res
) => {

    try {

        const {
            status = 'pending'
        } = req.query;

        // ------------------------------------------------------
        // BASE QUERY
        //
        // Only Lecturer and HOD requests are shown.
        // Student requests are NOT included.
        // ------------------------------------------------------

        let query = `
            SELECT

                dmr.request_id,

                dmr.dean_id,

                dmr.requester_type,

                dmr.preferred_date,

                dmr.preferred_time,

                dmr.purpose,

                dmr.response,

                dmr.confirmed_date,

                dmr.confirmed_time,

                dmr.location,

                dmr.status,

                dmr.created_at,

                dmr.updated_at,

                -- Requester name
                CASE

                    WHEN dmr.requester_type = 'Lecturer'
                    THEN l.name

                    WHEN dmr.requester_type = 'HOD'
                    THEN h.name

                    ELSE NULL

                END AS requester_name,

                -- Requester email
                CASE

                    WHEN dmr.requester_type = 'Lecturer'
                    THEN l.email

                    WHEN dmr.requester_type = 'HOD'
                    THEN h.email

                    ELSE NULL

                END AS requester_email,

                -- Requester role
                CASE

                    WHEN dmr.requester_type = 'Lecturer'
                    THEN 'Lecturer'

                    WHEN dmr.requester_type = 'HOD'
                    THEN 'HOD'

                    ELSE dmr.requester_type

                END AS requester_role,

                -- Lecturer information
                l.email AS lecturer_email,

                l.name AS lecturer_name,

                -- HOD information
                h.email AS hod_email,

                h.name AS hod_name

            FROM dean_meeting_requests dmr

            LEFT JOIN lecturers l
                ON dmr.lecturer_id = l.lecturer_id

            LEFT JOIN hods h
                ON dmr.hod_id = h.hod_id

            WHERE dmr.requester_type
                IN ('Lecturer', 'HOD')
        `;

        const values = [];

        // ------------------------------------------------------
        // FILTER BY STATUS
        //
        // /meeting-requests?status=pending
        // /meeting-requests?status=accepted
        // /meeting-requests?status=rejected
        // /meeting-requests?status=all
        // ------------------------------------------------------

        if (
            status &&
            status.toLowerCase() !== 'all'
        ) {

            query += `
                AND LOWER(dmr.status::text)
                    = LOWER($1)
            `;

            values.push(status);
        }

        // ------------------------------------------------------
        // ORDER
        // ------------------------------------------------------

        query += `
            ORDER BY

                dmr.preferred_date ASC,

                dmr.preferred_time ASC,

                dmr.created_at ASC
        `;

        // ------------------------------------------------------
        // DEBUG
        // ------------------------------------------------------

        console.log(
            'Dean meeting request query:',
            query
        );

        console.log(
            'Dean meeting request values:',
            values
        );

        // ------------------------------------------------------
        // EXECUTE
        // ------------------------------------------------------

        const result =
            await pool.query(
                query,
                values
            );

        console.log(
            'Dean meeting requests found:',
            result.rows.length
        );

        // ------------------------------------------------------
        // RESPONSE
        // ------------------------------------------------------

        res.json(
            result.rows
        );

    } catch (error) {

        console.error(
            'Dean meeting requests error:',
            error
        );

        res.status(500).json({

            error:
                'Failed to load meeting requests',

            details:
                error.message
        });
    }
};


// ============================================================
// UPDATE DEAN MEETING REQUEST
// ============================================================
//
// IMPORTANT DATABASE ENUM:
//
// pending
// accepted
// rejected
// cancelled
// completed
//
// Therefore:
// Approve button -> accepted
// Reject button  -> rejected
// ============================================================

export const updateDeanMeetingRequest = async (
    req,
    res
) => {

    try {

        const {
            requestId,
            status
        } = req.params;

        // ------------------------------------------------------
        // NORMALIZE STATUS
        // ------------------------------------------------------

        const newStatus =
            String(status).toLowerCase();

        // ------------------------------------------------------
        // ALLOWED STATUS VALUES FOR DEAN ACTION
        // ------------------------------------------------------

        const allowedStatuses = [
            'accepted',
            'rejected'
        ];

        // ------------------------------------------------------
        // VALIDATE STATUS
        // ------------------------------------------------------

        if (
            !allowedStatuses.includes(
                newStatus
            )
        ) {

            return res.status(400).json({

                error:
                    'Invalid status. Use accepted or rejected.'
            });
        }

        // ------------------------------------------------------
        // UPDATE DATABASE
        // ------------------------------------------------------

        const result =
            await pool.query(
                `
                UPDATE dean_meeting_requests

                SET

                    status = $1,

                    updated_at =
                        CURRENT_TIMESTAMP

                WHERE request_id = $2

                RETURNING

                    request_id,

                    dean_id,

                    requester_type,

                    preferred_date,

                    preferred_time,

                    purpose,

                    response,

                    confirmed_date,

                    confirmed_time,

                    location,

                    status,

                    created_at,

                    updated_at
                `,
                [
                    newStatus,
                    requestId
                ]
            );

        // ------------------------------------------------------
        // REQUEST NOT FOUND
        // ------------------------------------------------------

        if (
            result.rows.length === 0
        ) {

            return res.status(404).json({

                error:
                    'Meeting request not found'
            });
        }

        // ------------------------------------------------------
        // SUCCESS
        // ------------------------------------------------------

        res.json({

            message:
                `Meeting request ${newStatus} successfully`,

            request:
                result.rows[0]
        });

    } catch (error) {

        console.error(
            'Update Dean meeting request error:',
            error
        );

        res.status(500).json({

            error:
                'Failed to update meeting request',

            details:
                error.message
        });
    }
};


// ============================================================
// GET MEDICAL SUBMISSIONS REFERRED TO DEAN
// ============================================================

export const getDeanMedicalConsultations = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                m.submission_id,
                m.student_id,
                s.student_name,
                s.email AS student_email,
                s.academic_level,
                s.semester,
                d.dep_name AS department,
                m.department_id,
                TO_CHAR(m.date_from, 'YYYY-MM-DD') AS date_from,
                TO_CHAR(m.date_to, 'YYYY-MM-DD') AS date_to,
                m.description,
                m.file_path,
                m.status,
                m.submitted_at,
                m.dean_referral_reason,
                m.dean_consultation_notes,
                m.dean_consulted_at
            FROM medical_submissions m
            JOIN students s
                ON m.student_id = s.student_id
            LEFT JOIN departments d
                ON m.department_id = d.department_id
            WHERE m.status = 'forwarded_to_dean'
            ORDER BY m.submitted_at ASC
        `);

        res.json(result.rows);

    } catch (error) {
        console.error(
            'Dean Medical Consultations Error:',
            error
        );

        res.status(500).json({
            error: 'Failed to fetch medical consultations',
            details: error.message
        });
    }
};


// ============================================================
// SUBMIT DEAN MEDICAL CONSULTATION NOTES
// ============================================================

export const updateDeanMedicalConsultation = async (req, res) => {
    try {
        const { submissionId } = req.params;
        const { notes } = req.body;

        if (!notes || !notes.trim()) {
            return res.status(400).json({
                error: 'Consultation notes are required.'
            });
        }

        const result = await pool.query(
            `
                UPDATE medical_submissions
                SET
                    dean_consultation_notes = $1,
                    dean_consulted_at = CURRENT_TIMESTAMP
                WHERE
                    submission_id = $2
                    AND status = 'forwarded_to_dean'
                RETURNING *
            `,
            [notes.trim(), submissionId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Referred submission not found or no longer awaiting consultation.'
            });
        }

        res.json({
            message: 'Dean consultation notes submitted successfully.',
            consultation: result.rows[0]
        });

    } catch (error) {
        console.error(
            'Dean Medical Consultation Update Error:',
            error
        );

        res.status(500).json({
            error: 'Failed to submit consultation notes',
            details: error.message
        });
    }
};
