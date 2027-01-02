import express from 'express';

import {
    fingerprintDeviceAuth
} from '../middleware/fingerprintDeviceAuth.js';

import {
    claimFingerprintEnrollment,
    submitFingerprintEnrollmentResult,
    updateFingerprintEnrollmentProgress
} from '../controllers/fingerprintEnrollmentController.js';

import {
    getDeviceAttendanceMode,
    submitAttendanceScan
} from '../controllers/fingerprintAttendanceController.js';

const router = express.Router();

// ESP32 asks whether to scan for attendance
router.get('/attendance/active', fingerprintDeviceAuth, getDeviceAttendanceMode);

// ESP32 sends a matched fingerprint
router.post('/attendance/scan', fingerprintDeviceAuth, submitAttendanceScan);

// ESP32 retrieves the next enrollment job
router.get(
    '/fingerprint/enrollment-jobs/next',
    fingerprintDeviceAuth,
    claimFingerprintEnrollment
);

// ESP32 submits enrollment result
router.post(
    '/fingerprint/enrollment-jobs/:jobId/result',
    fingerprintDeviceAuth,
    submitFingerprintEnrollmentResult
);

// ESP32 reports the current scan step
router.post(
    '/fingerprint/enrollment-jobs/:jobId/progress',
    fingerprintDeviceAuth,
    updateFingerprintEnrollmentProgress
);

export default router;