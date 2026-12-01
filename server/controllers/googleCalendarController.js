
import jwt from 'jsonwebtoken';

import {
    generateGoogleAuthUrl,
    exchangeGoogleCode,
    disconnectGoogleCalendar,
} from '../services/googleCalendarService.js';

import { pool } from '../db.js';

const getFrontendUrl = () =>
    process.env.FRONTEND_URL || 'http://localhost:5173';

const getAccount = (req) => ({
    role: req.user.role,
    userId: req.user.userId,
});

// 1. Generate Google OAuth connection URL
export const connectGoogleCalendar = async (req, res) => {
    try {
        const { role, userId } = getAccount(req);

        if (!userId || !role) {
            return res.status(401).json({
                error: 'Invalid authenticated account.',
            });
        }

        const state = jwt.sign(
            {
                purpose: 'google_calendar',
                userId,
                role,
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '10m',
            }
        );

        const authUrl = generateGoogleAuthUrl(state);

        return res.status(200).json({
            success: true,
            authUrl,
        });
    } catch (error) {
        console.error('Google Calendar connection error:', error);

        return res.status(500).json({
            error: 'Unable to start Google Calendar connection.',
        });
    }
};

// 2. Handle Google's OAuth callback
export const googleCalendarCallback = async (req, res) => {
    const frontendUrl = getFrontendUrl();

    try {
        const { code, state, error } = req.query;

        if (error) {
            return res.redirect(
                `${frontendUrl}/settings?calendar=cancelled`
            );
        }

        if (!code || !state) {
            return res.redirect(
                `${frontendUrl}/settings?calendar=error`
            );
        }

        const decoded = jwt.verify(
            state,
            process.env.JWT_SECRET
        );

        if (
            decoded.purpose !== 'google_calendar' ||
            !decoded.userId ||
            !decoded.role
        ) {
            throw new Error('Invalid Google OAuth state.');
        }

        await exchangeGoogleCode({
            code,
            role: decoded.role,
            userId: decoded.userId,
        });

        return res.redirect(
            `${frontendUrl}/settings?calendar=connected`
        );
    } catch (error) {
        console.error('Google Calendar callback error:', error);

        return res.redirect(
            `${frontendUrl}/settings?calendar=error`
        );
    }
};

// 3. Check current account's Google Calendar connection
export const getGoogleCalendarStatus = async (req, res) => {
    try {
        const { role, userId } = getAccount(req);

        const result = await pool.query(
            `
                SELECT
                    connected_at,
                    updated_at,
                    calendar_id
                FROM google_calendar_connections
                WHERE role = $1
                  AND user_id = $2
            `,
            [role, userId]
        );

        if (result.rows.length === 0) {
            return res.status(200).json({
                connected: false,
            });
        }

        return res.status(200).json({
            connected: true,
            calendar: result.rows[0],
        });
    } catch (error) {
        console.error('Google Calendar status error:', error);

        return res.status(500).json({
            error: 'Unable to check Google Calendar connection.',
        });
    }
};

// 4. Disconnect current account's Google Calendar
export const disconnectGoogleCalendarAccount = async (req, res) => {
    try {
        const { role, userId } = getAccount(req);

        await disconnectGoogleCalendar({
            role,
            userId,
        });

        return res.status(200).json({
            success: true,
            message: 'Google Calendar disconnected successfully.',
        });
    } catch (error) {
        console.error('Google Calendar disconnection error:', error);

        return res.status(500).json({
            error: 'Unable to disconnect Google Calendar.',
        });
    }
};
