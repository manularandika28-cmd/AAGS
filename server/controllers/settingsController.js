
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { supabase } from '../config/supabase.js';


/*
 * Authenticated role -> database table configuration.
 * All identifiers below are hardcoded and role-whitelisted.
 */
const getUserTable = (role) => {
    const tables = {
        Student: {
            table: 'students',
            idColumn: 'student_id',
            nameColumn: 'student_name',
        },
        Lecturer: {
            table: 'lecturers',
            idColumn: 'lecturer_id',
            nameColumn: 'name',
        },
        HOD: {
            table: 'hods',
            idColumn: 'hod_id',
            nameColumn: 'name',
        },
        Dean: {
            table: 'deans',
            idColumn: 'dean_id',
            nameColumn: 'name',
        },
        Admin: {
            table: 'admins',
            idColumn: 'admin_id',
            nameColumn: 'admin_name',
        },
        'Medical Officer': {
            table: 'medical_officers',
            idColumn: 'medical_officer_id',
            nameColumn: 'name',
        },
    };

    return tables[role] || null;
};

const DEFAULT_PREFERENCES = {
    notifications_enabled: true,
    notification_badge: true,
    theme: 'dark',
    language: 'English',
    timezone: 'Asia/Colombo',
    date_format: 'DD/MM/YYYY',
    meeting_reminders_enabled: true,
    meeting_reminder_minutes: 15,
};

const getProfilePreferences = async (role, userId) => {
    await pool.query(
        `
        INSERT INTO user_preferences (role, user_id)
        VALUES ($1, $2)
        ON CONFLICT (role, user_id)
        DO NOTHING
        `,
        [role, userId]
    );
const result = await pool.query(
    `
    SELECT
        notifications_enabled,
        notification_badge,
        theme,
        language,
        timezone,
        date_format,
        meeting_reminders_enabled,
        meeting_reminder_minutes
    FROM user_preferences
    WHERE role = $1
      AND user_id = $2
    `,
    [role, userId]
);

    const preferences = result.rows[0] || {
        ...DEFAULT_PREFERENCES,
    };

    // AAGS currently supports English only.
    if (preferences.language !== 'English') {
        await pool.query(
            `
            UPDATE user_preferences
            SET language = 'English',
                updated_at = NOW()
            WHERE role = $1
              AND user_id = $2
            `,
            [role, userId]
        );

        preferences.language = 'English';
    }

    return preferences;
};

/*
 * GET /api/settings/profile
 */
export const getProfile = async (req, res) => {
    try {
        const config = getUserTable(req.user.role);

        if (!config) {
            return res.status(400).json({
                error: 'Unsupported user role',
            });
        }

        const {
            table,
            idColumn,
            nameColumn,
        } = config;

        let query;

        if (req.user.role === 'Student') {
            query = `
                SELECT
                    s.student_id AS user_id,
                    s.student_name AS name,
                    s.email,
                    s.profile_picture_url,
                    s.is_active,
                    s.created_at,
                    s.department_id,
                    s.academic_level,
                    s.semester AS current_semester,
                    d.dep_name AS department_name
                FROM ${table} s
                LEFT JOIN departments d
                    ON s.department_id = d.department_id
                WHERE s.${idColumn} = $1
            `;
        } else if (req.user.role === 'Lecturer') {
            query = `
                SELECT
                    l.lecturer_id AS user_id,
                    l.name,
                    l.email,
                    l.profile_picture_url,
                    l.is_active,
                    l.created_at,
                    l.department_id,
                    d.dep_name AS department_name
                FROM ${table} l
                LEFT JOIN departments d
                    ON l.department_id = d.department_id
                WHERE l.${idColumn} = $1
            `;
        } else {
            query = `
                SELECT
                    ${idColumn} AS user_id,
                    ${nameColumn} AS name,
                    email,
                    profile_picture_url,
                    is_active,
                    created_at
                FROM ${table}
                WHERE ${idColumn} = $1
            `;
        }

        const result = await pool.query(
            query,
            [req.user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'User profile not found',
            });
        }

        const profile = result.rows[0];

        /*
         * Student courses.
         * courses.academic_year does not exist in your schema.
         */
        if (req.user.role === 'Student') {
            const academicResult = await pool.query(
                `
                SELECT
                    c.course_id,
                    c.course_code,
                    c.course_name,
                    c.credit,
                    c.semester,
                    c.academic_level
                FROM enrollments e
                INNER JOIN courses c
                    ON e.course_id = c.course_id
                WHERE e.student_id = $1
                ORDER BY
                    c.academic_level,
                    c.semester,
                    c.course_code
                `,
                [req.user.userId]
            );

            profile.courses = academicResult.rows;
        }

        profile.preferences = await getProfilePreferences(
            req.user.role,
            req.user.userId
        );

        profile.role = req.user.role;

        return res.json(profile);

    } catch (error) {
        console.error('Get profile error:', error);

        return res.status(500).json({
            error: 'Failed to load profile',
        });
    }
};

