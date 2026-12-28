import React, { useState, useEffect } from 'react';
import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import { useAuth } from '../../context/AuthContext';
import API from '../../lib/api';
import {
  AlertTriangle,
  Calendar,
  ShieldCheck,
  ArrowRight,
  ChevronDown,
  BellRing,
  Info,
  Loader2,
  CheckCircle2,
  Clock,
  BookOpen
} from 'lucide-react';

const StatCard = ({ title, value, description, icon: Icon, variant = 'blue', children }) => (
  <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
    <div>
      <div className="stat-card-header">
        <span className="stat-card-title">{title}</span>
        <div className={`stat-card-icon stat-icon-${variant}`}>
          <Icon size={19} strokeWidth={1.8} />
        </div>
      </div>
      <div className="stat-card-value">{value}</div>
      <p className="stat-card-description">{description}</p>
    </div>
    {children}
  </div>
);

const StudentDashboard = () => {
  const { user } = useAuth();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Controls whether the low-attendance course list is expanded
  const [showLowAttendance, setShowLowAttendance] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    API.get('/student/dashboard')
      .then((res) => {
        if (isMounted) {
          setDashboardData(res.data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load student dashboard:', err);
        if (isMounted) {
          const errMsg = err.response?.data?.error || err.response?.data?.message || err.message;
          if (err.message === 'Network Error' || err.code === 'ERR_NETWORK') {
            setError('Backend server is disconnected. Please start the backend server on http://localhost:3000');
          } else {
            setError(errMsg || 'Could not fetch dashboard data. Please try again.');
          }
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const studentName = dashboardData?.student?.student_name || user?.name || 'Student';
  const attendanceRate = dashboardData?.attendanceRate ?? 100;

  const lowAttendanceModules = dashboardData?.lowAttendanceModules || [];
  const hasLowAttendance = lowAttendanceModules.length > 0;
  const isAttendanceLow = attendanceRate < 75;

  const upcomingMeetings = dashboardData?.upcomingMeetings ?? 0;
  const medicalStatusObj = dashboardData?.medicalStatus || { status: 'Cleared' };
  const medicalStatusText = medicalStatusObj.status || 'Cleared';
  const timetable = dashboardData?.timetable || [];
  const alerts = dashboardData?.alerts || [];

  const hasSaturday = timetable.some((s) => s.day_of_week?.toLowerCase() === 'saturday');
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', ...(hasSaturday ? ['Saturday'] : [])];

  const SEGMENTS = [
    { label: '08:00 - 10:00', start: 480, end: 600 },
    { label: '10:00 - 12:00', start: 600, end: 720 },
    { label: '13:00 - 15:00', start: 780, end: 900 },
    { label: '15:00 - 17:00', start: 900, end: 1020 }
  ];
  const ROW_HEIGHT_PX = 80;
  const TOTAL_HEIGHT_PX = ROW_HEIGHT_PX * SEGMENTS.length;
  const TOTAL_VIRTUAL_MIN = SEGMENTS.reduce((sum, s) => sum + (s.end - s.start), 0);

  const timeToMinutes = (label) => {
    const [h, m] = label.split(':').map(Number);
    return h * 60 + m;
  };

  const toVirtualOffset = (mins) => {
    let offset = 0;
    for (const seg of SEGMENTS) {
      if (mins <= seg.start) return offset;
      if (mins <= seg.end) return offset + (mins - seg.start);
      offset += seg.end - seg.start;
    }
    return offset;
  };

  const colorStyles = [
    { bg: 'rgba(37, 99, 235, 0.14)', border: '#3B82F6', text: '#93C5FD' },
    { bg: 'rgba(239, 68, 68, 0.14)', border: '#EF4444', text: '#FCA5A5' },
    { bg: 'rgba(217, 119, 6, 0.14)', border: '#F59E0B', text: '#FCD34D' },
    { bg: 'rgba(16, 185, 129, 0.14)', border: '#10B981', text: '#6EE7B7' },
    { bg: 'rgba(147, 51, 234, 0.14)', border: '#A855F7', text: '#D8B4FE' }
  ];

  const formatAlertTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  const getPctStyle = (pct) => {
    if (pct < 60) return { text: 'text-rose-400', chip: 'rgba(244, 63, 94, 0.10)', border: 'rgba(244, 63, 94, 0.28)' };
    if (pct < 70) return { text: 'text-amber-400', chip: 'rgba(245, 158, 11, 0.10)', border: 'rgba(245, 158, 11, 0.28)' };
    return { text: 'text-yellow-300', chip: 'rgba(234, 179, 8, 0.10)', border: 'rgba(234, 179, 8, 0.28)' };
  };

  return (
    <div className="flex min-h-screen font-sans antialiased" style={{ color: 'var(--component-text)' }}>
      <Sidenavbar />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Topnavbar />

        <main className="p-8 max-w-7xl w-full mx-auto space-y-6 flex-1">
          {/* Welcome Header */}
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: 'var(--component-text)' }}>
              Welcome back, {studentName}
            </h2>
            <p className="text-sm mt-1 font-medium" style={{ color: 'var(--component-text-muted)' }}>
              Here is your academic overview for the week.
            </p>
          </div>

          {loading ? (
            <div className="panel flex flex-col items-center justify-center py-12 space-y-3">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-sm font-medium" style={{ color: 'var(--component-text-muted)' }}>
                Loading your dashboard data...
              </p>
            </div>
          ) : error ? (
            <div
              className="panel flex items-center justify-between gap-4"
              style={{ borderColor: 'rgba(244, 63, 94, 0.35)', background: 'rgba(244, 63, 94, 0.08)' }}
            >
              <div className="flex items-center space-x-3">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                <span className="text-sm font-medium text-rose-300">{error}</span>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="app-button app-button-danger shrink-0"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* Top 3 Summary Cards (Admin Style) */}
              <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
                {/* Card 1: Attendance */}
                <StatCard
                  title="Attendance"
                  value={`${attendanceRate}%`}
                  description={
                    hasLowAttendance
                      ? `Below 80% threshold. Action required for ${lowAttendanceModules.length} module${lowAttendanceModules.length > 1 ? 's' : ''}.`
                      : 'Good standing. Meets attendance target.'
                  }
                  icon={isAttendanceLow ? AlertTriangle : CheckCircle2}
                  variant={isAttendanceLow ? 'amber' : 'green'}
                >
                  <div>
                    <div
                      className="w-full rounded-full h-2 mt-4 overflow-hidden flex"
                      style={{ background: 'var(--component-input-bg)' }}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${isAttendanceLow ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, Math.max(0, attendanceRate))}%` }}
                      />
                    </div>

                    {hasLowAttendance && (
                      <div className="mt-4 relative z-10">
                        <button
                          type="button"
                          onClick={() => setShowLowAttendance((prev) => !prev)}
                          aria-expanded={showLowAttendance}
                          className="w-full flex items-center justify-between text-xs font-semibold rounded-lg px-3 py-2 transition-colors"
                          style={{
                            color: '#FCD34D',
                            background: 'rgba(245, 158, 11, 0.12)',
                            border: '1px solid rgba(245, 158, 11, 0.28)'
                          }}
                        >
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5" />
                            {lowAttendanceModules.length} course{lowAttendanceModules.length > 1 ? 's' : ''} below 80%
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${showLowAttendance ? 'rotate-180' : ''}`}
                          />
                        </button>

                        {showLowAttendance && (
                          <ul className="mt-2 space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {lowAttendanceModules.map((course) => {
                              const totalSessions = Number(course.total_sessions ?? 0);
                              const hasSessions = totalSessions > 0;
                              const rawPct = Number(course.attendance_pct);
                              const pct = Number.isFinite(rawPct) ? rawPct : 0;
                              const style = getPctStyle(pct);
                              return (
                                <li
                                  key={course.course_id ?? course.course_code}
                                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2"
                                  style={{
                                    background: hasSessions ? style.chip : 'var(--component-subtle-bg)',
                                    border: `1px solid ${hasSessions ? style.border : 'var(--component-border-subtle)'}`
                                  }}
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold truncate" style={{ color: 'var(--component-text)' }}>
                                      {course.course_name}
                                    </p>
                                    <p className="text-[10px] font-medium" style={{ color: 'var(--component-text-muted)' }}>
                                      {course.course_code}
                                      {hasSessions && course.attended != null && (
                                        <span> &middot; {course.attended}/{totalSessions} sessions</span>
                                      )}
                                    </p>
                                  </div>
                                  <span
                                    className={`text-xs font-black shrink-0 ${hasSessions ? style.text : ''}`}
                                    style={!hasSessions ? { color: 'var(--component-text-muted)' } : undefined}
                                  >
                                    {hasSessions ? `${pct}%` : 'No sessions yet'}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </StatCard>

                {/* Card 2: Upcoming Meetings */}
                <StatCard
                  title="Upcoming Meetings"
                  value={upcomingMeetings}
                  description={
                    upcomingMeetings === 1
                      ? '1 meeting scheduled for this week.'
                      : `${upcomingMeetings} meetings scheduled for this week.`
                  }
                  icon={Calendar}
                  variant="blue"
                >
                  <a
                    href="/student/meeting-scheduler"
                    className="text-xs font-semibold flex items-center space-x-1 mt-5 group transition-colors hover:text-blue-400"
                    style={{ color: 'var(--component-text-secondary)' }}
                  >
                    <span>View Schedule</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </StatCard>

                {/* Card 3: Medical Status */}
                <StatCard
                  title="Medical Status"
                  value={<span className="capitalize">{medicalStatusText}</span>}
                  description={
                    medicalStatusText.toLowerCase() === 'cleared'
                      ? 'All documents up to date.'
                      : 'Medical submission pending review.'
                  }
                  icon={ShieldCheck}
                  variant={medicalStatusText.toLowerCase() === 'rejected' ? 'amber' : 'green'}
                >
                  <div className="mt-5">
                    <span
                      className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-md"
                      style={{
                        background: 'rgba(16, 185, 129, 0.14)',
                        color: '#6EE7B7',
                        border: '1px solid rgba(16, 185, 129, 0.28)'
                      }}
                    >
                      {medicalStatusObj.date_to
                        ? `Valid until ${new Date(medicalStatusObj.date_to).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
                        : 'Status Active'}
                    </span>
                  </div>
                </StatCard>
              </section>

              {/* Lower Grid: Weekly Timetable & Recent Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Weekly Timetable Panel */}
                <div className="lg:col-span-2 panel">
                  <div className="panel-header">
                    <div>
                      <h3 className="panel-title">Weekly Timetable</h3>
                      <p className="panel-description">Your enrolled course schedule for the week.</p>
                    </div>
                    <span className="panel-count">{timetable.length} sessions</span>
                  </div>

                  <div className="overflow-x-auto pt-4">
                    {timetable.length === 0 ? (
                      <div className="py-12 text-center space-y-2" style={{ color: 'var(--component-text-muted)' }}>
                        <Clock className="w-8 h-8 mx-auto opacity-50" />
                        <p className="text-xs font-medium">No Timetable found for your enrolled courses.</p>
                      </div>
                    ) : (
                      <div className="min-w-[640px]">
                        {/* Header row */}
                        <div
                          className="grid"
                          style={{ gridTemplateColumns: `90px repeat(${daysOfWeek.length}, 1fr)` }}
                        >
                          <div
                            className="py-2.5 px-3 text-[10px] font-semibold uppercase tracking-wider"
                            style={{
                              color: 'var(--component-text-muted)',
                              background: 'var(--component-subtle-bg)',
                              borderBottom: '1px solid var(--component-border)'
                            }}
                          >
                            Time
                          </div>
                          {daysOfWeek.map((day) => (
                            <div
                              key={day}
                              className="py-2.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-center"
                              style={{
                                color: 'var(--component-text-muted)',
                                background: 'var(--component-subtle-bg)',
                                borderBottom: '1px solid var(--component-border)',
                                borderLeft: '1px solid var(--component-border-subtle)'
                              }}
                            >
                              {day.toUpperCase()}
                            </div>
                          ))}
                        </div>

                        {/* Body */}
                        <div
                          className="grid"
                          style={{ gridTemplateColumns: `90px repeat(${daysOfWeek.length}, 1fr)` }}
                        >
                          <div className="flex flex-col">
                            {SEGMENTS.map((seg, idx) => (
                              <div
                                key={seg.label}
                                className="h-20 flex items-center px-3 text-[11px] font-semibold whitespace-nowrap"
                                style={{
                                  color: 'var(--component-text-secondary)',
                                  background: 'var(--component-subtle-bg)',
                                  borderTop: idx > 0 ? '1px solid var(--component-divider)' : 'none'
                                }}
                              >
                                {seg.label}
                              </div>
                            ))}
                          </div>

                          {daysOfWeek.map((day) => {
                            const daySessions = timetable.filter(
                              (s) => s.day_of_week?.toLowerCase() === day.toLowerCase() && s.start_time && s.end_time
                            );

                            return (
                              <div
                                key={day}
                                className="relative"
                                style={{
                                  height: TOTAL_HEIGHT_PX,
                                  borderLeft: '1px solid var(--component-divider)'
                                }}
                              >
                                {SEGMENTS.map((seg, i) => (
                                  <div
                                    key={seg.label}
                                    className="absolute left-0 right-0"
                                    style={{
                                      top: i * ROW_HEIGHT_PX,
                                      borderTop: '1px solid var(--component-divider)'
                                    }}
                                  />
                                ))}

                                {daySessions.map((session, idx) => {
                                  const startMin = timeToMinutes(session.start_time.slice(0, 5));
                                  const endMin = Math.max(
                                    timeToMinutes(session.end_time.slice(0, 5)),
                                    startMin + 1
                                  );
                                  const vStart = toVirtualOffset(startMin);
                                  const vEnd = toVirtualOffset(endMin);
                                  const topPct = (vStart / TOTAL_VIRTUAL_MIN) * 100;
                                  const heightPct = Math.max(((vEnd - vStart) / TOTAL_VIRTUAL_MIN) * 100, 6);
                                  const styleIndex = (session.timetable_id ?? idx) % colorStyles.length;
                                  const style = colorStyles[styleIndex] || colorStyles[0];

                                  return (
                                    <div
                                      key={session.timetable_id ?? `${day}-${idx}`}
                                      className="absolute left-1 right-1 rounded-r-lg px-2 py-1 overflow-hidden transition-transform hover:-translate-y-0.5 hover:z-10"
                                      style={{
                                        top: `${topPct}%`,
                                        height: `${heightPct}%`,
                                        background: style.bg,
                                        borderLeft: `4px solid ${style.border}`
                                      }}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span
                                          className="font-extrabold text-[10px] tracking-wide uppercase truncate"
                                          style={{ color: 'var(--component-text-secondary)' }}
                                        >
                                          {session.course_code}
                                        </span>
                                        {session.lecturer_abbr && (
                                          <span
                                            className="text-[9px] font-bold px-1 py-0.5 rounded shrink-0"
                                            style={{
                                              background: 'rgba(15, 23, 42, 0.55)',
                                              color: 'var(--component-text)',
                                              border: '1px solid var(--component-border-subtle)'
                                            }}
                                          >
                                            {session.lecturer_abbr}
                                          </span>
                                        )}
                                      </div>
                                      <p className="font-bold text-xs leading-snug truncate" style={{ color: style.text }}>
                                        {session.course_name}
                                      </p>
                                      <p className="text-[10px] font-medium truncate" style={{ color: 'var(--component-text-muted)' }}>
                                        📍 {session.location || 'Lecture Hall'}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Recent Alerts Panel */}
                <div className="panel space-y-4">
                  <div className="panel-header">
                    <div className="flex items-center gap-2">
                      <BellRing className="w-4 h-4" style={{ color: 'var(--component-text-secondary)' }} />
                      <h3 className="panel-title">Recent Alerts</h3>
                    </div>
                    <span className="panel-count">{alerts.length}</span>
                  </div>

                  {alerts.length === 0 ? (
                    <div className="py-8 text-center space-y-1" style={{ color: 'var(--component-text-muted)' }}>
                      <Info className="w-6 h-6 mx-auto opacity-50" />
                      <p className="text-xs">No recent notifications</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {alerts.map((alert) => {
                        let icon = <Info className="w-3.5 h-3.5" />;
                        let badgeStyle = { background: 'rgba(59, 130, 246, 0.16)', color: '#93C5FD' };

                        if (alert.type === 'attendance_warning') {
                          icon = <AlertTriangle className="w-3.5 h-3.5" />;
                          badgeStyle = { background: 'rgba(244, 63, 94, 0.16)', color: '#FDA4AF' };
                        } else if (alert.type === 'medical_update') {
                          icon = <ShieldCheck className="w-3.5 h-3.5" />;
                          badgeStyle = { background: 'rgba(16, 185, 129, 0.16)', color: '#6EE7B7' };
                        } else if (alert.type === 'meeting_update') {
                          icon = <Calendar className="w-3.5 h-3.5" />;
                          badgeStyle = { background: 'rgba(59, 130, 246, 0.16)', color: '#93C5FD' };
                        } else if (alert.type === 'announcement') {
                          icon = <BellRing className="w-3.5 h-3.5" />;
                          badgeStyle = { background: 'rgba(168, 85, 247, 0.16)', color: '#D8B4FE' };
                        }

                        return (
                          <div
                            key={alert.notification_id}
                            className="rounded-xl p-4 flex space-x-3 transition-colors"
                            style={{
                              background: !alert.is_read ? 'var(--component-subtle-bg)' : 'transparent',
                              border: `1px solid ${!alert.is_read ? 'var(--component-border)' : 'var(--component-border-subtle)'}`
                            }}
                          >
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                              style={badgeStyle}
                            >
                              {icon}
                            </div>

                            <div className="space-y-1 w-full min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="font-bold text-xs truncate" style={{ color: 'var(--component-text)' }}>
                                  {alert.title}
                                </h4>
                                {alert.audience !== 'personal' && (
                                  <span
                                    className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0"
                                    style={{
                                      background: 'rgba(99, 102, 241, 0.16)',
                                      color: '#C7D2FE',
                                      border: '1px solid rgba(99, 102, 241, 0.30)'
                                    }}
                                  >
                                    {alert.audience === 'all' ? 'Campus' : 'Notice'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
                                {alert.message}
                              </p>
                              <span
                                className="text-[10px] block pt-1 font-medium"
                                style={{ color: 'var(--component-text-muted)' }}
                              >
                                {formatAlertTime(alert.created_at)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default StudentDashboard;