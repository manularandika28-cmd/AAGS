
import multer from 'multer';

const storage = multer.memoryStorage();

const allowedMimeTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
];

export const uploadProfilePicture = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024,
    },

    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.includes(file.mimetype)) {
            return cb(null, true);
        }

        cb(
            new Error('Only JPEG, PNG and WebP images are allowed')
        );
    },
});
