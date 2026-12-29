import React, { useEffect, useState } from 'react';
import {
    Users,
    UserCheck,
    ClipboardX,
    Stethoscope,
    Download,
    ArrowRight,
    Building2,
    CalendarDays,
    RefreshCw,
    Activity
} from 'lucide-react';

import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

const API_BASE = 'http://localhost:3000/api/dean';

const formatNumber = (value) =>
    Number(value || 0).toLocaleString();

const formatPercentage = (value) => {
    if (
        value === null ||
        value === undefined ||
        Number.isNaN(Number(value))
    ) {
        return 'No data';
    }

    return `${Number(value).toFixed(2)}%`;
};

const formatMonth = (month) => {
    if (!month) return '';

    const date = new Date(`${month}-01T00:00:00`);

    if (Number.isNaN(date.getTime())) return month;

    return date.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric'
    });
};

const getAttendanceColor = (percentage) => {
    if (percentage === null || percentage === undefined) {
        return 'bg-gray-400';
    }

    if (Number(percentage) >= 75) return 'bg-emerald-500';
    if (Number(percentage) >= 60) return 'bg-amber-500';

    return 'bg-red-500';
};

const getAttendanceTextColor = (percentage) => {
    if (percentage === null || percentage === undefined) {
        return 'text-[var(--component-text-muted)]';
    }

    if (Number(percentage) >= 75) return 'text-emerald-500';
    if (Number(percentage) >= 60) return 'text-amber-500';

    return 'text-red-500';
};

