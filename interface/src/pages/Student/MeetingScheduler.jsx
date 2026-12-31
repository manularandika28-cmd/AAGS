import React, { useState, useEffect } from 'react';
import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import API from '../../lib/api';
import {
  Calendar,
  Clock,
  User,
  Plus,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Send,
  Loader2,
  MapPin,
  X
} from 'lucide-react';

const MeetingScheduler = () => {
  const [meetings, setMeetings] = useState([]);
  const [lecturers, setLecturers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    lecturer_id: '',
    preferred_date: '',
    preferred_time: '',
    purpose: ''
  });
  const [formError, setFormError] = useState('');

  const fetchMeetingData = async () => {
    try {
      setLoading(true);
      const [meetingsRes, lecturersRes] = await Promise.all([
        API.get('/student/meetings'),
        API.get('/student/meetings/lecturers')
      ]);
      setMeetings(meetingsRes.data);
      setLecturers(lecturersRes.data);
      setLoading(false);
    } catch (err) {
      console.error('Error loading scheduler data:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeetingData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.lecturer_id || !formData.preferred_date || !formData.preferred_time || !formData.purpose) {
      setFormError('Please fill in all fields.');
      return;
    }

    try {
      setSubmitting(true);
      await API.post('/student/meetings', formData);
      setSubmitting(false);
      setShowModal(false);
      setFormData({ lecturer_id: '', preferred_date: '', preferred_time: '', purpose: '' });
      fetchMeetingData();
    } catch (err) {
      setSubmitting(false);
      setFormError(err.response?.data?.error || 'Failed to submit request.');
    }
  };

  const handleCancel = async (requestId) => {
    if (!window.confirm('Are you sure you want to cancel this meeting request?')) return;
    try {
      await API.patch(`/student/meetings/${requestId}/cancel`);
      fetchMeetingData();
    } catch (err) {
      alert('Failed to cancel meeting.');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'confirmed':
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase"
            style={{
              color: '#6EE7B7',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.30)'
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
          </span>
        );
      case 'pending':
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase"
            style={{
              color: '#FCD34D',
              background: 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.30)'
            }}
          >
            <Clock className="w-3.5 h-3.5" /> Pending
          </span>
        );
      case 'rejected':
      case 'cancelled':
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase"
            style={{
              color: '#FDA4AF',
              background: 'rgba(244, 63, 94, 0.14)',
              border: '1px solid rgba(244, 63, 94, 0.30)'
            }}
          >
            <XCircle className="w-3.5 h-3.5" /> {status}
          </span>
        );
      default:
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase"
            style={{
              color: 'var(--component-text-secondary)',
              background: 'var(--component-subtle-bg)',
              border: '1px solid var(--component-border-subtle)'
            }}
          >
            {status}
          </span>
        );
    }
  };

  const inputStyle = {
    background: 'var(--component-input-bg)',
    border: '1px solid var(--component-input-border)',
    color: 'var(--component-text)'
  };

  return (
    <div className="flex min-h-screen font-sans antialiased" style={{ color: 'var(--component-text)' }}>
      <Sidenavbar />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Topnavbar />

        <main className="p-8 max-w-7xl w-full mx-auto space-y-6 flex-1">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: 'var(--component-text)' }}>
                Meeting Scheduler
              </h2>
              <p className="text-sm mt-1 font-medium" style={{ color: 'var(--component-text-muted)' }}>
                Request, track, and manage academic advising sessions with lecturers.
              </p>
            </div>

            <button
              onClick={() => setShowModal(true)}
              className="app-button app-button-primary"
            >
              <Plus className="w-4 h-4" /> Request Meeting
            </button>
          </div>

          {/* Body Content */}
          {loading ? (
            <div className="panel p-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-sm font-medium" style={{ color: 'var(--component-text-muted)' }}>
                Loading your scheduled meetings...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {meetings.length === 0 ? (
                <div className="panel p-12 text-center space-y-2" style={{ color: 'var(--component-text-muted)' }}>
                  <Calendar className="w-10 h-10 mx-auto opacity-50" />
                  <h4 className="font-bold text-sm" style={{ color: 'var(--component-text)' }}>
                    No Meetings Found
                  </h4>
                  <p className="text-xs max-w-md mx-auto">
                    You have not scheduled any appointments yet. Click "Request Meeting" above to book time with a lecturer.
                  </p>
                </div>
              ) : (
                meetings.map((m) => (
                  <div key={m.request_id} className="panel p-5 space-y-3">
                    <div
                      className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3"
                      style={{ borderBottom: '1px solid var(--component-divider)' }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm"
                          style={{
                            background: 'var(--component-subtle-bg)',
                            border: '1px solid var(--component-border-subtle)',
                            color: 'var(--component-text-secondary)'
                          }}
                        >
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm" style={{ color: 'var(--component-text)' }}>
                            {m.lecturer_name}
                          </h4>
                          <p className="text-[11px]" style={{ color: 'var(--component-text-muted)' }}>
                            {m.department_name} &bull; {m.lecturer_email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {getStatusBadge(m.status)}
                        {m.status === 'pending' && (
                          <button
                            onClick={() => handleCancel(m.request_id)}
                            className="text-xs font-semibold text-rose-400 hover:text-rose-300"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div>
                        <span
                          className="text-[10px] uppercase font-bold block mb-0.5"
                          style={{ color: 'var(--component-text-muted)' }}
                        >
                          {m.status === 'confirmed' ? 'Confirmed Schedule' : 'Requested Schedule'}
                        </span>
                        <div
                          className="font-semibold flex items-center gap-1.5"
                          style={{ color: 'var(--component-text-secondary)' }}
                        >
                          <Calendar className="w-3.5 h-3.5 opacity-70" />
                          {m.confirmed_date || m.preferred_date}
                          <Clock className="w-3.5 h-3.5 opacity-70 ml-2" />
                          {m.confirmed_time || m.preferred_time}
                        </div>
                      </div>

                      <div>
                        <span
                          className="text-[10px] uppercase font-bold block mb-0.5"
                          style={{ color: 'var(--component-text-muted)' }}
                        >
                          Location
                        </span>
                        <div
                          className="font-medium flex items-center gap-1.5"
                          style={{ color: 'var(--component-text-secondary)' }}
                        >
                          <MapPin className="w-3.5 h-3.5 opacity-70" />
                          {m.location || (m.status === 'confirmed' ? 'To be updated' : 'Pending Confirmation')}
                        </div>
                      </div>

                      <div>
                        <span
                          className="text-[10px] uppercase font-bold block mb-0.5"
                          style={{ color: 'var(--component-text-muted)' }}
                        >
                          Purpose
                        </span>
                        <p className="font-medium line-clamp-2" style={{ color: 'var(--component-text-secondary)' }}>
                          {m.purpose}
                        </p>
                      </div>
                    </div>

                    {m.response && (
                      <div
                        className="rounded-xl p-3 text-xs"
                        style={{
                          background: 'var(--component-subtle-bg)',
                          border: '1px solid var(--component-border-subtle)'
                        }}
                      >
                        <span className="font-bold block mb-0.5" style={{ color: 'var(--component-text)' }}>
                          Lecturer Response:
                        </span>
                        <p style={{ color: 'var(--component-text-secondary)' }}>{m.response}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {/* Booking Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="panel max-w-lg w-full p-6 shadow-xl space-y-4 relative">
            <div
              className="flex items-center justify-between pb-3"
              style={{ borderBottom: '1px solid var(--component-divider)' }}
            >
              <h3 className="panel-title">Request Advisor Meeting</h3>
              <button
                onClick={() => setShowModal(false)}
                className="transition-colors hover:opacity-80"
                style={{ color: 'var(--component-text-muted)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div
                className="p-3 rounded-xl text-xs font-medium flex items-center gap-2"
                style={{
                  background: 'rgba(244, 63, 94, 0.12)',
                  border: '1px solid rgba(244, 63, 94, 0.30)',
                  color: '#FDA4AF'
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold block mb-1" style={{ color: 'var(--component-text-secondary)' }}>
                  Select Lecturer
                </label>
                <select
                  value={formData.lecturer_id}
                  onChange={(e) => setFormData({ ...formData, lecturer_id: e.target.value })}
                  className="w-full rounded-xl p-2.5 text-xs focus:outline-hidden"
                  style={inputStyle}
                >
                  <option value="" style={{ background: '#0f172a' }}>-- Choose a Lecturer --</option>
                  {lecturers.map((l) => (
                    <option key={l.lecturer_id} value={l.lecturer_id} style={{ background: '#0f172a' }}>
                      {l.name} ({l.dep_name || 'Faculty'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1" style={{ color: 'var(--component-text-secondary)' }}>
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={formData.preferred_date}
                    onChange={(e) => setFormData({ ...formData, preferred_date: e.target.value })}
                    className="w-full rounded-xl p-2.5 text-xs focus:outline-hidden"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1" style={{ color: 'var(--component-text-secondary)' }}>
                    Preferred Time
                  </label>
                  <input
                    type="time"
                    value={formData.preferred_time}
                    onChange={(e) => setFormData({ ...formData, preferred_time: e.target.value })}
                    className="w-full rounded-xl p-2.5 text-xs focus:outline-hidden"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1" style={{ color: 'var(--component-text-secondary)' }}>
                  Meeting Purpose
                </label>
                <textarea
                  rows="3"
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  placeholder="Explain why you need to meet (e.g. project evaluation, attendance discussion)..."
                  className="w-full rounded-xl p-2.5 text-xs focus:outline-hidden"
                  style={inputStyle}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="app-button app-button-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="app-button app-button-primary"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeetingScheduler;