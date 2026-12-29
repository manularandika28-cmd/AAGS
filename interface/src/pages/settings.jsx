import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    User, Shield, Bell, Palette, Globe, GraduationCap,
    CalendarDays, Lock, Database, HelpCircle, Info,
    LogOut, Pencil, Save, X, Check, Eye, EyeOff, ChevronDown,
    Monitor, Moon, Sun, ChevronRight, BookOpen,
    Building2, Clock, KeyRound, Camera,
    Laptop, Calendar, ShieldCheck,
    AlertCircle, Loader2, ArrowLeft, Download, RefreshCw, Settings as SettingsIcon,
    Trash2, Search,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Topnavbar from '../components/Topnavbar';
import * as XLSX from 'xlsx';

const API_BASE = 'http://localhost:3000/api';

const DEFAULT_PREFERENCES = {
    notifications_enabled: true,
    notification_badge: true,
    theme: 'dark',
    language: 'English',
    timezone: 'Asia/Colombo',
    date_format: 'DD/MM/YYYY',
    meeting_reminders_enabled: true,
    meeting_reminder_minutes: 15,
};

const SECTIONS = [
    { id: 'profile', label: 'My profile', group: 'Account', icon: User },
    { id: 'security', label: 'Password & security', group: 'Account', icon: Shield },
    { id: 'notifications', label: 'Notifications', group: 'Preferences', icon: Bell },
    { id: 'appearance', label: 'Appearance', group: 'Preferences', icon: Palette },
    { id: 'regional', label: 'Language & region', group: 'Preferences', icon: Globe },
    { id: 'accessibility', label: 'Accessibility', group: 'Preferences', icon: Eye },
    { id: 'academic', label: 'Academic information', group: 'Information', icon: GraduationCap, roles: ['Student', 'Lecturer', 'HOD', 'Dean'] },
    { id: 'meetings', label: 'Meetings', group: 'Information', icon: CalendarDays },
    { id: 'privacy', label: 'Privacy', group: 'Information', icon: Lock },
    { id: 'data', label: 'Your data', group: 'Information', icon: Database },
    { id: 'help', label: 'Help & support', group: 'Support', icon: HelpCircle },
    { id: 'about', label: 'About AAGS', group: 'Support', icon: Info },
];

const readResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || data.message || 'The request could not be completed.');
    }

    return data;
};

const applyTheme = (theme) => {
    const root = document.documentElement;
    const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const effectiveTheme = theme === 'system'
        ? (systemDark ? 'dark' : 'light')
        : theme;

    root.dataset.theme = effectiveTheme;
    root.classList.toggle('light', effectiveTheme === 'light');
    localStorage.setItem('aags-theme', theme);

    return effectiveTheme;
};

const applyAccessibilityToDom = (largeText, reduceMotion) => {
    const root = document.documentElement;
    root.dataset.largeText = String(largeText);
    root.dataset.reduceMotion = String(reduceMotion);
    root.classList.toggle('aags-large-text', largeText);
    root.classList.toggle('aags-reduce-motion', reduceMotion);
};

const formatDate = (value, format = 'DD/MM/YYYY', timezone = 'Asia/Colombo') => {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    try {
        const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: timezone,
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }).formatToParts(date);

        const day = parts.find((part) => part.type === 'day')?.value;
        const month = parts.find((part) => part.type === 'month')?.value;
        const year = parts.find((part) => part.type === 'year')?.value;

        if (format === 'YYYY-MM-DD') return `${year}-${month}-${day}`;
        if (format === 'MM/DD/YYYY') return `${month}/${day}/${year}`;

        return `${day}/${month}/${year}`;
    } catch {
        return '—';
    }
};

