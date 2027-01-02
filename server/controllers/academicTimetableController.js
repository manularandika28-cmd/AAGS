
import { pool } from "../db.js";

const getSemesterId = (value) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};

const isValidDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
};

// GET /api/admin/academic-timetable/semesters
export const getSemesters = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                semester_id,
                semester_name,
                academic_year,
                start_date,
                end_date,
                status,
                created_at,
                updated_at
            FROM academic_semesters
            ORDER BY start_date DESC, semester_id DESC
        `);

        return res.status(200).json({
            success: true,
            semesters: result.rows,
        });
    } catch (error) {
        console.error("getSemesters error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve academic semesters.",
        });
    }
};

// POST /api/admin/academic-timetable/semesters
export const createSemester = async (req, res) => {
    try {
        const {
            semester_name,
            academic_year,
            start_date,
            end_date,
        } = req.body;

        const name = String(semester_name || "").trim();
        const year = String(academic_year || "").trim();

        if (!name || !year || !start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "Semester name, academic year, start date and end date are required.",
            });
        }

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
            return res.status(400).json({
                success: false,
                message: "Dates must be valid dates in YYYY-MM-DD format.",
            });
        }

        if (end_date < start_date) {
            return res.status(400).json({
                success: false,
                message: "The semester end date cannot be before its start date.",
            });
        }

        const result = await pool.query(
            `
            INSERT INTO academic_semesters (
                semester_name,
                academic_year,
                start_date,
                end_date,
                status,
                created_by
            )
            VALUES ($1, $2, $3, $4, 'Draft', $5)
            RETURNING *
            `,
            [
                name,
                year,
                start_date,
                end_date,
                req.user?.id || req.user?.user_id || null,
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Academic semester created successfully.",
            semester: result.rows[0],
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "A semester with this name and academic year already exists.",
            });
        }

        console.error("createSemester error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create academic semester.",
        });
    }
};

// PUT /api/admin/academic-timetable/semesters/:id/activate
export const activateSemester = async (req, res) => {
    const semesterId = getSemesterId(req.params.id);

    if (!semesterId) {
        return res.status(400).json({
            success: false,
            message: "Invalid semester ID.",
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        // Serialize semester activation operations.
        await client.query(`
            LOCK TABLE academic_semesters IN EXCLUSIVE MODE
        `);

        const semesterResult = await client.query(
            `
            SELECT *
            FROM academic_semesters
            WHERE semester_id = $1
            FOR UPDATE
            `,
            [semesterId]
        );

        if (semesterResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Academic semester not found.",
            });
        }

        const semester = semesterResult.rows[0];

        if (semester.status === "Archived") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "An archived semester cannot be activated.",
            });
        }

        // Deactivate the previous active semester without
        // changing its historical record to Draft.
        await client.query(
            `
            UPDATE academic_semesters
            SET status = 'Archived',
                updated_at = NOW()
            WHERE status = 'Active'
              AND semester_id <> $1
            `,
            [semesterId]
        );

        const result = await client.query(
            `
            UPDATE academic_semesters
            SET status = 'Active',
                updated_at = NOW()
            WHERE semester_id = $1
            RETURNING *
            `,
            [semesterId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Academic semester activated successfully.",
            semester: result.rows[0],
        });
    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("activateSemester error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to activate academic semester.",
        });
    } finally {
        client?.release();
    }
};

// PUT /api/admin/academic-timetable/semesters/:id/archive
export const archiveSemester = async (req, res) => {
    const semesterId = getSemesterId(req.params.id);

    if (!semesterId) {
        return res.status(400).json({
            success: false,
            message: "Invalid semester ID.",
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        await client.query(`
            LOCK TABLE academic_semesters IN EXCLUSIVE MODE
        `);

        const existing = await client.query(
            `
            SELECT semester_id, status
            FROM academic_semesters
            WHERE semester_id = $1
            FOR UPDATE
            `,
            [semesterId]
        );

        if (existing.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Academic semester not found.",
            });
        }

        if (existing.rows[0].status === "Active") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Deactivate the active semester before archiving it.",
            });
        }

        if (existing.rows[0].status === "Archived") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "This semester is already archived.",
            });
        }

        const result = await client.query(
            `
            UPDATE academic_semesters
            SET status = 'Archived',
                updated_at = NOW()
            WHERE semester_id = $1
            RETURNING *
            `,
            [semesterId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Academic semester archived successfully. Existing sessions and attendance were preserved.",
            semester: result.rows[0],
        });
    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("archiveSemester error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to archive academic semester.",
        });
    } finally {
        client?.release();
    }
};
