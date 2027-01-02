import express from 'express';

import {
    getLecturerDashboard,
    getLecturerSessions,
    getSessionAttendance,
    markAttendanceManually,
    markAttendanceByFingerprint,
    startAttendanceSession,
    endAttendanceSession,
    getLecturerMeetings,
    approveMeetingRequest,
    declineMeetingRequest,
    proposeMeetingAlternative
} from '../controllers/lecturerController.js';

import {
    createFingerprintEnrollment,
    getFingerprintEnrollment,
    cancelFingerprintEnrollment
} from '../controllers/fingerprintEnrollmentController.js';

import {
    verifyToken,
    authorize
} from '../middleware/authMiddleware.js';

import { pool } from '../db.js';

import {
    correctMeetingGoogleCalendarTimes
} from '../services/googleCalendarService.js';

import {
    startScanner,
    stopScanner,
    getScanner
} from '../controllers/fingerprintAttendanceController.js';

const router = express.Router();

// =====================================================
// LECTURER DASHBOARD
// =====================================================

router.get(
    '/dashboard',
    verifyToken,
    authorize('Lecturer'),
    getLecturerDashboard
);

// =====================================================
// ATTENDANCE SESSIONS
// =====================================================

router.get(
    '/sessions',
    verifyToken,
    authorize('Lecturer'),
    getLecturerSessions
);

router.get(
    '/sessions/:sessionId/attendance',
    verifyToken,
    authorize('Lecturer'),
    getSessionAttendance
);

router.post(
    '/sessions/:sessionId/attendance/manual',
    verifyToken,
    authorize('Lecturer'),
    markAttendanceManually
);

router.post(
    '/sessions/:sessionId/attendance/fingerprint',
    verifyToken,
    authorize('Lecturer'),
    markAttendanceByFingerprint
);

router.get('/sessions/:sessionId/scanner', verifyToken, authorize('Lecturer'), getScanner);
router.post('/sessions/:sessionId/scanner/start', verifyToken, authorize('Lecturer'), startScanner);
router.post('/sessions/:sessionId/scanner/stop', verifyToken, authorize('Lecturer'), stopScanner);

router.post(
    '/sessions/:sessionId/start',
    verifyToken,
    authorize('Lecturer'),
    startAttendanceSession
);

router.post(
    '/sessions/:sessionId/end',
    verifyToken,
    authorize('Lecturer'),
    endAttendanceSession
);

// =====================================================
// FINGERPRINT REGISTRATION
// =====================================================

// GET: Retrieve students and their fingerprint status
router.get(
    '/fingerprint/students',
    verifyToken,
    authorize('Lecturer'),
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT
                    student_id,
                    student_name,
                    email,
                    fingerprint_id
                 FROM students
                 WHERE is_active = TRUE
                 ORDER BY student_name ASC`
            );

            return res.status(200).json({
                students: result.rows
            });

        } catch (error) {
            console.error(
                'Fingerprint student retrieval error:',
                error
            );

            return res.status(500).json({
                message: 'Failed to retrieve fingerprint student records.'
            });
        }
    }
);

// =====================================================
// LECTURER MEETINGS
// =====================================================

router.get(
    '/meetings',
    verifyToken,
    authorize('Lecturer'),
    getLecturerMeetings
);

router.patch(
    '/meetings/:requestId/approve',
    verifyToken,
    authorize('Lecturer'),
    approveMeetingRequest
);

router.patch(
    '/meetings/:requestId/decline',
    verifyToken,
    authorize('Lecturer'),
    declineMeetingRequest
);

router.post(
    '/fingerprint/enrollments',
    verifyToken,
    authorize('Lecturer'),
    createFingerprintEnrollment
);

router.get(
    '/fingerprint/enrollments/:jobId',
    verifyToken,
    authorize('Lecturer'),
    getFingerprintEnrollment
);

router.post(
    '/fingerprint/enrollments/:jobId/cancel',
    verifyToken,
    authorize('Lecturer'),
    cancelFingerprintEnrollment
);

router.patch(
    '/meetings/:requestId/alternative',
    verifyToken,
    authorize('Lecturer'),
    proposeMeetingAlternative
);

// =====================================================
// GOOGLE CALENDAR TIME CORRECTION
// =====================================================

router.patch(
    '/meetings/:requestId/fix-calendar-time',
    verifyToken,
    authorize('Lecturer'),
    async (req, res) => {
        try {
            const { requestId } = req.params;

            const meeting = await pool.query(
                `SELECT request_id
                 FROM meeting_requests
                 WHERE request_id = $1
                   AND lecturer_id = $2
                   AND status = 'confirmed'`,
                [requestId, req.user.userId]
            );

            if (meeting.rows.length === 0) {
                return res.status(404).json({
                    error: 'Confirmed meeting not found.'
                });
            }

            const updatedCount =
                await correctMeetingGoogleCalendarTimes(requestId);

            return res.json({
                message: 'Google Calendar event times corrected.',
                updatedCount
            });

        } catch (error) {
            console.error(
                'Calendar time correction error:',
                error
            );

            return res.status(500).json({
                error: 'Failed to correct Google Calendar event times.'
            });
        }
    }
);

export default router;