/*
 * PATCH /api/settings/profile
 */
export const updateProfile = async (req, res) => {
    try {
        const config = getUserTable(req.user.role);

        if (!config) {
            return res.status(400).json({
                error: 'Unsupported user role',
            });
        }

        const {
            table,
            idColumn,
            nameColumn,
        } = config;

        const name =
            typeof req.body.name === 'string'
                ? req.body.name.trim()
                : '';

        const email =
            typeof req.body.email === 'string'
                ? req.body.email.trim().toLowerCase()
                : '';

        if (!name) {
            return res.status(400).json({
                error: 'Name is required',
            });
        }

        if (!email) {
            return res.status(400).json({
                error: 'Email is required',
            });
        }

        const emailCheck = await pool.query(
            `
            SELECT ${idColumn}
            FROM ${table}
            WHERE LOWER(email) = LOWER($1)
              AND ${idColumn} <> $2
            LIMIT 1
            `,
            [email, req.user.userId]
        );

        if (emailCheck.rows.length > 0) {
            return res.status(409).json({
                error: 'This email address is already in use',
            });
        }

        const result = await pool.query(
            `
            UPDATE ${table}
            SET
                ${nameColumn} = $1,
                email = $2
            WHERE ${idColumn} = $3
            RETURNING
                ${idColumn} AS user_id,
                ${nameColumn} AS name,
                email
            `,
            [name, email, req.user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'User not found',
            });
        }

        return res.json({
            message: 'Profile updated successfully',
            profile: {
                ...result.rows[0],
                role: req.user.role,
            },
        });

    } catch (error) {
        console.error('Update profile error:', error);

        return res.status(500).json({
            error: 'Failed to update profile',
        });
    }
};

/*
 * PATCH /api/settings/profile-picture
 *
 * Upload the new object first. Only after the database is
 * updated successfully are old extension variants removed.
 */
export const updateProfilePicture = async (req, res) => {
    try {
        const config = getUserTable(req.user.role);

        if (!config) {
            return res.status(400).json({
                error: 'Unsupported user role',
            });
        }

        if (!req.file) {
            return res.status(400).json({
                error: 'Profile picture is required',
            });
        }

        const extensionMap = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
        };

        const extension = extensionMap[req.file.mimetype];

        if (!extension) {
            return res.status(400).json({
                error: 'Only JPEG, PNG and WebP images are allowed',
            });
        }

        const userId = req.user.userId;
        const folder = req.user.role.toLowerCase();
        const filePath = `${folder}/${userId}.${extension}`;

        console.log('Profile picture upload:', {
            role: req.user.role,
            userId,
            fileName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            path: filePath,
        });

        /*
         * upsert:true replaces the same extension path.
         * Other extension variants remain until DB update succeeds.
         */
        const {
            error: uploadError,
        } = await supabase.storage
            .from('profile-pictures')
            .upload(
                filePath,
                req.file.buffer,
                {
                    contentType: req.file.mimetype,
                    cacheControl: '3600',
                    upsert: true,
                }
            );

        if (uploadError) {
            console.error('Supabase upload error:', uploadError);

            return res.status(500).json({
                error:
                    uploadError.message ||
                    'Failed to upload profile picture',
            });
        }

        const {
            data: publicUrlData,
        } = supabase.storage
            .from('profile-pictures')
            .getPublicUrl(filePath);

        const profilePictureUrl = publicUrlData.publicUrl;

        const result = await pool.query(
            `
            UPDATE ${config.table}
            SET profile_picture_url = $1
            WHERE ${config.idColumn} = $2
            RETURNING profile_picture_url
            `,
            [profilePictureUrl, userId]
        );

        if (result.rows.length === 0) {
            /*
             * Best-effort cleanup of the uploaded object
             * if the authenticated user record no longer exists.
             */
            await supabase.storage
                .from('profile-pictures')
                .remove([filePath]);

            return res.status(404).json({
                error: 'User not found',
            });
        }

        /*
         * Remove old extension variants after successful DB update.
         * Preserve the newly uploaded object.
         */
        const oldPaths = [
            `${folder}/${userId}`,
            `${folder}/${userId}.jpg`,
            `${folder}/${userId}.png`,
            `${folder}/${userId}.webp`,
        ].filter((path) => path !== filePath);

        const { error: removeError } = await supabase.storage
            .from('profile-pictures')
            .remove(oldPaths);

        if (removeError) {
            console.warn(
                'Old profile picture cleanup warning:',
                removeError.message
            );
        }

        return res.json({
            message: 'Profile picture updated successfully',
            profile_picture_url:
                result.rows[0].profile_picture_url,
        });

    } catch (error) {
        console.error('Profile picture update error:', error);

        return res.status(500).json({
            error: 'Failed to update profile picture',
        });
    }
};


