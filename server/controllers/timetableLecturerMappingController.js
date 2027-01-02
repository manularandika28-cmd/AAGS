
import { pool } from "../db.js";

const DEPARTMENTS = {
    ICT: 1,
    ET: 2,
    IAT: 3,
    AT: 4,
};

const normalizeAbbreviation = (value) =>
    String(value ?? "").trim().replace(/\s+/g, "").toUpperCase();

const splitAbbreviations = (value) =>
    String(value ?? "")
        .split("/")
        .map(normalizeAbbreviation)
        .filter(Boolean);

const getDepartmentId = (code) =>
    DEPARTMENTS[String(code ?? "").toUpperCase()];

const getSuggestedType = (abbr) => {
    if (["V", "VISITING"].includes(abbr)) {
        return "visiting";
    }

    if (["ETU"].includes(abbr)) {
        return "external_unit";
    }

    return "unassigned";
};

// GET /timetables/:code/lecturer-mappings
export const getTimetableLecturerMappings = async (req, res) => {
    try {
        const departmentId = getDepartmentId(req.params.code);

        if (!departmentId) {
            return res.status(400).json({
                success: false,
                message: "Invalid department code.",
            });
        }

        // Discover all abbreviations used in this department's timetable.
        const timetableResult = await pool.query(
            `
            SELECT DISTINCT lecturer_abbr
            FROM department_timetables
            WHERE department_id = $1
              AND lecturer_abbr IS NOT NULL
              AND TRIM(lecturer_abbr) <> ''
            `,
            [departmentId]
        );

        const abbreviations = [
            ...new Set(
                timetableResult.rows.flatMap((row) =>
                    splitAbbreviations(row.lecturer_abbr)
                )
            ),
        ].sort();

        const mappingResult = await pool.query(
            `
            SELECT
                m.mapping_id,
                m.lecturer_abbr,
                m.lecturer_id,
                m.mapping_type,
                m.external_label,
                m.is_active,
                l.name AS lecturer_name,
                l.email AS lecturer_email
            FROM timetable_lecturer_mappings m
            LEFT JOIN lecturers l
                ON l.lecturer_id = m.lecturer_id
            WHERE m.department_id = $1
            `,
            [departmentId]
        );

        const mappingMap = new Map(
            mappingResult.rows.map((row) => [
                normalizeAbbreviation(row.lecturer_abbr),
                row,
            ])
        );

        const lecturerResult = await pool.query(
            `
            SELECT
                lecturer_id,
                name,
                email,
                department_id
            FROM lecturers
            WHERE is_active = TRUE
            ORDER BY name
            `
        );

        const mappings = abbreviations.map((abbr) => {
            const existing = mappingMap.get(abbr);

            return {
                lecturer_abbr: abbr,
                mapping_id: existing?.mapping_id ?? null,
                mapping_type:
                    existing?.mapping_type ?? getSuggestedType(abbr),
                lecturer_id: existing?.lecturer_id ?? null,
                lecturer_name: existing?.lecturer_name ?? null,
                lecturer_email: existing?.lecturer_email ?? null,
                external_label: existing?.external_label ?? (
                    getSuggestedType(abbr) === "visiting"
                        ? "Visiting Lecturer"
                        : getSuggestedType(abbr) === "external_unit"
                            ? "External Unit"
                            : null
                ),
                is_active: existing?.is_active ?? true,
                is_resolved:
                    existing?.is_active === true &&
                    (
                        existing?.mapping_type === "lecturer"
                            ? Boolean(existing?.lecturer_id)
                            : ["visiting", "external_unit"].includes(
                                existing?.mapping_type
                            )
                    ),
            };
        });

        return res.status(200).json({
            success: true,
            department_code: String(req.params.code).toUpperCase(),
            total_abbreviations: mappings.length,
            resolved_count: mappings.filter(
                (item) => item.is_resolved
            ).length,
            unresolved_count: mappings.filter(
                (item) => !item.is_resolved
            ).length,
            mappings,
            lecturers: lecturerResult.rows,
        });
    } catch (error) {
        console.error("getTimetableLecturerMappings error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve timetable lecturer mappings.",
        });
    }
};

