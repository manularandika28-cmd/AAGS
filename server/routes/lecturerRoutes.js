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
import { verifyToken, authorize } from '../middleware/authMiddleware.js';

import { pool } from '../db.js';
import {
    correctMeetingGoogleCalendarTimes
} from '../services/googleCalendarService.js';

const router = express.Router();

router.get(
    '/dashboard',
    verifyToken,
    authorize('Lecturer'),
    getLecturerDashboard
);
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
router.patch(
    '/meetings/:requestId/alternative',
    verifyToken,
    authorize('Lecturer'),
    proposeMeetingAlternative
);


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
            console.error('Calendar time correction error:', error);

            return res.status(500).json({
                error: 'Failed to correct Google Calendar event times.'
            });
        }
    }
);
export default router;