
import crypto from 'crypto';

export const fingerprintDeviceAuth = (req, res, next) => {
    const configuredKey = process.env.FINGERPRINT_DEVICE_API_KEY;
    const suppliedKey = req.headers['x-device-key'];

    if (!configuredKey || !suppliedKey) {
        return res.status(401).json({
            message: 'Fingerprint device authentication required.'
        });
    }

    const expected = Buffer.from(configuredKey, 'utf8');
    const supplied = Buffer.from(String(suppliedKey), 'utf8');

    if (
        expected.length !== supplied.length ||
        !crypto.timingSafeEqual(expected, supplied)
    ) {
        return res.status(401).json({
            message: 'Invalid fingerprint device credentials.'
        });
    }

    next();
};
