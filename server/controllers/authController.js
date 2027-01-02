import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import validator from 'validator';
import { pool } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;

// Universal login searching actor tables
export const login = async (req, res) => {
    const { email, password, role: requestedRole } = req.body;

    if (typeof email !== 'string' || !email.trim() || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    try {
        let user = null;
        let role = null;
        let idColumn = '';

        if (!requestedRole) {
    return res.status(400).json({
        error: 'Login role is required'
    });
}

// Check the table according to the selected login role
switch (requestedRole) {

    case 'Student': {
        const result = await pool.query(
            'SELECT * FROM students WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'Student';
            idColumn = 'student_id';
        }

        break;
    }

    case 'Lecturer': {
        const result = await pool.query(
            'SELECT * FROM lecturers WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'Lecturer';
            idColumn = 'lecturer_id';
        }

        break;
    }

    case 'HOD': {
        const result = await pool.query(
            'SELECT * FROM hods WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'HOD';
            idColumn = 'hod_id';
        }

        break;
    }

    case 'Dean': {
        const result = await pool.query(
            'SELECT * FROM deans WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'Dean';
            idColumn = 'dean_id';
        }

        break;
    }

    case 'Admin': {
        const result = await pool.query(
            'SELECT * FROM admins WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'Admin';
            idColumn = 'admin_id';
        }

        break;
    }


    case 'Medical Officer': {
        const result = await pool.query(
            'SELECT * FROM medical_officers WHERE email = $1',
            [normalizedEmail]
        );

        if (result.rows.length > 0) {
            user = result.rows[0];
            role = 'Medical Officer';
            idColumn = 'medical_officer_id';
        }

        break;
    }


    default:
        return res.status(400).json({
            error: 'Invalid login role'
        });
}

if (!user) {
    await pool.query(
        `
        INSERT INTO audit_logs
            (action, target, performed_by, ip_address, role, severity, module, details)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
            'Failed login attempt',
            normalizedEmail,
            null,
            req.ip,
            requestedRole,
            'Warning',
            'Authentication',
            `Login failed: account not found for ${requestedRole}`
        ]
    );

    return res.status(401).json({
        error: `This account is not authorized to log in as ${requestedRole}.`
    });
}
// Block pending or deactivated accounts
if (
    ['Student', 'Lecturer', 'Medical Officer'].includes(role) &&
    user.is_active === false
) {
    return res.status(403).json({
        error: role === 'Medical Officer'
            ? 'Your Medical Officer account is deactivated. Contact the Admin.'
            : 'Your account is pending Admin approval or has been deactivated.'
    });
}

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Verify Password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

        if (!isMatch) {
    await pool.query(
        `
        INSERT INTO audit_logs
            (action, target, performed_by, ip_address, role, severity, module, details)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
            'Failed login attempt',
            user.email,
            null,
            req.ip,
            role,
            'Warning',
            'Authentication',
            `Login failed: invalid password for ${role}`
        ]
    );

    return res.status(401).json({
        error: 'Invalid credentials'
    });
}

        // Generate Tokens
        const payload = {
            userId: user[idColumn],
            email: user.email,
            name: user.student_name || user.name || user.admin_name,
            role: role,
        };

        const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30m' });
        const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: '7d' });

        await pool.query(
    `
    INSERT INTO audit_logs
        (action, target, performed_by, ip_address, role, severity, module, details)
    VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8)
    `,
    [
        'User login successful',
        payload.name,
        role === 'Admin' ? payload.userId : null,
        req.ip,
        role,
        'Info',
        'Authentication',
        `${role} logged into the system`
    ]
);

        // Set Refresh Token in HTTP-Only Cookie
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
            accessToken,
            user: payload,
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// Refresh Access Token
export const refreshToken = (req, res) => {
    const token = req.cookies.refreshToken;
    if (!token) {
        return res.status(401).json({ error: 'No refresh token provided' });
    }

    jwt.verify(token, REFRESH_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired refresh token' });
        }

        const payload = {
            userId: decoded.userId,
            email: decoded.email,
            name: decoded.name,
            role: decoded.role,
        };

        const newAccessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30m' });
        return res.status(200).json({ accessToken: newAccessToken, user: payload });
    });
};

