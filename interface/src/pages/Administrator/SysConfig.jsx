import React, { useState, useEffect, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap,
  CalendarDays,
  BriefcaseMedical,
  ShieldCheck,
  BellRing,
  Settings,
  Save,
  RotateCcw,
  Clock,
  FileText,
  Database,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Check
} from 'lucide-react';

const SelectField = ({ label, value, onChange, children }) => {
  const selectId = useId();
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 0
  });

  const options = React.Children.toArray(children)
    .filter((child) => React.isValidElement(child))
    .map((child) => ({
      value: String(child.props.value ?? child.props.children),
      label: child.props.children
    }));

  const selectedOption = options.find(
    (option) => option.value === String(value)
  );

  const updatePosition = () => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();

    setPosition({
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width
    });
  };

  const openDropdown = () => {
    updatePosition();
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }

      setIsOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleScroll = (event) => {
      if (
        dropdownRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }

      setIsOpen(false);
    };

    const handleResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen]);

  return (
    <div className="relative min-w-0">
      <label
        htmlFor={selectId}
        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2"
      >
        {label}
      </label>

      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openDropdown();
          }
        }}
        className={`w-full flex items-center justify-between gap-3 bg-[var(--surface-primary)] border rounded-xl px-4 py-3 text-sm font-semibold text-[var(--text-primary)] outline-none transition-all cursor-pointer ${
          isOpen
            ? 'border-blue-500 ring-2 ring-blue-500/20'
            : 'border-[var(--border-color)] hover:border-blue-400'
        }`}
      >
        <span className="truncate">
          {selectedOption?.label ?? value}
        </span>

        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            className="fixed z-[99999] overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--surface-primary)] shadow-[0_14px_36px_rgba(0,0,0,0.28)]"
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: '240px'
            }}
          >
            <div className="max-h-[240px] overflow-y-auto p-1.5 custom-scrollbar">
              {options.map((option) => {
                const isSelected = String(value) === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-left text-sm font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-500/15 text-blue-400'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span>{option.label}</span>

                    {isSelected && (
                      <Check className="w-4 h-4 shrink-0 text-blue-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

const SystemConfiguration = () => {
  const { accessToken } = useAuth();

  const defaultSettings = {
    academicYear: '2026',
    semester: 'Semester 2',
    minimumAttendance: '80',
    warningAttendance: '85',
    maximumLeave: '4',

    meetingDuration: '30',
    bookingNotice: '2',
    advanceBooking: '30',
    meetingReminder: '24',

    medicalExpiryReminder: '30',
    maxFileSize: '10',
    requireVerification: true,

    sessionTimeout: '30',
    maxLoginAttempts: '5',
    lockoutDuration: '15',
    mfaAdmins: true,

    emailNotifications: true,
    meetingNotifications: true,
    attendanceNotifications: true,
    medicalNotifications: true,

    systemName: 'Faculty Student Management System',
    timezone: 'Asia/Colombo',
    dateFormat: 'DD/MM/YYYY',
    maintenanceMode: false
  };

  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeSection, setActiveSection] = useState('academic');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadConfiguration = async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const response = await fetch(
        'http://localhost:3000/api/admin/system-configuration',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        }
      );

      if (!response.ok) {
        throw new Error('Failed to load system configuration');
      }

      const data = await response.json();

      setSettings({
        ...defaultSettings,
        ...data
      });

      setHasUnsavedChanges(false);
      setSaved(false);
    } catch (error) {
      console.error('Error loading system configuration:', error);
      setErrorMessage('Unable to load system configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      loadConfiguration();
    }
  }, [accessToken]);

  const handleChange = (field, value) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value
    }));

    setSaved(false);
    setHasUnsavedChanges(true);
    setErrorMessage('');
  };

  const handleSave = async () => {
    if (saving) return;

    try {
      setSaving(true);
      setErrorMessage('');

      const response = await fetch(
        'http://localhost:3000/api/admin/system-configuration',
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify(settings)
        }
      );

      if (!response.ok) {
        throw new Error('Failed to save system configuration');
      }

      setSaved(true);
      setHasUnsavedChanges(false);

      window.setTimeout(() => {
        setSaved(false);
      }, 3000);
    } catch (error) {
      console.error('Error saving system configuration:', error);
      setErrorMessage('Unable to save configuration. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (loading || saving) return;

    await loadConfiguration();
  };

  const Toggle = ({ enabled, onChange, label }) => (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(enabled)}
      aria-label={label}
      onClick={() => onChange(!enabled)}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
        enabled ? 'bg-emerald-500' : 'bg-slate-600/70'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 mt-1 ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

  const InputField = ({
    label,
    value,
    onChange,
    type = 'text',
    suffix
  }) => {
    const fieldId = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    return (
      <div className="min-w-0">
        <label
          htmlFor={fieldId}
          className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2"
        >
          {label}
        </label>

        <div className="relative">
          <input
            id={fieldId}
            type={type}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className={`w-full bg-[var(--surface-primary)] border border-[var(--border-color)] rounded-xl px-4 py-3 text-sm font-semibold text-[var(--text-primary)] outline-none transition-all placeholder:text-[var(--text-secondary)] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
              suffix ? 'pr-16' : ''
            }`}
          />

          {suffix && (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold tracking-wider text-[var(--text-secondary)]">
              {suffix}
            </span>
          )}
        </div>
      </div>
    );
  };

  const ToggleRow = ({
    title,
    description,
    enabled,
    onChange,
    emphasis = false
  }) => (
    <div
      className={`flex items-center justify-between gap-5 py-4 ${
        emphasis
          ? 'mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4'
          : 'border-b border-[var(--border-color)] last:border-b-0'
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-bold text-[var(--text-primary)]">
          {title}
        </p>

        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
          {description}
        </p>
      </div>

      <Toggle
        enabled={enabled}
        onChange={onChange}
        label={title}
      />
    </div>
  );

  const configurationItems = [
    {
      id: 'academic',
      label: 'Academic',
      icon: GraduationCap
    },
    {
      id: 'meetings',
      label: 'Meetings',
      icon: CalendarDays
    },
    {
      id: 'medical',
      label: 'Medical',
      icon: BriefcaseMedical
    },
    {
      id: 'security',
      label: 'Security',
      icon: ShieldCheck
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: BellRing
    },
    {
      id: 'general',
      label: 'General',
      icon: Settings
    }
  ];

  const renderAcademicConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                Academic Configuration
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Attendance and academic rules
              </p>
            </div>
          </div>

          <span className="bg-blue-500/15 text-blue-400 border border-blue-500/25 text-xs font-bold tracking-wider px-3.5 py-1.5 rounded-lg">
            ACADEMIC
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 sm:p-6 space-y-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Attendance Rules
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                label="Minimum Attendance"
                value={settings.minimumAttendance}
                suffix="%"
                onChange={(value) => handleChange('minimumAttendance', value)}
                type="number"
              />

              <InputField
                label="Warning Threshold"
                value={settings.warningAttendance}
                suffix="%"
                onChange={(value) => handleChange('warningAttendance', value)}
                type="number"
              />

              <div className="sm:col-span-2">
                <InputField
                  label="Maximum Allowed Leave"
                  value={settings.maximumLeave}
                  suffix="DAYS"
                  onChange={(value) => handleChange('maximumLeave', value)}
                  type="number"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 sm:p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Academic Period
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectField
                  label="Academic Year"
                  value={settings.academicYear}
                  onChange={(value) => handleChange('academicYear', value)}
                >
                  <option value="2026">2026</option>
                  <option value="2027">2027</option>
                  <option value="2028">2028</option>
                  <option value="2029">2029</option>
                </SelectField>

                <SelectField
                  label="Semester"
                  value={settings.semester}
                  onChange={(value) => handleChange('semester', value)}
                >
                  <option value="Semester 1">Semester 1</option>
                  <option value="Semester 2">Semester 2</option>
                </SelectField>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-primary)] border border-[var(--border-color)] px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Active Policy Summary
                </p>

                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {settings.academicYear} • {settings.semester}
                </p>
              </div>

              <span className="text-xs font-bold text-blue-400 bg-blue-500/15 px-3 py-1.5 rounded-lg whitespace-nowrap">
                {settings.minimumAttendance}% Min
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <span>Students below {settings.warningAttendance}% trigger warning alerts; minimum requirement is {settings.minimumAttendance}%.</span>
        <span className="font-semibold text-[var(--text-primary)]">Leave Cap: {settings.maximumLeave} Days</span>
      </div>
    </div>
  );

  const renderMeetingConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <CalendarDays className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                Meeting Configuration
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Configure student meeting and booking rules.
              </p>
            </div>
          </div>

          <Clock className="w-5 h-5 text-[var(--text-secondary)]" />
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <InputField
            label="Meeting Duration"
            value={settings.meetingDuration}
            suffix="MIN"
            onChange={(value) => handleChange('meetingDuration', value)}
            type="number"
          />

          <InputField
            label="Minimum Booking Notice"
            value={settings.bookingNotice}
            suffix="HOURS"
            onChange={(value) => handleChange('bookingNotice', value)}
            type="number"
          />

          <InputField
            label="Maximum Advance Booking"
            value={settings.advanceBooking}
            suffix="DAYS"
            onChange={(value) => handleChange('advanceBooking', value)}
            type="number"
          />

          <InputField
            label="Meeting Reminder"
            value={settings.meetingReminder}
            suffix="HOURS"
            onChange={(value) => handleChange('meetingReminder', value)}
            type="number"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <span>Slot length: {settings.meetingDuration} mins • Reminders sent {settings.meetingReminder} hours prior.</span>
        <span className="font-semibold text-[var(--text-primary)]">Booking Window: {settings.advanceBooking} Days</span>
      </div>
    </div>
  );

  const renderMedicalConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <BriefcaseMedical className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                Medical Hub
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Manage medical document and verification rules.
              </p>
            </div>
          </div>

          <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs font-bold tracking-wider px-3.5 py-1.5 rounded-lg">
            MEDICAL
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <div className="xl:col-span-7 space-y-5">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-1">
              <ToggleRow
                title="Require Document Verification"
                description="Medical documents must be reviewed by authorized staff."
                enabled={settings.requireVerification}
                onChange={(value) => handleChange('requireVerification', value)}
              />
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                label="Expiry Reminder"
                value={settings.medicalExpiryReminder}
                suffix="DAYS"
                onChange={(value) => handleChange('medicalExpiryReminder', value)}
                type="number"
              />

              <InputField
                label="Maximum File Size"
                value={settings.maxFileSize}
                suffix="MB"
                onChange={(value) => handleChange('maxFileSize', value)}
                type="number"
              />
            </div>
          </div>

          <div className="xl:col-span-5 bg-[var(--surface-secondary)] border border-[var(--border-color)] rounded-2xl p-5 flex items-start gap-3.5">
            <FileText className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />

            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Supported document formats
              </p>

              <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                PDF, JPG and PNG files are accepted. Uploads are validated against the configured maximum file size of {settings.maxFileSize} MB.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <span>Expiry notices trigger {settings.medicalExpiryReminder} days before document expiration.</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {settings.requireVerification ? 'Staff Verification Active' : 'Auto-Accepted'}
        </span>
      </div>
    </div>
  );

  const renderSecurityConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                Security Configuration
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Configure authentication and account security.
              </p>
            </div>
          </div>

          <span className="bg-amber-500/15 text-amber-400 border border-amber-500/25 text-xs font-bold tracking-wider px-3.5 py-1.5 rounded-lg">
            SECURITY
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-1">
          <ToggleRow
            title="MFA Required for Administrators"
            description="Require multi-factor authentication for system administrators."
            enabled={settings.mfaAdmins}
            onChange={(value) => handleChange('mfaAdmins', value)}
          />
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <InputField
            label="Session Timeout"
            value={settings.sessionTimeout}
            suffix="MIN"
            onChange={(value) => handleChange('sessionTimeout', value)}
            type="number"
          />

          <InputField
            label="Maximum Login Attempts"
            value={settings.maxLoginAttempts}
            suffix="TRIES"
            onChange={(value) => handleChange('maxLoginAttempts', value)}
            type="number"
          />

          <InputField
            label="Account Lockout"
            value={settings.lockoutDuration}
            suffix="MIN"
            onChange={(value) => handleChange('lockoutDuration', value)}
            type="number"
          />
        </div>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
        <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />

        <div>
          <p className="text-sm font-bold text-amber-300">
            Security changes are logged
          </p>

          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
            Changes to security settings will be recorded in Audit Logs. Lockout applies for {settings.lockoutDuration} minutes after {settings.maxLoginAttempts} failed attempts.
          </p>
        </div>
      </div>
    </div>
  );

  const renderNotificationConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                Notifications
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Control system-wide notification services.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-2">
            <ToggleRow
              title="Email Notifications"
              description="Enable email-based system notifications."
              enabled={settings.emailNotifications}
              onChange={(value) => handleChange('emailNotifications', value)}
            />
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-2">
            <ToggleRow
              title="Meeting Notifications"
              description="Send reminders and meeting status updates."
              enabled={settings.meetingNotifications}
              onChange={(value) => handleChange('meetingNotifications', value)}
            />
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-2">
            <ToggleRow
              title="Attendance Warnings"
              description="Notify students when attendance falls below the warning threshold."
              enabled={settings.attendanceNotifications}
              onChange={(value) => handleChange('attendanceNotifications', value)}
            />
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-2">
            <ToggleRow
              title="Medical Expiry Alerts"
              description="Notify students before medical documents expire."
              enabled={settings.medicalNotifications}
              onChange={(value) => handleChange('medicalNotifications', value)}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <span>Disabling Email Notifications pauses outbound email delivery across all modules.</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {[
            settings.emailNotifications,
            settings.meetingNotifications,
            settings.attendanceNotifications,
            settings.medicalNotifications
          ].filter(Boolean).length} / 4 Active
        </span>
      </div>
    </div>
  );

  const renderGeneralConfiguration = () => (
    <div className="space-y-6 flex-1 flex flex-col justify-between">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)] flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>

            <div>
              <h2 className="font-bold text-xl text-[var(--text-primary)]">
                General System Settings
              </h2>

              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Configure general application preferences.
              </p>
            </div>
          </div>

          <Database className="w-5 h-5 text-[var(--text-secondary)]" />
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-secondary)] p-5 sm:p-6 space-y-5">
          <InputField
            label="System Name"
            value={settings.systemName}
            onChange={(value) => handleChange('systemName', value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Time Zone"
              value={settings.timezone}
              onChange={(value) => handleChange('timezone', value)}
            >
              <option value="Asia/Colombo">Asia/Colombo</option>
              <option value="Asia/Tokyo">Asia/Tokyo</option>
              <option value="UTC">UTC</option>
            </SelectField>

            <SelectField
              label="Date Format"
              value={settings.dateFormat}
              onChange={(value) => handleChange('dateFormat', value)}
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </SelectField>
          </div>
        </div>
      </div>

      <ToggleRow
        title="Maintenance Mode"
        description="Temporarily restrict access while system maintenance is performed."
        enabled={settings.maintenanceMode}
        onChange={(value) => handleChange('maintenanceMode', value)}
        emphasis
      />
    </div>
  );

  const renderActiveConfiguration = () => {
    switch (activeSection) {
      case 'academic':
        return renderAcademicConfiguration();

      case 'meetings':
        return renderMeetingConfiguration();

      case 'medical':
        return renderMedicalConfiguration();

      case 'security':
        return renderSecurityConfiguration();

      case 'notifications':
        return renderNotificationConfiguration();

      case 'general':
        return renderGeneralConfiguration();

      default:
        return renderAcademicConfiguration();
    }
  };

  return (
    <div className="app-layout min-h-screen text-[var(--text-primary)] font-sans antialiased">
      <Sidenavbar />

      <div className="app-main min-w-0 min-h-screen">
        <Topnavbar />

        <main className="page-container admin-page p-6 sm:p-8 max-w-7xl w-full mx-auto space-y-6 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
                System Configuration
              </h1>

              <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
                Configure global system settings, policies, and operational rules.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {hasUnsavedChanges && !saved && (
                <span className="hidden sm:inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/25 px-3 py-1 text-xs font-semibold text-amber-400">
                  Unsaved changes
                </span>
              )}

              <button
                type="button"
                onClick={handleReset}
                disabled={loading || saving}
                className="flex items-center gap-2 bg-[var(--surface-primary)] hover:bg-rose-500/15 text-[var(--text-primary)] hover:text-rose-400 border border-[var(--border-color)] hover:border-rose-500/30 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>

              <button
  type="button"
  onClick={handleSave}
  disabled={saving || loading || !hasUnsavedChanges}
  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors border ${
    hasUnsavedChanges && !saving && !loading
      ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 cursor-pointer'
      : 'bg-slate-500/20 text-[var(--text-secondary)] border-[var(--border-color)] cursor-not-allowed opacity-60'
  }`}
>
  <Save className="w-4 h-4" />
  {saving ? 'Saving...' : 'Save Changes'}
</button>
            </div>
          </div>

          {errorMessage && (
            <div className="bg-rose-500/15 border border-rose-500/25 rounded-xl px-5 py-3.5 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />

              <p className="text-xs font-semibold text-rose-300">
                {errorMessage}
              </p>
            </div>
          )}

          {saved && (
            <div className="bg-emerald-500/15 border border-emerald-500/25 rounded-xl px-5 py-3.5 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />

              <div>
                <p className="text-xs font-bold text-emerald-300">
                  Configuration saved successfully
                </p>

                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Your configuration has been saved by the server.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-6 items-stretch">
            <section className="bg-[var(--surface-primary)] border border-[var(--border-color)] rounded-2xl p-5 shadow-sm flex flex-col">
              <div className="pb-4 border-b border-[var(--border-color)]">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Configuration
                </p>
              </div>

              <div className="pt-3 space-y-1.5">
                {configurationItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/25'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-blue-400'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      />

                      <span className="text-sm font-bold leading-none">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="min-w-0 min-h-[520px] bg-[var(--surface-primary)] border border-[var(--border-color)] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col">
              {loading ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3">
                  <div className="w-8 h-8 border-[3px] border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />

                  <p className="text-sm font-semibold text-[var(--text-secondary)]">
                    Loading system configuration...
                  </p>
                </div>
              ) : (
                renderActiveConfiguration()
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
};

export default SystemConfiguration;