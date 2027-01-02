import { pool } from '../db.js';
import { markAttendanceByFingerprint } from './lecturerController.js';

// One physical scanner, so one scanning state kept in memory.
let scanner = null;       // { sessionId, lecturerId, lastScan }
let deviceLastSeen = 0;
let scanSequence = 0;

const findActiveSession = async (sessionId, lecturerId) => {
    const result = await pool.query(
        `SELECT s.session_id
         FROM sessions s
         INNER JOIN session_lecturers sl ON sl.session_id = s.session_id
         WHERE s.session_id = $1
           AND sl.lecturer_id = $2
           AND s.session_status = 'active'`,
        [sessionId, lecturerId]
    );
    return result.rowCount > 0;
};

const isScanning = async () => {
    if (!scanner) return false;
    if (await findActiveSession(scanner.sessionId, scanner.lecturerId)) return true;
    scanner = null;       // the session has ended
    return false;
};

const scannerState = (sessionId) => {
    const mine = scanner?.sessionId === sessionId;
    return {
        scanning: mine,
        deviceOnline: Date.now() - deviceLastSeen < 15000,
        lastScan: mine ? scanner.lastScan : null
    };
};

// ---------- Lecturer ----------

export const startScanner = async (req, res) => {
    try {
        const sessionId = Number(req.params.sessionId);
        const lecturerId = Number(req.user.userId);

        if (!(await findActiveSession(sessionId, lecturerId))) {
            return res.status(400).json({ message: 'Start the attendance session first.' });
        }

        if ((await isScanning()) && scanner.lecturerId !== lecturerId) {
            return res.status(409).json({ message: 'Another lecturer is using the scanner.' });
        }

        scanner = { sessionId, lecturerId, lastScan: null };
        return res.json(scannerState(sessionId));
    } catch (error) {
        console.error('[FP ATTENDANCE] Start error:', error);
        return res.status(500).json({ message: 'Failed to start the scanner.' });
    }
};

export const stopScanner = (req, res) => {
    const sessionId = Number(req.params.sessionId);

    if (scanner?.sessionId === sessionId &&
        scanner.lecturerId === Number(req.user.userId)) {
        scanner = null;
    }

    return res.json(scannerState(sessionId));
};

export const getScanner = async (req, res) => {
    try {
        const sessionId = Number(req.params.sessionId);
        await isScanning();

        if (scanner && scanner.lecturerId !== Number(req.user.userId)) {
            return res.json({ ...scannerState(sessionId), scanning: false, lastScan: null });
        }

        return res.json(scannerState(sessionId));
    } catch (error) {
        console.error('[FP ATTENDANCE] Status error:', error);
        return res.status(500).json({ message: 'Failed to read scanner status.' });
    }
};

// ---------- ESP32 ----------

export const getDeviceAttendanceMode = async (req, res) => {
    try {
        deviceLastSeen = Date.now();
        const active = await isScanning();
        return res.json({ active, sessionId: active ? scanner.sessionId : 0 });
    } catch (error) {
        console.error('[FP ATTENDANCE] Mode error:', error);
        return res.status(500).json({ active: false, sessionId: 0 });
    }
};

export const submitAttendanceScan = async (req, res) => {
    try {
        deviceLastSeen = Date.now();
        const sessionId = Number(req.body.sessionId);
        const fingerprintId = Number(req.body.fingerprintId);

        if (!(await isScanning()) || scanner.sessionId !== sessionId) {
            return res.status(409).json({ message: 'Attendance scanning is not active.' });
        }

        const current = scanner;
        const record = (ok, message, student) => {
            current.lastScan = {
                seq: ++scanSequence,
                ok,
                message,
                studentId: student?.student_id ?? null,
                studentName: student?.student_name ?? null
            };
        };

        if (!Number.isInteger(fingerprintId) || fingerprintId <= 0) {
            record(false, 'Fingerprint not recognised.');
            return res.status(404).json({ message: 'Fingerprint not recognised.' });
        }

        const found = await pool.query(
            'SELECT student_id, student_name FROM students WHERE fingerprint_id = $1',
            [fingerprintId]
        );

        // Reuse the existing attendance logic on behalf of the lecturer.
        let status = 200;
        let body = {};
        const capture = {
            status(code) { status = code; return this; },
            json(data) { body = data; return this; }
        };

        await markAttendanceByFingerprint(
            {
                params: { sessionId },
                body: { fingerprintId },
                user: { userId: current.lecturerId }
            },
            capture
        );

        record(status === 201, status === 201 ? 'Marked present.' : body.error, found.rows[0]);
        return res.status(status).json(body);
    } catch (error) {
        console.error('[FP ATTENDANCE] Scan error:', error);
        return res.status(500).json({ message: 'Failed to record attendance.' });
    }
};