const getCurrentRegistrationSemester = async () => {
    const result = await pool.query(`
        SELECT semester_name, academic_year
        FROM academic_semesters
        WHERE status = 'Active'
                    AND (now() AT TIME ZONE 'Asia/Colombo')::date BETWEEN start_date AND end_date
        ORDER BY start_date DESC, semester_id DESC
    `);

    if (result.rows.length !== 1) {
        return null;
    }

    const semester = String(result.rows[0].semester_name || '').match(/(?:sem(?:ester)?\s*)?([12])\b/i)?.[1];
    const academicYearStart = String(result.rows[0].academic_year || '').match(/\d{4}/)?.[0];

    if (!semester || !academicYearStart) {
        return null;
    }

    return {
        semester: `Semester ${semester}`,
        academicYear: result.rows[0].academic_year,
        academicYearStart: Number(academicYearStart),
    };
};

// GET /api/auth/registration-options
export const getRegistrationOptions = async (req, res) => {
    try {
        const [departmentsResult, currentSemester] = await Promise.all([
            pool.query(`
                SELECT department_id, dep_name
                FROM departments
                ORDER BY dep_name
            `),
            getCurrentRegistrationSemester(),
        ]);

        // Cohort placement follows the current calendar year: e.g. academic year
        // 2026-2027 maps 21/22 (2022) to Level 4, 22/23 (2023) to Level 3,
        // 23/24 (2024) to Level 2, and 24/25 (2025) to Level 1.
        const registrationYears = currentSemester
            ? [1, 2, 3, 4].map((level) => {
                const year = currentSemester.academicYearStart - level - 1;
                return {
                    year,
                    label: `${String(year).slice(-2)}/${String(year + 1).slice(-2)}`,
                    academic_level: `Level ${level}`,
                };
            }).sort((a, b) => a.year - b.year)
            : [];

        return res.status(200).json({
            departments: departmentsResult.rows,
            currentSemester: currentSemester
                ? {
                    semester: currentSemester.semester,
                    academic_year: currentSemester.academicYear,
                }
                : null,
            registrationYears,
        });
    } catch (error) {
        console.error('Registration options error:', error);
        return res.status(500).json({ error: 'Unable to load registration options.' });
    }
};

