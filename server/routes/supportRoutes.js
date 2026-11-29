
import express from 'express';

import {
    createSupportTicket,
    getMySupportTickets,
    getAllSupportTickets,
    updateSupportTicket,
} from '../controllers/supportController.js';

import {
    verifyToken,
    authorize,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Authenticated users
router.post('/', verifyToken, createSupportTicket);
router.get('/my', verifyToken, getMySupportTickets);

// Admin only
router.get('/admin', verifyToken, authorize('Admin'), getAllSupportTickets);
router.patch(
    '/admin/:ticketId',
    verifyToken,
    authorize('Admin'),
    updateSupportTicket
);

export default router;
