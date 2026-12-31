import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom';

import backgroundVideo from './Assets/BackgroundVideo.mp4';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import SettingsPage from './pages/settings';

import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// =========================================
// AUTH
// =========================================


// =========================================
// HOD
// =========================================
import HODDashboard from './pages/HOD/HOD_dashboard';
import MeetingRequests from './pages/HOD/Meeting_requests';
import MedicalReview from './pages/HOD/Medical_review';

// Lecturer
import LecturerDashboard from './pages/Lecturer/LecturerDashboard';
import AttendanceManager from './pages/Lecturer/AttendanceManager';
import MeetingManagement from './pages/Lecturer/MeetingManagement';

// Student
// =========================================
import StudentDashboard from './pages/Student/StudentDashboard';
import MeetingScheduler from './pages/Student/MeetingScheduler';
import MedicalHub from './pages/Student/MedicalHub';
import AcademicRecords from './pages/Student/AcademicRecords';

// =========================================
// Administrator
// =========================================
import AdminDashboard from './pages/Administrator/AdminDashboard';
import UserManagement from './pages/Administrator/UserManagement';
import PendingApprovals from './pages/Administrator/PendingApprovals';
import AuditTrail from './pages/Administrator/AuditTrail';
import SystemConfiguration from './pages/Administrator/SysConfig';
import RolesAndPermissions from './pages/Administrator/RoleSettings';

// Dean
// =========================================
import DeanDashboard from './pages/Dean/DeanDashboard';
import DeanMeetingRequests from './pages/Dean/MeetingRequests';

const API_BASE = 'http://localhost:3000/api';

const ThemePreferenceLoader = () => {
  const { accessToken } = useAuth();

  useEffect(() => {
    const savedTheme = localStorage.getItem('aags_theme');
    if (['dark', 'light', 'system'].includes(savedTheme)) {
      document.documentElement.dataset.theme = savedTheme;
    }

    if (!accessToken) return undefined;

    let isCurrent = true;
    const loadThemePreference = async () => {
      try {
        const response = await fetch(`${API_BASE}/settings/profile`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to load theme preference');
        }

        const theme = data.preferences?.theme;
        if (isCurrent && ['dark', 'light', 'system'].includes(theme)) {
          document.documentElement.dataset.theme = theme;
          localStorage.setItem('aags_theme', theme);
        }
      } catch (error) {
        console.error('Theme preference load error:', error);
      }
    };

    loadThemePreference();
    return () => { isCurrent = false; };
  }, [accessToken]);

  return null;
};

// =========================================
// Login
// =========================================


function App() {
  return (
    <AuthProvider>

      <BrowserRouter>
        <ThemePreferenceLoader />

        {/* =========================================
            GLOBAL BACKGROUND VIDEO
        ========================================= */}
        <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">

          <video
  autoPlay
  loop
  muted
  playsInline
  className="app-background-video w-full h-full object-cover blur-md"
>
  <source
    src={backgroundVideo}
    type="video/mp4"
  />
</video>

          {/* Video Overlay */}
          <div className="app-background-overlay absolute inset-0 bg-black/40" />

        </div>


        {/* =========================================
            APPLICATION CONTENT
        ========================================= */}
        <div className="relative z-10 min-h-screen">

          <Routes>

            {/* =========================================
                ROOT
                / → /Login
            ========================================= */}
            <Route
              path="/"
              element={
                <Navigate
                  to="/Login"
                  replace
                />
              }
            />
          <Route path="/Register" element={<Register />} />

            {/* =========================================
                LOGIN
                NOT PROTECTED
            ========================================= */}
            <Route
              path="/Login"
              element={<Login />}
            />

            {/* =========================================
                fogot pw/reset pw
            ========================================= */}
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />


            {/* =========================================
                HOD ROUTES
            ========================================= */}

            <Route
              path="/hod/dashboard"
              element={
                <ProtectedRoute allowedRoles={['HOD']}>
                  <HODDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/hod/meetings"
              element={
                <ProtectedRoute allowedRoles={['HOD']}>
                  <MeetingRequests />
                </ProtectedRoute>
              }
            />

            <Route
              path="/hod/medical"
              element={
                <ProtectedRoute allowedRoles={['HOD']}>
                  <MedicalReview />
                </ProtectedRoute>
              }
            />


            {/* =========================================
                STUDENT ROUTES
            ========================================= */}

            <Route
              path="/Student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/Student/meetings"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <MeetingScheduler />
                </ProtectedRoute>
              }
            />

            <Route
              path="/Student/medical"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <MedicalHub />
                </ProtectedRoute>
              }
            />

            <Route
              path="/Student/academic-records"
              element={
                <ProtectedRoute allowedRoles={['Student']}>
                  <AcademicRecords />
                </ProtectedRoute>
              }
            />


            {/* =========================================
                ADMIN ROUTES
            ========================================= */}

            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            <Route
            path="/admin/pending-approvals"
            element={
              <ProtectedRoute allowedRoles={['Admin']}>
                <PendingApprovals />
              </ProtectedRoute>
            }
          />

            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AuditTrail />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/system-configuration"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <SystemConfiguration />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/Roles-And-Permissions"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <RolesAndPermissions />
                </ProtectedRoute>
              }
            />


           

             {/* =========================================
                DEAN ROUTES
            ========================================= */}

            <Route
              path="/dean/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Dean']}>
                  <DeanDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dean/meetings"
              element={
                <ProtectedRoute allowedRoles={['Dean']}>
                  <DeanMeetingRequests />
                </ProtectedRoute>
              }
            />



            {/* =========================================
                LECTURER
            ========================================= */}

            <Route
              path="/lecturer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Lecturer']}>
                  <LecturerDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/lecturer/attendance"
              element={
                <ProtectedRoute allowedRoles={['Lecturer']}>
                  <AttendanceManager />
                </ProtectedRoute>
              }
            />

            <Route
              path="/lecturer/meetings"
              element={
                <ProtectedRoute allowedRoles={['Lecturer']}>
                  <MeetingManagement />
                </ProtectedRoute>
              }
            />

            {/* =========================================
    SETTINGS
========================================= */}

<Route
  path="/settings"
  element={
    <ProtectedRoute
      allowedRoles={[
        'Student',
        'Lecturer',
        'HOD',
        'Dean',
        'Admin'
      ]}
    >
      <SettingsPage />
    </ProtectedRoute>
  }
/>


            {/* =========================================
                UNKNOWN ROUTES
                → LOGIN
            ========================================= */}
            <Route
              path="*"
              element={
                <Navigate
                  to="/Login"
                  replace
                />
              }
            />

          </Routes>

        </div>

      </BrowserRouter>

    </AuthProvider>
  );
}

export default App;