/*
 * DELETE /api/settings/profile-picture
 *
 * Removes the authenticated user's profile picture.
 */
export const removeProfilePicture = async (req, res) => {
    try {
        const config = getUserTable(req.user.role);

        if (!config) {
            return res.status(400).json({
                error: 'Unsupported user role',
            });
        }

        const userId = req.user.userId;
        const folder = req.user.role.toLowerCase();

        // Clear the database reference first.
        const result = await pool.query(
            `
                UPDATE ${config.table}
                SET profile_picture_url = NULL
                WHERE ${config.idColumn} = $1
                RETURNING ${config.idColumn} AS user_id
            `,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'User not found',
            });
        }

        // Remove all possible image extensions used by the upload handler.
        const paths = [
            `${folder}/${userId}`,
            `${folder}/${userId}.jpg`,
            `${folder}/${userId}.png`,
            `${folder}/${userId}.webp`,
        ];

        const { error: removeError } = await supabase.storage
            .from('profile-pictures')
            .remove(paths);

        if (removeError) {
            // The database is already cleared, so the UI can still show
            // the default avatar. Log any storage cleanup failure.
            console.warn(
                'Profile picture storage cleanup warning:',
                removeError.message
            );
        }

        return res.json({
            message: 'Profile picture removed successfully',
            profile_picture_url: null,
        });

    } catch (error) {
        console.error('Remove profile picture error:', error);

        return res.status(500).json({
            error: 'Failed to remove profile picture',
        });
    }
};


/*
 * PATCH /api/settings/preferences
 *
 * Only supplied fields are updated.
 * Omitted fields retain their existing values.
 */


/*
 * PATCH /api/settings/preferences
 *
 * Updates general and meeting preferences.
 * Only supplied fields are updated.
 * Omitted fields retain their existing values.
 */
