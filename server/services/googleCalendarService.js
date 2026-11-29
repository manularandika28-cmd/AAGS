
import { google } from 'googleapis';
import { pool } from '../db.js';
import {
    createCipheriv,
    createDecipheriv,
    randomBytes,
} from 'crypto';

const GOOGLE_SCOPES = [
    'https://www.googleapis.com/auth/calendar.events',
];

const getEncryptionKey = () => {
    const key = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;

    if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
        throw new Error(
            'GOOGLE_TOKEN_ENCRYPTION_KEY must be a 64-character hexadecimal key.'
        );
    }

    return Buffer.from(key, 'hex');
};

const encryptToken = (token) => {
    if (!token) return null;

    const iv = randomBytes(12);
    const cipher = createCipheriv(
        'aes-256-gcm',
        getEncryptionKey(),
        iv
    );

    const encrypted = Buffer.concat([
        cipher.update(token, 'utf8'),
        cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
        iv.toString('hex'),
        authTag.toString('hex'),
        encrypted.toString('hex'),
    ].join(':');
};

const decryptToken = (encryptedToken) => {
    if (!encryptedToken) return null;

    const [ivHex, authTagHex, encryptedHex] =
        encryptedToken.split(':');

    const decipher = createDecipheriv(
        'aes-256-gcm',
        getEncryptionKey(),
        Buffer.from(ivHex, 'hex')
    );

    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    return Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
    ]).toString('utf8');
};

export const createGoogleOAuthClient = () => {
    return new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
};

export const generateGoogleAuthUrl = (state) => {
    const oauth2Client = createGoogleOAuthClient();

    return oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: GOOGLE_SCOPES,
        state,
    });
};

export const saveGoogleTokens = async ({
    role,
    userId,
    tokens,
}) => {
    const encryptedAccessToken = encryptToken(tokens.access_token);

    // Google may omit the refresh token when reconnecting.
    // Preserve the existing one in that case.
    const encryptedRefreshToken = tokens.refresh_token
        ? encryptToken(tokens.refresh_token)
        : null;

    const expiryDate = tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null;

    await pool.query(
        `
            INSERT INTO google_calendar_connections (
                role,
                user_id,
                access_token,
                refresh_token,
                token_expiry
            )
            VALUES ($1, $2, $3, $4, $5)

            ON CONFLICT (role, user_id)
            DO UPDATE SET
                access_token = EXCLUDED.access_token,
                refresh_token = COALESCE(
                    EXCLUDED.refresh_token,
                    google_calendar_connections.refresh_token
                ),
                token_expiry = EXCLUDED.token_expiry,
                updated_at = NOW()
        `,
        [
            role,
            userId,
            encryptedAccessToken,
            encryptedRefreshToken,
            expiryDate,
        ]
    );
};

export const exchangeGoogleCode = async ({
    code,
    role,
    userId,
}) => {
    const oauth2Client = createGoogleOAuthClient();

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token) {
        throw new Error('Google did not return an access token.');
    }

    await saveGoogleTokens({
        role,
        userId,
        tokens,
    });

    return true;
};

export const getGoogleCalendarClient = async ({
    role,
    userId,
}) => {
    const result = await pool.query(
        `
            SELECT
                access_token,
                refresh_token,
                token_expiry
            FROM google_calendar_connections
            WHERE role = $1
              AND user_id = $2
        `,
        [role, userId]
    );

    if (result.rows.length === 0) {
        return null;
    }

    const connection = result.rows[0];

    const oauth2Client = createGoogleOAuthClient();

    oauth2Client.setCredentials({
        access_token: decryptToken(connection.access_token),
        refresh_token: decryptToken(connection.refresh_token),
        expiry_date: connection.token_expiry
            ? new Date(connection.token_expiry).getTime()
            : null,
    });

    oauth2Client.on('tokens', async (tokens) => {
        try {
            await saveGoogleTokens({
                role,
                userId,
                tokens,
            });
        } catch (error) {
            console.error(
                'Failed to update Google Calendar tokens:',
                error
            );
        }
    });

    return oauth2Client;
};

export const disconnectGoogleCalendar = async ({
    role,
    userId,
}) => {
    await pool.query(
        `
            DELETE FROM google_calendar_connections
            WHERE role = $1
              AND user_id = $2
        `,
        [role, userId]
    );

    return true;
};



const createCalendarEvent = async ({
    role,
    userId,
    meeting,
    calendarId = 'primary',
}) => {
    const auth = await getGoogleCalendarClient({ role, userId });
    if (!auth) return null;

    const calendar = google.calendar({ version: 'v3', auth });

    const startDateTime =
        `${meeting.confirmed_date}T${meeting.confirmed_time}`;

    // Parse the database's local Sri Lankan time without
    // applying a UTC offset.
    const [year, month, day] = meeting.confirmed_date.split('-').map(Number);
    const [hours, minutes, seconds = '00'] =
        meeting.confirmed_time.split(':').map(Number);

    const start = new Date(Date.UTC(
        year, month - 1, day, hours, minutes, seconds
    ));

    const end = new Date(start.getTime() + 30 * 60 * 1000);

    const formatLocalDateTime = (date) => {
        const pad = (value) => String(value).padStart(2, '0');

        return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
    };

    const event = {
        summary: `AAGS Meeting - ${meeting.student_name}`,
        description: [
            `Student: ${meeting.student_name}`,
            `Lecturer: ${meeting.lecturer_name}`,
            `Purpose: ${meeting.purpose}`,
            `Meeting Request ID: ${meeting.request_id}`,
        ].join('\n'),
        location: meeting.location || undefined,
        start: {
            dateTime: startDateTime,
            timeZone: 'Asia/Colombo',
        },
        end: {
            dateTime: formatLocalDateTime(end),
            timeZone: 'Asia/Colombo',
        },
    };

    const response = await calendar.events.insert({
        calendarId,
        requestBody: event,
    });

    return response.data.id;
};


