
import React, { useEffect, useState } from 'react';
import {
    Users,
    UserCheck,
    ClipboardX,
    Download,
    TrendingUp
} from 'lucide-react';

import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

const API_BASE = 'http://localhost:3000/api/dean';

export default function DeanDashboard() {

    const [stats, setStats] = useState({
        totalEnrolledStudents: 0,
        facultyAttendanceAverage: 0,
        pendingFinalApprovals: 0
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchDashboardStats = async () => {
            try {
                setLoading(true);
                setError('');

                const storedSession = sessionStorage.getItem('authSession');

                if (!storedSession) {
                    throw new Error('Authentication session not found');
                }

                const session = JSON.parse(storedSession);

                
const response = await fetch(`${API_BASE}/dashboard-stats`, {
    headers: {
        Authorization: `Bearer ${token}`,
    },
});

const data = await response.json();

if (!response.ok) {
    console.error('Dean API error:', data);

    throw new Error(
        data.details || data.error || 'Failed to load Dean dashboard statistics'
    );
}

setStats(data);


            } catch (error) {
                console.error('Dean dashboard error:', error);
                setError(error.message);
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardStats();
    }, []);

    const handleGenerateReport = () => {
        window.print();
    };

    const STAT_CARDS = [
        {
            id: 'enrolled',
            label: 'Total Enrolled Students',
            value: loading
                ? '...'
                : stats.totalEnrolledStudents.toLocaleString(),
            icon: Users,
            description: 'Currently enrolled students'
        },
        {
            id: 'attendance',
            label: 'Faculty Attendance Average',
            value: loading
                ? '...'
                : `${stats.facultyAttendanceAverage}%`,
            icon: UserCheck,
            description: 'Faculty attendance average',
            footerIcon: TrendingUp
        },
        {
            id: 'approvals',
            label: 'Pending Final Approvals',
            value: loading
                ? '...'
                : stats.pendingFinalApprovals.toLocaleString(),
            icon: ClipboardX,
            description: stats.pendingFinalApprovals > 0
                ? 'Action required'
                : 'No pending approvals',
            highlight: stats.pendingFinalApprovals > 0
        }
    ];

    return (
        <div className="app-layout">

            <Sidenavbar
                activeItem="dashboard"
                role="Dean"
            />

            <div className="app-main">

                <Topnavbar
                    title="Dean Dashboard - AAGS"
                    searchPlaceholder="Search resources..."
                    userName="Prof. N. Perera"
                    userRole="Dean, FOT"
                />

                <main className="page-container admin-page">

                    {/* Page Header */}
                    <div className="page-header">

                        <div className="page-header-content">

                            <h1 className="page-title">
                                Dean's Dashboard
                            </h1>

                            <p className="page-description">
                                High-level strategic overview for the Faculty
                                of Technology.
                            </p>

                        </div>

                        <div className="page-header-actions">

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

                    {/* Error Message */}
                    {error && (
                        <div className="feedback-error">
                            {error}
                        </div>
                    )}

                    {/* Dashboard Statistics */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

                        {STAT_CARDS.map((stat) => {

                            const Icon = stat.icon;
                            const FooterIcon = stat.footerIcon;

                            return (
                                <div
                                    key={stat.id}
                                    className={`stat-card ${
                                        stat.highlight ? 'stat-card-highlight' : ''
                                    }`}
                                >

                                    <div className="flex items-center justify-between gap-3">

                                        <div>
                                            <p className="text-sm font-medium text-[var(--component-text-secondary)]">
                                                {stat.label}
                                            </p>
                                        </div>

                                        <div className="panel-icon">
                                            <Icon size={19} />
                                        </div>

                                    </div>

                                    <div className="mt-4">

                                        <h2 className="text-3xl font-bold text-[var(--component-text)]">
                                            {stat.value}
                                        </h2>

                                    </div>

                                    <div className="flex items-center gap-2 mt-3">

                                        {FooterIcon && (
                                            <FooterIcon
                                                size={14}
                                                className="text-emerald-500"
                                            />
                                        )}

                                        {stat.highlight && (
                                            <ClipboardX
                                                size={14}
                                                className="text-red-500"
                                            />
                                        )}

                                        <span className={`text-xs font-medium ${
                                            stat.highlight
                                                ? 'text-red-500'
                                                : 'text-[var(--component-text-muted)]'
                                        }`}>
                                            {stat.description}
                                        </span>

                                    </div>

                                </div>
                            );
                        })}

                    </div>

                </main>

            </div>

        </div>
    );
}
