import React, { useState, useEffect, useRef } from 'react';
import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import API from '../../lib/api';
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  Clock,
  Lock,
  XCircle,
  Loader2,
  AlertCircle,
  History,
  FileCheck
} from 'lucide-react';

const MedicalHub = () => {
  const [medicals, setMedicals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Form states
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef(null);

  const fetchMedicals = async () => {
    try {
      setLoading(true);
      const res = await API.get('/student/medicals');
      setMedicals(res.data || []);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load medical submissions:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicals();
  }, []);

  // Separate active (pending) submission from historical completed ones
  const activeSubmission = medicals.find((m) => m.status === 'pending') || medicals[0] || null;
  const pastSubmissions = medicals.slice(0, 5);

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setReason('');
    setAdditionalDetails('');
    setFile(null);
    setFormError('');
    setFormSuccess('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!startDate || !endDate) {
      setFormError('Please select both a Start Date and an End Date.');
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      setFormError('End date cannot be earlier than Start date.');
      return;
    }
    if (!reason) {
      setFormError('Please select a reason for absence.');
      return;
    }

    const formData = new FormData();
    formData.append('date_from', startDate);
    formData.append('date_to', endDate);
    formData.append(
      'description',
      reason + (additionalDetails ? ` - ${additionalDetails}` : '')
    );
    if (file) {
      formData.append('document', file);
    }

    try {
      setSubmitting(true);
      await API.post('/student/medicals', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSubmitting(false);
      setFormSuccess('Medical certificate submitted successfully.');
      handleReset();
      fetchMedicals();
    } catch (err) {
      setSubmitting(false);
      setFormError(err.response?.data?.error || 'Failed to submit medical request.');
    }
  };

  const formatSubDate = (dStr) => {
    if (!dStr) return '';
    const d = new Date(dStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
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
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: 'var(--component-text)' }}>
              Medical Submission Hub
            </h2>
            <p className="text-sm mt-1 font-medium" style={{ color: 'var(--component-text-muted)' }}>
              Submit official medical documents and monitor your departmental clearance status.
            </p>
          </div>

          {loading ? (
            <div className="panel py-16 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-sm font-medium" style={{ color: 'var(--component-text-muted)' }}>
                Loading medical portal...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* LEFT CARD: New Submission Form */}
              <div className="lg:col-span-2 panel p-8">
                <div
                  className="panel-header pb-6"
                  style={{ borderBottom: '1px solid var(--component-divider)' }}
                >
                  <div className="flex items-center space-x-2.5">
                    <FileText className="w-5 h-5" style={{ color: 'var(--component-text-secondary)' }} />
                    <h3 className="panel-title text-lg">New Submission</h3>
                  </div>
                </div>

                {formError && (
                  <div
                    className="mt-4 p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2"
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

                {formSuccess && (
                  <div
                    className="mt-4 p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2"
                    style={{
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.30)',
                      color: '#6EE7B7'
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {formSuccess}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {/* Dates Row */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        className="block text-[11px] font-extrabold uppercase tracking-wider mb-2"
                        style={{ color: 'var(--component-text-muted)' }}
                      >
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-2xl px-4 py-3 text-xs font-medium focus:outline-hidden transition-all"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label
                        className="block text-[11px] font-extrabold uppercase tracking-wider mb-2"
                        style={{ color: 'var(--component-text-muted)' }}
                      >
                        End Date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded-2xl px-4 py-3 text-xs font-medium focus:outline-hidden transition-all"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  {/* Reason Dropdown */}
                  <div>
                    <label
                      className="block text-[11px] font-extrabold uppercase tracking-wider mb-2"
                      style={{ color: 'var(--component-text-muted)' }}
                    >
                      Reason for Absence
                    </label>
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full rounded-2xl px-4 py-3 text-xs font-medium focus:outline-hidden transition-all"
                      style={inputStyle}
                    >
                      <option value="" style={{ background: '#0f172a' }}>Select reason...</option>
                      <option value="General Illness" style={{ background: '#0f172a' }}>General Illness (Fever, Viral, etc.)</option>
                      <option value="Hospitalization" style={{ background: '#0f172a' }}>Hospitalization / Inward Care</option>
                      <option value="Surgery/Procedure" style={{ background: '#0f172a' }}>Surgery / Clinical Procedure</option>
                      <option value="Contagious Infection" style={{ background: '#0f172a' }}>Contagious Infection / Quarantine</option>
                      <option value="Other Medical" style={{ background: '#0f172a' }}>Other Certified Medical Reason</option>
                    </select>
                  </div>

                  {/* Additional Details */}
                  <div>
                    <label
                      className="block text-[11px] font-extrabold uppercase tracking-wider mb-2"
                      style={{ color: 'var(--component-text-muted)' }}
                    >
                      Additional Details (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={additionalDetails}
                      onChange={(e) => setAdditionalDetails(e.target.value)}
                      placeholder="Provide any necessary context..."
                      className="w-full rounded-2xl px-4 py-3 text-xs font-medium focus:outline-hidden transition-all resize-none"
                      style={inputStyle}
                    />
                  </div>

                  {/* Drag and Drop Upload */}
                  <div>
                    <label
                      className="block text-[11px] font-extrabold uppercase tracking-wider mb-2"
                      style={{ color: 'var(--component-text-muted)' }}
                    >
                      Upload Medical Certificate
                    </label>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setFile(e.target.files[0])}
                      className="hidden"
                    />

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={handleFileDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all"
                      style={{
                        borderColor: dragOver ? '#3B82F6' : 'var(--component-border)',
                        background: dragOver ? 'rgba(59, 130, 246, 0.10)' : 'var(--component-subtle-bg)'
                      }}
                    >
                      <UploadCloud className="w-8 h-8 mb-2" style={{ color: 'var(--component-text-muted)' }} />
                      <p className="text-xs font-medium" style={{ color: 'var(--component-text-secondary)' }}>
                        <span className="font-bold" style={{ color: 'var(--component-text)' }}>
                          Drag and drop file here
                        </span>{' '}
                        or <span className="text-blue-400 underline">browse</span>
                      </p>
                      <p className="text-[10px] mt-1" style={{ color: 'var(--component-text-muted)' }}>
                        Supported formats: PDF, JPG, PNG (Max 5MB)
                      </p>

                      {file && (
                        <div
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
                          style={{
                            background: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.30)',
                            color: '#6EE7B7'
                          }}
                        >
                          <FileCheck className="w-3.5 h-3.5" />
                          <span>{file.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="app-button app-button-secondary"
                    >
                      CANCEL
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="app-button app-button-primary"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          SUBMITTING...
                        </>
                      ) : (
                        'SUBMIT MEDICAL'
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* RIGHT RAIL: Status & History */}
              <div className="space-y-6">
                {/* Bottom Right: Past Submissions */}
                <div className="panel space-y-4">
                  <div
                    className="panel-header pb-2"
                    style={{ borderBottom: '1px solid var(--component-divider)' }}
                  >
                    <div className="flex items-center space-x-2">
                      <History className="w-4 h-4" style={{ color: 'var(--component-text-secondary)' }} />
                      <h3 className="panel-title">Past Submissions</h3>
                    </div>
                    <span className="panel-count">{pastSubmissions.length}</span>
                  </div>

                  {pastSubmissions.length === 0 ? (
                    <p className="text-xs text-center py-4" style={{ color: 'var(--component-text-muted)' }}>
                      No past records found.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {pastSubmissions.map((sub, idx) => {
                        const isApproved = sub.status?.toLowerCase() === 'approved';
                        const isRejected = sub.status?.toLowerCase() === 'rejected';

                        return (
                          <div
                            key={sub.submission_id || idx}
                            className="flex items-center justify-between py-2 text-xs"
                            style={{
                              borderBottom:
                                idx < pastSubmissions.length - 1
                                  ? '1px solid var(--component-divider)'
                                  : 'none'
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              {isApproved ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : isRejected ? (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              ) : (
                                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                              )}

                              <div>
                                <p className="font-bold" style={{ color: 'var(--component-text)' }}>
                                  {formatSubDate(sub.date_from)} &ndash; {formatSubDate(sub.date_to)}
                                </p>
                                <p
                                  className="text-[11px] line-clamp-1"
                                  style={{ color: 'var(--component-text-muted)' }}
                                >
                                  {sub.description || 'General Illness'}
                                </p>
                              </div>
                            </div>

                            <span
                              className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full shrink-0"
                              style={
                                isApproved
                                  ? {
                                      color: '#6EE7B7',
                                      background: 'rgba(16, 185, 129, 0.14)',
                                      border: '1px solid rgba(16, 185, 129, 0.30)'
                                    }
                                  : isRejected
                                  ? {
                                      color: '#FDA4AF',
                                      background: 'rgba(244, 63, 94, 0.14)',
                                      border: '1px solid rgba(244, 63, 94, 0.30)'
                                    }
                                  : {
                                      color: '#FCD34D',
                                      background: 'rgba(245, 158, 11, 0.14)',
                                      border: '1px solid rgba(245, 158, 11, 0.30)'
                                    }
                              }
                            >
                              {sub.status || 'Pending'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className="pt-2 text-center"
                    style={{ borderTop: '1px solid var(--component-divider)' }}
                  >
                    <button
                      type="button"
                      className="text-[11px] font-extrabold text-blue-400 tracking-wider uppercase hover:underline"
                    >
                      View All History
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default MedicalHub;