import express from 'express';
import { login, refreshToken, register, logout, getRegistrationOptions } from '../controllers/authController.js';
import { forgotPassword, resetPassword } from '../controllers/passwordResetController.js';

const router = express.Router();

router.post('/login', login);
router.post('/refresh', refreshToken);
router.get('/registration-options', getRegistrationOptions);
router.post('/register', register);
router.post('/logout', logout);



export default router;