// Self-registration for Student / Lecturer only
// Creates a PENDING account (is_active = false) — requires Admin approval
export const register = async (req, res) => {
    const { name, email, password, role, departmentId, registrationYear } = req.body;
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const strongPasswordOptions = {
        minLength: 12,
        minLowercase: 1,
        minUppercase: 1,
        minNumbers: 1,
        minSymbols: 1,
    };

    if (!normalizedName || !normalizedEmail || typeof password !== 'string' || !role) {
        return res.status(400).json({ error: 'Name, email, password, and role are required.' });
    }

    if (normalizedName.length > 150) {
        return res.status(400).json({ error: 'Name must be 150 characters or fewer.', field: 'name' });
    }

    if (!validator.isEmail(normalizedEmail)) {
        return res.status(400).json({ error: 'Enter a valid email address.', field: 'email' });
    }

    if (!validator.isStrongPassword(password, strongPasswordOptions)) {
        return res.status(400).json({
            error: 'Use at least 12 characters with an uppercase letter, a lowercase letter, a number, and a symbol.',
            field: 'password',
        });
    }

    if (!['Student', 'Lecturer'].includes(role)) {
        return res.status(400).json({
            error: 'Self-registration is only available for Students and Lecturers.'
        });
    }

    const studentEmailMatch = normalizedEmail.match(/^(20\d{2})t0\d{4}@stu\.cmb\.ac\.lk$/i);

    if (role === 'Student' && !studentEmailMatch) {
        return res.status(400).json({
            error: 'Use your university student email format: 20YYt0XXXX@stu.cmb.ac.lk (your year and student number).',
            field: 'email',
        });
    }

    let studentDetails = null;

    if (role === 'Student') {
        const parsedDepartmentId = Number(departmentId);
        const parsedRegistrationYear = Number(registrationYear);

        if (!Number.isInteger(parsedDepartmentId) || parsedDepartmentId < 1 || !Number.isInteger(parsedRegistrationYear)) {
            return res.status(400).json({ error: 'Department and registration year are required for students.' });
        }

        try {
            const [departmentResult, currentSemester] = await Promise.all([
                pool.query('SELECT department_id FROM departments WHERE department_id = $1', [parsedDepartmentId]),
                getCurrentRegistrationSemester(),
            ]);

            if (departmentResult.rows.length === 0) {
                return res.status(400).json({ error: 'Please select a valid department.' });
            }

            if (!currentSemester) {
                return res.status(409).json({
                    error: 'Registration is unavailable because there is no single active academic semester for today. Please contact the Administrator.',
                });
            }

            const academicLevel = currentSemester.academicYearStart - parsedRegistrationYear - 1;

            if (academicLevel < 1 || academicLevel > 4) {
                return res.status(400).json({
                    error: 'The registration year does not map to a valid academic level for the current academic calendar.',
                });
            }

            studentDetails = {
                departmentId: parsedDepartmentId,
                registrationYear: parsedRegistrationYear,
                academicLevel: `Level ${academicLevel}`,
                semester: currentSemester.semester,
            };
        } catch (error) {
            console.error('Student registration validation error:', error);
            return res.status(500).json({ error: 'Unable to validate student enrollment details.' });
        }
    }

    try {
        const table = role === 'Student' ? 'students' : 'lecturers';
        const nameColumn = role === 'Student' ? 'student_name' : 'name';
        const roleId = role === 'Student' ? 5 : 4; // Student = 5, Lecturer = 4

        const existing = await pool.query(
            `SELECT 1 FROM ${table} WHERE email = $1`,
            [normalizedEmail]
        );

        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        if (role === 'Student') {
            await pool.query(
                `INSERT INTO students (
                    student_name, email, password_hash, role_id, is_active,
                    department_id, registration_year, academic_level, semester
                ) VALUES ($1, $2, $3, $4, false, $5, $6, $7, $8)`,
                [
                    normalizedName,
                    normalizedEmail,
                    passwordHash,
                    roleId,
                    studentDetails.departmentId,
                    studentDetails.registrationYear,
                    studentDetails.academicLevel,
                    studentDetails.semester,
                ]
            );
        } else {
            await pool.query(
                `INSERT INTO ${table} (${nameColumn}, email, password_hash, role_id, is_active)
                 VALUES ($1, $2, $3, $4, false)`,
                [normalizedName, normalizedEmail, passwordHash, roleId]
            );
        }

        return res.status(201).json({
            message: 'Registration submitted. Awaiting Admin approval.'
        });
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({
                error: 'An account with this university email already exists.',
                field: 'email',
            });
        }

        console.error('Registration error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const logout = async (req, res) => {
    try {
        const user = req.body;

        await pool.query(
            `
            INSERT INTO audit_logs
                (action, target, performed_by, ip_address, role, severity, module, details)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8)
            `,
            [
                'User logout',
                user?.name || 'Unknown User',
                user?.role === 'Admin' ? user.userId : null,
                req.ip,
                user?.role || 'Unknown',
                'Info',
                'Authentication',
                `${user?.role || 'User'} logged out of the system`
            ]
        );

        res.clearCookie('refreshToken');

        return res.status(200).json({
            message: 'Logged out successfully'
        });

    } catch (error) {
        console.error('Logout audit error:', error);

        res.clearCookie('refreshToken');

        return res.status(200).json({
            message: 'Logged out successfully'
        });
    }
};