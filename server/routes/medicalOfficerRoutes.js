

import express from 'express';

import {
    verifyToken,
    authorize
} from '../middleware/authMiddleware.js';

import {
    getMedicalOfficerDashboardStats,
    getMedicalOfficerSubmissions,
     referMedicalSubmissionToDean,
    updateMedicalSubmissionStatus
} from '../controllers/medicalOfficerController.js';

const router = express.Router();

// Medical Officer authorization
router.use(
    verifyToken,
    authorize('Medical Officer')
);

// Dashboard statistics
router.get('/dashboard-stats', getMedicalOfficerDashboardStats);


// Medical submissions
router.get('/submissions', getMedicalOfficerSubmissions);

// Refer a submission to the Dean
router.patch(
    '/submissions/:submissionId/refer-to-dean',
    referMedicalSubmissionToDean
);

// Approve or reject a submission
router.patch(
    '/submissions/:submissionId/:status',
    updateMedicalSubmissionStatus
);


export default router;