const Settings = () => {
    const {
        user,
        accessToken,
        logout,
        updateUser,
    } = useAuth();

    const navigate = useNavigate();

    const [activeSection, setActiveSection] = useState('profile');
    const [searchQuery, setSearchQuery] = useState('');
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    const [editMode, setEditMode] = useState(false);
    const [editName, setEditName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);

    const [savingProfile, setSavingProfile] = useState(false);
    const [removingPhoto, setRemovingPhoto] = useState(false);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [savingPrefKeys, setSavingPrefKeys] = useState([]);
    const [changingPassword, setChangingPassword] = useState(false);

    const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);

    const [largeText, setLargeText] = useState(
        () => localStorage.getItem('aags_large_text') === 'true'
    );
    const [reduceMotion, setReduceMotion] = useState(
        () => localStorage.getItem('aags_reduce_motion') === 'true'
    );

    const [notice, setNotice] = useState(null);
    const [loggingOut, setLoggingOut] = useState(false);

    useEffect(() => {
        applyAccessibilityToDom(largeText, reduceMotion);
    }, [largeText, reduceMotion]);

    const visibleSections = useMemo(
        () => SECTIONS.filter(
            (section) => !section.roles || section.roles.includes(user?.role)
        ),
        [user?.role]
    );

    const filteredSections = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return visibleSections;
        return visibleSections.filter(
            (section) =>
                section.label.toLowerCase().includes(q) ||
                section.group.toLowerCase().includes(q)
        );
    }, [visibleSections, searchQuery]);

    const activeItem = visibleSections.find((item) => item.id === activeSection);

    const showNotice = useCallback((type, message) => {
        setNotice({ type, message });
    }, []);

    const getFallbackRoute = (role) => {
        const routes = {
            Admin: '/admin/dashboard',
            HOD: '/hod/dashboard',
            Student: '/student/dashboard',
            Dean: '/dean/dashboard',
            Lecturer: '/lecturer/dashboard',
            'Medical Officer': '/medical-officer/dashboard',
        };
        return routes[role] || '/';
    };

    const handleBack = () => {
        const canGoBack = typeof window.history.state?.idx === 'number' && window.history.state.idx > 0;
        if (canGoBack) {
            navigate(-1);
        } else {
            navigate(getFallbackRoute(displayProfile?.role || user?.role));
        }
    };

    const clearNotice = useCallback(() => setNotice(null), []);

    const fetchProfile = useCallback(async () => {
        if (!accessToken) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            clearNotice();

            const response = await fetch(`${API_BASE}/settings/profile`, {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            const data = await readResponse(response);

            const loadedProfile = {
                ...data,
                profile_picture_url: data.profile_picture_url
                    ? `${data.profile_picture_url}${data.profile_picture_url.includes('?') ? '&' : '?'}v=${Date.now()}`
                    : null,
            };

            setProfile(loadedProfile);
            setEditName(data.name || '');
            setEditEmail(data.email || '');

            const loadedPreferences = {
                ...DEFAULT_PREFERENCES,
                ...(data.preferences || {}),
                language: 'English',
            };

            setPreferences(loadedPreferences);

        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setLoading(false);
        }
    }, [accessToken, clearNotice, showNotice]);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    useEffect(() => {
        if (preferences.theme !== 'system') return;

        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const handleSystemThemeChange = () => applyTheme('system');

        media.addEventListener?.('change', handleSystemThemeChange);
        return () => media.removeEventListener?.('change', handleSystemThemeChange);
    }, [preferences.theme]);

    const uploadProfilePicture = async (file) => {
        if (!file) return;

        clearNotice();
        setConfirmRemovePhoto(false);

        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            showNotice('error', 'Choose a JPEG, PNG or WebP image.');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showNotice('error', 'The profile picture must be 5 MB or smaller.');
            return;
        }

        try {
            setUploadingPhoto(true);

            const formData = new FormData();
            formData.append('profilePicture', file);

            const response = await fetch(`${API_BASE}/settings/profile-picture`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
                body: formData,
            });

            const data = await readResponse(response);
            const freshImageUrl = `${data.profile_picture_url}${data.profile_picture_url.includes('?') ? '&' : '?'}v=${Date.now()}`;

            setProfile((previous) => ({
                ...previous,
                profile_picture_url: freshImageUrl,
            }));

            updateUser({ profile_picture_url: freshImageUrl });
            showNotice('success', 'Your profile picture has been updated.');
        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setUploadingPhoto(false);
        }
    };

    const removeProfilePicture = async () => {
        if (!profile?.profile_picture_url || removingPhoto) return;

        try {
            setRemovingPhoto(true);
            clearNotice();

            const response = await fetch(`${API_BASE}/settings/profile-picture`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            const data = await readResponse(response);

            setProfile((previous) => ({
                ...previous,
                profile_picture_url: null,
            }));

            updateUser({ profile_picture_url: null });
            setConfirmRemovePhoto(false);
            showNotice('success', data.message || 'Profile picture removed successfully.');
        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setRemovingPhoto(false);
        }
    };

    const startProfileEditing = () => {
        setEditName(profile?.name || '');
        setEditEmail(profile?.email || '');
        setEditMode(true);
        clearNotice();
    };

    const cancelProfileEditing = () => {
        setEditName(profile?.name || '');
        setEditEmail(profile?.email || '');
        setEditMode(false);
        clearNotice();
    };

    const saveProfile = async () => {
        const name = editName.trim();
        const email = editEmail.trim().toLowerCase();

        if (!name) {
            showNotice('error', 'Please enter your name.');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showNotice('error', 'Please enter a valid email address.');
            return;
        }

        try {
            setSavingProfile(true);
            clearNotice();

            const response = await fetch(`${API_BASE}/settings/profile`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({ name, email }),
            });

            const data = await readResponse(response);

            setProfile((previous) => ({
                ...previous,
                ...data.profile,
            }));

            updateUser({
                name: data.profile.name,
                email: data.profile.email,
            });

            setEditMode(false);
            showNotice('success', 'Your profile details have been saved.');
        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const savePreferences = async (changes) => {
        const keys = Object.keys(changes);
        const previousSnapshot = preferences;

        setSavingPrefKeys((prev) => [...new Set([...prev, ...keys])]);
        setPreferences((prev) => ({ ...prev, ...changes }));
        clearNotice();

        if (changes.theme) {
            applyTheme(changes.theme);
        }

        try {
            const response = await fetch(`${API_BASE}/settings/preferences`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify(changes),
            });

            const data = await readResponse(response);

            setPreferences((prev) => {
                const merged = {
                    ...prev,
                    ...(data.preferences || {}),
                };
                if (changes.theme) {
                    applyTheme(merged.theme);
                }
                return merged;
            });

            showNotice('success', 'Preference saved.');
        } catch (error) {
            setPreferences((prev) => {
                const rolledBack = { ...prev };
                keys.forEach((key) => {
                    rolledBack[key] = previousSnapshot[key];
                });
                if (changes.theme) {
                    applyTheme(previousSnapshot.theme);
                }
                return rolledBack;
            });
            showNotice('error', error.message);
        } finally {
            setSavingPrefKeys((prev) => prev.filter((k) => !keys.includes(k)));
        }
    };

    const changePassword = async () => {
        clearNotice();
        const { currentPassword, newPassword, confirmPassword } = passwordForm;

        if (!currentPassword || !newPassword || !confirmPassword) {
            showNotice('error', 'Complete all three password fields.');
            return;
        }

        if (newPassword.length < 8) {
            showNotice('error', 'Your new password must contain at least 8 characters.');
            return;
        }

        if (newPassword !== confirmPassword) {
            showNotice('error', 'The new password and confirmation do not match.');
            return;
        }

        if (newPassword === currentPassword) {
            showNotice('error', 'Your new password must be different from your current password.');
            return;
        }

        try {
            setChangingPassword(true);

            const response = await fetch(`${API_BASE}/settings/password`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({ currentPassword, newPassword }),
            });

            const data = await readResponse(response);

            setPasswordForm({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });
            setShowCurrentPassword(false);
            setShowNewPassword(false);

            showNotice('success', data.message || 'Your password has been changed.');
        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setChangingPassword(false);
        }
    };

    const updateAccessibility = (key, value) => {
        if (key === 'largeText') {
            setLargeText(value);
            localStorage.setItem('aags_large_text', String(value));
            applyAccessibilityToDom(value, reduceMotion);
        }

        if (key === 'reduceMotion') {
            setReduceMotion(value);
            localStorage.setItem('aags_reduce_motion', String(value));
            applyAccessibilityToDom(largeText, value);
        }

        window.dispatchEvent(new Event('aags-preferences-changed'));
    };

    const handleLogout = async () => {
        if (loggingOut) return;

        try {
            setLoggingOut(true);
            await logout();
            navigate('/Login');
        } finally {
            setLoggingOut(false);
        }
    };

    const getInitials = (name = '') => name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();

    if (!user) return null;

    const exportUserData = () => {
        try {
            if (!profile) {
                showNotice('error', 'Your account data is not available for export.');
                return;
            }

            const workbook = XLSX.utils.book_new();

            const accountData = [
                { Field: 'User ID', Value: profile.user_id || '' },
                { Field: 'Full Name', Value: profile.name || '' },
                { Field: 'Email Address', Value: profile.email || '' },
                { Field: 'Role', Value: profile.role || '' },
                { Field: 'Department', Value: profile.department_name || '' },
                { Field: 'Department ID', Value: profile.department_id || '' },
                { Field: 'Academic Level', Value: profile.academic_level || '' },
                { Field: 'Current Semester', Value: profile.current_semester || '' },
                { Field: 'Account Status', Value: profile.is_active ? 'Active' : 'Inactive' },
                { Field: 'Account Created', Value: profile.created_at || '' },
                { Field: 'Profile Picture URL', Value: profile.profile_picture_url || '' },
                { Field: 'Exported At', Value: new Date().toLocaleString() },
            ];

            const accountSheet = XLSX.utils.json_to_sheet(accountData);

            accountSheet['!cols'] = [
                { wch: 25 },
                { wch: 45 },
            ];

            XLSX.utils.book_append_sheet(
                workbook,
                accountSheet,
                'Account Information'
            );

            const preferencesData = [
                {
                    Setting: 'Notifications Enabled',
                    Value: preferences.notifications_enabled ? 'Enabled' : 'Disabled',
                },
                {
                    Setting: 'Notification Badge',
                    Value: preferences.notification_badge ? 'Enabled' : 'Disabled',
                },
                {
                    Setting: 'Theme',
                    Value: preferences.theme,
                },
                {
                    Setting: 'Language',
                    Value: 'English',
                },
                {
                    Setting: 'Timezone',
                    Value: preferences.timezone,
                },
                {
                    Setting: 'Date Format',
                    Value: preferences.date_format,
                },
                {
                    Setting: 'Large Interface Text',
                    Value: largeText ? 'Enabled' : 'Disabled',
                },
                {
                    Setting: 'Reduce Animations',
                    Value: reduceMotion ? 'Enabled' : 'Disabled',
                },
                {
                    Setting: 'Meeting Reminders',
                    Value: preferences.meeting_reminders_enabled ? 'Enabled' : 'Disabled',
                },
                {
                    Setting: 'Meeting Reminder Timing',
                    Value: `${preferences.meeting_reminder_minutes} minutes before`,
                },
            ];

            const preferencesSheet = XLSX.utils.json_to_sheet(preferencesData);

            preferencesSheet['!cols'] = [
                { wch: 30 },
                { wch: 30 },
            ];

            XLSX.utils.book_append_sheet(
                workbook,
                preferencesSheet,
                'Preferences'
            );

            if (profile.role === 'Student') {
                const courses = (profile.courses || []).map((course) => ({
                    'Course Code': course.course_code || '',
                    'Course Name': course.course_name || '',
                    Credits: course.credit ?? '',
                    Semester: course.semester ?? '',
                    'Academic Level': course.academic_level ?? '',
                }));

                const coursesSheet = XLSX.utils.json_to_sheet(courses);

                coursesSheet['!cols'] = [
                    { wch: 18 },
                    { wch: 40 },
                    { wch: 12 },
                    { wch: 15 },
                    { wch: 18 },
                ];

                XLSX.utils.book_append_sheet(
                    workbook,
                    coursesSheet,
                    'Academic Courses'
                );
            }

            const filename = `AAGS_Account_Data_${new Date()
                .toISOString()
                .slice(0, 10)}.xlsx`;

            XLSX.writeFile(workbook, filename);

            showNotice('success', 'Your Excel data export has been downloaded.');

        } catch (error) {
            console.error('Excel export error:', error);
            showNotice('error', 'Failed to generate your Excel data export.');
        }
    };

    const displayProfile = profile || user;

    return (
        <div className="min-h-screen bg-[var(--color-surface-background)] text-[var(--color-text-primary)] transition-colors">
            <Topnavbar />

            <div className="flex min-h-[calc(100vh-64px)] flex-col md:flex-row">
                <aside className="flex w-full shrink-0 flex-col border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] md:sticky md:top-0 md:h-[calc(100vh-64px)] md:w-[272px] md:border-b-0 md:border-r lg:w-[290px]">
                    <div className="flex-1 overflow-y-auto px-3 py-4">
                        <button
                            type="button"
                            onClick={handleBack}
                            className="mb-3 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]"
                        >
                            <ArrowLeft className="h-4 w-4 shrink-0" />
                            <span>Back to app</span>
                        </button>

                        <div className="relative mb-5 px-0.5">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Search"
                                aria-label="Search settings"
                                className="w-full rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-background)] py-2 pl-9 pr-8 text-sm text-[var(--color-text-primary)] outline-none transition placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-text-secondary)] focus:ring-2 focus:ring-[var(--color-text-muted)]/15"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Clear search"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="mb-5">
                            <p className="px-2.5 pb-2 text-xs font-medium text-[var(--color-text-muted)]">
                                Profile
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveSection('profile');
                                    setConfirmRemovePhoto(false);
                                    clearNotice();
                                }}
                                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--color-surface-subtle)]"
                            >
                                <Avatar
                                    name={displayProfile.name || user.name}
                                    image={displayProfile.profile_picture_url || user.profile_picture_url}
                                    initials={getInitials}
                                    size="sm"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">
                                        {displayProfile.name || user.name}
                                    </p>
                                    <p className="truncate text-xs text-[var(--color-text-muted)]">
                                        {displayProfile.role || user.role}
                                    </p>
                                </div>
                                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" />
                            </button>
                        </div>

                        <nav className="space-y-5" aria-label="Settings sections">
                            {['Account', 'Preferences', 'Information', 'Support'].map((group) => {
                                const items = filteredSections.filter((item) => item.group === group);
                                if (!items.length) return null;

                                return (
                                    <div key={group}>
                                        <p className="px-2.5 pb-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                                            {group}
                                        </p>

                                        <div className="space-y-0.5">
                                            {items.map((item) => {
                                                const Icon = item.icon;
                                                const active = activeSection === item.id;

                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveSection(item.id);
                                                            setConfirmRemovePhoto(false);
                                                            clearNotice();
                                                        }}
                                                        aria-current={active ? 'page' : undefined}
                                                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition ${
                                                            active
                                                                ? 'bg-[var(--color-surface-subtle)] font-semibold text-[var(--color-text-primary)]'
                                                                : 'font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]/70 hover:text-[var(--color-text-primary)]'
                                                        }`}
                                                    >
                                                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`} />
                                                        <span className="flex-1 truncate">{item.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            {filteredSections.length === 0 && (
                                <p className="px-2.5 py-4 text-center text-xs text-[var(--color-text-muted)]">
                                    No settings match &ldquo;{searchQuery}&rdquo;
                                </p>
                            )}
                        </nav>
                    </div>

                    <div className="border-t border-[var(--color-border-subtle)] p-3">
                        <button
                            type="button"
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
                        >
                            {loggingOut
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <LogOut className="h-4 w-4" />
                            }
                            {loggingOut ? 'Signing out...' : 'Sign out'}
                        </button>
                    </div>
                </aside>

                <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-14 lg:py-10">
                    <div className="mx-auto w-full max-w-3xl">
                        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                    {activeItem?.label || 'Settings'}
                                </h1>
                                <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
                                    {getSectionDescription(activeSection)}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={fetchProfile}
                                disabled={loading}
                                className="inline-flex h-9 w-fit shrink-0 items-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-3.5 text-xs font-medium text-[var(--color-text-secondary)] shadow-2xs transition hover:border-[var(--color-text-muted)]/40 hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>
                        </header>

                        {notice && (
                            <div
                                role="status"
                                className={`mb-6 flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-sm ${
                                    notice.type === 'error'
                                        ? 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300'
                                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                }`}
                            >
                                {notice.type === 'error'
                                    ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                                    : <Check className="mt-0.5 h-5 w-5 shrink-0" />
                                }

                                <p className="flex-1 text-sm font-medium">{notice.message}</p>

                                <button
                                    type="button"
                                    onClick={clearNotice}
                                    aria-label="Dismiss message"
                                    className="rounded-lg p-1 opacity-75 transition hover:bg-black/10 hover:opacity-100"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <LoadingPanel />
                        ) : (
                            <div className="space-y-6">
                                {activeSection === 'profile' && (
                                    <ProfileSection
                                        profile={displayProfile}
                                        editMode={editMode}
                                        editName={editName}
                                        editEmail={editEmail}
                                        setEditName={setEditName}
                                        setEditEmail={setEditEmail}
                                        startEditing={startProfileEditing}
                                        cancelEditing={cancelProfileEditing}
                                        saveProfile={saveProfile}
                                        savingProfile={savingProfile}
                                        uploadProfilePicture={uploadProfilePicture}
                                        uploadingPhoto={uploadingPhoto}
                                        getInitials={getInitials}
                                        preferences={preferences}
                                        removeProfilePicture={removeProfilePicture}
                                        removingPhoto={removingPhoto}
                                        confirmRemovePhoto={confirmRemovePhoto}
                                        setConfirmRemovePhoto={setConfirmRemovePhoto}
                                    />
                                )}

                                {activeSection === 'security' && (
                                    <SecuritySection
                                        passwordForm={passwordForm}
                                        setPasswordForm={setPasswordForm}
                                        showCurrentPassword={showCurrentPassword}
                                        setShowCurrentPassword={setShowCurrentPassword}
                                        showNewPassword={showNewPassword}
                                        setShowNewPassword={setShowNewPassword}
                                        changePassword={changePassword}
                                        changingPassword={changingPassword}
                                    />
                                )}

                                {activeSection === 'notifications' && (
                                    <NotificationsSection
                                        preferences={preferences}
                                        savePreferences={savePreferences}
                                        savingPrefKeys={savingPrefKeys}
                                    />
                                )}

                                {activeSection === 'appearance' && (
                                    <AppearanceSection
                                        preferences={preferences}
                                        savePreferences={savePreferences}
                                        savingPrefKeys={savingPrefKeys}
                                    />
                                )}

                                {activeSection === 'regional' && (
                                    <RegionalSection
                                        preferences={preferences}
                                        savePreferences={savePreferences}
                                        savingPrefKeys={savingPrefKeys}
                                    />
                                )}

                                {activeSection === 'academic' && (
                                    <AcademicSection profile={displayProfile} />
                                )}

                                {activeSection === 'meetings' && (
                                    <MeetingsSection
                                        preferences={preferences}
                                        savePreferences={savePreferences}
                                        savingPrefKeys={savingPrefKeys}
                                        showNotice={showNotice}
                                        accessToken={accessToken}
                                    />
                                )}

                                {activeSection === 'privacy' && <PrivacySection />}

                                {activeSection === 'accessibility' && (
                                    <AccessibilitySection
                                        largeText={largeText}
                                        reduceMotion={reduceMotion}
                                        updateAccessibility={updateAccessibility}
                                    />
                                )}

                                {activeSection === 'data' && (
                                    <DataSection
                                        profile={displayProfile}
                                        onExport={exportUserData}
                                    />
                                )}

                                {activeSection === 'help' && <HelpSection />}

                                {activeSection === 'about' && <AboutSection profile={displayProfile} />}
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

function getSectionDescription(section) {
    const descriptions = {
        profile: 'Review and update your personal account details.',
        security: 'Manage your password and account security.',
        notifications: 'Choose which in-app notification features are enabled.',
        appearance: 'Choose how the AAGS interface looks on your device.',
        regional: 'Set your preferred language, timezone, and date display.',
        academic: 'Review the institutional and academic information linked to your account.',
        meetings: 'Meeting-related settings and integrations.',
        privacy: 'Understand how account information is used within AAGS.',
        accessibility: 'Adjust interface preferences to make AAGS more comfortable to use.',
        data: 'Review the categories of information associated with your account.',
        help: 'Find the appropriate channel for assistance with AAGS.',
        about: 'System and institutional information.',
    };

    return descriptions[section] || 'Manage your AAGS settings.';
}

const Panel = ({ title, description, icon: Icon, children, action }) => (
    <section className="overflow-hidden rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-surface-card)] shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]/70">
                    <Icon className="h-4 w-4 text-[var(--color-text-secondary)]" />
                </div>
                <div>
                    <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
                    <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">{description}</p>
                </div>
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
        <div className="p-5 sm:p-6">{children}</div>
    </section>
);

const Avatar = ({ name, image, initials, size = 'lg' }) => {
    const dimensions = size === 'sm'
        ? 'h-9 w-9 rounded-full text-xs'
        : size === 'md'
            ? 'h-11 w-11 rounded-xl text-sm'
            : 'h-24 w-24 rounded-2xl text-2xl';

    return (
        <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] font-bold text-[var(--color-text-secondary)] ${dimensions}`}>
            {image
                ? <img src={image} alt={`${name || 'User'} profile`} className="h-full w-full object-cover" />
                : initials(name || '')
            }
        </div>
    );
};

const PrimaryButton = ({ children, onClick, disabled, loading, type = 'button' }) => (
    <button
        type={type}
        onClick={onClick}
        disabled={disabled || loading}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-text-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-surface-background)] shadow-2xs transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
    >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
    </button>
);

const SecondaryButton = ({ children, onClick, disabled }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
    >
        {children}
    </button>
);

const Field = ({ label, value, onChange, type = 'text', placeholder, disabled, hint, autoComplete }) => (
    <div className="min-w-0">
        <label className="mb-2 block text-sm font-medium text-[var(--color-text-secondary)]">
            {label}
        </label>
        <input
            type={type}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete={autoComplete}
            className="w-full rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-background)] px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] outline-none transition placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-text-secondary)] focus:ring-2 focus:ring-[var(--color-text-muted)]/15 disabled:opacity-60"
        />
        {hint && <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">{hint}</p>}
    </div>
);

const Select = ({ label, value, options, onChange, disabled }) => {
    const [open, setOpen] = React.useState(false);
    const [focusedIndex, setFocusedIndex] = React.useState(-1);
    const dropdownRef = React.useRef(null);

    const selectedOption = options.find((option) => option.value === value);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
                setOpen(false);
                setFocusedIndex(-1);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') {
                setOpen(false);
                setFocusedIndex(-1);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    const selectOption = (option) => {
        onChange?.(option.value);
        setOpen(false);
        setFocusedIndex(-1);
    };

    const handleKeyDown = (event) => {
        if (disabled) return;

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();

            if (!open) {
                setOpen(true);
                setFocusedIndex(
                    Math.max(0, options.findIndex((option) => option.value === value))
                );
            } else if (focusedIndex >= 0) {
                selectOption(options[focusedIndex]);
            }
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setFocusedIndex((current) =>
                Math.min(current + 1, options.length - 1)
            );
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            setFocusedIndex((current) =>
                current <= 0 ? 0 : current - 1
            );
        }
    };

    return (
        <div className="relative" ref={dropdownRef}>
            {label && (
                <label className="mb-2 block text-sm font-medium text-[var(--color-text-secondary)]">
                    {label}
                </label>
            )}

            <button
                type="button"
                disabled={disabled}
                onClick={() => setOpen((previous) => !previous)}
                onKeyDown={handleKeyDown}
                aria-haspopup="listbox"
                aria-expanded={open}
                className={`
                    flex w-full items-center justify-between gap-3
                    rounded-full border border-[var(--color-border-default)]
                    bg-[var(--color-surface-background)]
                    px-4 py-2 text-left text-sm
                    text-[var(--color-text-primary)]
                    outline-none transition-all duration-200
                    focus:border-[var(--color-text-secondary)]
                    focus:ring-2 focus:ring-[var(--color-text-muted)]/15
                    ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-[var(--color-text-muted)]'}
                    ${open ? 'border-[var(--color-text-secondary)] ring-2 ring-[var(--color-text-muted)]/15' : ''}
                `}
            >
                <span className="truncate">
                    {selectedOption?.label ?? 'Select an option'}
                </span>

                <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--color-text-muted)] transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {open && !disabled && (
                <div
                    className="
                        absolute left-0 right-0 top-full z-50 mt-2
                        overflow-hidden rounded-2xl
                        border border-[var(--color-border-default)]
                        bg-[var(--color-surface-card)]
                        p-1.5 shadow-xl
                    "
                    role="listbox"
                >
                    {options.map((option, index) => {
                        const isSelected = option.value === value;
                        const isFocused = index === focusedIndex;

                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => selectOption(option)}
                                onMouseEnter={() => setFocusedIndex(index)}
                                className={`
                                    flex w-full items-center justify-between
                                    rounded-xl px-3 py-2 text-left text-sm
                                    transition-colors duration-150
                                    ${
                                        isSelected
                                            ? 'bg-[var(--color-surface-subtle)] font-semibold text-[var(--color-text-primary)]'
                                            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]/70 hover:text-[var(--color-text-primary)]'
                                    }
                                    ${isFocused ? 'bg-[var(--color-surface-subtle)]' : ''}
                                `}
                            >
                                <span>{option.label}</span>

                                {isSelected && (
                                    <Check className="h-4 w-4 shrink-0 text-[var(--color-text-primary)]" />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const Switch = ({ checked, onChange, disabled, label }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus:ring-2 focus:ring-[var(--color-text-muted)] focus:ring-offset-2 focus:ring-offset-[var(--color-surface-card)] disabled:cursor-not-allowed disabled:opacity-50 ${
            checked ? 'bg-[var(--color-text-primary)]' : 'bg-[var(--color-border-default)]'
        }`}
    >
        <span className={`inline-block h-4 w-4 transform rounded-full shadow-2xs transition ${
            checked
                ? 'translate-x-6 bg-[var(--color-surface-card)]'
                : 'translate-x-1 bg-[var(--color-text-muted)]'
        }`} />
    </button>
);

const PreferenceRow = ({ title, description, children, last = false }) => (
    <div className={`flex items-center justify-between gap-6 py-4 first:pt-0 ${last ? 'pb-0' : 'border-b border-[var(--color-border-subtle)]'}`}>
        <div className="min-w-0">
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-1 max-w-xl text-sm leading-5 text-[var(--color-text-muted)]">{description}</p>
        </div>
        <div className="shrink-0">{children}</div>
    </div>
);

const InfoTile = ({ label, value, icon: Icon }) => (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]/50 p-4 transition hover:bg-[var(--color-surface-subtle)]">
        <div className="mb-2 flex items-center gap-2 text-[var(--color-text-muted)]">
            <Icon className="h-4 w-4" />
            <span className="text-xs font-medium">{label}</span>
        </div>
        <p className="break-words text-sm font-semibold text-[var(--color-text-primary)]">{value || '—'}</p>
    </div>
);

const ProfileSection = ({
    profile, editMode, editName, editEmail, setEditName, setEditEmail,
    startEditing, cancelEditing, saveProfile, savingProfile,
    uploadProfilePicture, uploadingPhoto, removeProfilePicture,
    removingPhoto, confirmRemovePhoto, setConfirmRemovePhoto,
    getInitials, preferences,
}) => (
    <>
        <Panel
            title="Personal information"
            description="Your name, email address, and profile picture."
            icon={User}
            action={!editMode && (
                <SecondaryButton onClick={startEditing}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit profile
                </SecondaryButton>
            )}
        >
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex w-fit flex-col items-center gap-3">
                    <Avatar
                        name={profile?.name}
                        image={profile?.profile_picture_url}
                        initials={getInitials}
                    />

                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <label
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-subtle)] ${
                                uploadingPhoto ? 'pointer-events-none opacity-50' : ''
                            }`}
                        >
                            {uploadingPhoto
                                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                : <Camera className="h-3.5 w-3.5" />
                            }
                            {uploadingPhoto ? 'Uploading...' : 'Change photo'}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                disabled={uploadingPhoto || removingPhoto}
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) uploadProfilePicture(file);
                                    event.target.value = '';
                                }}
                            />
                        </label>

                        {profile?.profile_picture_url && !confirmRemovePhoto && (
                            <button
                                type="button"
                                onClick={() => setConfirmRemovePhoto(true)}
                                disabled={removingPhoto || uploadingPhoto}
                                className="inline-flex items-center gap-1.5 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove photo
                            </button>
                        )}
                    </div>

                    {confirmRemovePhoto && (
                        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs">
                            <span className="font-medium text-red-700 dark:text-red-300">Remove photo?</span>
                            <button
                                type="button"
                                onClick={removeProfilePicture}
                                disabled={removingPhoto}
                                className="rounded-lg bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {removingPhoto ? 'Removing...' : 'Confirm'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmRemovePhoto(false)}
                                disabled={removingPhoto}
                                className="rounded-lg px-2 py-1 font-medium text-[var(--color-text-secondary)] hover:bg-black/5"
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold tracking-tight">{profile?.name || 'User'}</h3>
                    <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{profile?.email}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] px-3 py-1 text-xs font-medium">
                            {profile?.role || 'Account'}
                        </span>
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                            profile?.is_active
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                                : 'bg-amber-500/10 text-amber-600 dark:text-amber-300'
                        }`}>
                            {profile?.is_active ? 'Active account' : 'Inactive account'}
                        </span>
                    </div>
                    <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                        JPEG, PNG, or WebP. Maximum file size: 5 MB.
                    </p>
                </div>
            </div>

            {editMode && (
                <div className="mt-7 border-t border-[var(--color-border-subtle)] pt-6">
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <Field
                            label="Full name"
                            value={editName}
                            onChange={setEditName}
                            autoComplete="name"
                        />
                        <Field
                            label="Email address"
                            type="email"
                            value={editEmail}
                            onChange={setEditEmail}
                            autoComplete="email"
                        />
                    </div>

                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <SecondaryButton onClick={cancelEditing} disabled={savingProfile}>
                            <X className="h-4 w-4" />
                            Cancel
                        </SecondaryButton>
                        <PrimaryButton onClick={saveProfile} loading={savingProfile}>
                            <Save className="h-4 w-4" />
                            Save changes
                        </PrimaryButton>
                    </div>
                </div>
            )}
        </Panel>

        <Panel
            title="Account details"
            description="Information associated with your institutional account."
            icon={Building2}
        >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <InfoTile label="User ID" value={profile?.user_id} icon={KeyRound} />
                <InfoTile label="Role" value={profile?.role} icon={ShieldCheck} />
                <InfoTile label="Department" value={profile?.department_name || 'Not assigned'} icon={Building2} />
                <InfoTile label="Timezone" value={preferences.timezone} icon={Globe} />
                <InfoTile label="Account created" value={formatDate(profile?.created_at, preferences.date_format, preferences.timezone)} icon={Clock} />
                <InfoTile label="Account status" value={profile?.is_active ? 'Active' : 'Inactive'} icon={Check} />
            </div>
        </Panel>
    </>
);

const PasswordInput = ({ label, value, onChange, visible, onToggle, autoComplete }) => (
    <div>
        <label className="mb-2 block text-sm font-medium text-[var(--color-text-secondary)]">{label}</label>
        <div className="relative">
            <input
                type={visible ? 'text' : 'password'}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                autoComplete={autoComplete}
                className="w-full rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-background)] px-3.5 py-2.5 pr-12 text-sm text-[var(--color-text-primary)] outline-none transition focus:border-[var(--color-text-secondary)] focus:ring-2 focus:ring-[var(--color-text-muted)]/15"
            />
            <button
                type="button"
                onClick={onToggle}
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    </div>
);

const SecuritySection = ({
    passwordForm, setPasswordForm, showCurrentPassword,
    setShowCurrentPassword, showNewPassword, setShowNewPassword,
    changePassword, changingPassword,
}) => (
    <>
        <Panel
            title="Change password"
            description="Use a unique password to help protect your account."
            icon={KeyRound}
        >
            <div className="max-w-xl space-y-5">
                <PasswordInput
                    label="Current password"
                    value={passwordForm.currentPassword}
                    onChange={(value) => setPasswordForm((previous) => ({ ...previous, currentPassword: value }))}
                    visible={showCurrentPassword}
                    onToggle={() => setShowCurrentPassword((value) => !value)}
                    autoComplete="current-password"
                />

                <PasswordInput
                    label="New password"
                    value={passwordForm.newPassword}
                    onChange={(value) => setPasswordForm((previous) => ({ ...previous, newPassword: value }))}
                    visible={showNewPassword}
                    onToggle={() => setShowNewPassword((value) => !value)}
                    autoComplete="new-password"
                />

                <Field
                    label="Confirm new password"
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(value) => setPasswordForm((previous) => ({ ...previous, confirmPassword: value }))}
                    autoComplete="new-password"
                />

                <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]/70 p-4">
                    <p className="text-xs font-semibold text-[var(--color-text-secondary)]">Password requirements</p>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Use at least 8 characters. Avoid reusing passwords from other services.
                    </p>
                </div>

                <div className="flex justify-end">
                    <PrimaryButton onClick={changePassword} loading={changingPassword}>
                        <Lock className="h-4 w-4" />
                        Update password
                    </PrimaryButton>
                </div>
            </div>
        </Panel>

        <Panel
            title="Additional account protection"
            description="More security controls can be added as the authentication system expands."
            icon={ShieldCheck}
        >
            <FeatureUnavailable
                title="Two-factor authentication"
                description="Two-factor authentication is not currently implemented by the AAGS authentication backend."
            />
        </Panel>
    </>
);