export const syncMeetingToGoogleCalendars = async (requestId) => {
    // Retrieve the confirmed meeting and participant details.
    const meetingResult = await pool.query(
        `SELECT
            mr.request_id,
            mr.student_id,
            mr.lecturer_id,
            TO_CHAR(mr.confirmed_date, 'YYYY-MM-DD') AS confirmed_date,
            TO_CHAR(mr.confirmed_time, 'HH24:MI:SS') AS confirmed_time,
            mr.purpose,
            mr.location,
            s.student_name,
            l.name AS lecturer_name
         FROM meeting_requests mr
         INNER JOIN students s
            ON s.student_id = mr.student_id
         INNER JOIN lecturers l
            ON l.lecturer_id = mr.lecturer_id
         WHERE mr.request_id = $1
           AND mr.status = 'confirmed'`,
        [requestId]
    );

    if (meetingResult.rows.length === 0) {
        throw new Error('Confirmed meeting not found.');
    }

    const meeting = meetingResult.rows[0];

    const participants = [
        {
            role: 'Student',
            userId: meeting.student_id,
        },
        {
            role: 'Lecturer',
            userId: meeting.lecturer_id,
        },
    ];

    for (const participant of participants) {
        const connectionResult = await pool.query(
            `SELECT calendar_id
             FROM google_calendar_connections
             WHERE role = $1
               AND user_id = $2`,
            [participant.role, participant.userId]
        );

        // No Google account connected: skip this participant.
        if (connectionResult.rows.length === 0) {
            continue;
        }

        const calendarId =
            connectionResult.rows[0].calendar_id || 'primary';

        try {
            // Avoid creating duplicate events.
            const existingEvent = await pool.query(
                `SELECT sync_id, google_event_id
                 FROM google_calendar_events
                 WHERE request_id = $1
                   AND role = $2
                   AND user_id = $3`,
                [
                    requestId,
                    participant.role,
                    participant.userId,
                ]
            );

            if (
                existingEvent.rows.length > 0 &&
                existingEvent.rows[0].google_event_id &&
                existingEvent.rows[0].sync_status === 'synced'
            ) {
                continue;
            }

            const eventId = await createCalendarEvent({
                ...participant,
                meeting,
                calendarId,
            });

            if (!eventId) {
                throw new Error('Google Calendar account unavailable.');
            }

            await pool.query(
                `INSERT INTO google_calendar_events (
                    request_id,
                    role,
                    user_id,
                    google_event_id,
                    calendar_id,
                    sync_status,
                    last_synced_at,
                    updated_at
                 )
                 VALUES ($1, $2, $3, $4, $5, 'synced', NOW(), NOW())
                 ON CONFLICT (request_id, role, user_id)
                 DO UPDATE SET
                    google_event_id = EXCLUDED.google_event_id,
                    calendar_id = EXCLUDED.calendar_id,
                    sync_status = 'synced',
                    last_synced_at = NOW(),
                    updated_at = NOW()`,
                [
                    requestId,
                    participant.role,
                    participant.userId,
                    eventId,
                    calendarId,
                ]
            );

        } catch (error) {
            console.error(
                `Google Calendar sync failed for ${participant.role} ${participant.userId}:`,
                error
            );

            await pool.query(
                `INSERT INTO google_calendar_events (
                    request_id,
                    role,
                    user_id,
                    google_event_id,
                    calendar_id,
                    sync_status,
                    updated_at
                 )
                 VALUES ($1, $2, $3, NULL, $4, 'failed', NOW())
                 ON CONFLICT (request_id, role, user_id)
                 DO UPDATE SET
                    sync_status = 'failed',
                    updated_at = NOW()`,
                [
                    requestId,
                    participant.role,
                    participant.userId,
                    calendarId,
                ]
            );
        }
    }
};


export const correctMeetingGoogleCalendarTimes = async (requestId) => {
    const meetingResult = await pool.query(
        `SELECT
            TO_CHAR(
                mr.confirmed_date + mr.confirmed_time,
                'YYYY-MM-DD"T"HH24:MI:SS'
            ) AS start_datetime,
            TO_CHAR(
                mr.confirmed_date + mr.confirmed_time + INTERVAL '30 minutes',
                'YYYY-MM-DD"T"HH24:MI:SS'
            ) AS end_datetime
         FROM meeting_requests mr
         WHERE mr.request_id = $1
           AND mr.status = 'confirmed'`,
        [requestId]
    );

    if (meetingResult.rows.length === 0) {
        throw new Error('Confirmed meeting not found.');
    }

    const meeting = meetingResult.rows[0];

    const eventsResult = await pool.query(
        `SELECT role, user_id, google_event_id, calendar_id
         FROM google_calendar_events
         WHERE request_id = $1
           AND google_event_id IS NOT NULL
           AND sync_status = 'synced'`,
        [requestId]
    );

    let updatedCount = 0;

    for (const participant of eventsResult.rows) {
        const auth = await getGoogleCalendarClient({
            role: participant.role,
            userId: participant.user_id,
        });

        if (!auth) continue;

        const calendar = google.calendar({
            version: 'v3',
            auth,
        });

        await calendar.events.patch({
            calendarId: participant.calendar_id || 'primary',
            eventId: participant.google_event_id,
            requestBody: {
                start: {
                    dateTime: meeting.start_datetime,
                    timeZone: 'Asia/Colombo',
                },
                end: {
                    dateTime: meeting.end_datetime,
                    timeZone: 'Asia/Colombo',
                },
            },
        });

        updatedCount++;
    }

    return updatedCount;
};
