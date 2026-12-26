import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { pool } from '../db.js';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const getHodDepartmentId = async (hodId) => {
  const result = await pool.query(
    `SELECT COALESCE(h.department_id, l.department_id) AS department_id
     FROM hods h
     LEFT JOIN lecturers l ON l.lecturer_id = h.lecturer_id
     WHERE h.hod_id = $1`,
    [hodId]
  );

  return result.rows[0]?.department_id ?? null;
};

export const getHodMedicalQueue = async (req, res) => {
  try {
    const departmentId = await getHodDepartmentId(req.user.userId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const [medicalResult, statsResult] = await Promise.all([
      pool.query(
        `SELECT
           m.submission_id,
           m.student_id,
           s.student_name,
           s.academic_level,
           s.semester,
           d.dep_name,
           m.description,
           TO_CHAR(m.date_from, 'YYYY-MM-DD') AS date_from,
           TO_CHAR(m.date_to, 'YYYY-MM-DD') AS date_to,
           m.file_path,
           m.status,
           m.submitted_at,
           m.reviewed_at
         FROM medical_submissions m
         JOIN students s ON s.student_id = m.student_id
         LEFT JOIN departments d ON d.department_id = s.department_id
         WHERE s.department_id = $1
         ORDER BY
           CASE WHEN m.status = 'pending' THEN 0 ELSE 1 END,
           m.submitted_at DESC`,
        [departmentId]
      ),
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE status = 'pending') AS pending_count,
           COUNT(*) FILTER (
             WHERE status = 'approved'
               AND reviewed_at >= date_trunc('month', CURRENT_DATE)
           ) AS approved_this_month
         FROM medical_submissions m
         JOIN students s ON s.student_id = m.student_id
         WHERE s.department_id = $1`,
        [departmentId]
      )
    ]);

    return res.json({
      medicals: medicalResult.rows,
      stats: {
        pending: Number(statsResult.rows[0].pending_count),
        approvedThisMonth: Number(statsResult.rows[0].approved_this_month)
      }
    });
  } catch (error) {
    console.error('Error fetching HOD medical queue:', error);
    return res.status(500).json({ error: 'Failed to load medical submissions' });
  }
};

const updateHodMedicalStatusForAction = async (req, res, submissionId, action) => {
  const statusByAction = {
    approve: 'approved',
    reject: 'rejected',
    forward: 'forwarded_to_dean'
  };
  const status = statusByAction[action];

  if (!status) {
    return res.status(400).json({ error: 'Action must be approve, reject, or forward' });
  }

  try {
    const departmentId = await getHodDepartmentId(req.user.userId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const result = await pool.query(
      `UPDATE medical_submissions m
       SET status = $1, reviewed_hod = $2, reviewed_at = NOW()
       FROM students s
       WHERE m.submission_id = $3
         AND m.student_id = s.student_id
         AND s.department_id = $4
         AND m.status = 'pending'
       RETURNING m.submission_id, m.status, m.reviewed_at`,
      [status, req.user.userId, submissionId, departmentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Pending medical submission not found in your department'
      });
    }

    const messageByAction = {
      approve: 'Medical submission approved',
      reject: 'Medical submission rejected',
      forward: 'Medical submission forwarded to the Dean'
    };

    return res.json({
      message: messageByAction[action],
      submission: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating HOD medical submission:', error);
    return res.status(500).json({
      error: 'Failed to update medical submission',
      details: error.message
    });
  }
};

export const updateHodMedicalStatus = (req, res) =>
  updateHodMedicalStatusForAction(
    req,
    res,
    req.params.submissionId,
    req.params.action
  );

export const approveMedicalSubmission = (req, res) =>
  updateHodMedicalStatusForAction(req, res, req.params.id, 'approve');

export const rejectMedicalSubmission = (req, res) =>
  updateHodMedicalStatusForAction(req, res, req.params.id, 'reject');

export const getHodMedicalDocument = async (req, res) => {
  try {
    const departmentId = await getHodDepartmentId(req.user.userId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const result = await pool.query(
      `SELECT file_path
       FROM medical_submissions m
       JOIN students s ON s.student_id = m.student_id
       WHERE m.submission_id = $1 AND s.department_id = $2`,
      [req.params.submissionId, departmentId]
    );
    const storedPath = result.rows[0]?.file_path;

    if (!storedPath) {
      return res.status(404).json({ error: 'Certificate not found' });
    }

    const fileName = path.basename(storedPath);
    const filePath = path.resolve(serverRoot, 'uploads', 'medicals', fileName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        error: 'Certificate file is missing from server storage. Ask the student to resubmit it.'
      });
    }

    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        res.status(error.statusCode === 404 ? 404 : 500).json({ error: 'Unable to open certificate' });
      }
    });
  } catch (error) {
    console.error('Error opening HOD medical document:', error);
    return res.status(500).json({ error: 'Failed to open certificate' });
  }
};

export const getHODDashboard = async (req, res) => {
  try {
    const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;

    if (!hodId) {
      return res.status(401).json({ error: 'HOD identity not found' });
    }

    const hodResult = await pool.query(
      `SELECT
        h.hod_id,
        h.name AS hod_name,
        l.lecturer_id,
        COALESCE(h.department_id, l.department_id) AS department_id,
        d.dep_name
      FROM hods h
      LEFT JOIN lecturers l ON h.lecturer_id = l.lecturer_id
      JOIN departments d ON d.department_id = COALESCE(h.department_id, l.department_id)
      WHERE h.hod_id = $1 AND h.is_active = true`,
      [hodId]
    );

    if (hodResult.rows.length === 0) {
      return res.status(404).json({ error: 'HOD or department not found' });
    }

    const hod = hodResult.rows[0];
    const departmentId = hod.department_id;

    const attendanceResult = await pool.query(
      `SELECT
        COALESCE(
          ROUND(
            100.0 *
            SUM(CASE WHEN LOWER(ar.status::text) = 'present' THEN 1 ELSE 0 END)
            / NULLIF(COUNT(ar.attendance_id), 0),
            1
          ),
          0
        ) AS average
      FROM attendance_records ar
      JOIN sessions s ON ar.session_id = s.session_id
      JOIN courses c ON s.course_id = c.course_id
      WHERE c.department_id = $1`,
      [departmentId]
    );

    const activeSessionsResult = await pool.query(
      `SELECT COUNT(*) AS total
      FROM sessions s
      JOIN courses c ON s.course_id = c.course_id
      WHERE c.department_id = $1
        AND s.session_date::date = CURRENT_DATE
        AND (
          s.start_time IS NULL
          OR s.end_time IS NULL
          OR (
            CURRENT_TIME >= s.start_time
            AND CURRENT_TIME <= s.end_time
          )
        )`,
      [departmentId]
    );

    const modulesResult = await pool.query(
      `SELECT
        c.course_id,
        c.course_code AS code,
        COALESCE(lc.lecturers, 'No Lecturer Assigned') AS lecturer,
        COALESCE(ec.student_count, 0) AS students,
        COALESCE(ac.avg_attendance, 0) AS avg_attendance,
        trend.recent_avg_attendance,
        trend.previous_avg_attendance
      FROM courses c
      LEFT JOIN LATERAL (
        SELECT STRING_AGG(DISTINCT l.name, ', ') AS lecturers
        FROM course_lecturers cl
        JOIN lecturers l ON l.lecturer_id = cl.lecturer_id
        WHERE cl.course_id = c.course_id
      ) lc ON true
      LEFT JOIN LATERAL (
        SELECT COUNT(DISTINCT e.student_id) AS student_count
        FROM enrollments e
        WHERE e.course_id = c.course_id
      ) ec ON true
      LEFT JOIN LATERAL (
        SELECT ROUND(
          100.0 *
          SUM(CASE WHEN LOWER(ar.status::text) = 'present' THEN 1 ELSE 0 END)
          / NULLIF(COUNT(ar.attendance_id), 0),
          1
        ) AS avg_attendance
        FROM sessions s
        JOIN attendance_records ar ON ar.session_id = s.session_id
        WHERE s.course_id = c.course_id
          AND s.session_date <= NOW()
      ) ac ON true
      LEFT JOIN LATERAL (
        SELECT
          ROUND(
            100.0 *
            COUNT(ar.attendance_id) FILTER (
              WHERE s.session_date >= CURRENT_DATE - INTERVAL '29 days'
                AND LOWER(ar.status::text) = 'present'
            )
            / NULLIF(COUNT(ar.attendance_id) FILTER (
              WHERE s.session_date >= CURRENT_DATE - INTERVAL '29 days'
            ), 0),
            1
          ) AS recent_avg_attendance,
          ROUND(
            100.0 *
            COUNT(ar.attendance_id) FILTER (
              WHERE s.session_date < CURRENT_DATE - INTERVAL '29 days'
                AND LOWER(ar.status::text) = 'present'
            )
            / NULLIF(COUNT(ar.attendance_id) FILTER (
              WHERE s.session_date < CURRENT_DATE - INTERVAL '29 days'
            ), 0),
            1
          ) AS previous_avg_attendance
        FROM sessions s
        JOIN attendance_records ar ON ar.session_id = s.session_id
        WHERE s.course_id = c.course_id
          AND s.session_date >= CURRENT_DATE - INTERVAL '59 days'
          AND s.session_date < CURRENT_DATE + INTERVAL '1 day'
      ) trend ON true
      WHERE c.department_id = $1
      ORDER BY c.course_code`,
      [departmentId]
    );

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json({
      hod: { id: hod.hod_id, name: hod.hod_name },
      department: { id: departmentId, name: hod.dep_name },
      metrics: {
        attendanceAverage: Number(attendanceResult.rows[0]?.average || 0),
        activeSessionsToday: Number(activeSessionsResult.rows[0]?.total || 0)
      },
      modules: modulesResult.rows.map((row) => {
        const attendance = Number(row.avg_attendance || 0);
        let trend = null;
        if (row.recent_avg_attendance !== null && row.previous_avg_attendance !== null) {
          const recentAttendance = Number(row.recent_avg_attendance);
          const previousAttendance = Number(row.previous_avg_attendance);
          trend = recentAttendance > previousAttendance
            ? 'up'
            : recentAttendance < previousAttendance
              ? 'down'
              : 'stable';
        }

        return {
          courseId: row.course_id,
          code: row.code,
          lecturer: row.lecturer,
          students: Number(row.students || 0),
          avgAttendance: attendance,
          status: trend
        };
      })
    });
  } catch (error) {
    console.error('HOD dashboard error:', error);
    res.status(500).json({
      error: 'Failed to load HOD dashboard',
      details: error.message
    });
  }
};

export const getHODMedicalReview = async (req, res) => {
  try {
    const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;

    if (!hodId) {
      return res.status(401).json({ error: 'HOD identity not found' });
    }

    const hodResult = await pool.query(
      `SELECT
        h.hod_id,
        h.name AS hod_name,
        COALESCE(h.department_id, l.department_id) AS department_id,
        d.dep_name
      FROM hods h
      LEFT JOIN lecturers l ON h.lecturer_id = l.lecturer_id
      JOIN departments d ON d.department_id = COALESCE(h.department_id, l.department_id)
      WHERE h.hod_id = $1 AND h.is_active = true`,
      [hodId]
    );

    if (hodResult.rows.length === 0) {
      return res.status(404).json({ error: 'HOD or department not found' });
    }

    const hod = hodResult.rows[0];
    const departmentId = hod.department_id;

    const pendingResult = await pool.query(
      `SELECT COUNT(*) AS total
      FROM medical_submissions ms
      JOIN students st ON ms.student_id = st.student_id
      WHERE st.department_id = $1 AND ms.status = 'pending'`,
      [departmentId]
    );

    const approvedResult = await pool.query(
      `SELECT COUNT(*) AS total
      FROM medical_submissions ms
      JOIN students st ON ms.student_id = st.student_id
      WHERE st.department_id = $1
        AND ms.status = 'approved'
        AND ms.reviewed_at >= DATE_TRUNC('month', CURRENT_DATE)
        AND ms.reviewed_at < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'`,
      [departmentId]
    );

    const queueResult = await pool.query(
      `SELECT
        ms.submission_id,
        ms.student_id,
        st.student_name,
        st.email AS student_email,
        course_info.course_id,
        course_info.course_code,
        course_info.course_name,
        course_info.lecturer_name,
        ms.description,
        ms.date_from,
        ms.date_to,
        ms.file_path,
        ms.status,
        ms.submitted_at,
        ms.reviewed_at,
        ms.reviewed_hod,
        reviewer.name AS reviewer_name
      FROM medical_submissions ms
      JOIN students st ON ms.student_id = st.student_id
      LEFT JOIN LATERAL (
        SELECT
          c.course_id,
          c.course_code,
          c.course_name,
          STRING_AGG(DISTINCT l.name, ', ' ORDER BY l.name) AS lecturer_name
        FROM enrollments e
        JOIN courses c ON e.course_id = c.course_id
        LEFT JOIN course_lecturers cl ON c.course_id = cl.course_id
        LEFT JOIN lecturers l ON cl.lecturer_id = l.lecturer_id
        WHERE e.student_id = st.student_id AND c.department_id = $1
        GROUP BY c.course_id, c.course_code, c.course_name
        ORDER BY c.course_code
        LIMIT 1
      ) course_info ON true
      LEFT JOIN hods reviewer ON ms.reviewed_hod = reviewer.hod_id
      WHERE st.department_id = $1
      ORDER BY ms.submitted_at ASC`,
      [departmentId]
    );

    res.json({
      hod: { id: hod.hod_id, name: hod.hod_name },
      department: { id: departmentId, name: hod.dep_name },
      counts: {
        pending: Number(pendingResult.rows[0]?.total || 0),
        approvedThisMonth: Number(approvedResult.rows[0]?.total || 0)
      },
      submissions: queueResult.rows.map((row) => ({
        id: row.submission_id,
        studentId: row.student_id,
        studentName: row.student_name,
        studentEmail: row.student_email,
        courseId: row.course_id,
        courseCode: row.course_code,
        courseName: row.course_name,
        lecturer: row.lecturer_name,
        description: row.description,
        dateFrom: row.date_from,
        dateTo: row.date_to,
        filePath: row.file_path,
        status: row.status,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        reviewedBy: row.reviewed_hod,
        reviewerName: row.reviewer_name
      }))
    });
  } catch (error) {
    console.error('HOD medical review error:', error);
    res.status(500).json({
      error: 'Failed to load medical review data',
      details: error.message
    });
  }
};

export const getHodCourseEnrollments = async (req, res) => {
  const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
  const courseId = Number(req.params.courseId);

  if (!hodId) {
    return res.status(401).json({ error: 'HOD identity not found' });
  }
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'A valid course ID is required' });
  }

  try {
    const departmentId = await getHodDepartmentId(hodId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const courseResult = await pool.query(
      `SELECT course_id, course_code
       FROM courses
       WHERE course_id = $1 AND department_id = $2`,
      [courseId, departmentId]
    );
    if (courseResult.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found in your department' });
    }

    const [enrolledResult, availableResult] = await Promise.all([
      pool.query(
        `SELECT s.student_id AS id, s.student_name AS name, d.dep_name AS department
         FROM enrollments e
         JOIN students s ON s.student_id = e.student_id
         LEFT JOIN departments d ON d.department_id = s.department_id
         WHERE e.course_id = $1
         ORDER BY s.student_name`,
        [courseId]
      ),
      pool.query(
        `SELECT s.student_id AS id, s.student_name AS name, d.dep_name AS department
         FROM students s
         LEFT JOIN departments d ON d.department_id = s.department_id
         WHERE s.is_active = true
           AND NOT EXISTS (
             SELECT 1
             FROM enrollments e
             WHERE e.course_id = $1 AND e.student_id = s.student_id
           )
         ORDER BY s.student_name`,
        [courseId]
      )
    ]);

    return res.json({
      course: courseResult.rows[0],
      enrolledStudents: enrolledResult.rows,
      availableStudents: availableResult.rows
    });
  } catch (error) {
    console.error('HOD course enrollment fetch error:', error);
    return res.status(500).json({ error: 'Could not load course enrollments' });
  }
};

