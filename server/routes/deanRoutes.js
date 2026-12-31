import express from 'express';

import {
    verifyToken,
    authorize
} from '../middleware/authMiddleware.js';

import {
    getDeanDashboardStats,
    getDeanMeetingRequests,
    updateDeanMeetingRequest,
    getDeanMedicalConsultations,
    updateDeanMedicalConsultation
} from '../controllers/deanController.js';

const router = express.Router();


// ============================================================
// DEAN DASHBOARD STATISTICS
// ============================================================
router.get(
    '/dashboard-stats',
    verifyToken,
    authorize('Dean'),
    getDeanDashboardStats
);


// ============================================================
// DEAN MEETING REQUESTS
// ============================================================
router.get(
    '/meeting-requests',
    verifyToken,
    authorize('Dean'),
    getDeanMeetingRequests
);


// ============================================================
// APPROVE / REJECT MEETING REQUEST
// ============================================================
router.patch(
    '/meeting-requests/:requestId/:status',
    verifyToken,
    authorize('Dean'),
    updateDeanMeetingRequest
);

// ============================================================
// DEAN MEDICAL CONSULTATIONS
// ============================================================

router.get(
    '/medical-consultations',
    verifyToken,
    authorize('Dean'),
    getDeanMedicalConsultations
);

router.patch(
    '/medical-consultations/:submissionId',
    verifyToken,
    authorize('Dean'),
    updateDeanMedicalConsultation
);


export default router;