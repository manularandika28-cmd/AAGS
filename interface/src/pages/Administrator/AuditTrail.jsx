
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import * as XLSX from 'xlsx';

import {
  Download,
  ChevronDown,
  Info,
  AlertTriangle,
  XCircle,
  ChevronRight,
  ChevronLeft,
  Check,
} from 'lucide-react';

const API_BASE = 'http://localhost:3000/api/admin';
const LOGS_PER_PAGE = 100;

/* =========================================================
   SHARED BORDER STYLING
========================================================= */

const subtleBorder = 'border-gray-300/70 dark:border-gray-600/50';
const subtleDivider = 'divide-gray-300/70 dark:divide-gray-600/50';

/* =========================================================
   CUSTOM PORTAL DROPDOWN
========================================================= */

const CustomSelect = ({ value, onChange, options }) => {
  const [open, setOpen] = useState(false);

  const triggerRef = useRef(null);
  const popupRef = useRef(null);

  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 260,
  });

  const selected = options.find(
    (option) => String(option.value) === String(value)
  );

  const updatePosition = () => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();

    const gap = 8;
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;

    const openAbove =
      spaceBelow < 180 && spaceAbove > spaceBelow;

    const availableSpace = openAbove
      ? spaceAbove
      : spaceBelow;

    const maxHeight = Math.max(
      80,
      Math.min(260, availableSpace)
    );

    setPosition({
      top: openAbove
        ? Math.max(8, rect.top - maxHeight - gap)
        : rect.bottom + gap,
      left: rect.left,
      width: rect.width,
      maxHeight,
    });
  };

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        popupRef.current?.contains(event.target)
      ) {
        return;
      }

      setOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handlePositionUpdate = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    window.addEventListener('resize', handlePositionUpdate);
    window.addEventListener('scroll', handlePositionUpdate, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);

      window.removeEventListener('resize', handlePositionUpdate);
      window.removeEventListener('scroll', handlePositionUpdate, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            updatePosition();
            setOpen(true);
          }
        }}
        className={`w-full h-10 flex items-center justify-between gap-3 bg-[var(--surface-secondary)] border ${subtleBorder} rounded-xl px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-colors`}
      >
        <span className="truncate">
          {selected?.label || 'Select an option'}
        </span>

        <ChevronDown
          size={15}
          className={`shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            role="listbox"
            className={`rounded-[16px] border ${subtleBorder} shadow-lg p-1.5 overflow-y-auto`}
            style={{
              position: 'fixed',
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
              zIndex: 999999,
              backgroundColor: 'var(--surface-primary)',
              opacity: 1,
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
            }}
          >
            {options.map((option) => {
              const isSelected =
                String(option.value) === String(value);

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-blue-500/10 text-blue-500'
                      : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span>{option.label}</span>

                  {isSelected && (
                    <Check size={14} className="shrink-0" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};

/* =========================================================
   AUDIT LOG PAGE
========================================================= */

const AuditLog = () => {
  const [auditLogs, setAuditLogs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [userRole, setUserRole] = useState('All Roles');
  const [severity, setSeverity] = useState('All Levels');
  const [actionType, setActionType] = useState('All Actions');

  const [currentPage, setCurrentPage] = useState(1);

  /* =========================================================
     FILTER OPTIONS
  ========================================================= */

  const roleOptions = [
    { value: 'All Roles', label: 'All Roles' },
    { value: 'Admin', label: 'Admin' },
    { value: 'Dean', label: 'Dean' },
    { value: 'HOD', label: 'HOD' },
    { value: 'Lecturer', label: 'Lecturer' },
    { value: 'Student', label: 'Student' },
    { value: 'System Maintainer', label: 'System Maintainer' },
  ];

  const severityOptions = [
    { value: 'All Levels', label: 'All Levels' },
    { value: 'Info', label: 'Info' },
    { value: 'Warning', label: 'Warning' },
    { value: 'Critical', label: 'Critical' },
  ];

  const actionOptions = [
    { value: 'All Actions', label: 'All Actions' },
    { value: 'User login successful', label: 'User login successful' },
    { value: 'User logout', label: 'User logout' },
    { value: 'Failed login attempt', label: 'Failed login attempt' },
    { value: 'Role updated', label: 'Role updated' },
    { value: 'User created', label: 'User created' },
    { value: 'User approved', label: 'User approved' },
    { value: 'User rejected', label: 'User rejected' },
    { value: 'User activated', label: 'User activated' },
    { value: 'User deactivated', label: 'User deactivated' },
    { value: 'User deleted', label: 'User deleted' },
    { value: 'Permissions updated', label: 'Permissions updated' },
    { value: 'Medical submission approved', label: 'Medical submission approved' },
    { value: 'Medical submission rejected', label: 'Medical submission rejected' },
    { value: 'Attendance overwritten', label: 'Attendance overwritten' },
    { value: 'Data exported', label: 'Data exported' },
    { value: 'System configuration updated', label: 'System configuration updated' },
  ];

  /* =========================================================
     FETCH AUDIT LOGS
  ========================================================= */

  const fetchAuditLogs = async (
    filters = {
      startDate,
      endDate,
      userRole,
      severity,
      actionType,
    }
  ) => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams();

      if (filters.startDate) {
        params.append('startDate', filters.startDate);
      }

      if (filters.endDate) {
        params.append('endDate', filters.endDate);
      }

      if (filters.userRole !== 'All Roles') {
        params.append('role', filters.userRole);
      }

      if (filters.severity !== 'All Levels') {
        params.append('severity', filters.severity);
      }

      if (filters.actionType !== 'All Actions') {
        params.append('action', filters.actionType);
      }

      const response = await fetch(
        `${API_BASE}/audit-logs?${params.toString()}`,
        {
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          'Failed to fetch audit logs'
        );
      }

      const logs = data.logs || data;

      if (!Array.isArray(logs)) {
        throw new Error('Invalid audit log response from server.');
      }

      const formattedLogs = logs.map((log) => {
        const logSeverity = log.severity || 'Info';

        let severityBg =
          'bg-blue-500/10 text-blue-500 border-blue-500/20';

        let icon = Info;

        let actionColor = 'text-[var(--text-primary)]';

        if (logSeverity === 'Critical') {
          severityBg =
            'bg-rose-500/10 text-rose-500 border-rose-500/20';

          icon = XCircle;
          actionColor = 'text-rose-500';
        } else if (logSeverity === 'Warning') {
          severityBg =
            'bg-amber-500/10 text-amber-500 border-amber-500/20';

          icon = AlertTriangle;
          actionColor = 'text-amber-500';
        }

        const userName =
          log.user_name || log.username || 'Unknown User';

        const userInitials = userName
          .split(' ')
          .map((name) => name[0])
          .slice(0, 2)
          .join('')
          .toUpperCase();

        return {
          ...log,
          timestamp: log.timestamp,
          severity: logSeverity,
          severityBg,
          icon,
          userInitials,
          userName,
          action: log.action || '-',
          actionColor,
          module: log.module || 'System',
          details: log.details || '-',
        };
      });

      setAuditLogs(formattedLogs);
      setCurrentPage(1);
    } catch (err) {
      console.error('Fetch audit logs error:', err);
      setError(err.message);
      setAuditLogs([]);
    } finally {
      setLoading(false);
    }
  };

  /* =========================================================
     INITIAL LOAD
  ========================================================= */

  useEffect(() => {
    fetchAuditLogs({
      startDate: '',
      endDate: '',
      userRole: 'All Roles',
      severity: 'All Levels',
      actionType: 'All Actions',
    });
  }, []);

  /* =========================================================
     APPLY FILTERS
  ========================================================= */

  const handleApplyFilters = () => {
    setCurrentPage(1);

    fetchAuditLogs({
      startDate,
      endDate,
      userRole,
      severity,
      actionType,
    });
  };

  /* =========================================================
     CLEAR FILTERS
  ========================================================= */

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    setUserRole('All Roles');
    setSeverity('All Levels');
    setActionType('All Actions');
    setCurrentPage(1);

    fetchAuditLogs({
      startDate: '',
      endDate: '',
      userRole: 'All Roles',
      severity: 'All Levels',
      actionType: 'All Actions',
    });
  };

  /* =========================================================
     EXPORT EXCEL REPORT
  ========================================================= */

  const handleExportReport = () => {
    if (auditLogs.length === 0) return;

    const auditData = auditLogs.map((log) => ({
      Timestamp: log.timestamp,
      Severity: log.severity,
      User: log.userName,
      Action: log.action,
      Module: log.module,
      Details: log.details,
      'IP Address': log.ip_address || '',
    }));

    const workbook = XLSX.utils.book_new();

    const auditSheet = XLSX.utils.json_to_sheet(auditData);

    XLSX.utils.book_append_sheet(
      workbook,
      auditSheet,
      'Audit Trail'
    );

    XLSX.writeFile(
      workbook,
      'AAGS_Audit_Trail.xlsx'
    );
  };

  /* =========================================================
     PAGINATION
  ========================================================= */

  const totalPages = Math.ceil(
    auditLogs.length / LOGS_PER_PAGE
  );

  const startIndex = (currentPage - 1) * LOGS_PER_PAGE;

  const currentLogs = auditLogs.slice(
    startIndex,
    startIndex + LOGS_PER_PAGE
  );

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className="app-layout">
      <Sidenavbar />

      <div className="app-main">
        <Topnavbar />

        <main className="page-container admin-page space-y-6">

          {/* PAGE HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
                Audit Trail
              </h1>

              <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
                Chronological record of system events and user actions.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportReport}
              disabled={auditLogs.length === 0}
              className={`inline-flex items-center justify-center gap-2 bg-[var(--surface-secondary)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] border ${subtleBorder} px-4 py-2.5 rounded-[14px] text-xs font-bold shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <Download className="w-4 h-4" />
              Export Logs
            </button>
          </div>

          {/* FILTER PANEL */}

          <section className={`bg-[var(--surface-primary)] border ${subtleBorder} rounded-[18px] p-5 shadow-sm space-y-4`}>

            <div className="grid grid-cols-1 md:grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr] gap-4 items-end">

              {/* DATE RANGE */}

              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
                  Date Range
                </label>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`min-w-0 w-full h-10 bg-[var(--surface-secondary)] border ${subtleBorder} rounded-xl px-2 text-[10px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/30`}
                  />

                  <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                    to
                  </span>

                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`min-w-0 w-full h-10 bg-[var(--surface-secondary)] border ${subtleBorder} rounded-xl px-2 text-[10px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/30`}
                  />
                </div>
              </div>

              {/* USER ROLE */}

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
                  User Role
                </label>

                <CustomSelect
                  value={userRole}
                  onChange={setUserRole}
                  options={roleOptions}
                />
              </div>

              {/* SEVERITY */}

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
                  Severity Level
                </label>

                <CustomSelect
                  value={severity}
                  onChange={setSeverity}
                  options={severityOptions}
                />
              </div>

              {/* ACTION TYPE */}

              <div>
                <label className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
                  Action Type
                </label>

                <CustomSelect
                  value={actionType}
                  onChange={setActionType}
                  options={actionOptions}
                />
              </div>

            </div>

            {/* FILTER ACTIONS */}

            <div className={`flex justify-end items-center gap-2 pt-2 border-t ${subtleBorder}`}>

              <button
                type="button"
                onClick={handleClearFilters}
                disabled={loading}
                className="px-4 py-2.5 rounded-[14px] text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
              >
                Clear
              </button>

              <button
                type="button"
                onClick={handleApplyFilters}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 bg-[#0A192F] hover:bg-[#1E3A8A] disabled:opacity-50 text-white font-bold py-2.5 px-5 rounded-[14px] text-xs transition-colors shadow-sm"
              >
                {loading ? 'Loading...' : 'Apply Filters'}
              </button>

            </div>
          </section>

         
          {/* AUDIT LOG TABLE */}

          <section className={`bg-[var(--surface-primary)] border ${subtleBorder} rounded-[18px] shadow-sm overflow-hidden`}>

            {loading ? (
              <div className="py-16 text-center text-sm text-[var(--text-secondary)]">
                Loading audit logs...
              </div>
            ) : error ? (
              <div className="py-16 px-4 text-center">
                <p className="text-sm font-semibold text-rose-500">
                  Unable to load audit logs
                </p>

                <p className="text-xs text-[var(--text-secondary)] mt-2">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={handleApplyFilters}
                  className={`mt-4 px-4 py-2 rounded-xl bg-[var(--surface-secondary)] border ${subtleBorder} text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors`}
                >
                  Try Again
                </button>
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center mx-auto mb-3">
                  <Info className="w-5 h-5 text-[var(--text-secondary)]" />
                </div>

                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No audit logs found
                </p>

                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Try changing your filters or clearing them.
                </p>
              </div>
            ) : (
             <div className="h-[600px] w-full overflow-y-scroll overflow-x-auto custom-scrollbar relative">
  <table className="w-full min-w-[1200px] text-left text-xs border-collapse">

                  {/* TABLE HEADER */}

                  <thead className="sticky top-0 z-10">
                    <tr className={`bg-[var(--surface-secondary)] text-[var(--text-secondary)] font-semibold border-b ${subtleBorder} uppercase tracking-wider text-[10px]`}>
                      <th className="py-3.5 px-4">
                        TIMESTAMP
                      </th>

                      <th className="py-3.5 px-4">
                        SEVERITY
                      </th>

                      <th className="py-3.5 px-4">
                        USER
                      </th>

                      <th className="py-3.5 px-4">
                        ACTION
                      </th>

                      <th className="py-3.5 px-4">
                        MODULE
                      </th>

                      <th className="py-3.5 px-4">
                        DETAILS
                      </th>
                    </tr>
                  </thead>

                  {/* TABLE BODY */}

                  <tbody className={`${subtleDivider} divide-y text-[var(--text-primary)]`}>
                    {currentLogs.map((log, idx) => {
                      const SeverityIcon = log.icon;

                      return (
                        <tr
                          key={log.id || `${log.timestamp}-${idx}`}
                          className="hover:bg-[var(--surface-hover)] transition-colors"
                        >

                          {/* TIMESTAMP */}

                          <td className="py-3.5 px-4 font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString(
                              'en-GB',
                              {
                                timeZone: 'Asia/Colombo',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: false,
                              }
                            ).replace(',', '')}
                          </td>

                          {/* SEVERITY */}

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold border ${log.severityBg}`}
                            >
                              <SeverityIcon className="w-3 h-3" />
                              {log.severity}
                            </span>
                          </td>

                          {/* USER */}

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-[#0A192F] text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                                {log.userInitials}
                              </div>

                              <span className="font-bold text-[var(--text-primary)] whitespace-nowrap">
                                {log.userName}
                              </span>
                            </div>
                          </td>

                          {/* ACTION */}

                          <td className={`py-3.5 px-4 font-bold ${log.actionColor}`}>
                            {log.action}
                          </td>

                          {/* MODULE */}

                          <td className="py-3.5 px-4 font-medium text-[var(--text-secondary)]">
                            {log.module}
                          </td>

                          {/* DETAILS */}

                          <td className="py-3.5 px-4 text-[var(--text-secondary)] max-w-xs">
                            <span className="block truncate">
                              {log.details}
                            </span>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* PAGINATION */}

            <div className={`flex flex-wrap items-center justify-between gap-3 p-4 border-t ${subtleBorder} text-xs text-[var(--text-secondary)]`}>

              <span>
                Showing{' '}
                {auditLogs.length === 0 ? 0 : startIndex + 1}
                {' '}to{' '}
                {Math.min(
                  startIndex + LOGS_PER_PAGE,
                  auditLogs.length
                )}
                {' '}of{' '}
                {auditLogs.length} entries
              </span>

              <div className="flex items-center gap-1">

                {/* PREVIOUS */}

                <button
                  type="button"
                  disabled={currentPage === 1 || totalPages === 0}
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  className={`p-1.5 rounded-lg border ${subtleBorder} text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors`}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {/* PAGE NUMBERS */}

                {Array.from(
                  { length: totalPages },
                  (_, index) => {
                    const page = index + 1;

                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`w-8 h-8 rounded-lg font-medium flex items-center justify-center transition-colors ${
                          currentPage === page
                            ? 'bg-[#0A192F] text-white font-bold'
                            : 'hover:bg-[var(--surface-hover)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  }
                )}

                {/* NEXT */}

                <button
                  type="button"
                  disabled={
                    currentPage === totalPages || totalPages === 0
                  }
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.min(totalPages, page + 1)
                    )
                  }
                  className={`p-1.5 rounded-lg border ${subtleBorder} text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors`}
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

              </div>
            </div>

          </section>

        </main>
      </div>
    </div>
  );
};

export default AuditLog;