export const addHodCourseEnrollment = async (req, res) => {
  const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
  const courseId = Number(req.params.courseId);
  const studentId = Number(req.body?.studentId);

  if (!hodId) {
    return res.status(401).json({ error: 'HOD identity not found' });
  }
  if (!Number.isInteger(courseId) || courseId <= 0 || !Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ error: 'Valid course and student IDs are required' });
  }

  try {
    const departmentId = await getHodDepartmentId(hodId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const courseResult = await pool.query(
      `SELECT 1 FROM courses WHERE course_id = $1 AND department_id = $2`,
      [courseId, departmentId]
    );
    if (courseResult.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found in your department' });
    }

    const studentResult = await pool.query(
      `SELECT 1 FROM students WHERE student_id = $1 AND is_active = true`,
      [studentId]
    );
    if (studentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Active student not found' });
    }

    const enrollmentResult = await pool.query(
      `INSERT INTO enrollments (course_id, student_id)
       VALUES ($1, $2)
       ON CONFLICT (course_id, student_id) DO NOTHING
       RETURNING course_id, student_id`,
      [courseId, studentId]
    );
    if (enrollmentResult.rows.length === 0) {
      return res.status(409).json({ error: 'Student is already enrolled in this course' });
    }

    return res.status(201).json({ enrollment: enrollmentResult.rows[0] });
  } catch (error) {
    console.error('HOD course enrollment add error:', error);
    return res.status(500).json({ error: 'Could not enroll student in this course' });
  }
};

