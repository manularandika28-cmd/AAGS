
import { pool } from '../db.js';

// Medical Officer Dashboard Stats
export const getMedicalOfficerDashboardStats = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                COUNT(*) FILTER (WHERE status = 'pending') AS pending,
                COUNT(*) FILTER (WHERE status = 'approved') AS approved,
                COUNT(*) FILTER (
    WHERE dean_referral_reason IS NOT NULL
      AND BTRIM(dean_referral_reason) <> ''
      AND status = 'pending'
) AS referred_to_dean,
                COUNT(*) AS total
            FROM medical_submissions
        `);

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Medical Officer Dashboard Stats Error:', error);
        res.status(500).json({
            error: 'Failed to fetch dashboard statistics',
            details: error.message
        });
    }
};

// Get Medical Submissions
export const getMedicalOfficerSubmissions = async (req, res) => {
    try {
        const { search = '', status = '' } = req.query;

        const query = `
            SELECT
                m.submission_id,
                m.student_id,
                s.student_name,
                s.email AS student_email,
                s.academic_level,
                s.semester,
                d.dep_name AS department,
                m.department_id,
                TO_CHAR(m.date_from, 'YYYY-MM-DD') AS date_from,
                TO_CHAR(m.date_to, 'YYYY-MM-DD') AS date_to,
                m.description,
                m.file_path,
                m.status,
                m.submitted_at,
                m.reviewed_at,
                m.dean_referral_reason,
                m.dean_consultation_notes,
                m.dean_consulted_at
            FROM medical_submissions m
            JOIN students s
                ON m.student_id = s.student_id
            LEFT JOIN departments d
                ON m.department_id = d.department_id
            WHERE
                (
                    s.student_name ILIKE $1
                    OR s.student_id::TEXT ILIKE $1
                    OR s.email ILIKE $1
                )
                AND ($2 = '' OR m.status::TEXT = $2)
            ORDER BY m.submitted_at DESC
        `;

        const result = await pool.query(query, [
            `%${search}%`,
            status
        ]);

        res.json(result.rows);

    } catch (error) {
        console.error('Medical Officer Submissions Error:', error);

        res.status(500).json({
            error: 'Failed to fetch medical submissions',
            details: error.message
        });
    }
};

// Refer Medical Submission to Dean

export const referMedicalSubmissionToDean = async (req, res) => {
    try {
        const { submissionId } = req.params;
        const { reason } = req.body;

        if (!reason || !reason.trim()) {
            return res.status(400).json({
                error: 'A referral reason is required.'
            });
        }

        const result = await pool.query(
            `UPDATE medical_submissions
             SET dean_referral_reason = $1
             WHERE submission_id = $2
               AND status = 'pending'
               AND (
                   dean_referral_reason IS NULL
                   OR BTRIM(dean_referral_reason) = ''
               )
             RETURNING submission_id`,
            [reason.trim(), submissionId]
        );

        if (result.rowCount === 0) {
            return res.status(400).json({
                error: 'Submission not found, is not pending, or has already been referred.'
            });
        }

        return res.status(200).json({
            message: 'Medical submission successfully referred to the Dean.'
        });

    } catch (error) {
        console.error('Refer Medical Submission Error:', error);

        return res.status(500).json({
            error: 'Failed to refer medical submission to the Dean.'
        });
    }
};


// Update Medical Submission Status
export const updateMedicalSubmissionStatus = async (req, res) => {
    try {
        const { submissionId, status } = req.params;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({
                error: 'Invalid status. Only approved or rejected are allowed.'
            });
        }

        const result = await pool.query(
            `
                UPDATE medical_submissions
                SET
                    status = $1,
                    reviewed_at = CURRENT_TIMESTAMP
                WHERE
                    submission_id = $2
                    AND status IN ('pending', 'forwarded_to_dean')
                RETURNING *
            `,
            [status, submissionId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'Submission not found or has already been reviewed.'
            });
        }

        res.json({
            message: `Medical submission ${status} successfully.`,
            submission: result.rows[0]
        });

    } catch (error) {
        console.error('Medical Submission Status Update Error:', error);

        res.status(500).json({
            error: 'Failed to update medical submission status',
            details: error.message
        });
    }
};