export default function DeanDashboard() {
    const [stats, setStats] = useState({
        totalStudents: 0,
        activeStudents: 0,
        inactiveStudents: 0,
        unassignedStudents: 0,
        attendanceRecords: 0,
        studentsWithAttendance: 0,
        attendancePercentage: null,
        pendingMeetingRequests: 0,
        awaitingDeanConsultations: 0
    });

    const [departmentDistribution, setDepartmentDistribution] = useState([]);
    const [departmentAttendance, setDepartmentAttendance] = useState([]);
    const [monthlyAttendance, setMonthlyAttendance] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const fetchDashboardStats = async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const storedSession = sessionStorage.getItem('authSession');

            if (!storedSession) {
                throw new Error('Authentication session not found');
            }

            const session = JSON.parse(storedSession);

            const response = await fetch(`${API_BASE}/dashboard-stats`, {
                headers: {
                    Authorization: `Bearer ${session.accessToken}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.details ||
                    data.error ||
                    'Failed to load Dean dashboard statistics'
                );
            }

            setStats({
                totalStudents: data.stats?.totalStudents ?? 0,
                activeStudents: data.stats?.activeStudents ?? 0,
                inactiveStudents: data.stats?.inactiveStudents ?? 0,
                unassignedStudents: data.stats?.unassignedStudents ?? 0,
                attendanceRecords: data.stats?.attendanceRecords ?? 0,
                studentsWithAttendance: data.stats?.studentsWithAttendance ?? 0,
                attendancePercentage: data.stats?.attendancePercentage ?? null,
                pendingMeetingRequests: data.stats?.pendingMeetingRequests ?? 0,
                awaitingDeanConsultations: data.stats?.awaitingDeanConsultations ?? 0
            });

            setDepartmentDistribution(
                Array.isArray(data.departmentDistribution)
                    ? data.departmentDistribution
                    : []
            );

            setDepartmentAttendance(
                Array.isArray(data.departmentAttendance)
                    ? data.departmentAttendance
                    : []
            );

            setMonthlyAttendance(
                Array.isArray(data.monthlyAttendance)
                    ? data.monthlyAttendance
                    : []
            );
        } catch (err) {
            console.error('Dean dashboard error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchDashboardStats();
    }, []);

    const handleGenerateReport = () => {
        window.print();
    };

    const statCards = [
        {
            id: 'students',
            label: 'Total Students',
            value: loading ? '...' : formatNumber(stats.totalStudents),
            icon: Users,
            description: `${formatNumber(stats.activeStudents)} active students`
        },
        {
            id: 'attendance',
            label: 'Recorded Attendance',
            value: loading
                ? '...'
                : formatPercentage(stats.attendancePercentage),
            icon: UserCheck,
            description: `${formatNumber(stats.attendanceRecords)} attendance records`
        },
        {
            id: 'meetings',
            label: 'Pending Meeting Requests',
            value: loading
                ? '...'
                : formatNumber(stats.pendingMeetingRequests),
            icon: ClipboardX,
            description: 'Requests awaiting action',
            highlight: stats.pendingMeetingRequests > 0
        },
        {
            id: 'consultations',
            label: 'Awaiting Consultations',
            value: loading
                ? '...'
                : formatNumber(stats.awaitingDeanConsultations),
            icon: Stethoscope,
            description: 'Medical referrals awaiting review'
        }
    ];

    const maxStudents = Math.max(
        ...departmentDistribution.map(
            item => Number(item.total_students) || 0
        ),
        1
    );

    return (
        <div className="app-layout">
            <Sidenavbar activeItem="dashboard" role="Dean" />

            <div className="app-main">
                <Topnavbar
                    title="Dean Dashboard - AAGS"
                    searchPlaceholder="Search resources..."
                    userName="Prof. N. Perera"
                    userRole="Dean, FOT"
                />

                <main className="page-container admin-page space-y-6">

                    {/* PAGE HEADER */}
                    <div className="page-header">
                        <div className="page-header-content">
                            <h1 className="page-title">
                                Dean's Dashboard
                            </h1>

                            <p className="page-description">
                                Faculty performance, student distribution and operational overview.
                            </p>
                        </div>

                        <div className="page-header-actions">
                            <button
                                type="button"
                                onClick={() => fetchDashboardStats(true)}
                                disabled={loading || refreshing}
                                className="app-button app-button-secondary"
                            >
                                <RefreshCw
                                    size={16}
                                    className={refreshing ? 'animate-spin' : ''}
                                />

                                {refreshing ? 'Refreshing...' : 'Refresh'}
                            </button>

                            <button
                                type="button"
                                onClick={handleGenerateReport}
                                className="app-button app-button-secondary"
                            >
                                <Download size={16} />
                                Generate Report
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="feedback-error">
                            {error}
                        </div>
                    )}

                    {/* KPI CARDS */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {statCards.map((stat) => {
                            const Icon = stat.icon;

                            return (
                                <div
                                    key={stat.id}
                                    className={`stat-card ${
                                        stat.highlight ? 'stat-card-highlight' : ''
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <p className="text-sm font-medium text-[var(--component-text-secondary)]">
                                            {stat.label}
                                        </p>

                                        <div className="panel-icon">
                                            <Icon size={18} />
                                        </div>
                                    </div>

                                    <h2 className="text-3xl font-bold text-[var(--component-text)] mt-3">
                                        {stat.value}
                                    </h2>

                                    <p className={`text-xs font-medium mt-2 ${
                                        stat.highlight
                                            ? 'text-red-500'
                                            : 'text-[var(--component-text-muted)]'
                                    }`}>
                                        {stat.description}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    {/* STUDENT DISTRIBUTION AND MONTHLY ATTENDANCE */}
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

                        {/* STUDENT DISTRIBUTION */}
                        <section className="stat-card flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between gap-3 mb-5">
                                    <div className="flex items-center gap-3">
                                        <div className="panel-icon">
                                            <Building2 size={18} />
                                        </div>

                                        <div>
                                            <h2 className="text-base font-semibold text-[var(--component-text)]">
                                                Student Distribution
                                            </h2>

                                            <p className="text-xs text-[var(--component-text-muted)]">
                                                Enrollment by department
                                            </p>
                                        </div>
                                    </div>

                                    <span className="text-xs text-[var(--component-text-muted)]">
                                        {formatNumber(stats.totalStudents)} total
                                    </span>
                                </div>

                                {loading ? (
                                    <p className="text-sm text-[var(--component-text-muted)] py-6">
                                        Loading distribution...
                                    </p>
                                ) : departmentDistribution.length === 0 ? (
                                    <p className="text-sm text-[var(--component-text-muted)] py-6">
                                        No department distribution data available.
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {departmentDistribution.map((department, index) => {
                                            const total =
                                                Number(department.total_students) || 0;

                                            const active =
                                                Number(department.active_students) || 0;

                                            const percentage = stats.totalStudents > 0
                                                ? (total / stats.totalStudents) * 100
                                                : 0;

                                            const barWidth =
                                                (total / maxStudents) * 100;

                                            return (
                                                <div
                                                    key={
                                                        department.department_id ??
                                                        `dept-${index}`
                                                    }
                                                >
                                                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                                                        <span className="font-medium text-[var(--component-text)] truncate">
                                                            {department.department}
                                                        </span>

                                                        <span className="text-[var(--component-text-muted)] shrink-0">
                                                            {formatNumber(total)} ({percentage.toFixed(1)}%)
                                                        </span>
                                                    </div>

                                                    <div className="w-full h-2 rounded-full bg-[var(--component-border)] overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full bg-blue-500"
                                                            style={{
                                                                width: `${barWidth}%`
                                                            }}
                                                        />
                                                    </div>

                                                    <p className="text-[11px] text-[var(--component-text-muted)] mt-1">
                                                        {formatNumber(active)} active
                                                        {' · '}
                                                        {formatNumber(total - active)} inactive
                                                    </p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-[var(--component-border)] text-center">
                                <div>
                                    <p className="text-[11px] text-[var(--component-text-muted)]">
                                        Active
                                    </p>

                                    <p className="text-base font-bold text-[var(--component-text)]">
                                        {loading ? '...' : formatNumber(stats.activeStudents)}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-[11px] text-[var(--component-text-muted)]">
                                        Inactive
                                    </p>

                                    <p className="text-base font-bold text-[var(--component-text)]">
                                        {loading ? '...' : formatNumber(stats.inactiveStudents)}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-[11px] text-[var(--component-text-muted)]">
                                        Unassigned
                                    </p>

                                    <p className="text-base font-bold text-[var(--component-text)]">
                                        {loading ? '...' : formatNumber(stats.unassignedStudents)}
                                    </p>
                                </div>
                            </div>
                        </section>

                        {/* MONTHLY ATTENDANCE */}
                        <section className="stat-card flex flex-col justify-between">
                            <div>
                                <div className="flex items-center gap-3 mb-5">
                                    <div className="panel-icon">
                                        <CalendarDays size={18} />
                                    </div>

                                    <div>
                                        <h2 className="text-base font-semibold text-[var(--component-text)]">
                                            Monthly Attendance Trend
                                        </h2>

                                        <p className="text-xs text-[var(--component-text-muted)]">
                                            Historical recorded attendance
                                        </p>
                                    </div>
                                </div>

                                {loading ? (
                                    <p className="text-sm text-[var(--component-text-muted)] py-6">
                                        Loading monthly trend...
                                    </p>
                                ) : monthlyAttendance.length === 0 ? (
                                    <p className="text-sm text-[var(--component-text-muted)] py-6">
                                        No monthly attendance history available.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead>
                                                <tr className="border-b border-[var(--component-border)] text-xs text-[var(--component-text-secondary)]">
                                                    <th className="text-left py-2.5 pr-3 font-semibold">
                                                        Month
                                                    </th>

                                                    <th className="text-center py-2.5 px-2 font-semibold">
                                                        Records
                                                    </th>

                                                    <th className="text-center py-2.5 px-2 font-semibold">
                                                        Present
                                                    </th>

                                                    <th className="text-center py-2.5 px-2 font-semibold">
                                                        Absent
                                                    </th>

                                                    <th className="text-right py-2.5 pl-2 font-semibold">
                                                        Rate
                                                    </th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {monthlyAttendance.map((month) => (
                                                    <tr
                                                        key={month.month}
                                                        className="border-b border-[var(--component-border)] last:border-0"
                                                    >
                                                        <td className="py-3 pr-3 font-medium text-[var(--component-text)]">
                                                            {formatMonth(month.month)}
                                                        </td>

                                                        <td className="text-center py-3 px-2 text-[var(--component-text)]">
                                                            {formatNumber(month.total_records)}
                                                        </td>

                                                        <td className="text-center py-3 px-2 text-emerald-500">
                                                            {formatNumber(month.present_count)}
                                                        </td>

                                                        <td className="text-center py-3 px-2 text-red-500">
                                                            {formatNumber(month.absent_count)}
                                                        </td>

                                                        <td className="text-right py-3 pl-2 font-semibold text-[var(--component-text)]">
                                                            {formatPercentage(month.attendance_percentage)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            <div className="mt-5 pt-4 border-t border-[var(--component-border)]">
                                <p className="text-xs text-[var(--component-text-muted)]">
                                    Rate = (Present + Late) ÷ (Present + Absent + Late) × 100.
                                    Excused records are excluded.
                                </p>
                            </div>
                        </section>
                    </div>

                    {/* DEPARTMENT ATTENDANCE ANALYSIS */}
                    

                    {/* QUICK ACCESS */}
                    <section>
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-base font-semibold text-[var(--component-text)]">
                                Quick Access
                            </h2>

                            <span className="text-xs text-[var(--component-text-muted)]">
                                Dean operations
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            {/* MEETING REQUESTS */}
                            <a
                                href="/dean/meetings"
                                className="stat-card flex items-center gap-4 p-4 transition-colors hover:border-blue-400"
                            >
                                <div className="panel-icon shrink-0">
                                    <CalendarDays size={20} />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-[var(--component-text)]">
                                        Review Meeting Requests
                                    </p>

                                    <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                        {formatNumber(stats.pendingMeetingRequests)} pending requests
                                    </p>
                                </div>

                                <ArrowRight
                                    size={18}
                                    className="text-[var(--component-text-secondary)] shrink-0"
                                />
                            </a>

                            {/* MEDICAL CONSULTATIONS */}
                            <a
                                href="/dean/medical-consultations"
                                className="stat-card flex items-center gap-4 p-4 transition-colors hover:border-blue-400"
                            >
                                <div className="panel-icon shrink-0">
                                    <Stethoscope size={20} />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-[var(--component-text)]">
                                        Medical Consultations
                                    </p>

                                    <p className="text-xs text-[var(--component-text-muted)] mt-1">
                                        {formatNumber(stats.awaitingDeanConsultations)} referrals awaiting review
                                    </p>
                                </div>

                                <ArrowRight
                                    size={18}
                                    className="text-[var(--component-text-secondary)] shrink-0"
                                />
                            </a>
                        </div>
                    </section>

                </main>
            </div>
        </div>
    );
}