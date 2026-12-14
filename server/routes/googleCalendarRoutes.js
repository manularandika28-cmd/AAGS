
import express from 'express';

import {
    connectGoogleCalendar,
    googleCalendarCallback,
    getGoogleCalendarStatus,
    disconnectGoogleCalendarAccount,
} from '../controllers/googleCalendarController.js';

import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

// Start Google OAuth connection
router.get(
    '/connect',
    verifyToken,
    connectGoogleCalendar
);

// Google redirects here after authorization.
// The signed OAuth state validates the AAGS account.
router.get(
    '/callback',
    googleCalendarCallback
);

// Check connection status
router.get(
    '/status',
    verifyToken,
    getGoogleCalendarStatus
);

// Disconnect Google Calendar
router.delete(
    '/disconnect',
    verifyToken,
    disconnectGoogleCalendarAccount
);

export default router;
