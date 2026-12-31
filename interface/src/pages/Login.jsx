import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

import {
    GraduationCap,
    Mail,
    Lock,
    Eye,
    EyeOff,
    ShieldCheck,
    ArrowLeft,
    ArrowRight,
    Wrench,
    ClipboardCheck,
    FileCheck2,
    CalendarCheck,
    BellRing,
    Users,
    Activity,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    Sparkles,
    Clock3,
    Shield,
    ChartNoAxesCombined
} from 'lucide-react';

import logo from '../Assets/logo.svg';

const staffRoleOptions = [
    { key: 'HOD', label: 'Head of Department', path: '/hod/dashboard' },
    { key: 'Admin', label: 'Administrator', path: '/admin/dashboard' },
    { key: 'Dean', label: 'Dean', path: '/dean/dashboard' },
    { key: 'Lecturer', label: 'Lecturer', path: '/lecturer/dashboard' },
    { key: 'Medical Officer', label: 'Medical Officer', path: '/medical-officer/dashboard' },
];

const serviceSlides = [
    {
        id: 1,
        number: '01',
        category: 'ACADEMIC MANAGEMENT',
        title: 'Smart Attendance Tracking',
        description:
            'Monitor academic participation through a centralized digital attendance management system.',
        icon: ClipboardCheck,
        highlights: [
            'Real-time course and session attendance',
            'Personalized attendance dashboards',
            'Automated low-attendance alerts'
        ],
        metric: 'LIVE TRACKING',
        metricIcon: Activity
    },
    {
        id: 2,
        number: '02',
        category: 'STUDENT WELFARE',
        title: 'Digital Medical Submission',
        description:
            'Simplify medical certificate submissions through a structured digital review and approval process.',
        icon: FileCheck2,
        highlights: [
            'Secure medical certificate uploads',
            'Administrative review and approval',
            'Submission status tracking'
        ],
        metric: 'DIGITAL WORKFLOW',
        metricIcon: ShieldCheck
    },
    {
        id: 3,
        number: '03',
        category: 'ACADEMIC COMMUNICATION',
        title: 'Meeting Request System',
        description:
            'Organize appointments and improve communication between students and academic staff.',
        icon: CalendarCheck,
        highlights: [
            'Appointment requests with academic staff',
            'Approval and scheduling workflows',
            'Meeting confirmations and updates'
        ],
        metric: 'SMART SCHEDULING',
        metricIcon: Clock3
    },
    {
        id: 4,
        number: '04',
        category: 'INSTITUTIONAL SECURITY',
        title: 'Role-Based Access Control',
        description:
            'Maintain a secure governance environment with permissions tailored to institutional responsibilities.',
        icon: ShieldCheck,
        highlights: [
            'Six dedicated institutional user roles',
            'Role-based access and permissions',
            'Audit trails for sensitive activities'
        ],
        metric: 'SECURE ACCESS',
        metricIcon: Shield
    },
    {
        id: 5,
        number: '05',
        category: 'CONNECTED SERVICES',
        title: 'Automated Notifications',
        description:
            'Keep users informed with timely updates across academic and administrative workflows.',
        icon: BellRing,
        highlights: [
            'Attendance threshold notifications',
            'Medical submission status updates',
            'Meeting confirmations and changes'
        ],
        metric: 'REAL-TIME UPDATES',
        metricIcon: ChartNoAxesCombined
    }
];

