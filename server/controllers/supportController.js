
import { pool } from '../db.js';

const VALID_ROLES = [
    'Student',
    'Lecturer',
    'HOD',
    'Dean',
    'Admin',
    'Medical Officer',
];

const VALID_STATUSES = [
    'Open',
    'In Progress',
    'Resolved',
    'Closed',
];

// Submit a support ticket
export const createSupportTicket = async (req, res) => {
    try {
        const { role, userId } = req.user;
        const { category, subject, description } = req.body;

        if (!VALID_ROLES.includes(role) || !Number.isInteger(Number(userId))) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authenticated user.',
            });
        }

        if (
            typeof category !== 'string' ||
            typeof subject !== 'string' ||
            typeof description !== 'string'
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required ticket details.',
            });
        }

        const cleanCategory = category.trim();
        const cleanSubject = subject.trim();
        const cleanDescription = description.trim();

        if (!cleanCategory || !cleanSubject || !cleanDescription) {
            return res.status(400).json({
                success: false,
                message: 'Category, subject and description are required.',
            });
        }

        if (
            cleanCategory.length > 100 ||
            cleanSubject.length > 200 ||
            cleanDescription.length > 5000
        ) {
            return res.status(400).json({
                success: false,
                message: 'One or more fields exceed the allowed length.',
            });
        }

        const result = await pool.query(
            `INSERT INTO support_tickets
                (role, user_id, category, subject, description)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [
                role,
                Number(userId),
                cleanCategory,
                cleanSubject,
                cleanDescription,
            ]
        );

        return res.status(201).json({
            success: true,
            message: 'Support ticket submitted successfully.',
            ticket: result.rows[0],
        });
    } catch (error) {
        console.error('Create support ticket error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to submit support ticket.',
        });
    }
};

// Get tickets belonging to the authenticated user
export const getMySupportTickets = async (req, res) => {
    try {
        const { role, userId } = req.user;

        const result = await pool.query(
            `SELECT *
             FROM support_tickets
             WHERE role = $1 AND user_id = $2
             ORDER BY created_at DESC`,
            [role, userId]
        );

        return res.status(200).json({
            success: true,
            tickets: result.rows,
        });
    } catch (error) {
        console.error('Get my support tickets error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve support tickets.',
        });
    }
};

// Admin: Get all support tickets
// Admin authorization is handled by authorize('Admin') in supportRoutes.js
export const getAllSupportTickets = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT *
             FROM support_tickets
             ORDER BY
                CASE status
                    WHEN 'Open' THEN 1
                    WHEN 'In Progress' THEN 2
                    WHEN 'Resolved' THEN 3
                    WHEN 'Closed' THEN 4
                    ELSE 5
                END,
                created_at DESC`
        );

        return res.status(200).json({
            success: true,
            tickets: result.rows,
        });
    } catch (error) {
        console.error('Get all support tickets error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve support tickets.',
        });
    }
};

// Admin: Update ticket status and response
// Admin authorization is handled by authorize('Admin') in supportRoutes.js
export const updateSupportTicket = async (req, res) => {
    try {
        const ticketId = Number(req.params.ticketId);
        const { status, adminResponse } = req.body;

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket ID.',
            });
        }

        if (!VALID_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket status.',
            });
        }

        if (
            adminResponse !== undefined &&
            (
                typeof adminResponse !== 'string' ||
                adminResponse.length > 5000
            )
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid admin response.',
            });
        }

        const result = await pool.query(
            `UPDATE support_tickets
             SET status = $1,
                 admin_response = $2,
                 updated_at = NOW()
             WHERE ticket_id = $3
             RETURNING *`,
            [
                status,
                adminResponse?.trim() || null,
                ticketId,
            ]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Support ticket not found.',
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Support ticket updated successfully.',
            ticket: result.rows[0],
        });
    } catch (error) {
        console.error('Update support ticket error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to update support ticket.',
        });
    }
};
