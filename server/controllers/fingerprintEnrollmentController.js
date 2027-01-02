import { pool } from '../db.js';

/*
 * POST /api/lecturer/fingerprint/enrollments
 * Create or retrieve an enrollment job for a selected student.
 */
export const createFingerprintEnrollment = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const studentId = Number(req.body.studentId);
        const lecturerId = Number(req.user?.userId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                message: 'A valid student ID is required.'
            });
        }

        if (!Number.isInteger(lecturerId) || lecturerId <= 0) {
            return res.status(401).json({
                message: 'Invalid lecturer authentication.'
            });
        }

        console.log('[FP ENROLLMENT] Request received');
        console.log('[FP ENROLLMENT] Student:', studentId);
        console.log('[FP ENROLLMENT] Lecturer:', lecturerId);

        client = await pool.connect();

        console.log('[FP ENROLLMENT] Database connected');

        await client.query('BEGIN');
        transactionStarted = true;

        // Lock the selected student during enrollment creation.
        const studentResult = await client.query(
            `SELECT
                student_id,
                student_name,
                fingerprint_id,
                is_active
             FROM students
             WHERE student_id = $1
             FOR UPDATE`,
            [studentId]
        );

        if (studentResult.rowCount === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                message: 'Student not found.'
            });
        }

        const student = studentResult.rows[0];

        if (!student.is_active) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(400).json({
                message: 'This student account is inactive.'
            });
        }

        if (student.fingerprint_id !== null) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                message: 'This student already has a registered fingerprint.',
                fingerprintId: student.fingerprint_id
            });
        }

        // Reuse an existing active enrollment request.
        const existingJob = await client.query(
            `SELECT
                job_id,
                student_id,
                lecturer_id,
                status,
                fingerprint_id,
                error_message,
                created_at,
                started_at,
                completed_at
             FROM fingerprint_enrollment_jobs
             WHERE student_id = $1
               AND status IN ('pending', 'processing')
             ORDER BY created_at DESC
             LIMIT 1`,
            [studentId]
        );

        if (existingJob.rowCount > 0) {
            if (Number(existingJob.rows[0].lecturer_id) !== lecturerId) {
                await client.query('ROLLBACK');
                transactionStarted = false;

                return res.status(409).json({
                    message: 'Another lecturer is already registering this student.'
                });
            }

            await client.query('COMMIT');
            transactionStarted = false;

            console.log(
                '[FP ENROLLMENT] Existing job retrieved:',
                existingJob.rows[0].job_id
            );

            return res.status(200).json({
                message: 'An existing enrollment request has been retrieved.',
                enrollment: {
                    ...existingJob.rows[0],
                    message: 'Existing enrollment request retrieved.'
                },
                reused: true
            });
        }

        // Create a new pending enrollment job.
        const jobResult = await client.query(
            `INSERT INTO fingerprint_enrollment_jobs
                (student_id, lecturer_id, status)
             VALUES ($1, $2, 'pending')
             RETURNING
                job_id,
                student_id,
                lecturer_id,
                status,
                fingerprint_id,
                error_message,
                created_at,
                started_at,
                completed_at`,
            [studentId, lecturerId]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        const enrollment = {
            ...jobResult.rows[0],
            message: 'Enrollment request created. Waiting for scanner.'
        };

        console.log(
            '[FP ENROLLMENT] Job created:',
            enrollment.job_id
        );

        return res.status(201).json({
            message: 'Fingerprint enrollment request created.',
            enrollment,
            reused: false
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query('ROLLBACK').catch(() => {});
        }

        console.error(
            '[FP ENROLLMENT] Create error:',
            error
        );

        return res.status(500).json({
            message: 'Failed to create fingerprint enrollment request.'
        });

    } finally {
        client?.release();
    }
};


/*
 * GET /api/lecturer/fingerprint/enrollments/:jobId
 * Retrieve the status of a lecturer's enrollment request.
 */
