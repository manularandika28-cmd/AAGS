
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { Bonjour } from 'bonjour-service';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { pool } from './db.js';
import { startMeetingReminderJob } from './jobs/meetingReminderJob.js';

import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import passwordResetRoutes from './routes/passwordResetRoutes.js';
import hodRoutes from './routes/hodRoutes.js';
import lecturerRoutes from './routes/lecturerRoutes.js';
import deanRoutes from './routes/deanRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import googleCalendarRoutes from './routes/googleCalendarRoutes.js';
import medicalOfficerRoutes from './routes/medicalOfficerRoutes.js';
import deviceRoutes from './routes/deviceRoutes.js';


// Academic Timetable
import academicTimetableRoutes from './routes/academicTimetableRoutes.js';

const app = express();
const port = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
];

// Middleware
app.use(cookieParser());
app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error('Blocked by CORS policy'));
            }
        },
        credentials: true,
    })
);

// Test database connection
pool.connect((err, client, release) => {
    if (err) {
        console.error('Error connecting to PostgreSQL:', err.stack);
    } else {
        console.log('Successfully connected to PostgreSQL!');
    }

    if (client) release();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/auth', passwordResetRoutes);
app.use('/api/lecturer', lecturerRoutes);
app.use('/api/dean', deanRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/hod', hodRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/calendar/google', googleCalendarRoutes);
app.use('/api/medical-officer', medicalOfficerRoutes);
app.use('/api/device', deviceRoutes);


// Academic Timetable API
app.use(
    '/api/admin/academic-timetable',
    academicTimetableRoutes
);

// Start scheduled jobs
startMeetingReminderJob();

// Start server
// Start mDNS discovery
const bonjour = new Bonjour({}, (error) => {
    console.error('mDNS advertisement error:', error.message);
});

// Start server
const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Backend server running on http://localhost:${port}`);

    // Advertise AAGS backend on the local network
    bonjour.publish({
        name: 'AAGS Backend',
        type: 'aags',
        port: Number(port),
        txt: {
            app: 'AAGS',
            role: 'backend'
        }
    });

    console.log('AAGS mDNS discovery service started.');
});

// Graceful shutdown
const shutdown = () => {
    console.log('Shutting down AAGS backend...');

    bonjour.destroy(() => {
        server.close(() => {
            process.exit(0);
        });
    });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);