// PUT /timetables/:code/lecturer-mappings
export const saveTimetableLecturerMappings = async (req, res) => {
    const departmentId = getDepartmentId(req.params.code);

    if (!departmentId) {
        return res.status(400).json({
            success: false,
            message: "Invalid department code.",
        });
    }

    const mappings = req.body?.mappings;

    if (!Array.isArray(mappings) || mappings.length === 0) {
        return res.status(400).json({
            success: false,
            message: "Provide at least one lecturer mapping.",
        });
    }

    const allowedTypes = [
        "lecturer",
        "visiting",
        "external_unit",
        "unassigned",
    ];

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Get abbreviations that actually occur in this department's timetable.
        const timetableResult = await client.query(
            `
            SELECT DISTINCT lecturer_abbr
            FROM department_timetables
            WHERE department_id = $1
              AND lecturer_abbr IS NOT NULL
              AND TRIM(lecturer_abbr) <> ''
            `,
            [departmentId]
        );

        const knownAbbreviations = new Set(
            timetableResult.rows.flatMap((row) =>
                splitAbbreviations(row.lecturer_abbr)
            )
        );

        const submitted = new Set();

        for (const item of mappings) {
            const abbreviation = normalizeAbbreviation(
                item.lecturer_abbr
            );

            const mappingType = String(
                item.mapping_type ?? ""
            ).trim().toLowerCase();

            const lecturerId =
                item.lecturer_id === null ||
                item.lecturer_id === undefined ||
                item.lecturer_id === ""
                    ? null
                    : Number(item.lecturer_id);

            const externalLabel = String(
                item.external_label ?? ""
            ).trim() || null;

            if (!abbreviation) {
                throw new Error("A lecturer abbreviation is required.");
            }

            if (!knownAbbreviations.has(abbreviation)) {
                throw new Error(
                    `Abbreviation ${abbreviation} was not found in this department's timetable.`
                );
            }

            if (submitted.has(abbreviation)) {
                throw new Error(
                    `Duplicate mapping submitted for ${abbreviation}.`
                );
            }

            submitted.add(abbreviation);

            if (!allowedTypes.includes(mappingType)) {
                throw new Error(
                    `Invalid mapping type for ${abbreviation}.`
                );
            }

            if (
                mappingType === "lecturer" &&
                (!Number.isInteger(lecturerId) || lecturerId <= 0)
            ) {
                throw new Error(
                    `Select a valid lecturer account for ${abbreviation}.`
                );
            }

            if (mappingType !== "lecturer" && lecturerId !== null) {
                throw new Error(
                    `${abbreviation} must not be linked to a lecturer account for this mapping type.`
                );
            }

            if (
                ["visiting", "external_unit"].includes(mappingType) &&
                !externalLabel
            ) {
                throw new Error(
                    `An external label is required for ${abbreviation}.`
                );
            }

            if (mappingType === "lecturer") {
                const lecturerResult = await client.query(
                    `
                    SELECT lecturer_id
                    FROM lecturers
                    WHERE lecturer_id = $1
                      AND is_active = TRUE
                    `,
                    [lecturerId]
                );

                if (!lecturerResult.rows.length) {
                    throw new Error(
                        `The selected lecturer account for ${abbreviation} does not exist or is inactive.`
                    );
                }
            }

            await client.query(
                `
                INSERT INTO timetable_lecturer_mappings (
                    department_id,
                    lecturer_abbr,
                    lecturer_id,
                    mapping_type,
                    external_label,
                    is_active,
                    updated_at
                )
                VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
                ON CONFLICT (
                    department_id,
                    LOWER(TRIM(lecturer_abbr))
                )
                DO UPDATE SET
                    lecturer_id = EXCLUDED.lecturer_id,
                    mapping_type = EXCLUDED.mapping_type,
                    external_label = EXCLUDED.external_label,
                    is_active = TRUE,
                    updated_at = NOW()
                `,
                [
                    departmentId,
                    abbreviation,
                    lecturerId,
                    mappingType,
                    externalLabel,
                ]
            );
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Lecturer mappings saved successfully.",
            saved_count: mappings.length,
        });
    } catch (error) {
        await client.query("ROLLBACK");

        console.error("saveTimetableLecturerMappings error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Failed to save lecturer mappings.",
        });
    } finally {
        client.release();
    }
};