export const getFingerprintEnrollment = async (req, res) => {
    try {
        const jobId = Number(req.params.jobId);
        const lecturerId = Number(req.user?.userId);

        if (!Number.isInteger(jobId) || jobId <= 0) {
            return res.status(400).json({
                message: 'Invalid enrollment job ID.'
            });
        }

        if (!Number.isInteger(lecturerId) || lecturerId <= 0) {
            return res.status(401).json({
                message: 'Invalid lecturer authentication.'
            });
        }

        const result = await pool.query(
            `SELECT
                j.job_id,
                j.student_id,
                s.student_name,
                j.lecturer_id,
                j.status,
                j.step,
                j.fingerprint_id,
                j.error_message,
                j.created_at,
                j.started_at,
                j.completed_at
             FROM fingerprint_enrollment_jobs j
             JOIN students s
                ON s.student_id = j.student_id
             WHERE j.job_id = $1
               AND j.lecturer_id = $2`,
            [jobId, lecturerId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: 'Enrollment request not found.'
            });
        }

        const job = result.rows[0];

        const statusMessages = {
            pending: 'Enrollment request created. Waiting for scanner.',
            processing: 'Scanner is processing the fingerprint.',
            completed: 'Fingerprint registration completed.',
            failed: 'Fingerprint registration failed.',
            cancelled: 'Fingerprint registration cancelled.'
        };

        return res.status(200).json({
            enrollment: {
                ...job,
                // Show the live scanner step while the job is processing.
                status: job.status === 'processing' && job.step
                    ? job.step
                    : job.status,
                message: statusMessages[job.status] || 'Waiting for scanner.',
                error: job.error_message
            }
        });

    } catch (error) {
        console.error(
            '[FP ENROLLMENT] Status retrieval error:',
            error
        );

        return res.status(500).json({
            message: 'Failed to retrieve enrollment status.'
        });
    }
};


/*
 * GET /api/device/fingerprint/enrollment-jobs/next
 * ESP32 claims one pending enrollment job.
 */

export const claimFingerprintEnrollment = async (req, res) => {
    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const result = await client.query(
            `WITH next_job AS (
                SELECT job_id
                FROM fingerprint_enrollment_jobs
                WHERE
                    status = 'pending'
                    OR (
                        status = 'processing'
                        AND started_at < NOW() - INTERVAL '5 minutes'
                    )
                ORDER BY
                    CASE
                        WHEN status = 'pending' THEN 0
                        ELSE 1
                    END,
                    created_at ASC
                LIMIT 1
                FOR UPDATE SKIP LOCKED
            )
            UPDATE fingerprint_enrollment_jobs AS j
            SET
                status = 'processing',
                step = NULL,
                started_at = NOW()
            FROM next_job
            WHERE j.job_id = next_job.job_id
            RETURNING
                j.job_id,
                j.student_id`,
        );

        await client.query('COMMIT');

        if (result.rowCount === 0) {
            console.log('[FP DEVICE] No claimable enrollment jobs.');

            return res.status(200).json({
                job: null,
                message: 'No pending enrollment jobs.'
            });
        }

        console.log('[FP DEVICE] Job claimed:', result.rows[0]);

        return res.status(200).json({
            job: result.rows[0]
        });

    } catch (error) {
        await client?.query('ROLLBACK').catch(() => {});

        console.error('[FP DEVICE] Claim error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve enrollment job.'
        });

    } finally {
        client?.release();
    }
};



/*
 * POST /api/device/fingerprint/enrollment-jobs/:jobId/result
 * ESP32 reports successful or failed fingerprint enrollment.
 */
