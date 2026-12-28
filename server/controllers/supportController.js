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
    'Under Review',
    'In Progress',
    'Resolved',
    'Closed',
];

const VALID_CATEGORIES = [
    'Other',
    'Login and Account',
    'Dashboard',
    'Meetings',
    'Medical Submissions',
    'Attendance',
    'Notifications',
    'Display and Appearance',
    'Technical Error',
];

// Validate authenticated user identity
const getAuthenticatedIdentity = (req) => {
    const { role, userId } = req.user || {};
    const parsedUserId = Number(userId);

    if (
        !VALID_ROLES.includes(role) ||
        !Number.isInteger(parsedUserId) ||
        parsedUserId <= 0
    ) {
        return null;
    }

    return {
        role,
        userId: parsedUserId,
    };
};

// Submit a support ticket
export const createSupportTicket = async (req, res) => {
    try {
        const identity = getAuthenticatedIdentity(req);

        if (!identity) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authenticated user.',
            });
        }

        const {
            category,
            subject,
            description,
            affectedPage,
        } = req.body;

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
        const cleanAffectedPage =
            typeof affectedPage === 'string'
                ? affectedPage.trim()
                : null;

        if (
            !cleanCategory ||
            !cleanSubject ||
            !cleanDescription
        ) {
            return res.status(400).json({
                success: false,
                message: 'Category, subject and description are required.',
            });
        }

        if (!VALID_CATEGORIES.includes(cleanCategory)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid problem category.',
            });
        }

        if (
            cleanSubject.length > 200 ||
            cleanDescription.length > 5000 ||
            (cleanAffectedPage && cleanAffectedPage.length > 255)
        ) {
            return res.status(400).json({
                success: false,
                message: 'One or more fields exceed the allowed length.',
            });
        }

        const result = await pool.query(
            `INSERT INTO support_tickets (
                role,
                user_id,
                category,
                subject,
                description,
                affected_page
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [
                identity.role,
                identity.userId,
                cleanCategory,
                cleanSubject,
                cleanDescription,
                cleanAffectedPage || null,
            ]
        );

        return res.status(201).json({
            success: true,
            message: 'Problem report submitted successfully.',
            ticket: result.rows[0],
        });

    } catch (error) {
        console.error('Create support ticket error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to submit problem report.',
        });
    }
};

// Get tickets belonging to the authenticated user
export const getMySupportTickets = async (req, res) => {
    try {
        const identity = getAuthenticatedIdentity(req);

        if (!identity) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authenticated user.',
            });
        }

        const result = await pool.query(
            `SELECT *
             FROM support_tickets
             WHERE role = $1
               AND user_id = $2
             ORDER BY created_at DESC`,
            [
                identity.role,
                identity.userId,
            ]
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
export const getAllSupportTickets = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT *
             FROM support_tickets
             ORDER BY
                CASE status
                    WHEN 'Open' THEN 1
                    WHEN 'Under Review' THEN 2
                    WHEN 'In Progress' THEN 3
                    WHEN 'Resolved' THEN 4
                    WHEN 'Closed' THEN 5
                    ELSE 6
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

// Get an individual ticket
// Accessible by its owner or an Admin
export const getSupportTicketById = async (req, res) => {
    try {
        const identity = getAuthenticatedIdentity(req);

        if (!identity) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authenticated user.',
            });
        }

        const ticketId = Number(req.params.ticketId);

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket ID.',
            });
        }

        const result = await pool.query(
            `SELECT *
             FROM support_tickets
             WHERE ticket_id = $1`,
            [ticketId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Support ticket not found.',
            });
        }

        const ticket = result.rows[0];

        const isAdmin = identity.role === 'Admin';

        const isOwner =
            ticket.role === identity.role &&
            ticket.user_id === identity.userId;

        if (!isAdmin && !isOwner) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to view this ticket.',
            });
        }

        return res.status(200).json({
            success: true,
            ticket,
        });

    } catch (error) {
        console.error('Get support ticket error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve support ticket.',
        });
    }
};

// Admin: Update ticket status and response
export const updateSupportTicket = async (req, res) => {
    try {
        const identity = getAuthenticatedIdentity(req);

        if (!identity || identity.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'Administrator access required.',
            });
        }

        const ticketId = Number(req.params.ticketId);

        const {
            status,
            adminResponse,
        } = req.body;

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
                message: 'Invalid administrator response.',
            });
        }

        const cleanResponse =
            typeof adminResponse === 'string'
                ? adminResponse.trim() || null
                : null;

        const result = await pool.query(
            `UPDATE support_tickets
             SET
                status = $1,

                admin_response = CASE
                    WHEN $2::boolean THEN $3::text
                    ELSE admin_response
                END,

                assigned_admin_id = $4,

                resolved_at = CASE
                    WHEN $1::varchar IN ('Resolved', 'Closed')
                        THEN COALESCE(resolved_at, NOW())
                    ELSE NULL
                END,

                updated_at = NOW()

             WHERE ticket_id = $5

             RETURNING *`,
            [
                status,
                adminResponse !== undefined,
                cleanResponse,
                identity.userId,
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