export const removeHodCourseEnrollment = async (req, res) => {
  const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
  const courseId = Number(req.params.courseId);
  const studentId = Number(req.params.studentId);

  if (!hodId) {
    return res.status(401).json({ error: 'HOD identity not found' });
  }
  if (!Number.isInteger(courseId) || courseId <= 0 || !Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ error: 'Valid course and student IDs are required' });
  }

  try {
    const departmentId = await getHodDepartmentId(hodId);
    if (!departmentId) {
      return res.status(403).json({ error: 'Your HOD account is not assigned to a department' });
    }

    const result = await pool.query(
      `DELETE FROM enrollments e
       USING courses c
       WHERE e.course_id = c.course_id
         AND e.course_id = $1
         AND e.student_id = $2
         AND c.department_id = $3
       RETURNING e.course_id, e.student_id`,
      [courseId, studentId, departmentId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Enrollment not found in your department' });
    }

    return res.json({ enrollment: result.rows[0] });
  } catch (error) {
    console.error('HOD course enrollment removal error:', error);
    return res.status(500).json({ error: 'Could not remove student enrollment' });
  }
};

export const getHODMeetings = async (req, res) => {
  try {
    const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
    if (!hodId) {
      return res.status(401).json({ error: 'HOD identity not found' });
    }

    const hodResult = await pool.query(
      `SELECT l.department_id
       FROM hods h
       JOIN lecturers l ON h.lecturer_id = l.lecturer_id
       WHERE h.hod_id = $1 AND h.is_active = true`,
      [hodId]
    );

    if (hodResult.rows.length === 0) {
      return res.status(404).json({ error: 'HOD or department not found' });
    }

    const departmentId = hodResult.rows[0].department_id;
    const status = String(req.query.status || 'all').toLowerCase();
    const values = [departmentId];
    const statusFilter = status === 'all'
      ? ''
      : (values.push(status), `AND LOWER(mr.status::text) = $${values.length}`);

    const [meetingsResult, countsResult, lecturersResult, studentsResult] = await Promise.all([
      pool.query(
        `SELECT
           mr.request_id,
           mr.student_id,
           st.student_name,
           mr.lecturer_id,
           l.name AS lecturer_name,
           TO_CHAR(mr.preferred_date, 'YYYY-MM-DD') AS preferred_date,
           TO_CHAR(mr.preferred_time, 'HH24:MI') AS preferred_time,
           TO_CHAR(mr.confirmed_date, 'YYYY-MM-DD') AS confirmed_date,
           TO_CHAR(mr.confirmed_time, 'HH24:MI') AS confirmed_time,
           mr.purpose,
           mr.response,
           mr.location,
           mr.status
         FROM meeting_requests mr
         JOIN students st ON st.student_id = mr.student_id
         JOIN lecturers l ON l.lecturer_id = mr.lecturer_id
         WHERE st.department_id = $1
           AND l.department_id = $1
           ${statusFilter}
         ORDER BY
           CASE WHEN LOWER(mr.status::text) = 'pending' THEN 0 ELSE 1 END,
           COALESCE(mr.confirmed_date, mr.preferred_date),
           COALESCE(mr.confirmed_time, mr.preferred_time)`,
        values
      ),
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE LOWER(mr.status::text) = 'pending') AS pending,
           COUNT(*) FILTER (
             WHERE LOWER(mr.status::text) = 'confirmed'
               AND COALESCE(mr.confirmed_date, mr.preferred_date) = CURRENT_DATE
           ) AS confirmed_today,
           COUNT(*) FILTER (WHERE LOWER(mr.status::text) = 'rejected') AS rejected
         FROM meeting_requests mr
         JOIN students st ON st.student_id = mr.student_id
         JOIN lecturers l ON l.lecturer_id = mr.lecturer_id
         WHERE st.department_id = $1 AND l.department_id = $1`,
        [departmentId]
      ),
      pool.query(
        `SELECT
           l.lecturer_id,
           l.name AS lecturer_name,
           l.email AS lecturer_email,
           CASE WHEN EXISTS (
             SELECT 1
             FROM meeting_requests mr
             WHERE mr.lecturer_id = l.lecturer_id
               AND LOWER(mr.status::text) = 'confirmed'
               AND COALESCE(mr.confirmed_date, mr.preferred_date) = CURRENT_DATE
           ) THEN 'Meetings scheduled today'
             ELSE 'No meetings scheduled today'
           END AS schedule_status
         FROM lecturers l
         WHERE l.department_id = $1
         ORDER BY l.name`,
        [departmentId]
      ),
      pool.query(
        `SELECT st.student_id, st.student_name
         FROM students st
         WHERE st.department_id = $1
         ORDER BY st.student_name`,
        [departmentId]
      )
    ]);

    res.json({
      meetings: meetingsResult.rows.map((row) => ({
        id: row.request_id,
        studentId: row.student_id,
        studentName: row.student_name,
        lecturerId: row.lecturer_id,
        lecturerName: row.lecturer_name,
        preferredDate: row.preferred_date,
        preferredTime: row.preferred_time,
        confirmedDate: row.confirmed_date,
        confirmedTime: row.confirmed_time,
        purpose: row.purpose,
        response: row.response,
        location: row.location,
        status: row.status
      })),
      counts: {
        pending: Number(countsResult.rows[0]?.pending || 0),
        confirmedToday: Number(countsResult.rows[0]?.confirmed_today || 0),
        rejected: Number(countsResult.rows[0]?.rejected || 0)
      },
      lecturers: lecturersResult.rows.map((row) => ({
        id: row.lecturer_id,
        name: row.lecturer_name,
        email: row.lecturer_email,
        scheduleStatus: row.schedule_status
      })),
      students: studentsResult.rows.map((row) => ({
        id: row.student_id,
        name: row.student_name
      }))
    });
  } catch (error) {
    console.error('HOD meetings error:', error);
    res.status(500).json({ error: 'Failed to load HOD meetings', details: error.message });
  }
};

export const createHODMeeting = async (req, res) => {
  try {
    const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
    const { studentId, lecturerId, preferredDate, preferredTime, purpose } = req.body || {};

    if (!hodId) {
      return res.status(401).json({ error: 'HOD identity not found' });
    }
    if (!studentId || !lecturerId || !preferredDate || !preferredTime || !String(purpose || '').trim()) {
      return res.status(400).json({ error: 'Student, lecturer, date, time, and topic are required' });
    }

    const hodResult = await pool.query(
      `SELECT l.department_id
       FROM hods h
       JOIN lecturers l ON h.lecturer_id = l.lecturer_id
       WHERE h.hod_id = $1 AND h.is_active = true`,
      [hodId]
    );
    if (hodResult.rows.length === 0) {
      return res.status(404).json({ error: 'HOD or department not found' });
    }

    const departmentId = hodResult.rows[0].department_id;
    const result = await pool.query(
      `INSERT INTO meeting_requests
         (student_id, lecturer_id, preferred_date, preferred_time, purpose, status)
       SELECT st.student_id, l.lecturer_id, $3::date, $4::time, $5, 'pending'
       FROM students st
       JOIN lecturers l ON l.department_id = st.department_id
       WHERE st.student_id = $1
         AND l.lecturer_id = $2
         AND st.department_id = $6
       RETURNING request_id, student_id, lecturer_id, preferred_date,
                 preferred_time, purpose, status`,
      [studentId, lecturerId, preferredDate, preferredTime, String(purpose).trim(), departmentId]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Selected student and lecturer must belong to this department' });
    }

    res.status(201).json({ message: 'Meeting request created', meeting: result.rows[0] });
  } catch (error) {
    console.error('HOD meeting creation error:', error);
    res.status(500).json({ error: 'Failed to create meeting request', details: error.message });
  }
};

export const updateHODMeeting = async (req, res) => {
  try {
    const hodId = req.user?.userId || req.user?.id || req.user?.hod_id;
    const { requestId } = req.params;
    const status = String(req.body?.status || '').toLowerCase();

    if (!hodId) {
      return res.status(401).json({ error: 'HOD identity not found' });
    }
    if (!['confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be confirmed or rejected' });
    }

    const hodResult = await pool.query(
      `SELECT l.department_id
       FROM hods h
       JOIN lecturers l ON h.lecturer_id = l.lecturer_id
       WHERE h.hod_id = $1 AND h.is_active = true`,
      [hodId]
    );
    if (hodResult.rows.length === 0) {
      return res.status(404).json({ error: 'HOD or department not found' });
    }

    const departmentId = hodResult.rows[0].department_id;

    if (status === 'confirmed') {
      const conflictResult = await pool.query(
        `SELECT existing.request_id
         FROM meeting_requests target
         JOIN meeting_requests existing
           ON existing.lecturer_id = target.lecturer_id
          AND existing.request_id <> target.request_id
          AND LOWER(existing.status::text) = 'confirmed'
          AND existing.confirmed_date = target.preferred_date
          AND existing.confirmed_time = target.preferred_time
         JOIN students st ON st.student_id = target.student_id
         JOIN lecturers l ON l.lecturer_id = target.lecturer_id
         WHERE target.request_id = $1
           AND st.department_id = $2
           AND l.department_id = $2
         LIMIT 1`,
        [requestId, departmentId]
      );
      if (conflictResult.rows.length > 0) {
        return res.status(409).json({ error: 'The lecturer already has a confirmed meeting at that time' });
      }
    }

    const decisionUpdates = status === 'confirmed'
      ? `status = 'confirmed',
         response = 'Meeting request approved by HOD.',
         confirmed_date = mr.preferred_date,
         confirmed_time = mr.preferred_time`
      : `status = 'rejected',
         response = 'Meeting request rejected by HOD.'`;

    const result = await pool.query(
      `UPDATE meeting_requests mr
       SET ${decisionUpdates}
       FROM students st, lecturers l
       WHERE mr.request_id = $1
         AND mr.student_id = st.student_id
         AND mr.lecturer_id = l.lecturer_id
         AND st.department_id = $2
         AND l.department_id = $2
         AND LOWER(mr.status::text) = 'pending'
       RETURNING mr.request_id, mr.status, mr.response,
                 mr.confirmed_date, mr.confirmed_time`,
      [requestId, departmentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending meeting request not found in this department' });
    }

    res.json({ message: 'Meeting request updated', meeting: result.rows[0] });
  } catch (error) {
    console.error('HOD meeting update error:', error);
    res.status(500).json({ error: 'Failed to update meeting request', details: error.message });
  }
};
