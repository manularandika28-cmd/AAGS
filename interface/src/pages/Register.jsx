import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import validator from 'validator';
import { useAuth } from '../context/AuthContext';
import {
    GraduationCap,
    Mail,
    Lock,
    User,
    Eye,
    EyeOff,
    ShieldCheck,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Wrench,
    Users
} from 'lucide-react';
import logo from '../Assets/logo.svg';

const REGISTRATION_OPTIONS_URL = 'http://localhost:3000/api/auth/registration-options';
const STUDENT_EMAIL_REGEX = /^20\d{2}t0\d{4}@stu\.cmb\.ac\.lk$/i;
const PASSWORD_OPTIONS = {
    minLength: 12,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
};

const Register = () => {
    const [step, setStep] = useState('choose-type'); // choose-type | form | success
    const [role, setRole] = useState(null); // 'Student' | 'Lecturer'

    const [fullName, setFullName] = useState('');
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [departmentId, setDepartmentId] = useState('');
    const [registrationYear, setRegistrationYear] = useState('');
    const [departments, setDepartments] = useState([]);
    const [registrationYears, setRegistrationYears] = useState([]);
    const [currentSemester, setCurrentSemester] = useState(null);
    const [loadingOptions, setLoadingOptions] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { registerUser } = useAuth();

    useEffect(() => {
        if (role !== 'Student' || step !== 'form') return undefined;

        let isCurrent = true;
        setLoadingOptions(true);

        fetch(REGISTRATION_OPTIONS_URL)
            .then(async (response) => {
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Unable to load student registration options.');
                return data;
            })
            .then((data) => {
                if (!isCurrent) return;
                setDepartments(data.departments || []);
                setRegistrationYears(data.registrationYears || []);
                setCurrentSemester(data.currentSemester || null);
            })
            .catch((fetchError) => {
                if (isCurrent) setError(fetchError.message);
            })
            .finally(() => {
                if (isCurrent) setLoadingOptions(false);
            });

        return () => {
            isCurrent = false;
        };
    }, [role, step]);

    const handleSelectType = (type) => {
        setRole(type);
        setError('');
        setFieldErrors({});
        setStep('form');
    };

    const handleBack = () => {
        setError('');
        setFieldErrors({});
        setStep('choose-type');
        setRole(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setFieldErrors({});

        const normalizedEmail = identifier.trim().toLowerCase();
        const emailError = !validator.isEmail(normalizedEmail)
            ? 'Enter a valid email address.'
            : role === 'Student' && !STUDENT_EMAIL_REGEX.test(normalizedEmail)
                ? 'Use your university student email format: 20YYt0XXXX@stu.cmb.ac.lk (your year and student number).'
                : '';

        if (emailError) {
            setFieldErrors({ email: emailError });
            return;
        }

        if (!validator.isStrongPassword(password, PASSWORD_OPTIONS)) {
            setFieldErrors({ password: 'Use at least 12 characters with an uppercase letter, a lowercase letter, a number, and a symbol.' });
            return;
        }

        if (password !== confirmPassword) {
            setFieldErrors({ confirmPassword: 'Passwords do not match.' });
            return;
        }

        setIsSubmitting(true);

        try {
            await registerUser({
                name: fullName,
                email: normalizedEmail,
                password,
                role,
                ...(role === 'Student' ? { departmentId, registrationYear } : {}),
            });

            setStep('success');
        } catch (err) {
            if (err.field) {
                setFieldErrors({ [err.field]: err.message });
            } else {
                setError(err.message || 'Registration failed. Please try again.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-transparent flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-x-hidden">

            <div className="w-full max-w-lg min-h-[600px] bg-gradient-to-br from-white/82 via-white/68 to-blue-50/60 backdrop-blur-2xl border border-white/85 rounded-[26px] shadow-[0_20px_70px_rgba(15,35,70,0.18)] p-6 sm:p-8 flex flex-col justify-between relative z-10 gap-6">

                <div className="space-y-5">

                    <div className="flex items-center gap-3.5">

                        <div className="w-12 h-12 rounded-xl bg-white/80 border border-white/90 shadow-sm flex items-center justify-center shrink-0">
                            <img
                                src={logo}
                                alt="University of Colombo Logo"
                                className="w-9 h-9 object-contain"
                            />
                        </div>

                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                Faculty of Technology • University of Colombo
                            </p>

                            <h1 className="text-xl font-bold text-[#071B38] mt-0.5">
                                {step === 'choose-type' && 'Create Account'}
                                {step === 'form' && 'Your Details'}
                                {step === 'success' && 'Registration Submitted'}
                            </h1>
                        </div>

                    </div>

                    {step !== 'choose-type' && step !== 'success' && (
                        <div className="flex items-center justify-between border-b border-slate-900/10 pb-3">

                            <button
                                type="button"
                                onClick={handleBack}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#071B38] transition-colors"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                Back
                            </button>

                            {role && (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#071B38] bg-white/70 border border-white/85 px-2.5 py-1 rounded-full">
                                    {role === 'Student' ? (
                                        <GraduationCap className="w-3.5 h-3.5 text-[#4169E1]" />
                                    ) : (
                                        <ShieldCheck className="w-3.5 h-3.5 text-[#4169E1]" />
                                    )}
                                    {role}
                                </span>
                            )}

                        </div>
                    )}

                    {error && (
                        <div
                            role="alert"
                            className="bg-red-50/90 backdrop-blur-md border border-red-200/80 text-red-700 text-xs px-3.5 py-2.5 rounded-lg"
                        >
                            {error}
                        </div>
                    )}

                    {step === 'choose-type' && (
                        <div className="space-y-4">

                            <div>
                                <p className="text-sm font-semibold text-[#071B38]">
                                    Choose your account role
                                </p>

                                <p className="text-xs text-slate-600 leading-relaxed mt-1">
                                    Select whether you are registering as a student or academic staff member.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                                <button
                                    type="button"
                                    onClick={() => handleSelectType('Student')}
                                    className="group flex flex-col items-start gap-2.5 p-4 bg-white/65 hover:bg-white/88 backdrop-blur-xl border border-white/80 hover:border-[#4169E1]/60 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 text-left"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-white/80 border border-white/90 text-[#071B38] flex items-center justify-center group-hover:bg-[#071B38] group-hover:text-white transition-colors duration-300">
                                        <GraduationCap className="w-5 h-5" />
                                    </div>

                                    <div>
                                        <span className="block text-sm font-bold text-slate-900">
                                            Student
                                        </span>

                                        <span className="block text-[11px] text-slate-600 mt-1 leading-relaxed">
                                            Access attendance, medical requests and academic services
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4169E1] pt-0.5">
                                        Continue
                                        <ArrowRight
                                            size={13}
                                            className="transition-transform group-hover:translate-x-1"
                                        />
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleSelectType('Lecturer')}
                                    className="group flex flex-col items-start gap-2.5 p-4 bg-white/65 hover:bg-white/88 backdrop-blur-xl border border-white/80 hover:border-[#4169E1]/60 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 text-left"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-white/80 border border-white/90 text-[#071B38] flex items-center justify-center group-hover:bg-[#071B38] group-hover:text-white transition-colors duration-300">
                                        <ShieldCheck className="w-5 h-5" />
                                    </div>

                                    <div>
                                        <span className="block text-sm font-bold text-slate-900">
                                            Lecturer
                                        </span>

                                        <span className="block text-[11px] text-slate-600 mt-1 leading-relaxed">
                                            Manage courses, student requests and academic duties
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4169E1] pt-0.5">
                                        Continue
                                        <ArrowRight
                                            size={13}
                                            className="transition-transform group-hover:translate-x-1"
                                        />
                                    </div>
                                </button>

                            </div>

                            <div className="rounded-xl border border-white/85 bg-white/60 backdrop-blur-xl px-4 py-3 shadow-sm">
                                <div className="flex items-center gap-2.5">
                                    <Users size={15} className="text-[#4169E1] shrink-0" />
                                    <p className="text-[11px] text-slate-600 leading-relaxed">
                                        New accounts require <span className="font-semibold text-[#071B38]">Administrator approval</span> before sign-in access is enabled.
                                    </p>
                                </div>
                            </div>

                        </div>
                    )}

                    {step === 'form' && (
                        <form onSubmit={handleSubmit} className="space-y-4">

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Full Name
                                </label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3 text-slate-500">
                                        <User className="w-4 h-4" />
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        aria-invalid={Boolean(fieldErrors.name)}
                                        value={fullName}
                                        onChange={(e) => {
                                            setFullName(e.target.value);
                                            setFieldErrors((previous) => ({ ...previous, name: '' }));
                                        }}
                                        className="w-full pl-9 pr-3 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                                        placeholder="e.g. Tony Perera"
                                    />
                                </div>
                                {fieldErrors.name && (
                                    <p role="alert" className="mt-1.5 text-[10px] text-red-700">{fieldErrors.name}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Email Address
                                </label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3 text-slate-500">
                                        <Mail className="w-4 h-4" />
                                    </span>
                                    <input
                                        type="email"
                                        required
                                        autoComplete="email"
                                        aria-invalid={Boolean(fieldErrors.email)}
                                        aria-describedby={fieldErrors.email ? 'registration-email-error' : 'registration-email-hint'}
                                        value={identifier}
                                        onChange={(e) => {
                                            setIdentifier(e.target.value);
                                            setFieldErrors((previous) => ({ ...previous, email: '' }));
                                        }}
                                        className="w-full pl-9 pr-3 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                                        placeholder={role === 'Student' ? 'e.g. 2024t01234@stu.cmb.ac.lk' : 'Enter your email address'}
                                    />
                                </div>
                                {fieldErrors.email ? (
                                    <p id="registration-email-error" role="alert" className="mt-1.5 text-[10px] text-red-700">{fieldErrors.email}</p>
                                ) : role === 'Student' && (
                                    <p id="registration-email-hint" className="mt-1.5 text-[10px] text-slate-600">Use your university student email: 20YYt0XXXX@stu.cmb.ac.lk.</p>
                                )}
                            </div>

                            {role === 'Student' && (
                                <>
                                    <div>
                                        <label htmlFor="registration-department" className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Enrolled Department
                                        </label>
                                        <select
                                            id="registration-department"
                                            required
                                            value={departmentId}
                                            onChange={(e) => setDepartmentId(e.target.value)}
                                            disabled={loadingOptions || departments.length === 0}
                                            className="w-full px-3 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all disabled:opacity-60"
                                        >
                                            <option value="" disabled>
                                                {loadingOptions ? 'Loading departments...' : 'Select your department'}
                                            </option>
                                            {departments.map((department) => (
                                                <option key={department.department_id} value={department.department_id}>
                                                    {department.dep_name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="registration-year" className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Initial Registration Year
                                        </label>
                                        <select
                                            id="registration-year"
                                            required
                                            value={registrationYear}
                                            onChange={(e) => {
                                                setRegistrationYear(e.target.value);
                                                setFieldErrors((previous) => ({ ...previous, email: '' }));
                                            }}
                                            disabled={loadingOptions || registrationYears.length === 0}
                                            className="w-full px-3 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all disabled:opacity-60"
                                        >
                                            <option value="" disabled>
                                                {loadingOptions ? 'Loading years...' : 'Select your registration year'}
                                            </option>
                                            {registrationYears.map((yearOption) => (
                                                <option key={yearOption.year} value={yearOption.year}>
                                                    {yearOption.label || `${String(yearOption.year).slice(-2)}/${String(yearOption.year + 1).slice(-2)}`} — {yearOption.academic_level}
                                                </option>
                                            ))}
                                        </select>
                                        {currentSemester && (
                                            <p className="mt-1.5 text-[10px] text-slate-600">
                                                Placement follows the current calendar: {currentSemester.semester} ({currentSemester.academic_year}).
                                            </p>
                                        )}
                                        {!loadingOptions && !currentSemester && (
                                            <p className="mt-1.5 text-[10px] text-amber-800">
                                                Registration is unavailable until an active academic semester covering today is set.
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Password
                                </label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3 text-slate-500">
                                        <Lock className="w-4 h-4" />
                                    </span>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={password}
                                        autoComplete="new-password"
                                        aria-invalid={Boolean(fieldErrors.password)}
                                        aria-describedby={fieldErrors.password ? 'registration-password-error' : 'registration-password-hint'}
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            setFieldErrors((previous) => ({ ...previous, password: '' }));
                                        }}
                                        className="w-full pl-9 pr-10 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                                        placeholder="12+ characters, mixed types"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-3 text-slate-500 hover:text-slate-700 focus:outline-none"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {fieldErrors.password ? (
                                    <p id="registration-password-error" role="alert" className="mt-1.5 text-[10px] text-red-700">{fieldErrors.password}</p>
                                ) : (
                                    <p id="registration-password-hint" className="mt-1.5 text-[10px] text-slate-600">At least 12 characters, including uppercase, lowercase, a number, and a symbol.</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Confirm Password
                                </label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3 text-slate-500">
                                        <Lock className="w-4 h-4" />
                                    </span>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={confirmPassword}
                                        autoComplete="new-password"
                                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                                        onChange={(e) => {
                                            setConfirmPassword(e.target.value);
                                            setFieldErrors((previous) => ({ ...previous, confirmPassword: '' }));
                                        }}
                                        className="w-full pl-9 pr-3 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                                        placeholder="••••••••"
                                    />
                                </div>
                                {fieldErrors.confirmPassword && (
                                    <p role="alert" className="mt-1.5 text-[10px] text-red-700">{fieldErrors.confirmPassword}</p>
                                )}
                            </div>

                            <div className="bg-white/60 backdrop-blur-md border border-white/80 rounded-xl p-3 flex gap-2.5 items-start">
                                <ShieldCheck className="w-4 h-4 text-[#071B38] mt-0.5 shrink-0" />
                                <div className="space-y-0.5">
                                    <p className="text-xs font-semibold text-[#071B38]">Approval Required</p>
                                    <p className="text-[11px] text-slate-600 leading-relaxed">
                                        Your account will be reviewed by an Administrator before you can sign in.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting || (role === 'Student' && (loadingOptions || !currentSemester || departments.length === 0 || registrationYears.length === 0))}
                                className="group w-full bg-[#071B38] hover:bg-[#0c2b59] text-white font-semibold py-3 rounded-xl transition-all duration-300 shadow-md shadow-[#071B38]/15 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-xs flex items-center justify-center gap-2"
                            >
                                <span>{isSubmitting ? 'Submitting...' : 'Submit Registration'}</span>
                                {!isSubmitting && (
                                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                                )}
                            </button>
                        </form>
                    )}

                    {step === 'success' && (
                        <div className="bg-white/65 backdrop-blur-xl border border-white/85 rounded-2xl p-6 text-center space-y-4 shadow-sm">
                            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                            <div className="space-y-1.5">
                                <p className="text-sm font-bold text-[#071B38]">
                                    Account Request Received
                                </p>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                    Your account has been created and is <span className="font-semibold text-[#071B38]">pending Admin approval</span>.
                                    Once approved, please meet the Administrator to complete fingerprint enrollment before using attendance features.
                                </p>
                            </div>
                            <Link
                                to="/Login"
                                className="inline-flex items-center justify-center gap-2 w-full bg-[#071B38] hover:bg-[#0c2b59] text-white font-semibold py-3 rounded-xl text-xs transition-all shadow-md shadow-[#071B38]/15"
                            >
                                <span>Back to Sign In</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    )}

                </div>

                {step !== 'success' && (
                    <div className="border-t border-slate-900/10 pt-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <p className="text-slate-600">
                                Already have an account?{' '}
                                <Link to="/Login" className="font-semibold text-[#071B38] hover:text-[#4169E1] hover:underline">
                                    Sign In
                                </Link>
                            </p>

                            <a
                                href="mailto:ithelpdesk@tech.cmb.ac.lk"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#071B38] hover:text-[#4169E1] hover:underline"
                            >
                                <Wrench className="w-3.5 h-3.5" />
                                IT Helpdesk
                            </a>
                        </div>

                        <p className="text-[11px] text-slate-500">
                            © {new Date().getFullYear()} University of Colombo
                        </p>
                    </div>
                )}

            </div>

        </div>
    );
};

export default Register;