const NotificationsSection = ({ preferences, savePreferences, savingPrefKeys }) => (
    <Panel
        title="In-app notifications"
        description="Manage notification features for your AAGS account."
        icon={Bell}
    >
        <PreferenceRow
            title="Enable notifications"
            description="Allow AAGS to deliver in-app notifications to your account."
        >
            <Switch
                checked={preferences.notifications_enabled}
                disabled={savingPrefKeys.includes('notifications_enabled')}
                label="Enable in-app notifications"
                onChange={(value) => savePreferences({ notifications_enabled: value })}
            />
        </PreferenceRow>

        <PreferenceRow
            title="Notification badge"
            description="Display the unread notification count in the navigation bar."
            last
        >
            <Switch
                checked={preferences.notification_badge}
                disabled={savingPrefKeys.includes('notification_badge')}
                label="Show notification badge"
                onChange={(value) => savePreferences({ notification_badge: value })}
            />
        </PreferenceRow>

        <p className="mt-5 text-xs leading-5 text-[var(--color-text-muted)]">
            These preferences are saved to your account. They do not configure email or browser push notifications.
        </p>
    </Panel>
);

const AppearanceSection = ({ preferences, savePreferences, savingPrefKeys }) => {
    const themes = [
        { value: 'system', label: 'System', description: 'Follow device setting', icon: Monitor },
        { value: 'light', label: 'Light', description: 'Bright interface', icon: Sun },
        { value: 'dark', label: 'Dark', description: 'Low-light interface', icon: Moon },
    ];

    const isSavingTheme = savingPrefKeys.includes('theme');

    return (
        <Panel
            title="Visual style"
            description="Choose how AAGS appears on this device."
            icon={Palette}
        >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-semibold">Color mode</p>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Use light or dark colors, or follow your system setting
                    </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                    {themes.map((theme) => {
                        const Icon = theme.icon;
                        const active = preferences.theme === theme.value;

                        return (
                            <button
                                key={theme.value}
                                type="button"
                                disabled={isSavingTheme}
                                onClick={() => savePreferences({ theme: theme.value })}
                                aria-pressed={active}
                                title={`${theme.label} — ${theme.description}`}
                                className={`group flex flex-col items-center gap-1.5 rounded-2xl border p-1.5 transition disabled:opacity-50 ${
                                    active
                                        ? 'border-[var(--color-text-primary)] bg-[var(--color-surface-subtle)] ring-2 ring-[var(--color-text-primary)]/15'
                                        : 'border-[var(--color-border-default)] bg-[var(--color-surface-card)] hover:border-[var(--color-text-muted)]'
                                }`}
                            >
                                <div className={`relative flex h-12 w-20 items-center justify-center overflow-hidden rounded-xl border ${
                                    theme.value === 'dark'
                                        ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                                        : theme.value === 'light'
                                            ? 'border-zinc-200 bg-white text-zinc-700'
                                            : 'border-zinc-300 bg-gradient-to-r from-white from-50% to-zinc-900 to-50% text-zinc-500'
                                }`}>
                                    <Icon className="h-4 w-4" />
                                    {active && (
                                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-text-primary)] text-[var(--color-surface-background)]">
                                            <Check className="h-2.5 w-2.5" />
                                        </span>
                                    )}
                                </div>
                                <span className={`pb-0.5 text-[11px] font-medium ${active ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`}>
                                    {theme.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </Panel>
    );
};

const RegionalSection = ({ preferences, savePreferences, savingPrefKeys }) => (
    <Panel
        title="Language and regional preferences"
        description="Choose the language and regional formats used by supported AAGS features."
        icon={Globe}
    >
        <div className="divide-y divide-[var(--color-border-subtle)]">
            <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-semibold">Language</p>
                    <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">Interface display language</p>
                </div>
                <div className="w-full sm:w-64">
                    <Select
                        value="English"
                        disabled
                        options={[
                            { value: 'English', label: 'English' },
                        ]}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-semibold">Timezone</p>
                    <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">Used for dates and scheduled reminders</p>
                </div>
                <div className="w-full sm:w-64">
                    <Select
                        value={preferences.timezone}
                        disabled={savingPrefKeys.includes('timezone')}
                        onChange={(value) => savePreferences({ timezone: value })}
                        options={[
                            { value: 'Asia/Colombo', label: 'Sri Lanka (Asia/Colombo)' },
                            { value: 'Asia/Kolkata', label: 'India (Asia/Kolkata)' },
                            { value: 'Asia/Dubai', label: 'UAE (Asia/Dubai)' },
                            { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
                        ]}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <p className="text-sm font-semibold">Date format</p>
                    <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">How dates are displayed across AAGS</p>
                </div>
                <div className="w-full sm:w-64">
                    <Select
                        value={preferences.date_format}
                        disabled={savingPrefKeys.includes('date_format')}
                        onChange={(value) => savePreferences({ date_format: value })}
                        options={[
                            { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                            { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                            { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
                        ]}
                    />
                </div>
            </div>
        </div>

        <div className="mt-6 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]/70 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="h-4 w-4" />
                Date format preview
            </div>
            <p className="mt-2 text-lg font-semibold">
                {formatDate(
                    new Date(),
                    preferences.date_format,
                    preferences.timezone
                )}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Preview based on your selected date format and timezone.
            </p>
        </div>

        <p className="mt-5 text-xs leading-5 text-[var(--color-text-muted)]">
            Language is currently available in English only. Timezone and
            date-format preferences are saved to your account.
        </p>
    </Panel>
);

const MeetingsSection = ({
    preferences,
    savePreferences,
    savingPrefKeys,
    showNotice,
    accessToken,
}) => {
    const remindersEnabled = preferences.meeting_reminders_enabled;
    const reminderMinutes = preferences.meeting_reminder_minutes;

    const savingReminders = savingPrefKeys.includes(
        'meeting_reminders_enabled'
    );

    const savingMinutes = savingPrefKeys.includes(
        'meeting_reminder_minutes'
    );

    const [calendarStatus, setCalendarStatus] = useState({
        loading: true,
        connected: false,
        calendar: null,
    });

    const [connectingCalendar, setConnectingCalendar] = useState(false);
    const [disconnectingCalendar, setDisconnectingCalendar] = useState(false);

    const fetchCalendarStatus = useCallback(async () => {
        if (!accessToken) {
            setCalendarStatus({
                loading: false,
                connected: false,
                calendar: null,
            });
            return;
        }

        try {
            setCalendarStatus((previous) => ({
                ...previous,
                loading: true,
            }));

            const response = await fetch(
                `${API_BASE}/calendar/google/status`,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            const data = await readResponse(response);

            setCalendarStatus({
                loading: false,
                connected: Boolean(data.connected),
                calendar: data.calendar || null,
            });
        } catch (error) {
            setCalendarStatus({
                loading: false,
                connected: false,
                calendar: null,
            });

            showNotice('error', error.message);
        }
    }, [accessToken, showNotice]);

    useEffect(() => {
        fetchCalendarStatus();

        const params = new URLSearchParams(window.location.search);
        const calendarResult = params.get('calendar');

        if (calendarResult === 'connected') {
            showNotice(
                'success',
                'Google Calendar has been connected successfully.'
            );
            window.history.replaceState(
                {},
                document.title,
                window.location.pathname
            );
        } else if (calendarResult === 'cancelled') {
            showNotice(
                'error',
                'Google Calendar authorization was cancelled.'
            );
            window.history.replaceState(
                {},
                document.title,
                window.location.pathname
            );
        } else if (calendarResult === 'error') {
            showNotice(
                'error',
                'Google Calendar connection failed. Please try again.'
            );
            window.history.replaceState(
                {},
                document.title,
                window.location.pathname
            );
        }
    }, [fetchCalendarStatus, showNotice]);

    const connectGoogleCalendar = async () => {
        if (connectingCalendar) return;

        try {
            setConnectingCalendar(true);

            const response = await fetch(
                `${API_BASE}/calendar/google/connect`,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            const data = await readResponse(response);

            if (!data.authUrl) {
                throw new Error('Google authorization URL was not returned.');
            }

            window.location.assign(data.authUrl);
        } catch (error) {
            showNotice('error', error.message);
            setConnectingCalendar(false);
        }
    };

    const disconnectGoogleCalendar = async () => {
        if (disconnectingCalendar) return;

        const confirmed = window.confirm(
            'Disconnect Google Calendar from your AAGS account?'
        );

        if (!confirmed) return;

        try {
            setDisconnectingCalendar(true);

            const response = await fetch(
                `${API_BASE}/calendar/google/disconnect`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            const data = await readResponse(response);

            setCalendarStatus({
                loading: false,
                connected: false,
                calendar: null,
            });

            showNotice(
                'success',
                data.message || 'Google Calendar disconnected successfully.'
            );
        } catch (error) {
            showNotice('error', error.message);
        } finally {
            setDisconnectingCalendar(false);
        }
    };

    return (
        <>
            <Panel
                title="Meeting reminders"
                description="Configure reminders for your AAGS meeting requests and scheduled meetings."
                icon={CalendarDays}
            >
                <PreferenceRow
                    title="Enable meeting reminders"
                    description="Allow AAGS to use your reminder preference for upcoming meetings."
                >
                    <Switch
                        checked={remindersEnabled}
                        disabled={savingReminders}
                        label="Enable meeting reminders"
                        onChange={(value) =>
                            savePreferences({
                                meeting_reminders_enabled: value,
                            })
                        }
                    />
                </PreferenceRow>

                <div className="flex flex-col gap-3 border-b border-[var(--color-border-subtle)] py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <p className="text-sm font-semibold">
                            Reminder timing
                        </p>

                        <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">
                            Choose how long before a scheduled meeting you
                            would like to receive a reminder.
                        </p>
                    </div>

                    <div className="w-full shrink-0 sm:w-52">
                        <Select
                            value={String(reminderMinutes)}
                            disabled={!remindersEnabled || savingMinutes}
                            onChange={(value) =>
                                savePreferences({
                                    meeting_reminder_minutes: Number(value),
                                })
                            }
                            options={[
                                { value: '5', label: '5 minutes before' },
                                { value: '10', label: '10 minutes before' },
                                { value: '15', label: '15 minutes before' },
                                { value: '30', label: '30 minutes before' },
                                { value: '60', label: '1 hour before' },
                            ]}
                        />
                    </div>
                </div>

                <div className="mt-5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]/70 p-4">
                    <div className="flex items-start gap-3">
                        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-secondary)]" />

                        <div>
                            <p className="text-sm font-semibold">
                                Your reminder preference
                            </p>

                            <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">
                                {remindersEnabled
                                    ? `You have enabled meeting reminders, set for ${reminderMinutes} minutes before a meeting.`
                                    : 'Meeting reminders are currently disabled.'}
                            </p>
                        </div>
                    </div>
                </div>

                <p className="mt-5 text-xs leading-5 text-[var(--color-text-muted)]">
                    AAGS uses your saved reminder preferences through its
                    existing meeting reminder scheduler and in-app
                    notification workflow.
                </p>
            </Panel>

            <Panel
                title="Calendar integration"
                description="Connect your Google account to synchronize AAGS meetings with your calendar."
                icon={Calendar}
            >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)]">
                            <Calendar className="h-5 w-5 text-[var(--color-text-secondary)]" />
                        </div>

                        <div>
                            <p className="text-sm font-semibold">
                                Google Calendar
                            </p>

                            <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">
                                Synchronize your confirmed AAGS meetings
                                with your connected Google Calendar.
                            </p>
                        </div>
                    </div>

                    {calendarStatus.loading ? (
                        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Checking status...
                        </span>
                    ) : calendarStatus.connected ? (
                        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            Connected
                        </span>
                    ) : (
                        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                            Not connected
                        </span>
                    )}
                </div>

                {calendarStatus.connected && (
                    <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                        <div className="flex items-start gap-3">
                            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" />

                            <div>
                                <p className="text-sm font-semibold">
                                    Google account connected
                                </p>

                                <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">
                                    Your AAGS account is authorized to
                                    access Google Calendar.
                                </p>

                                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                                    Calendar: {calendarStatus.calendar?.calendar_id || 'primary'}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={fetchCalendarStatus}
                        disabled={calendarStatus.loading}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-subtle)] disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${calendarStatus.loading ? 'animate-spin' : ''}`} />
                        Refresh status
                    </button>

                    {calendarStatus.connected ? (
                        <button
                            type="button"
                            onClick={disconnectGoogleCalendar}
                            disabled={disconnectingCalendar || calendarStatus.loading}
                            className="inline-flex items-center justify-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-500/15 disabled:opacity-50 dark:text-red-300"
                        >
                            {disconnectingCalendar
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <LogOut className="h-4 w-4" />
                            }
                            {disconnectingCalendar
                                ? 'Disconnecting...'
                                : 'Disconnect Google Calendar'}
                        </button>
                    ) : (
                        <PrimaryButton
                            onClick={connectGoogleCalendar}
                            loading={connectingCalendar}
                            disabled={calendarStatus.loading}
                        >
                            <Calendar className="h-4 w-4" />
                            Connect Google Calendar
                        </PrimaryButton>
                    )}
                </div>

                <p className="mt-5 text-xs leading-5 text-[var(--color-text-muted)]">
                    You can disconnect your Google account at any time.
                    Calendar synchronization will be handled by the
                    respective AAGS meeting pages when that functionality
                    is enabled.
                </p>
            </Panel>
        </>
    );
};

const AcademicSection = ({ profile }) => {
    const courses = profile?.courses || [];

    return (
        <>
            <Panel
                title="Institutional information"
                description="Academic and departmental information associated with your account."
                icon={GraduationCap}
            >
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <InfoTile label="Role" value={profile?.role} icon={Shield} />
                    <InfoTile label="User ID" value={profile?.user_id} icon={KeyRound} />
                    <InfoTile label="Department" value={profile?.department_name || 'Not assigned'} icon={Building2} />
                    {profile?.department_id && (
                        <InfoTile label="Department ID" value={profile.department_id} icon={Building2} />
                    )}
                </div>
            </Panel>

            {profile?.role === 'Student' && (
                <Panel
                    title="Enrolled courses"
                    description={`${courses.length} course${courses.length === 1 ? '' : 's'} returned for your student account.`}
                    icon={BookOpen}
                >
                    {courses.length === 0 ? (
                        <EmptyState
                            title="No courses found"
                            description="There are currently no enrolled courses associated with this account."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[550px] text-left text-sm">
                                <thead>
                                    <tr className="border-b border-[var(--color-border-default)] text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
                                        <th className="px-3 py-3 font-semibold">Course</th>
                                        <th className="px-3 py-3 font-semibold">Course name</th>
                                        <th className="px-3 py-3 font-semibold">Credits</th>
                                        <th className="px-3 py-3 font-semibold">Semester</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {courses.map((course) => (
                                        <tr key={course.course_id} className="border-b border-[var(--color-border-subtle)] last:border-0">
                                            <td className="px-3 py-4 font-semibold">{course.course_code}</td>
                                            <td className="px-3 py-4 text-[var(--color-text-secondary)]">{course.course_name}</td>
                                            <td className="px-3 py-4">{course.credit ?? '—'}</td>
                                            <td className="px-3 py-4">{course.semester ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Panel>
            )}
        </>
    );
};

const FeatureUnavailable = ({ title, description }) => (
    <div className="flex items-start gap-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)]/70 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
        <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">{description}</p>
            <span className="mt-3 inline-flex rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-card)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)]">
                Not available yet
            </span>
        </div>
    </div>
);

const ComingSoonSection = ({ title, description, icon: Icon }) => (
    <Panel title={title} description={description} icon={Icon}>
        <FeatureUnavailable
            title="Meeting settings are not connected"
            description="The current backend does not expose meeting reminder or calendar preference endpoints. No settings are being simulated or saved here."
        />
    </Panel>
);

const PrivacySection = () => (
    <Panel
        title="Account information"
        description="How account information is used within AAGS."
        icon={Lock}
    >
        <div className="space-y-4">
            <InfoBlock
                title="Profile information"
                description="Your name, email address, and role are used to identify your account within the system."
            />
            <InfoBlock
                title="Institutional information"
                description="Departmental and academic information is used by authorized AAGS workflows."
            />
            <InfoBlock
                title="Role-based access"
                description="Access to protected modules and records is controlled by the authenticated user's role and backend authorization."
            />
            <InfoBlock
                title="Sensitive records"
                description="Medical and other restricted records should only be accessible through the relevant authorized backend permissions."
            />
        </div>
    </Panel>
);

const InfoBlock = ({ title, description }) => (
    <div className="border-b border-[var(--color-border-subtle)] pb-4 last:border-0 last:pb-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-sm leading-5 text-[var(--color-text-muted)]">{description}</p>
    </div>
);

const AccessibilitySection = ({ largeText, reduceMotion, updateAccessibility }) => (
    <Panel
        title="Accessibility preferences"
        description="Adjust the interface to make AAGS more comfortable to use."
        icon={Eye}
    >
        <PreferenceRow
            title="Larger interface text"
            description="Enable the larger-text preference across supported AAGS styles."
        >
            <Switch
                checked={largeText}
                label="Larger interface text"
                onChange={(value) => updateAccessibility('largeText', value)}
            />
        </PreferenceRow>

        <PreferenceRow
            title="Reduce animations"
            description="Reduce decorative motion and transitions where supported."
            last
        >
            <Switch
                checked={reduceMotion}
                label="Reduce animations"
                onChange={(value) => updateAccessibility('reduceMotion', value)}
            />
        </PreferenceRow>
    </Panel>
);

const DataSection = ({ profile, onExport }) => (
    <Panel
        title="Your data"
        description="Review and export the information associated with your AAGS account."
        icon={Database}
    >
        <div className="space-y-4">
            <InfoBlock
                title="Profile information"
                description="Your account identity, email address, role, department, and profile picture URL."
            />

            <InfoBlock
                title="Academic information"
                description={
                    profile?.role === 'Student'
                        ? "Your department, academic details, and enrolled courses."
                        : "Your departmental and institutional account information, where applicable."
                }
            />

            <InfoBlock
                title="Preferences"
                description="Your notification, theme, language, timezone, date-format, and accessibility preferences."
            />

            <InfoBlock
                title="System activity"
                description="Administrative audit records and other system activity are not included in this account export."
            />
        </div>

        <div className="mt-6 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)]/70 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <Database className="h-5 w-5 text-[var(--color-text-secondary)]" />
                        <h4 className="text-sm font-semibold">
                            Download your account data
                        </h4>
                    </div>

                    <p className="mt-2 text-sm leading-5 text-[var(--color-text-muted)]">
                        Download your available account information and preferences
                        as an Excel workbook (.xlsx). Student exports also include
                        enrolled course information.
                    </p>
                </div>

                <PrimaryButton onClick={onExport}>
                    <Download className="h-4 w-4" />
                    Download
                </PrimaryButton>
            </div>
        </div>
    </Panel>
);

const HelpSection = () => (
    <Panel
        title="Help and support"
        description="Information about getting assistance with AAGS."
        icon={HelpCircle}
    >
        <div className="space-y-4">
            <InfoBlock title="Account access" description="Contact your AAGS administrator if you cannot sign in or believe your account role is incorrect." />
            <InfoBlock title="Profile and preferences" description="You can update your profile and supported preferences from the settings sections." />
            <InfoBlock title="Technical problems" description="When reporting a problem, include the page name, the action you attempted, and the error message. Do not send your password." />
        </div>

        <div className="mt-6">
            <FeatureUnavailable
                title="Support ticket submission"
                description="A support-ticket API or verified support contact has not been configured in the supplied backend."
            />
        </div>
    </Panel>
);

const AboutSection = ({ profile }) => (
    <Panel
        title="About AAGS"
        description="Academic & Administrative Governance System."
        icon={Info}
    >
        <div className="flex flex-col items-center py-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] text-3xl font-black">
                A
            </div>
            <h3 className="mt-5 text-2xl font-bold tracking-tight">AAGS</h3>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Academic & Administrative Governance System
            </p>
            <div className="mt-6 space-y-1 text-sm text-[var(--color-text-secondary)]">
                <p className="font-semibold">University of Colombo</p>
                <p>Faculty of Technology</p>
                {profile?.department_name && <p>{profile.department_name}</p>}
            </div>
            <span className="mt-6 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                Version 1.0.0
            </span>
        </div>
    </Panel>
);

const EmptyState = ({ title, description }) => (
    <div className="rounded-xl border border-dashed border-[var(--color-border-default)] px-5 py-10 text-center">
        <Database className="mx-auto h-7 w-7 text-[var(--color-text-muted)]" />
        <p className="mt-3 text-sm font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--color-text-muted)]">{description}</p>
    </div>
);

const LoadingPanel = () => (
    <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-surface-card)] shadow-2xs">
        <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[var(--color-text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--color-text-secondary)]">Loading your settings...</p>
        </div>
    </div>
);

export default Settings;