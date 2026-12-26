import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const API = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

const getStoredToken = () => {
  try {
    const sessionStr = sessionStorage.getItem('authSession') || localStorage.getItem('authSession');
    if (sessionStr) {
      const parsed = JSON.parse(sessionStr);
      if (parsed?.accessToken) return parsed.accessToken;
      if (parsed?.token) return parsed.token;
    }
  } catch (e) {
    console.warn('Error reading authSession token:', e);
  }

  return (
    sessionStorage.getItem('accessToken') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('aags_token') ||
    null
  );
};

API.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export async function api(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...(options.headers || {})
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const separator = path.includes('?') ? '&' : '?';
  const requestPath = path.startsWith('/hod/dashboard')
    ? `${path}${separator}_=${Date.now()}`
    : path;
  const res = await fetch(API_BASE_URL + requestPath, {
    ...options,
    headers,
    cache: 'no-store'
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

// ============================================================
// HOD API
// ============================================================

export const getHodDashboard = () =>
    api('/hod/dashboard');

export const getHodCourseEnrollments = (courseId) =>
  api(`/hod/courses/${courseId}/enrollments`);

export const addHodCourseEnrollment = (courseId, studentId) =>
  api(`/hod/courses/${courseId}/enrollments`, {
    method: 'POST',
    body: JSON.stringify({ studentId })
  });

export const removeHodCourseEnrollment = (courseId, studentId) =>
  api(`/hod/courses/${courseId}/enrollments/${studentId}`, {
    method: 'DELETE'
  });

export const getHodMedicalReviews = () =>
    api('/hod/medicals');

export const updateHodMedicalReview = (submissionId, action) =>
    API.patch(`/hod/medicals/${submissionId}/${action}`);

export const getHodMeetings = (status = 'all') =>
    api(`/hod/meetings?status=${encodeURIComponent(status)}`);

export const createHodMeeting = (meeting) =>
  api('/hod/meetings', {
    method: 'POST',
    body: JSON.stringify(meeting)
  });

export const updateHodMeeting = (requestId, status) =>
    api(`/hod/meetings/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
    });

export default API;