export const submitFingerprintEnrollmentResult = async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const jobId = Number(req.params.jobId);
        const { success, fingerprintId, errorMessage } = req.body;

        if (!Number.isInteger(jobId) || jobId <= 0) {
            return res.status(400).json({
                message: 'Invalid enrollment job ID.'
            });
        }

        if (typeof success !== 'boolean') {
            return res.status(400).json({
                message: 'A boolean success value is required.'
            });
        }

        const sensorId = Number(fingerprintId);

        if (
            success &&
            (!Number.isInteger(sensorId) || sensorId <= 0)
        ) {
            return res.status(400).json({
                message: 'A valid fingerprint ID is required.'
            });
        }

        client = await pool.connect();

        await client.query('BEGIN');
        transactionStarted = true;

        const jobResult = await client.query(
            `SELECT
                job_id,
                student_id,
                status,
                fingerprint_id
             FROM fingerprint_enrollment_jobs
             WHERE job_id = $1
             FOR UPDATE`,
            [jobId]
        );

        if (jobResult.rowCount === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                message: 'Enrollment job not found.'
            });
        }

        const job = jobResult.rows[0];

        // A retry of a result that was already saved must succeed.
        if (
            (job.status === 'completed' && success &&
                Number(job.fingerprint_id) === sensorId) ||
            (job.status === 'failed' && !success)
        ) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(200).json({
                message: 'Result already recorded.',
                status: job.status
            });
        }

        if (job.status !== 'processing') {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                message: 'This enrollment job is not currently processing.'
            });
        }

        // Record unsuccessful enrollment.
        if (!success) {
            await client.query(
                `UPDATE fingerprint_enrollment_jobs
                 SET
                    status = 'failed',
                    error_message = $2,
                    completed_at = NOW()
                 WHERE job_id = $1`,
                [
                    jobId,
                    String(
                        errorMessage || 'Fingerprint enrollment failed.'
                    ).slice(0, 1000)
                ]
            );

            await client.query('COMMIT');
            transactionStarted = false;

            console.log(
                '[FP DEVICE] Enrollment failed:',
                jobId
            );

            return res.status(200).json({
                message: 'Enrollment failure recorded.',
                status: 'failed'
            });
        }

        // Assign the sensor template ID to the student.
        const savedStudent = await client.query(
            `UPDATE students
             SET fingerprint_id = $1
             WHERE student_id = $2
               AND fingerprint_id IS NULL
             RETURNING student_id, fingerprint_id`,
            [sensorId, job.student_id]
        );

        if (savedStudent.rowCount === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                message: 'Student already has a fingerprint registered or could not be updated.'
            });
        }

        // Complete the enrollment job.
        await client.query(
            `UPDATE fingerprint_enrollment_jobs
             SET
                status = 'completed',
                fingerprint_id = $2,
                error_message = NULL,
                completed_at = NOW()
             WHERE job_id = $1`,
            [jobId, sensorId]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        console.log(
            '[FP DEVICE] Enrollment completed:',
            jobId,
            'Fingerprint ID:',
            sensorId
        );

        return res.status(200).json({
            message: 'Fingerprint enrollment completed.',
            status: 'completed',
            student: savedStudent.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query('ROLLBACK').catch(() => {});
        }

        if (error.code === '23505') {
            return res.status(409).json({
                message: 'This fingerprint ID is already assigned to another student.'
            });
        }

        console.error(
            '[FP DEVICE] Enrollment result error:',
            error
        );

        return res.status(500).json({
            message: 'Failed to save fingerprint enrollment result.'
        });

    } finally {
        client?.release();
    }
};


/*
 * GET /api/lecturer/fingerprint/students
 */
export const getFingerprintStudents = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT student_id, student_name, email, fingerprint_id
             FROM students
             WHERE is_active = TRUE
             ORDER BY student_name`
        );

        return res.status(200).json({ students: result.rows });
    } catch (error) {
        console.error('[FP ENROLLMENT] Student list error:', error);
        return res.status(500).json({ message: 'Failed to load students.' });
    }
};


/*
 * POST /api/lecturer/fingerprint/enrollments/:jobId/cancel
 */
export const cancelFingerprintEnrollment = async (req, res) => {
    const jobId = Number(req.params.jobId);
    const lecturerId = Number(req.user?.userId);

    if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ message: 'Invalid enrollment job ID.' });
    }

    try {
        const result = await pool.query(
            `UPDATE fingerprint_enrollment_jobs
             SET status = 'cancelled', completed_at = NOW()
             WHERE job_id = $1
               AND lecturer_id = $2
               AND status IN ('pending', 'processing')`,
            [jobId, lecturerId]
        );

        if (result.rowCount === 0) {
            return res.status(409).json({ message: 'This request can no longer be cancelled.' });
        }

        return res.status(200).json({ status: 'cancelled' });
    } catch (error) {
        console.error('[FP ENROLLMENT] Cancel error:', error);
        return res.status(500).json({ message: 'Failed to cancel enrollment.' });
    }
};


/*
 * POST /api/device/fingerprint/enrollment-jobs/:jobId/progress
 */
export const updateFingerprintEnrollmentProgress = async (req, res) => {
    const jobId = Number(req.params.jobId);
    const { step } = req.body;
    const steps = ['placing_first', 'removing', 'placing_second', 'processing'];

    if (!Number.isInteger(jobId) || jobId <= 0 || !steps.includes(step)) {
        return res.status(400).json({ message: 'Invalid job ID or step.' });
    }

    try {
        const result = await pool.query(
            `UPDATE fingerprint_enrollment_jobs
             SET step = $2
             WHERE job_id = $1 AND status = 'processing'`,
            [jobId, step]
        );

        return res.status(result.rowCount ? 200 : 409).json({ ok: result.rowCount > 0 });
    } catch (error) {
        console.error('[FP DEVICE] Progress error:', error);
        return res.status(500).json({ message: 'Failed to save progress.' });
    }
};