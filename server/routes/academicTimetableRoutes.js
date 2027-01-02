
import express from "express";
import jwt from "jsonwebtoken";
import multer from "multer";

import {
    getSemesters,
    createSemester,
    activateSemester,
    archiveSemester,
} from "../controllers/academicTimetableController.js";

import {
    previewTimetableImport,
    confirmTimetableImport,
} from "../controllers/timetableImportController.js";

import {
    getTimetableLecturerMappings,
    saveTimetableLecturerMappings,
} from "../controllers/timetableLecturerMappingController.js";

import {
    generateSessions,
} from "../controllers/sessionGenerationController.js";

const router = express.Router();

const authenticateAdmin = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required.",
            });
        }

        const token = authHeader.split(" ")[1];

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured.");

            return res.status(500).json({
                success: false,
                message: "Server authentication configuration is missing.",
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const role =
            decoded.role ||
            decoded.user_role ||
            decoded.account_type ||
            decoded.userType;

        if (role !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator access is required.",
            });
        }

        req.user = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token.",
        });
    }
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 15 * 1024 * 1024,
        files: 1,
    },
    fileFilter: (req, file, callback) => {
        const allowedExtensions = /\.(xlsx|xls|csv)$/i;

        if (!allowedExtensions.test(file.originalname)) {
            return callback(
                new Error(
                    "Only XLSX, XLS and CSV files are supported."
                )
            );
        }

        callback(null, true);
    },
});

router.use(authenticateAdmin);

// Academic semester management
router.get("/semesters", getSemesters);
router.post("/semesters", createSemester);
router.put("/semesters/:id/activate", activateSemester);
router.put("/semesters/:id/archive", archiveSemester);

// Department timetable import
router.post(
    "/timetables/:code/preview",
    upload.single("file"),
    previewTimetableImport
);

router.post(
    "/timetables/:code/confirm",
    confirmTimetableImport
);

// Lecturer abbreviation mappings
router.get(
    "/timetables/:code/lecturer-mappings",
    getTimetableLecturerMappings
);

router.put(
    "/timetables/:code/lecturer-mappings",
    saveTimetableLecturerMappings
);

// Generate dated sessions from a confirmed timetable
router.post(
    "/sessions/generate",
    generateSessions
);

// Upload and route error handling
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message:
                error.code === "LIMIT_FILE_SIZE"
                    ? "File is too large. Maximum upload size is 15 MB."
                    : error.message,
        });
    }

    if (error) {
        return res.status(400).json({
            success: false,
            message: error.message || "File upload failed.",
        });
    }

    next();
});

export default router;
