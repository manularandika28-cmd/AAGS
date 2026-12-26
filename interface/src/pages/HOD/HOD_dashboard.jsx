import React, { useEffect, useState } from 'react';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import { useAuth } from '../../context/AuthContext';
import {
  addHodCourseEnrollment,
  getHodCourseEnrollments,
  getHodDashboard,
  removeHodCourseEnrollment
} from '../../lib/api';
import * as XLSX from 'xlsx';

// Lucide icons used to label dashboard cards and table trend values.
import {
  UserCheck,
  Activity,
  BookOpen,
  TrendingUp,
  TrendingDown,
  Minus,
  Download,
  UserPlus,
  Trash2,
  X
} from 'lucide-react';

const INITIAL_MODULE_LIMIT = 5;

// Main HOD dashboard component. It shows department metrics and module attendance.
export default function HODDashboard() {
  // Read login status and token state. authLoading prevents API requests until authentication is ready.
  const { accessToken, loading: authLoading } = useAuth();

  // Dashboard API data, loading/error UI state, and a key that forces the refresh effect to run again.
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [showAllModules, setShowAllModules] = useState(false);
  const [enrollmentModule, setEnrollmentModule] = useState(null);
  const [courseEnrollment, setCourseEnrollment] = useState(null);
  const [enrollmentLoading, setEnrollmentLoading] = useState(false);
  const [enrollmentBusyStudentId, setEnrollmentBusyStudentId] = useState(null);
  const [enrollmentError, setEnrollmentError] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  useEffect(() => {
    // Wait while authentication is still being checked.
    if (authLoading) return undefined;

    // Block the dashboard and show a signed-in requirement when no token exists.
    if (!accessToken) {
      setError('You must be signed in to view the HOD dashboard.');
      setLoading(false);
      return undefined;
    }

    let isCurrent = true;
    // Fetch department dashboard data; isCurrent prevents updates after this component is removed.
    const fetchDashboard = async () => {
      try {
        setError('');
        const data = await getHodDashboard();
        if (isCurrent) setDashboard(data);
      } catch (err) {
        console.error('HOD dashboard error:', err);
        if (isCurrent) setError(err.message || 'Failed to load HOD dashboard');
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    fetchDashboard();
    // Auto-refresh every 15 seconds so key department numbers stay live.
    const liveRefresh = window.setInterval(fetchDashboard, 15000);
    // Also refresh when the browser tab becomes visible again.
    const refreshOnVisible = () => {
      if (document.visibilityState === 'visible') fetchDashboard();
    };
    document.addEventListener('visibilitychange', refreshOnVisible);
    return () => {
      isCurrent = false;
      window.clearInterval(liveRefresh);
      document.removeEventListener('visibilitychange', refreshOnVisible);
    };
  }, [accessToken, authLoading, refreshKey]);

  useEffect(() => {
    if (!enrollmentModule) return undefined;

    let isCurrent = true;
    setEnrollmentLoading(true);
    setEnrollmentError('');
    getHodCourseEnrollments(enrollmentModule.courseId)
      .then((data) => {
        if (isCurrent) setCourseEnrollment(data);
      })
      .catch((requestError) => {
        if (isCurrent) setEnrollmentError(requestError.message || 'Could not load course enrollments');
      })
      .finally(() => {
        if (isCurrent) setEnrollmentLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [enrollmentModule]);

  const openEnrollmentManager = (module) => {
    setEnrollmentModule(module);
    setCourseEnrollment(null);
    setEnrollmentLoading(true);
    setSelectedStudentId('');
    setEnrollmentError('');
  };

  const closeEnrollmentManager = () => {
    if (enrollmentBusyStudentId !== null) return;
    setEnrollmentModule(null);
    setCourseEnrollment(null);
    setEnrollmentLoading(false);
    setEnrollmentError('');
  };

  const handleEnrollmentChange = async (studentId, shouldEnroll) => {
    if (!enrollmentModule) return;

    try {
      setEnrollmentBusyStudentId(studentId);
      setEnrollmentError('');
      if (shouldEnroll) {
        await addHodCourseEnrollment(enrollmentModule.courseId, studentId);
      } else {
        await removeHodCourseEnrollment(enrollmentModule.courseId, studentId);
      }

      const data = await getHodCourseEnrollments(enrollmentModule.courseId);
      setCourseEnrollment(data);
      setSelectedStudentId('');
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setEnrollmentError(requestError.message || 'Could not update course enrollment');
    } finally {
      setEnrollmentBusyStudentId(null);
    }
  };

  // Export the current dashboard metrics and module table to an Excel workbook.
  const exportDashboard = () => {
    const rows = [
      ['Department', dashboard?.department?.name || 'Department'],
      ['Attendance Average', `${dashboard?.metrics?.attendanceAverage ?? 0}%`],
      ['Active Sessions Today', dashboard?.metrics?.activeSessionsToday ?? 0],
      ['Department Modules', dashboard?.modules?.length ?? 0],
      [],
      ['Module Code', 'Lecturer', 'Students', 'Average Attendance'],
      ...(dashboard?.modules || []).map((module) => [
        module.code,
        module.lecturer,
        module.students,
        `${module.avgAttendance}%`
      ])
    ];
    // Set sheet column widths for a readable report.
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 24 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'HOD Department Report');
    XLSX.writeFile(workbook, 'hod-department-report.xlsx');
  };

  // Loading state
  if (loading) {
    return (
      // Full-height dashboard layout: sidebar, top navbar, and scrollable main content.
      <div className="hod-workspace-page hod-dashboard-page flex h-screen overflow-hidden text-slate-800 font-sans antialiased">
        <Sidenavbar />

        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <Topnavbar />

          <main className="p-8 flex-1 flex items-center justify-center">
            <p className="text-sm font-semibold text-slate-500">
              Loading dashboard...
            </p>
          </main>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="hod-workspace-page hod-dashboard-page flex h-screen overflow-hidden text-slate-800 font-sans antialiased">
        <Sidenavbar />

        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <Topnavbar />

          <main className="p-8 flex-1 flex items-center justify-center">
            <div className="bg-white border border-rose-200 rounded-xl p-6 text-center">
              <p className="text-sm font-bold text-rose-600">
                Failed to load dashboard
              </p>

              <p className="text-xs text-slate-500 mt-2">
                {error}
              </p>
              <button
                type="button"
                onClick={() => setRefreshKey((key) => key + 1)}
                className="mt-4 px-4 py-2 rounded-lg bg-[#051E3D] text-white text-xs font-semibold hover:bg-slate-800"
              >
                Try Again
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const metrics = dashboard?.metrics || {};
  const modules = dashboard?.modules || [];
  const visibleModules = showAllModules
    ? modules
    : modules.slice(0, INITIAL_MODULE_LIMIT);
  const attendanceAverage = Number.isFinite(Number(metrics.attendanceAverage))
    ? Number(metrics.attendanceAverage).toFixed(1).replace(/\.0$/, '')
    : '0';

  return (
    <div className="hod-workspace-page hod-dashboard-page flex h-screen overflow-hidden text-slate-800 font-sans antialiased">

      {/* Sidebar */}
      <Sidenavbar />

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">

        {/* Top Header */}
        <Topnavbar />

        {/* Dashboard Body */}
        <main className="flex-1 space-y-6 p-4 sm:p-6 lg:p-8">

          {/* Page heading and Excel export button. Edit these white/small-text styles to change the header. */}
          {/* Header Bar */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

            <div>
              <h1 className="text-3xl font-extrabold text-white">Department Overview</h1>
              <p className="text-sm text-white mt-1">{dashboard?.department?.name || 'Department information unavailable'}</p>
            </div>

            <button
              type="button"
              onClick={exportDashboard}
              className="flex items-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export Report
            </button>

          </div>


          {/* Metric Cards Row */}
          {/* Four responsive metric cards: 1 column on mobile, 2 on tablet, 4 on wide screens. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:gap-5">

            {/* Dept Attendance Avg */}
            {/* Attendance card: white card, slate border, rounded corners, indigo icon, and live badge. */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">

              <div className="flex items-start justify-between">

                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  <UserCheck className="w-5 h-5" />
                </div>

                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" />
                  Live
                </span>

              </div>

              <div className="mt-4">

                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Dept Attendance Avg
                </span>

                <span className="text-3xl font-black text-slate-900 mt-1 block">
                  {attendanceAverage}%
                </span>

              </div>

            </div>


            {/* Active Sessions Today */}
            {/* Active-session count card: blue icon and large slate number. */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">

              <div className="flex items-start justify-between">

                <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                  <Activity className="w-5 h-5" />
                </div>

              </div>

              <div className="mt-4">

                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Active Sessions Today
                </span>

                <span className="text-3xl font-black text-slate-900 mt-1 block">
                  {metrics.activeSessionsToday ?? 0}
                </span>

              </div>

            </div>


            {/* Department modules card uses the number of modules returned by the dashboard API. */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">

              <div className="flex items-start justify-between">

                <div className="p-2.5 bg-rose-50 text-rose-500 rounded-xl">
                  <BookOpen className="w-5 h-5" />
                </div>

              </div>

              <div className="mt-4">

                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Department Modules
                </span>

                <span className="text-3xl font-black text-slate-900 mt-1 block">
                  {modules.length}
                </span>

              </div>

            </div>

          </div>


          {/* Department attendance table fills the available page width. */}
          <div className="grid grid-cols-1 items-start gap-6">

            {/* Attendance Overview */}
            {/* Table card: change white background, rounded border, shadow, and overflow behavior in these classes. */}
            <section aria-labelledby="attendance-overview-heading" className="attendance-overview-section min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">

              <div className="p-5 border-b border-slate-100 flex items-center justify-between">

                <h3 id="attendance-overview-heading" className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-600" />
                  Attendance Overview by Module
                </h3>

              </div>


              <div className="overflow-x-auto p-4">

                {/* The table horizontally scrolls on small screens and keeps a 620px minimum width. */}
                <table className="w-full min-w-[760px] text-left text-xs">

                  <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">

                    <tr>

                      <th className="pb-3 font-semibold">
                        Module Code
                      </th>

                      <th className="pb-3 font-semibold">
                        Lecturer
                      </th>

                      <th className="pb-3 font-semibold">
                        Total Students
                      </th>

                      <th className="pb-3 font-semibold">
                        Avg Attendance
                      </th>

                      <th className="pb-3 font-semibold text-right">
                        Trend
                      </th>
                      <th className="pb-3 font-semibold text-right">
                        Enrollment
                      </th>

                    </tr>

                  </thead>


                  <tbody className="divide-y divide-slate-100">

                    {modules.length === 0 ? (

                      <tr>
                        <td
                          colSpan="6"
                          className="py-8 text-center text-slate-400"
                        >
                          No module data available
                        </td>
                      </tr>

                    ) : (

                      visibleModules.map((module, index) => (

                        <tr
                          key={module.courseId || module.code || index}
                          className="hover:bg-slate-50/50"
                        >

                          {/* Module Code */}
                          <td className="py-4 font-bold text-slate-900">
                            {module.code}
                          </td>


                          {/* Lecturer */}
                          <td className="py-4">

                            <div className="flex items-center gap-2.5">

                              <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-600">
                                {module.lecturer
                                  ? module.lecturer.charAt(0).toUpperCase()
                                  : 'L'}
                              </div>

                              <span className="font-semibold text-slate-700">
                                {module.lecturer}
                              </span>

                            </div>

                          </td>


                          {/* Total Students */}
                          <td className="py-4 font-medium text-slate-600">
                            {module.students}
                          </td>


                          {/* Average Attendance */}
                          {/* Attendance bar: 80%+ is emerald, 70-79% is amber, and below 70% is rose. */}
                          <td className="py-4">

                            <div className="flex items-center gap-3">

                              <span className="font-bold text-slate-800 w-8">
                                {module.avgAttendance}%
                              </span>

                              <div className="w-24 bg-slate-100 rounded-full h-2 overflow-hidden">

                                <div
                                  className={`h-full rounded-full ${
                                    module.avgAttendance >= 80
                                      ? 'bg-emerald-500'
                                      : module.avgAttendance >= 70
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  }`}
                                  style={{
                                    width: `${module.avgAttendance}%`
                                  }}
                                />

                              </div>

                            </div>

                          </td>


                          {/* Trend */}
                          {/* Trend icons use emerald for up, amber for stable, and rose for down. */}
                          <td className="py-4 text-right">

                            {module.status === 'up' && (
                              <TrendingUp className="w-4 h-4 text-emerald-500 inline-block" />
                            )}

                            {module.status === 'stable' && (
                              <Minus className="w-4 h-4 text-amber-500 inline-block" />
                            )}

                            {module.status === 'down' && (
                              <TrendingDown className="w-4 h-4 text-rose-500 inline-block" />
                            )}

                          </td>

                          <td className="py-4 text-right">
                            <button
                              type="button"
                              onClick={() => openEnrollmentManager(module)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Manage students
                            </button>
                          </td>

                        </tr>

                      ))

                    )}

                  </tbody>

                </table>

              </div>

              {modules.length > INITIAL_MODULE_LIMIT && (
                <div className="border-t border-slate-100 px-4 py-3 text-center">
                  <button
                    type="button"
                    aria-expanded={showAllModules}
                    onClick={() => setShowAllModules((isExpanded) => !isExpanded)}
                    className="text-xs font-semibold text-indigo-700 transition-colors hover:text-indigo-900"
                  >
                    {showAllModules
                      ? 'See less'
                      : `See more (${modules.length - INITIAL_MODULE_LIMIT} more)`}
                  </button>
                </div>
              )}

            </section>

          </div>

          {enrollmentModule && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="course-enrollment-heading"
                className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-2xl sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 id="course-enrollment-heading" className="text-lg font-bold text-slate-900">
                      Manage students: {enrollmentModule.code}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Enroll active students in this course, or remove current enrollments.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close enrollment manager"
                    onClick={closeEnrollmentManager}
                    disabled={enrollmentBusyStudentId !== null}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {enrollmentError && (
                  <p role="alert" className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {enrollmentError}
                  </p>
                )}

                <div className="mt-5">
                  <label htmlFor="available-student" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Add an active student
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      id="available-student"
                      value={selectedStudentId}
                      onChange={(event) => setSelectedStudentId(event.target.value)}
                      disabled={enrollmentLoading || !courseEnrollment?.availableStudents?.length || enrollmentBusyStudentId !== null}
                      className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-50"
                    >
                      <option value="">Select a student</option>
                      {(courseEnrollment?.availableStudents || []).map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name} (ID: {student.id}){student.department ? ` - ${student.department}` : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleEnrollmentChange(selectedStudentId, true)}
                      disabled={!selectedStudentId || enrollmentBusyStudentId !== null || enrollmentLoading}
                      className="rounded-md bg-[#051E3D] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {enrollmentBusyStudentId === selectedStudentId && selectedStudentId
                        ? 'Adding...'
                        : 'Add student'}
                    </button>
                  </div>
                </div>

                <div className="mt-6">
                  <h3 className="text-sm font-bold text-slate-800">
                    Enrolled students ({courseEnrollment?.enrolledStudents?.length ?? 0})
                  </h3>
                  {enrollmentLoading ? (
                    <p className="py-6 text-center text-xs text-slate-500">Loading enrollments...</p>
                  ) : enrollmentError ? null : courseEnrollment?.enrolledStudents?.length ? (
                    <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                      {courseEnrollment.enrolledStudents.map((student) => (
                        <li key={student.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <span className="min-w-0 truncate text-xs font-medium text-slate-700">
                            {student.name} <span className="font-mono text-slate-400">(ID: {student.id})</span>
                            {student.department && <span className="ml-1 text-slate-500">- {student.department}</span>}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleEnrollmentChange(student.id, false)}
                            disabled={enrollmentBusyStudentId !== null}
                            aria-label={`Remove ${student.name} from ${enrollmentModule.code}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            {enrollmentBusyStudentId === student.id ? 'Removing...' : 'Remove'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                      No students are enrolled in this module yet.
                    </p>
                  )}
                  {!enrollmentLoading && courseEnrollment?.availableStudents?.length === 0 && (
                    <p className="mt-2 text-[11px] text-slate-500">
                      {courseEnrollment?.enrolledStudents?.length
                        ? 'All active students are already enrolled.'
                        : 'No active student accounts are available to enroll.'}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={closeEnrollmentManager}
                    disabled={enrollmentBusyStudentId !== null}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Close
                  </button>
                </div>
              </section>
            </div>
          )}

        </main>

      </div>

    </div>
  );
}