export const updatePreferences = async (req, res) => {
    try {
        const body = req.body || {};

        const allowedFields = [
            'notifications_enabled',
            'notification_badge',
            'theme',
            'language',
            'timezone',
            'date_format',
            'meeting_reminders_enabled',
            'meeting_reminder_minutes',
        ];

        const has = (field) =>
            Object.prototype.hasOwnProperty.call(body, field);

        const booleanFields = [
            'notifications_enabled',
            'notification_badge',
            'meeting_reminders_enabled',
        ];

        const validThemes = ['dark', 'light', 'system'];
        const validLanguages = ['English'];

        const validTimezones = [
            'Asia/Colombo',
            'Asia/Kolkata',
            'Asia/Dubai',
            'UTC',
        ];

        const validDateFormats = [
            'DD/MM/YYYY',
            'YYYY-MM-DD',
            'MM/DD/YYYY',
        ];

        const validReminderMinutes = [5, 10, 15, 30, 60];

        const suppliedFields = allowedFields.filter(has);

        if (suppliedFields.length === 0) {
            return res.status(400).json({
                error: 'No preference fields were supplied',
            });
        }

        // Validate boolean preferences
        for (const field of booleanFields) {
            if (has(field) && typeof body[field] !== 'boolean') {
                return res.status(400).json({
                    error: `${field} must be true or false`,
                });
            }
        }

        // Validate theme
        if (has('theme') && !validThemes.includes(body.theme)) {
            return res.status(400).json({
                error: 'Invalid theme',
            });
        }

        // Validate language
        if (has('language') && !validLanguages.includes(body.language)) {
            return res.status(400).json({
                error: 'Invalid language',
            });
        }

        // Validate timezone
        if (has('timezone') && !validTimezones.includes(body.timezone)) {
            return res.status(400).json({
                error: 'Invalid timezone',
            });
        }

        // Validate date format
        if (
            has('date_format') &&
            !validDateFormats.includes(body.date_format)
        ) {
            return res.status(400).json({
                error: 'Invalid date format',
            });
        }

        // Validate meeting reminder timing
        if (
            has('meeting_reminder_minutes') &&
            (
                !Number.isInteger(body.meeting_reminder_minutes) ||
                !validReminderMinutes.includes(body.meeting_reminder_minutes)
            )
        ) {
            return res.status(400).json({
                error: 'Reminder timing must be 5, 10, 15, 30 or 60 minutes',
            });
        }

        await pool.query(
            `
            INSERT INTO user_preferences (
                role,
                user_id,
                notifications_enabled,
                notification_badge,
                theme,
                language,
                timezone,
                date_format,
                meeting_reminders_enabled,
                meeting_reminder_minutes
            )
            VALUES (
                $1, $2,
                COALESCE($3, TRUE),
                COALESCE($4, TRUE),
                COALESCE($5, 'dark'),
                COALESCE($6, 'English'),
                COALESCE($7, 'Asia/Colombo'),
                COALESCE($8, 'DD/MM/YYYY'),
                COALESCE($9, TRUE),
                COALESCE($10, 15)
            )
            ON CONFLICT (role, user_id)
            DO UPDATE SET
                notifications_enabled = COALESCE(
                    $3,
                    user_preferences.notifications_enabled
                ),
                notification_badge = COALESCE(
                    $4,
                    user_preferences.notification_badge
                ),
                theme = COALESCE(
                    $5,
                    user_preferences.theme
                ),
                language = COALESCE(
                    $6,
                    user_preferences.language
                ),
                timezone = COALESCE(
                    $7,
                    user_preferences.timezone
                ),
                date_format = COALESCE(
                    $8,
                    user_preferences.date_format
                ),
                meeting_reminders_enabled = COALESCE(
                    $9,
                    user_preferences.meeting_reminders_enabled
                ),
                meeting_reminder_minutes = COALESCE(
                    $10,
                    user_preferences.meeting_reminder_minutes
                ),
                updated_at = NOW()
            `,
            [
                req.user.role,
                req.user.userId,
                has('notifications_enabled')
                    ? body.notifications_enabled
                    : null,
                has('notification_badge')
                    ? body.notification_badge
                    : null,
                has('theme') ? body.theme : null,
                has('language') ? body.language : null,
                has('timezone') ? body.timezone : null,
                has('date_format') ? body.date_format : null,
                has('meeting_reminders_enabled')
                    ? body.meeting_reminders_enabled
                    : null,
                has('meeting_reminder_minutes')
                    ? body.meeting_reminder_minutes
                    : null,
            ]
        );

        const result = await pool.query(
            `
            SELECT
                notifications_enabled,
                notification_badge,
                theme,
                language,
                timezone,
                date_format,
                meeting_reminders_enabled,
                meeting_reminder_minutes
            FROM user_preferences
            WHERE role = $1
              AND user_id = $2
            `,
            [req.user.role, req.user.userId]
        );

        return res.json({
            message: 'Preferences updated successfully',
            preferences: result.rows[0],
        });

    } catch (error) {
        console.error('Update preferences error:', error);

        return res.status(500).json({
            error: 'Failed to update preferences',
        });
    }
};



/*
 * PATCH /api/settings/password
 */
export const changePassword = async (req, res) => {
    try {
        const config = getUserTable(req.user.role);

        if (!config) {
            return res.status(400).json({
                error: 'Unsupported user role',
            });
        }

        const {
            currentPassword,
            newPassword,
        } = req.body || {};

        if (
            typeof currentPassword !== 'string' ||
            typeof newPassword !== 'string' ||
            !currentPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                error: 'Current password and new password are required',
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                error: 'New password must be at least 8 characters',
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                error: 'New password must be different from the current password',
            });
        }

        const result = await pool.query(
            `
            SELECT password_hash
            FROM ${config.table}
            WHERE ${config.idColumn} = $1
            `,
            [req.user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'User not found',
            });
        }

        const passwordMatches = await bcrypt.compare(
            currentPassword,
            result.rows[0].password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                error: 'Current password is incorrect',
            });
        }

        const newHash = await bcrypt.hash(newPassword, 10);

        await pool.query(
            `
            UPDATE ${config.table}
            SET password_hash = $1
            WHERE ${config.idColumn} = $2
            `,
            [newHash, req.user.userId]
        );

        return res.json({
            message: 'Password changed successfully',
        });

    } catch (error) {
        console.error('Change password error:', error);

        return res.status(500).json({
            error: 'Failed to change password',
        });
    }
};