const Login = () => {
    const [step, setStep] = useState('choose-type');
    const [role, setRole] = useState(null);
    const [staffRole, setStaffRole] = useState(null);

    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [activeSlide, setActiveSlide] = useState(0);
    const [slideDirection, setSlideDirection] = useState('next');

    const { loginUser } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const interval = setInterval(() => {
            setSlideDirection('next');
            setActiveSlide((current) => (current + 1) % serviceSlides.length);
        }, 4000);

        return () => clearInterval(interval);
    }, []);

    const goToSlide = (index) => {
        const nextIndex = (index + serviceSlides.length) % serviceSlides.length;
        if (nextIndex === activeSlide) return;

        const isForward =
            (activeSlide === serviceSlides.length - 1 && nextIndex === 0) ||
            (nextIndex > activeSlide && !(activeSlide === 0 && nextIndex === serviceSlides.length - 1));

        setSlideDirection(isForward ? 'next' : 'prev');
        setActiveSlide(nextIndex);
    };

    const handleSelectType = (type) => {
        setRole(type);
        setError('');

        if (type === 'Student') {
            setStaffRole(null);
            setStep('form');
        } else {
            setStep('choose-staff-role');
        }
    };

    const handleSelectStaffRole = (key) => {
        setStaffRole(key);
        setError('');
        setStep('form');
    };

    const handleBack = () => {
        setError('');

        if (step === 'form' && role === 'Staff') {
            setStep('choose-staff-role');
        } else {
            setStep('choose-type');
            setRole(null);
            setStaffRole(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const selectedRole = role === 'Student' ? 'Student' : staffRole;

            await loginUser(identifier, password, selectedRole);

            if (selectedRole === 'Student') {
                navigate('/student/dashboard');
                return;
            }

            const target = staffRoleOptions.find(
                (r) => r.key === selectedRole
            );

            if (!target) {
                setError('Invalid staff role.');
                return;
            }

            navigate(target.path);
        } catch (err) {
            setError(
                err.message || 'Login failed. Please check your credentials.'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const currentSlide = serviceSlides[activeSlide];
    const SlideIcon = currentSlide.icon;
    const MetricIcon = currentSlide.metricIcon;

    return (
        <div className="min-h-screen bg-transparent flex items-center justify-center p-3 sm:p-5 lg:p-6">

          <div className="w-full lg:w-[100vw] max-w-[1620px] min-h-[540px] lg:h-[750px] bg-white/20 backdrop-blur-2xl border border-white/80 rounded-[28px] shadow-[0_20px_70px_rgba(15,35,70,0.18)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 xl:grid-cols-[5.5fr_6.5fr]">

                {/* Left white panel */}
{/* Left white panel */}
<div className="lg:col-span-6 xl:col-span-1 p-5 sm:p-6 xl:p-6 flex flex-col justify-between bg-gradient-to-br from-white/78 via-white/62 to-blue-50/55 backdrop-blur-2xl border-b lg:border-b-0 lg:border-r border-white/75 relative z-10 gap-3 overflow-y-auto">
                    <div className="space-y-3.5">

                        <div className="flex items-center gap-3">

                            <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/90 shadow-sm flex items-center justify-center shrink-0">
                                <img
                                    src={logo}
                                    alt="University of Colombo Logo"
                                    className="w-8 h-8 object-contain"
                                />
                            </div>

                            <div className="min-w-0">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                    Faculty of Technology • University of Colombo
                                </p>

                                <h1 className="text-xl font-bold text-[#071B38] mt-0.5">
                                    {step === 'choose-type' && 'Governance Portal Sign In'}
                                    {step === 'choose-staff-role' && 'Select Staff Role'}
                                    {step === 'form' && 'Enter Credentials'}
                                </h1>
                            </div>

                        </div>

                        {step !== 'choose-type' && (
                            <div className="flex items-center justify-between border-b border-slate-900/10 pb-2">

                                <button
                                    type="button"
                                    onClick={handleBack}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#071B38] transition-colors"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    Back
                                </button>

                                {step === 'form' && role === 'Staff' && (
                                    <button
                                        type="button"
                                        onClick={() => setStep('choose-staff-role')}
                                        className="text-xs font-semibold text-[#071B38] hover:underline"
                                    >
                                        Change role ({staffRole})
                                    </button>
                                )}

                            </div>
                        )}

                        {error && (
                            <div
                                role="alert"
                                className="bg-red-50/90 backdrop-blur-md border border-red-200/80 text-red-700 text-xs px-3.5 py-2 rounded-lg"
                            >
                                {error}
                            </div>
                        )}

                        {step === 'choose-type' && (
                            <div className="space-y-3">

                                <div>
                                    <p className="text-sm font-semibold text-[#071B38]">
                                        Access your institutional account
                                    </p>

                                    <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                                        Select your account category to access academic services and institutional administration.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">

                                    <button
                                        type="button"
                                        onClick={() => handleSelectType('Student')}
                                        className="group flex flex-col items-start gap-2 p-3.5 bg-white/65 hover:bg-white/85 backdrop-blur-xl border border-white/80 hover:border-[#4169E1]/60 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 text-left"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-white/80 border border-white/90 text-[#071B38] flex items-center justify-center group-hover:bg-[#071B38] group-hover:text-white transition-colors duration-300">
                                            <GraduationCap className="w-4 h-4" />
                                        </div>

                                        <div>
                                            <span className="block text-sm font-bold text-slate-900">
                                                Student Portal
                                            </span>

                                            <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                                                Academic records, requests and student services
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4169E1]">
                                            Continue
                                            <ArrowRight
                                                size={13}
                                                className="transition-transform group-hover:translate-x-1"
                                            />
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleSelectType('Staff')}
                                        className="group flex flex-col items-start gap-2 p-3.5 bg-white/65 hover:bg-white/85 backdrop-blur-xl border border-white/80 hover:border-[#4169E1]/60 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 text-left"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-white/80 border border-white/90 text-[#071B38] flex items-center justify-center group-hover:bg-[#071B38] group-hover:text-white transition-colors duration-300">
                                            <ShieldCheck className="w-4 h-4" />
                                        </div>

                                        <div>
                                            <span className="block text-sm font-bold text-slate-900">
                                                Staff & Governance
                                            </span>

                                            <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                                                Administrative and academic staff access
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4169E1]">
                                            Continue
                                            <ArrowRight
                                                size={13}
                                                className="transition-transform group-hover:translate-x-1"
                                            />
                                        </div>
                                    </button>

                                </div>

                                <div className="min-h-[128px] flex flex-col justify-between rounded-2xl border border-white/85 bg-white/60 backdrop-blur-xl px-4 py-4 shadow-sm">

    <div className="flex items-center justify-between gap-4">

        <div>
            <p className="text-sm font-bold text-[#071B38]">
                New to AAGS?
            </p>

            <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                Create an account to get started.
            </p>
        </div>

        <Link
            to="/Register"
            className="shrink-0 inline-flex items-center gap-1.5 bg-[#071B38]/95 hover:bg-[#0c2b59] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-all shadow-sm"
        >
            Create Account
            <ArrowRight size={14} />
        </Link>

    </div>

    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-900/10">

        <Users size={14} className="text-[#4169E1] shrink-0" />

        <p className="text-[11px] text-slate-600 leading-snug">
            Registration is available for <span className="font-semibold text-[#071B38]">students and lecturers</span>.
        </p>

    </div>
</div>

                            </div>
                        )}

                        {step === 'choose-staff-role' && (
                            <div className="space-y-3">

                                <div>
                                    <p className="text-sm font-semibold text-[#071B38]">
                                        Staff & Administration Portal
                                    </p>

                                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                                        Select the institutional role assigned to your account.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {staffRoleOptions.map((r) => (
        <button
            key={r.key}
            type="button"
            onClick={() => handleSelectStaffRole(r.key)}
            className="group flex items-center justify-between gap-2 min-h-[46px] px-3.5 py-3 bg-white/65 hover:bg-white/85 backdrop-blur-xl border border-white/80 hover:border-[#4169E1]/60 rounded-xl shadow-sm transition-all duration-200 text-left"
        >
            <span className="text-sm font-semibold text-slate-800 group-hover:text-[#2448B8]">
                {r.label}
            </span>

            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#4169E1] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
    ))}
</div>

                                <div className="flex items-start gap-2 rounded-xl bg-white/60 backdrop-blur-md border border-white/80 p-2.5">
                                    <ShieldCheck className="w-4 h-4 text-[#4169E1] shrink-0 mt-0.5" />

                                    <p className="text-[11px] text-slate-600 leading-snug">
                                        Staff accounts are provisioned by authorized institutional administrators. Select the role associated with your account.
                                    </p>
                                </div>

                            </div>
                        )}

                        {step === 'form' && (
    <form onSubmit={handleSubmit} className="space-y-4">

        {role === 'Staff' && (
            <div className="flex items-center justify-between gap-3 bg-white/65 backdrop-blur-md border border-white/85 rounded-2xl px-4 py-3 shadow-sm">

                <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#4169E1] shrink-0" />

                    <span className="text-xs text-slate-600">
                        Signing in as
                    </span>

                    <span className="text-xs font-bold text-[#071B38]">
                        {staffRole}
                    </span>
                </div>

                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/80 border border-emerald-200/80 px-2.5 py-1 rounded-full shrink-0">
                    Staff Portal
                </span>
            </div>
        )}

        {role === 'Student' && (
            <div className="inline-flex items-center gap-2 text-xs bg-white/70 backdrop-blur-md border border-white/85 text-[#071B38] px-3.5 py-2 rounded-xl font-medium shadow-sm">
                <GraduationCap size={14} />
                Student Portal
            </div>
        )}

        <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
                {role === 'Student'
                    ? 'University ID or Email'
                    : 'Institutional Email'}
            </label>

            <div className="relative flex items-center">

                <span className="absolute left-3.5 text-slate-500">
                    <Mail className="w-4 h-4" />
                </span>

                <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                    placeholder={
                        role === 'Student'
                            ? 'e.g. 2023/T/001'
                            : 'e.g. name@tech.cmb.ac.lk'
                    }
                />
            </div>
        </div>

        <div className="space-y-1.5">
            <div className="flex justify-between items-center">

                <label className="block text-xs font-semibold text-slate-700">
                    Password
                </label>

                <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#4169E1] hover:text-[#2448B8] hover:underline"
                >
                    Forgot password?
                </Link>
            </div>

            <div className="relative flex items-center">

                <span className="absolute left-3.5 text-slate-500">
                    <Lock className="w-4 h-4" />
                </span>

                <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 border border-white/85 rounded-xl bg-white/70 backdrop-blur-md focus:outline-none focus:border-[#4169E1] focus:bg-white/90 focus:ring-4 focus:ring-[#4169E1]/10 text-xs text-slate-800 transition-all"
                    placeholder="Enter your password"
                />

                <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 text-slate-500 hover:text-slate-700 focus:outline-none"
                >
                    {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                    ) : (
                        <Eye className="w-4 h-4" />
                    )}
                </button>
            </div>
        </div>

        {role === 'Staff' && (
            <div className="bg-white/60 backdrop-blur-md border border-white/80 rounded-2xl p-3.5 flex gap-3 items-start shadow-sm">

                <ShieldCheck className="w-4 h-4 text-[#071B38] mt-0.5 shrink-0" />

                <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#071B38]">
                        Staff Multi-Factor Authentication
                    </p>

                    <p className="text-[11px] text-slate-600 leading-relaxed">
                        Secondary verification via your authenticator app will follow credential check.
                    </p>
                </div>
            </div>
        )}

        <button
            type="submit"
            disabled={isSubmitting}
            className="group w-full bg-[#071B38] hover:bg-[#0c2b59] text-white font-semibold py-3 rounded-xl transition-all duration-300 shadow-md shadow-[#071B38]/15 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-xs flex items-center justify-center gap-2 mt-1"
        >
            <span>
                {isSubmitting ? 'Authenticating...' : 'Secure Sign In'}
            </span>

            {!isSubmitting && (
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            )}
        </button>

    </form>
)}

                    </div>

                    <div className="border-t border-slate-900/10 pt-2.5 space-y-1.5">

                        <div className="flex flex-wrap items-center justify-between gap-2">

                            <a
                                href="mailto:ithelpdesk@tech.cmb.ac.lk"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#071B38] hover:text-[#4169E1] hover:underline"
                            >
                                <Wrench className="w-3.5 h-3.5" />
                                IT Helpdesk
                            </a>

                            <div className="space-x-2 text-[11px] text-slate-600">
                                <Link to="/privacy" className="hover:text-[#071B38] hover:underline">
                                Privacy
                                </Link>

                                <span>•</span>
                           
                                <Link to="/terms" className="hover:text-[#071B38] hover:underline">
                                Terms
                                </Link>
                            </div>

                        </div>

                        <p className="text-[11px] text-slate-500">
                            © {new Date().getFullYear()} University of Colombo
                        </p>

                    </div>

                </div>

               {/* Right showcase panel */}
{/* Right showcase panel */}
<div className="relative lg:col-span-6 xl:col-span-1 overflow-hidden bg-[#071B38] text-white flex flex-col justify-between p-5 sm:p-6 xl:p-7 gap-3 overflow-y-auto">
                    <div className="absolute inset-0 overflow-hidden pointer-events-none">

                        <div className="absolute inset-0 bg-gradient-to-br from-[#071B38] via-[#102C57] to-[#102D59]" />

                        <div className="aags-orb aags-orb-one" />
                        <div className="aags-orb aags-orb-two" />
                        <div className="aags-orb aags-orb-three" />

                        <div className="aags-grid-pattern absolute inset-0" />

                        <div className="aags-light-beam absolute inset-0" />

                        <div className="absolute bottom-[-180px] right-[-100px] w-[450px] h-[450px] rounded-full bg-blue-500/10 blur-[100px]" />
                    </div>

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">

                        <div className="flex items-center gap-2.5">

                            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xl flex items-center justify-center shrink-0">
                                <Activity size={18} className="text-blue-300" />
                            </div>

                            <div>
                                <p className="text-sm font-bold tracking-wide text-white">
                                    AAGS Platform
                                </p>

                                <p className="text-[10px] text-blue-200/60 tracking-widest uppercase">
                                    Institutional Governance
                                </p>
                            </div>

                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/10 border border-emerald-300/20">

                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />

                            <span className="text-[9px] font-bold tracking-widest text-emerald-200">
                                CONNECTED SERVICES
                            </span>

                        </div>

                    </div>

                    <div className="relative z-10 w-full max-w-2xl mx-auto flex-1 flex flex-col justify-center gap-3">

                        <div>

                            <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-blue-300 mb-1">
                                <Sparkles size={12} className="shrink-0" />
                                <span>ACADEMIC EXCELLENCE THROUGH TECHNOLOGY</span>
                            </div>

                            <h2 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-white">
                                One platform.
                                <span className="block bg-gradient-to-r from-blue-300 via-cyan-200 to-blue-300 bg-clip-text text-transparent">
                                    Smarter governance.
                                </span>
                            </h2>

                            <p className="mt-1 max-w-xl text-xs text-blue-100/70 leading-snug">
                                Connecting students, academic staff and institutional administration through one integrated governance platform.
                            </p>

                        </div>

                        <div className="relative">

                            <div className="absolute -inset-[1px] rounded-[24px] bg-gradient-to-br from-blue-300/35 via-white/5 to-cyan-300/25 blur-[1px]" />

                            <div className="relative overflow-hidden rounded-[22px]">
                                <div
                                    key={`${currentSlide.id}-${slideDirection}`}
                                    className={`aags-service-card ${
                                        slideDirection === 'prev' ? 'aags-slide-prev' : 'aags-slide-next'
                                    } relative rounded-[22px] border border-white/15 bg-[#102B52]/80 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl shadow-black/25 overflow-hidden`}
                                >

                                    <div className="absolute -right-16 -top-20 w-60 h-60 rounded-full border border-white/[0.06]" />
                                    <div className="absolute -right-8 -top-12 w-44 h-44 rounded-full border border-white/[0.07]" />

                                    <div className="relative z-10">

                                        <div className="flex items-center justify-between gap-3">

                                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400/20 to-cyan-300/10 border border-blue-200/20 flex items-center justify-center text-blue-200 shadow-lg shadow-blue-950/20">
                                                <SlideIcon size={20} strokeWidth={1.8} />
                                            </div>

                                            <span className="text-4xl font-black tracking-tighter text-white/[0.07] leading-none">
                                                {currentSlide.number}
                                            </span>

                                        </div>

                                        <div className="mt-2.5">

                                            <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-300">
                                                {currentSlide.category}
                                            </p>

                                            <h3 className="mt-1 text-lg sm:text-xl font-bold tracking-tight leading-snug text-white">
                                                {currentSlide.title}
                                            </h3>

                                            <p className="mt-1 max-w-xl text-xs leading-snug text-blue-100/75">
                                                {currentSlide.description}
                                            </p>

                                        </div>

                                        <div className="mt-3 space-y-1.5">

                                            {currentSlide.highlights.map((item, index) => (
                                                <div
                                                    key={item}
                                                    className="aags-feature-item flex items-center gap-2"
                                                    style={{
                                                        animationDelay: `${index * 110}ms`
                                                    }}
                                                >

                                                    <div className="w-4 h-4 rounded-full bg-emerald-400/10 border border-emerald-300/15 flex items-center justify-center text-emerald-300 shrink-0">
                                                        <CheckCircle2 size={11} />
                                                    </div>

                                                    <span className="text-xs font-medium text-blue-50/90 leading-snug">
                                                        {item}
                                                    </span>

                                                </div>
                                            ))}

                                        </div>

                                        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-3">

                                            <div className="flex items-center gap-2 text-[9px] font-bold tracking-[0.15em] text-blue-200/70">
                                                <MetricIcon size={13} className="text-cyan-300 shrink-0" />
                                                {currentSlide.metric}
                                            </div>

                                            <span className="text-[9px] text-white/35 font-medium tracking-wider">
                                                AAGS SERVICES
                                            </span>

                                        </div>

                                    </div>

                                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/5">
                                        <div
                                            key={`progress-${activeSlide}`}
                                            className="aags-progress-bar h-full bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-300"
                                        />
                                    </div>

                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">

                            <div className="flex items-center gap-2">

                                {serviceSlides.map((slide, index) => (
                                    <button
                                        key={slide.id}
                                        type="button"
                                        onClick={() => goToSlide(index)}
                                        aria-label={`Show ${slide.title}`}
                                        aria-current={activeSlide === index ? 'true' : undefined}
                                        className={`h-1.5 rounded-full transition-all duration-300 ${
                                            activeSlide === index
                                                ? 'w-9 bg-cyan-300'
                                                : 'w-2.5 bg-white/25 hover:bg-white/50'
                                        }`}
                                    />
                                ))}

                            </div>

                            <div className="flex items-center gap-2">

                                <button
                                    type="button"
                                    onClick={() => goToSlide(activeSlide - 1)}
                                    aria-label="Previous service"
                                    className="w-7 h-7 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-white/70 hover:bg-white/15 hover:text-white hover:border-white/30 transition-all"
                                >
                                    <ChevronLeft size={15} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => goToSlide(activeSlide + 1)}
                                    aria-label="Next service"
                                    className="w-7 h-7 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-white/70 hover:bg-white/15 hover:text-white hover:border-white/30 transition-all"
                                >
                                    <ChevronRight size={15} />
                                </button>

                            </div>

                        </div>

                        <div className="flex items-center justify-between text-[9px] font-bold tracking-[0.17em] text-blue-100/45">
                            <span>EXPLORE AAGS FEATURES</span>

                            <span className="tabular-nums">
                                {String(activeSlide + 1).padStart(2, '0')}
                                {' / '}
                                {String(serviceSlides.length).padStart(2, '0')}
                            </span>
                        </div>

                    </div>

                    <div className="relative z-10 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">

                        <div>
                            <p className="text-xs font-semibold text-white/90">
                                Faculty of Technology
                            </p>

                            <p className="text-[10px] text-blue-100/50">
                                University of Colombo
                            </p>
                        </div>

                        <div className="flex items-center gap-2 text-[10px] text-blue-100/60">
                            <Users size={13} />
                            <span>Unified Institutional Platform</span>
                        </div>

                    </div>

                </div>

            </div>

            <style>{`

                .aags-orb {
                    position: absolute;
                    border-radius: 9999px;
                    pointer-events: none;
                    filter: blur(4px);
                    will-change: transform;
                    animation: aagsFloat 14s ease-in-out infinite alternate;
                }

                .aags-orb-one {
                    width: 420px;
                    height: 420px;
                    top: -180px;
                    right: -100px;
                    background: radial-gradient(
                        circle,
                        rgba(59, 130, 246, 0.30) 0%,
                        rgba(59, 130, 246, 0.08) 40%,
                        transparent 72%
                    );
                }

                .aags-orb-two {
                    width: 380px;
                    height: 380px;
                    bottom: -150px;
                    left: -130px;
                    background: radial-gradient(
                        circle,
                        rgba(34, 211, 238, 0.20) 0%,
                        rgba(34, 211, 238, 0.05) 45%,
                        transparent 72%
                    );
                    animation-delay: -5s;
                    animation-duration: 17s;
                }

                .aags-orb-three {
                    width: 270px;
                    height: 270px;
                    top: 42%;
                    left: 48%;
                    background: radial-gradient(
                        circle,
                        rgba(99, 102, 241, 0.18) 0%,
                        transparent 70%
                    );
                    animation-delay: -8s;
                    animation-duration: 19s;
                }

                @keyframes aagsFloat {
                    0% {
                        transform: translate3d(0, 0, 0) scale(1);
                    }

                    50% {
                        transform: translate3d(-25px, 25px, 0) scale(1.08);
                    }

                    100% {
                        transform: translate3d(30px, -20px, 0) scale(1.15);
                    }
                }

                .aags-grid-pattern {
                    background-image:
                        linear-gradient(
                            rgba(255,255,255,0.045) 1px,
                            transparent 1px
                        ),
                        linear-gradient(
                            90deg,
                            rgba(255,255,255,0.045) 1px,
                            transparent 1px
                        );

                    background-size: 46px 46px;

                    mask-image: linear-gradient(
                        to bottom,
                        black,
                        transparent 95%
                    );
                }

                .aags-light-beam {
                    background: linear-gradient(
                        115deg,
                        transparent 20%,
                        rgba(59, 130, 246, 0.045) 45%,
                        rgba(34, 211, 238, 0.055) 50%,
                        transparent 75%
                    );

                    background-size: 250% 250%;
                    animation: aagsLightMove 12s ease-in-out infinite alternate;
                }

                @keyframes aagsLightMove {
                    0% {
                        background-position: 0% 50%;
                    }

                    100% {
                        background-position: 100% 50%;
                    }
                }

                .aags-service-card {
                    will-change: transform, opacity;
                }

                .aags-slide-next {
                    animation: aagsSlideInNext 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                .aags-slide-prev {
                    animation: aagsSlideInPrev 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
                }

                @keyframes aagsSlideInNext {
                    0% {
                        opacity: 0;
                        transform: translateX(48px);
                    }

                    100% {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                @keyframes aagsSlideInPrev {
                    0% {
                        opacity: 0;
                        transform: translateX(-48px);
                    }

                    100% {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                .aags-feature-item {
                    opacity: 0;
                    animation: aagsFeatureEnter 450ms ease forwards;
                }

                @keyframes aagsFeatureEnter {
                    from {
                        opacity: 0;
                        transform: translateX(-12px);
                    }

                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                .aags-progress-bar {
                    width: 0%;
                    animation: aagsProgress 4s linear forwards;
                }

                @keyframes aagsProgress {
                    from {
                        width: 0%;
                    }

                    to {
                        width: 100%;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .aags-orb,
                    .aags-light-beam,
                    .aags-service-card,
                    .aags-slide-next,
                    .aags-slide-prev,
                    .aags-feature-item,
                    .aags-progress-bar {
                        animation: none !important;
                    }

                    .aags-feature-item {
                        opacity: 1;
                    }
                }

            `}</style>

        </div>
    );
};

export default Login;