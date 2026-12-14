
import { pool } from '../db.js';

const recipientConfig = {
    Student: {
        table: 'notification_students',
        idColumn: 'student_id',
    },
    Lecturer: {
        table: 'notification_lecturers',
        idColumn: 'lecturer_id',
    },
};

let isRunning = false;

const getDueReminders = async () => {
    const result = await pool.query(`
        SELECT
            mr.request_id,
            mr.confirmed_date,
            mr.confirmed_time,
            mr.location,
            'Student' AS role,
            mr.student_id AS user_id,
            COALESCE(up.meeting_reminder_minutes, 15) AS reminder_minutes,
            (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) AS meeting_at
        FROM meeting_requests mr
        LEFT JOIN user_preferences up
            ON up.role = 'Student'
            AND up.user_id = mr.student_id
        WHERE mr.status = 'confirmed'
            AND mr.confirmed_date IS NOT NULL
            AND mr.confirmed_time IS NOT NULL
            AND COALESCE(up.notifications_enabled, TRUE) = TRUE
            AND COALESCE(up.meeting_reminders_enabled, TRUE) = TRUE
            AND (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) > NOW()
            AND (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) - (
                COALESCE(up.meeting_reminder_minutes, 15)
                * INTERVAL '1 minute'
            ) <= NOW()

        UNION ALL

        SELECT
            mr.request_id,
            mr.confirmed_date,
            mr.confirmed_time,
            mr.location,
            'Lecturer' AS role,
            mr.lecturer_id AS user_id,
            COALESCE(up.meeting_reminder_minutes, 15) AS reminder_minutes,
            (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) AS meeting_at
        FROM meeting_requests mr
        LEFT JOIN user_preferences up
            ON up.role = 'Lecturer'
            AND up.user_id = mr.lecturer_id
        WHERE mr.status = 'confirmed'
            AND mr.confirmed_date IS NOT NULL
            AND mr.confirmed_time IS NOT NULL
            AND COALESCE(up.notifications_enabled, TRUE) = TRUE
            AND COALESCE(up.meeting_reminders_enabled, TRUE) = TRUE
            AND (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) > NOW()
            AND (
                (mr.confirmed_date + mr.confirmed_time)
                AT TIME ZONE 'Asia/Colombo'
            ) - (
                COALESCE(up.meeting_reminder_minutes, 15)
                * INTERVAL '1 minute'
            ) <= NOW()
    `);

    return result.rows;
};

const sendReminder = async (reminder) => {
    const recipient = recipientConfig[reminder.role];

    if (!recipient) {
        throw new Error(`Unsupported reminder role: ${reminder.role}`);
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Claim this reminder. The unique constraint prevents duplicates.
        const logResult = await client.query(
            `
                INSERT INTO meeting_reminder_logs (
                    request_id,
                    role,
                    user_id,
                    reminder_minutes
                )
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (request_id, role, user_id) DO NOTHING
                RETURNING reminder_id
            `,
            [
                reminder.request_id,
                reminder.role,
                reminder.user_id,
                reminder.reminder_minutes,
            ]
        );

        // This participant has already received a reminder.
        if (logResult.rowCount === 0) {
            await client.query('COMMIT');
            return false;
        }

        const meetingDate = new Date(reminder.meeting_at);

        const formattedDate = meetingDate.toLocaleString('en-GB', {
            timeZone: 'Asia/Colombo',
            dateStyle: 'medium',
            timeStyle: 'short',
        });

        const locationText = reminder.location
            ? ` Location: ${reminder.location}.`
            : '';

        const title = 'Upcoming meeting reminder';

        const message =
            `You have a confirmed meeting scheduled for ${formattedDate}.` +
            locationText;

        const notificationResult = await client.query(
            `
                INSERT INTO notifications (
                    title,
                    message,
                    type,
                    audience,
                    student_id,
                    lecturer_id
                )
                VALUES ($1, $2, 'meeting_update', 'personal', $3, $4)
                RETURNING notification_id
            `,
            [
                title,
                message,
                reminder.role === 'Student' ? reminder.user_id : null,
                reminder.role === 'Lecturer' ? reminder.user_id : null,
            ]
        );

        const notificationId =
            notificationResult.rows[0].notification_id;

        // Add the notification to the correct recipient table.
        await client.query(
            `
                INSERT INTO ${recipient.table} (
                    notification_id,
                    ${recipient.idColumn},
                    received_at,
                    is_read
                )
                VALUES ($1, $2, NOW(), FALSE)
            `,
            [notificationId, reminder.user_id]
        );

        await client.query('COMMIT');

        console.log(
            `Meeting reminder sent: request ${reminder.request_id}, ` +
            `${reminder.role} ${reminder.user_id}`
        );

        return true;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

export const processMeetingReminders = async () => {
    if (isRunning) return;

    isRunning = true;

    try {
        const reminders = await getDueReminders();

        for (const reminder of reminders) {
            try {
                await sendReminder(reminder);
            } catch (error) {
                console.error(
                    `Failed to send meeting reminder for request ${reminder.request_id}:`,
                    error
                );
            }
        }
    } catch (error) {
        console.error('Meeting reminder scheduler error:', error);
    } finally {
        isRunning = false;
    }
};
