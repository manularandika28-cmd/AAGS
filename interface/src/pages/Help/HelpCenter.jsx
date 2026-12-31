import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
    BookOpen,
    HelpCircle,
    Headset,
    Bug,
    Info,
    Search,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    LayoutDashboard,
    Users,
    CalendarDays,
    ClipboardList,
    FileText,
    Settings,
    ShieldCheck,
    GraduationCap,
    Stethoscope,
    Bell,
    Moon,
    Sun,
    AlertCircle,
    Menu,
    X,
    ChevronDown,
    Mail
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import useTheme from '../../hooks/useTheme';

import '../../styles/theme.css';
import '../../styles/components.css';
import '../../styles/layout.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL
    ? `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/api/support`
    : 'http://localhost:3000/api/support';

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'admin@uoc.lk';

const dashboardRoutes = {
    student: '/student/dashboard',
    lecturer: '/lecturer/dashboard',
    hod: '/hod/dashboard',
    dean: '/dean/dashboard',
    admin: '/admin/dashboard',
    'medical officer': '/medical-officer/dashboard'
};

const helpSections = [
    {
        id: 'guide',
        title: 'User Guides',
        shortTitle: 'User Guides',
        description:
            'Role-specific instructions and practical workflows for using AAGS.',
        icon: BookOpen
    },
    {
        id: 'faqs',
        title: 'Frequently Asked Questions',
        shortTitle: 'FAQs',
        description:
            'Find answers to common questions about accounts, meetings, medical workflows, and notifications.',
        icon: HelpCircle
    },
    {
        id: 'contact',
        title: 'Contact Support',
        shortTitle: 'Contact Support',
        description:
            'Guidance for reporting access problems, technical issues, and unexpected application behaviour.',
        icon: Headset
    },
    {
        id: 'report-problem',
        title: 'Report a Problem',
        shortTitle: 'Report Issue',
        description:
            'Prepare a structured problem report with the information needed to investigate an issue.',
        icon: Bug
    },
    {
        id: 'about',
        title: 'About AAGS',
        shortTitle: 'About',
        description:
            'Learn about the purpose, features, and role-based structure of the AAGS platform.',
        icon: Info
    }
];

const roleGuides = {
    Student: {
        title: 'Student Guide',
        description:
            'Instructions for student dashboards, lecturer meetings, medical submissions, academic records, and account preferences.',
        sections: [
            {
                title: 'Student Dashboard',
                description:
                    'The Student Dashboard is your primary workspace for accessing available academic and student-support features.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your registered university account.',
                    'Verify that your account details and department information are correct.',
                    'Use the application navigation to open Meetings, Medical Hub, Academic Records, and other available features.',
                    'Review dashboard summaries and notifications for updates requiring your attention.'
                ]
            },
            {
                title: 'Meeting Scheduler',
                description:
                    'Use the meeting workflow to request an appointment with a lecturer and follow its progress.',
                icon: CalendarDays,
                items: [
                    'Open Meetings and select the Request Meeting option.',
                    'Choose the lecturer you want to meet.',
                    'Enter your preferred date and time.',
                    'Provide a clear and concise purpose for the meeting.',
                    'Submit the request and check its status regularly.',
                    'Review any lecturer response, approved time, or alternative meeting details.'
                ]
            },
            {
                title: 'Medical Hub',
                description:
                    'Submit medical absence or excuse requests with the required details and supporting documents.',
                icon: Stethoscope,
                items: [
                    'Open Medical Hub and create a new medical submission.',
                    'Enter an accurate description of the reason for the submission.',
                    'Provide the applicable start date and end date.',
                    'Attach clear and legible supporting documentation when required.',
                    'Submit the request and review its status in the application.',
                    'Check for updates or requests for further review as the submission progresses.'
                ]
            },
            {
                title: 'Academic Records',
                description:
                    'Review academic information available through your account.',
                icon: GraduationCap,
                items: [
                    'Open Academic Records from the application navigation.',
                    'Check the displayed module, semester, and grade information.',
                    'If a record is missing or appears incorrect, note the module code and relevant academic term.',
                    'Contact faculty administration through official channels to report an academic record discrepancy.'
                ]
            },
            {
                title: 'Notifications and Settings',
                description:
                    'Use application notifications and account preferences to stay informed.',
                icon: Settings,
                items: [
                    'Open the notification bell to review recent workflow updates.',
                    'Select a notification when available to navigate to the relevant item.',
                    'Review your account preferences through Settings.',
                    'Use the theme toggle in the application header to switch between light and dark mode.'
                ]
            }
        ]
    },
    Lecturer: {
        title: 'Lecturer Guide',
        description:
            'Instructions for managing academic activities, student meeting requests, and application notifications.',
        sections: [
            {
                title: 'Lecturer Dashboard',
                description:
                    'The Lecturer Dashboard provides an overview of available lecturer functions and pending activities.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your assigned lecturer account.',
                    'Review your assigned modules, groups, and available dashboard information.',
                    'Check pending student meeting requests and relevant notifications.',
                    'Use the application navigation to access attendance and meeting management features.'
                ]
            },
            {
                title: 'Attendance Management',
                description:
                    'Record attendance for the appropriate academic session.',
                icon: ClipboardList,
                items: [
                    'Open the attendance management section.',
                    'Select the relevant course, cohort, or academic group.',
                    'Choose the correct session date.',
                    'Mark attendance accurately for the students listed.',
                    'Review the attendance entries and totals before saving.',
                    'Confirm that the saved attendance information is correct.'
                ]
            },
            {
                title: 'Meeting Management',
                description:
                    'Review student meeting requests and respond to the proposed meeting details.',
                icon: CalendarDays,
                items: [
                    'Open Meetings or the meeting requests section.',
                    'Review the student information and stated purpose.',
                    'Inspect the proposed date and time.',
                    'Approve the request, propose an alternative, or decline according to the available workflow options.',
                    'Provide a clear response when additional information is useful.',
                    'Verify that the request status reflects your action.'
                ]
            },
            {
                title: 'Notifications and Settings',
                description:
                    'Stay informed about student requests and manage available preferences.',
                icon: Bell,
                items: [
                    'Review notifications for new meeting requests and workflow updates.',
                    'Open relevant notifications to access the associated records.',
                    'Use Settings to manage supported account preferences.',
                    'Switch between light and dark mode using the application theme toggle.'
                ]
            }
        ]
    },
    HOD: {
        title: 'HOD Guide',
        description:
            'Instructions for department-level oversight, medical reviews, meeting workflows, and operational notifications.',
        sections: [
            {
                title: 'Department Dashboard',
                description:
                    'The HOD Dashboard provides department-scoped summaries and access to departmental workflows.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your assigned Head of Department account.',
                    'Review department-level counters and pending activities.',
                    'Check the departmental review queues available to your account.',
                    'Use the dashboard navigation to open the relevant management workflow.',
                    'Refer items requiring higher-level input to the appropriate faculty workflow.'
                ]
            },
            {
                title: 'Meeting Requests',
                description:
                    'Review and manage meeting-related items available to the department.',
                icon: CalendarDays,
                items: [
                    'Open the meeting requests section.',
                    'Review the requester details and stated purpose.',
                    'Check the requested date, time, and current workflow status.',
                    'Use the available actions to respond to the request.',
                    'Verify the resulting status in the meeting list.'
                ]
            },
            {
                title: 'Medical Review',
                description:
                    'Review departmental medical submissions and forward cases through the configured workflow.',
                icon: Stethoscope,
                items: [
                    'Open the medical submissions or review section.',
                    'Inspect the student description and submitted date range.',
                    'Review available supporting documents.',
                    'Check the submission for completeness and consistency.',
                    'Use the available review action to proceed with the case.',
                    'Forward eligible submissions for the next required stage, such as Dean consultation or Medical Officer review.',
                    'Verify the updated submission status after completing your action.'
                ]
            },
            {
                title: 'Notifications and Settings',
                description:
                    'Manage department-related alerts and supported application preferences.',
                icon: Bell,
                items: [
                    'Review notifications for new submissions and pending departmental actions.',
                    'Open notifications to inspect the related records.',
                    'Review and clear alerts as appropriate.',
                    'Use Settings to manage supported account preferences.',
                    'Switch between light and dark mode using the application theme toggle.'
                ]
            }
        ]
    },
    Dean: {
        title: 'Dean Guide',
        description:
            'Faculty-level instructions for dashboard oversight, meeting requests, medical consultations, and account settings.',
        sections: [
            {
                title: 'Dean Dashboard',
                description:
                    'The Dean Dashboard provides a faculty-level overview and access to Dean-enabled workflows.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your assigned Dean account.',
                    'Review the faculty-wide dashboard summaries and counters.',
                    'Open Meeting Requests or Medical Consultations through the available application navigation.',
                    'Review pending items and workflow updates requiring faculty-level attention.',
                    'If a required module is unavailable, contact the AAGS administrator to verify your account permissions.'
                ]
            },
            {
                title: 'Meeting Requests',
                description:
                    'Review and act on meeting requests available to the Dean role.',
                icon: CalendarDays,
                items: [
                    'Open the Meeting Requests section from the Dean Dashboard or application navigation.',
                    'Inspect the requester information and meeting purpose.',
                    'Review the proposed or existing meeting date and time.',
                    'Check the current request status and any previous responses.',
                    'Apply the decision action permitted by the current workflow.',
                    'Re-check the request list to confirm that the updated status is displayed.'
                ]
            },
            {
                title: 'Medical Consultations',
                description:
                    'Provide faculty-level consultation on medical submissions referred through the configured workflow.',
                icon: Stethoscope,
                items: [
                    'Open Medical Consultations.',
                    'Select the referred medical submission.',
                    'Review the student description, date range, and available supporting documents.',
                    'Check the departmental review information when available.',
                    'Enter concise and objective consultation notes related to the case.',
                    'Save the consultation using the available application action.',
                    'Verify that the submission has advanced to the expected next stage.'
                ]
            },
            {
                title: 'Notifications',
                description:
                    'Use notifications to track faculty-level requests, escalations, and workflow updates.',
                icon: Bell,
                items: [
                    'Open the notification bell in the application header.',
                    'Review alerts relating to meeting requests and medical consultations.',
                    'Select available notifications to open the related workflow.',
                    'Check for new items requiring review or action.'
                ]
            },
            {
                title: 'Account Settings',
                description:
                    'Manage supported display preferences and account options.',
                icon: Settings,
                items: [
                    'Open Settings through the application navigation.',
                    'Review the preferences available to your account.',
                    'Use the theme toggle in the header to switch between light and dark mode.',
                    'Sign out using the application account controls when your session is complete.'
                ]
            }
        ]
    },
    Admin: {
        title: 'Administrator Guide',
        description:
            'Instructions for account governance, approvals, audit inspection, system configuration, and role-based access control.',
        sections: [
            {
                title: 'Administrator Dashboard',
                description:
                    'The Administrator Dashboard provides access to administrative summaries and system management features.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your assigned administrator account.',
                    'Review pending approvals and account status information.',
                    'Inspect recent activity and available system summaries.',
                    'Use the administrative navigation to access account management and configuration features.',
                    'Investigate reported system issues using the relevant administrative tools.'
                ]
            },
            {
                title: 'User Management',
                description:
                    'Manage institutional user accounts and their associated details.',
                icon: Users,
                items: [
                    'Open the User Management section.',
                    'Search for the relevant account using available identifying fields.',
                    'Verify the institutional identity before modifying account information.',
                    'Review the current account details and assigned role.',
                    'Apply permitted account updates or status changes.',
                    'Confirm that the saved account information is correct.'
                ]
            },
            {
                title: 'Pending Approvals',
                description:
                    'Review registration and access requests before approving or rejecting them.',
                icon: CheckCircle2,
                items: [
                    'Open Pending Approvals from the administrator navigation.',
                    'Inspect the applicant details and requested account role.',
                    'Verify the information required for institutional account eligibility.',
                    'Approve eligible requests using the available action.',
                    'Reject requests that do not meet the required conditions and provide a reason when supported.',
                    'Confirm that the request status has been updated.'
                ]
            },
            {
                title: 'Audit Trail',
                description:
                    'Inspect recorded system activity to support administration, investigation, and accountability.',
                icon: FileText,
                items: [
                    'Open the Audit Trail or audit log section.',
                    'Review the available actor, action, and timestamp information.',
                    'Use available filters to narrow the records by user, action, or date range.',
                    'Inspect relevant events when investigating a reported problem.',
                    'Record the relevant audit details when escalating a technical issue.'
                ]
            },
            {
                title: 'System Configuration',
                description:
                    'Manage supported platform settings and administrative parameters.',
                icon: Settings,
                items: [
                    'Open the system configuration section.',
                    'Review the current parameter values before making changes.',
                    'Confirm that a proposed change is appropriate for the intended workflow.',
                    'Apply changes only through the available administrative controls.',
                    'Verify the resulting behaviour after configuration changes.',
                    'Document or communicate important changes through the appropriate institutional process.'
                ]
            },
            {
                title: 'Roles and Permissions',
                description:
                    'Maintain role-based access and ensure users receive only the permissions required for their responsibilities.',
                icon: ShieldCheck,
                items: [
                    'Review the account role and associated access permissions.',
                    'Confirm that role assignments match the user’s institutional responsibilities.',
                    'Apply role changes only when authorized.',
                    'Check the affected routes and features after changing access permissions.',
                    'Test the affected dashboard using an appropriate account.',
                    'Investigate unexpected access or permission failures.'
                ]
            }
        ]
    },
    'Medical Officer': {
        title: 'Medical Officer Guide',
        description:
            'Instructions for reviewing medical submissions, examining consultation notes, and recording final decisions.',
        sections: [
            {
                title: 'Medical Officer Dashboard',
                description:
                    'The Medical Officer Dashboard provides access to medical submissions awaiting review.',
                icon: LayoutDashboard,
                items: [
                    'Sign in using your assigned Medical Officer account.',
                    'Review the dashboard summary for pending medical reviews.',
                    'Open Medical Reviews to access submissions awaiting a decision.',
                    'Prioritize the available review queue according to the applicable institutional process.'
                ]
            },
            {
                title: 'Medical Reviews',
                description:
                    'Review the submitted information and record the appropriate final decision.',
                icon: Stethoscope,
                items: [
                    'Open Medical Reviews.',
                    'Select the submission requiring review.',
                    'Inspect the student description and submitted date range.',
                    'Review the available supporting documents.',
                    'Read departmental review information and Dean consultation notes when available.',
                    'Evaluate the submission according to the applicable institutional requirements.',
                    'Record the final decision using the available application action.',
                    'Verify that the updated submission status is displayed.'
                ]
            },
            {
                title: 'Notifications and Settings',
                description:
                    'Manage review alerts and supported account preferences.',
                icon: Bell,
                items: [
                    'Check notifications for newly referred medical submissions.',
                    'Open relevant alerts to access the associated review.',
                    'Review your account preferences through Settings.',
                    'Use the application theme toggle to switch between light and dark mode.'
                ]
            }
        ]
    }
};

const faqItems = [
    {
        id: 'login',
        category: 'Account',
        question: 'How do I log in to AAGS?',
        answer:
            'Sign in on the Login page using your registered credentials. You are routed to the dashboard matching your assigned role.'
    },
    {
        id: 'forgot-password',
        category: 'Account',
        question: 'What should I do if I forget my password?',
        answer:
            'Use Forgot Password on the Login page if the feature is enabled, or contact your faculty AAGS administrator through official channels.'
    },
    {
        id: 'page-access',
        category: 'Account',
        question: 'Why can I not access a particular page?',
        answer:
            'AAGS enforces role-based access control. If a route is missing or access is denied, verify your assigned role and contact your faculty administrator if the problem persists.'
    },
    {
        id: 'request-meeting',
        category: 'Meetings',
        question: 'How can a student request a meeting?',
        answer:
            'Open the Meetings section, choose a lecturer, select a preferred date and time, enter the meeting purpose, and submit the request.'
    },
    {
        id: 'meeting-status',
        category: 'Meetings',
        question: 'How can I check my meeting status?',
        answer:
            'Open Meetings to review the current request status, lecturer response, and confirmed meeting details when available.'
    },
    {
        id: 'meeting-declined',
        category: 'Meetings',
        question: 'What happens if my meeting request is declined?',
        answer:
            'Review the lecturer response and request details. If another meeting is needed, submit a new request using the available meeting workflow.'
    },
    {
        id: 'submit-medical',
        category: 'Medical',
        question: 'How can a student submit a medical request?',
        answer:
            'Open Medical Hub, enter the description and applicable dates, attach supporting documents when required, and submit the request.'
    },
    {
        id: 'medical-forwarded',
        category: 'Medical',
        question: 'What happens after a medical submission is forwarded?',
        answer:
            'Depending on the configured workflow, a submission may proceed through departmental review, Dean consultation, and Medical Officer review.'
    },
    {
        id: 'medical-status',
        category: 'Medical',
        question: 'How can I check the status of a medical submission?',
        answer:
            'Open the medical submission section and review the status displayed for your submitted request. Check notifications for relevant workflow updates.'
    },
    {
        id: 'notifications',
        category: 'Notifications',
        question: 'Where can I see my notifications?',
        answer:
            'Use the notification bell in the main application header to review recent updates and open related workflow items.'
    },
    {
        id: 'theme-toggle',
        category: 'Appearance',
        question: 'How do I switch between light and dark mode?',
        answer:
            'Use the theme toggle in the application header. The theme is managed through the application theme system.'
    },
    {
        id: 'preferences',
        category: 'Account',
        question: 'How do I update my preferences?',
        answer:
            'Open Settings from your account navigation to review and manage the preferences supported by your account.'
    }
];

const faqCategories = [
    'All',
    'Account',
    'Meetings',
    'Medical',
    'Notifications',
    'Appearance'
];

const inputStyle = {
    background: 'var(--component-bg)',
    color: 'var(--component-text)',
    border: '1px solid var(--component-border)'
};

function makeId(value) {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

function resolveGuide(role) {
    if (!role) return null;
    if (roleGuides[role]) return roleGuides[role];
    const match = Object.keys(roleGuides).find(
        key => key.toLowerCase() === role.toLowerCase()
    );
    return match ? roleGuides[match] : null;
}

function resolveDashboardRoute(role) {
    if (!role) return null;
    return dashboardRoutes[role.trim().toLowerCase()] || null;
}

function formatTicketDate(value) {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date unavailable';
    return date.toLocaleString();
}

function getStatusClasses(status) {
    const normalized = (status || '').toLowerCase();
    if (normalized === 'resolved' || normalized === 'closed') {
        return 'bg-green-500/10 text-green-700 dark:text-green-400';
    }
    if (normalized === 'under review') {
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-400';
    }
    return 'bg-blue-500/10 text-blue-700 dark:text-blue-400';
}

function TicketCard({
    ticket,
    isAdmin,
    isEditing,
    isUpdating,
    draftStatus,
    draftResponse,
    onStatusChange,
    onResponseChange,
    onStartEdit,
    onCancelEdit,
    onSave
}) {
    return (
        <article
            className={
                isAdmin
                    ? 'help-panel help-ticket-card p-5 sm:p-6'
                    : 'help-ticket-card'
            }
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p
                        className={
                            isAdmin
                                ? 'text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400'
                                : 'text-xs text-[var(--component-text-muted)]'
                        }
                    >
                        Ticket #{ticket.ticket_id}
                    </p>

                    <h3
                        className={
                            isAdmin
                                ? 'text-base sm:text-lg font-semibold mt-1 break-words'
                                : 'text-sm sm:text-base font-semibold mt-1 break-words'
                        }
                    >
                        {ticket.subject}
                    </h3>
                </div>

                <span className={`help-status ${getStatusClasses(ticket.status)}`}>
                    {ticket.status}
                </span>
            </div>

            {isAdmin ? (
                <>
                    <div className="help-ticket-meta mt-5">
                        <div>
                            <span>Submitted by</span>
                            <p>
                                {ticket.role || 'User'} · User ID {ticket.user_id}
                            </p>
                        </div>

                        <div>
                            <span>Category</span>
                            <p>{ticket.category}</p>
                        </div>

                        <div>
                            <span>Created</span>
                            <p>{formatTicketDate(ticket.created_at)}</p>
                        </div>

                        <div>
                            <span>Affected page</span>
                            <p>{ticket.affected_page || 'Not specified'}</p>
                        </div>
                    </div>

                    <div className="help-ticket-description">
                        <p className="text-xs font-semibold mb-2">
                            Problem Description
                        </p>
                        <p className="text-sm leading-7 whitespace-pre-wrap text-[var(--component-text-secondary)]">
                            {ticket.description}
                        </p>
                    </div>

                    {isEditing ? (
                        <div className="help-ticket-editor">
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Ticket Status
                                </label>
                                <select
                                    value={draftStatus}
                                    onChange={event => onStatusChange(event.target.value)}
                                    className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
                                    style={inputStyle}
                                >
                                    <option value="Open">Open</option>
                                    <option value="Under Review">Under Review</option>
                                    <option value="Resolved">Resolved</option>
                                    <option value="Closed">Closed</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Administrator Response
                                </label>
                                <textarea
                                    rows={4}
                                    value={draftResponse}
                                    onChange={event => onResponseChange(event.target.value)}
                                    placeholder="Enter a response for the user..."
                                    className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none resize-y"
                                    style={inputStyle}
                                />
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={onCancelEdit}
                                    className="app-button justify-center"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    onClick={onSave}
                                    disabled={isUpdating}
                                    className="app-button app-button-primary justify-center"
                                >
                                    {isUpdating ? 'Sending...' : 'Save Response'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-5 space-y-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--component-text-muted)] mb-2">
                                    Administrator Response
                                </p>

                                {ticket.admin_response?.trim() ? (
                                    <div className="help-ticket-response">
                                        <p className="text-sm leading-7 whitespace-pre-wrap text-[var(--component-text-secondary)]">
                                            {ticket.admin_response}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-sm text-[var(--component-text-muted)]">
                                        No administrator response yet.
                                    </p>
                                )}
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={onStartEdit}
                                    className="app-button app-button-primary justify-center"
                                >
                                    Edit Ticket
                                </button>
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <>
                    <p className="text-xs text-[var(--component-text-secondary)] mt-3">
                        {ticket.category}
                        {' · '}
                        {formatTicketDate(ticket.created_at)}
                    </p>

                    <p className="text-sm leading-7 mt-4 whitespace-pre-wrap text-[var(--component-text-secondary)]">
                        {ticket.description}
                    </p>

                    {ticket.admin_response && (
                        <div className="help-ticket-response mt-4">
                            <p className="text-xs font-semibold mb-2">
                                Administrator Response
                            </p>
                            <p className="text-sm leading-7 whitespace-pre-wrap text-[var(--component-text-secondary)]">
                                {ticket.admin_response}
                            </p>
                        </div>
                    )}
                </>
            )}
        </article>
    );
}

export default function HelpCenter() {
    const { section = 'guide' } = useParams();
    const navigate = useNavigate();

    const { user, accessToken } = useAuth();
    const { isLight, toggle } = useTheme();

    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [openFaq, setOpenFaq] = useState([]);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [report, setReport] = useState({
        title: '',
        category: 'Other',
        description: '',
        page: ''
    });

    const [reportError, setReportError] = useState('');
    const [reportSuccess, setReportSuccess] = useState('');
    const [submittingTicket, setSubmittingTicket] = useState(false);

    const [myTickets, setMyTickets] = useState([]);
    const [allTickets, setAllTickets] = useState([]);

    const [ticketsLoading, setTicketsLoading] = useState(false);
    const [ticketsError, setTicketsError] = useState('');

    const [adminResponses, setAdminResponses] = useState({});
    const [ticketStatuses, setTicketStatuses] = useState({});
    const [editingTicket, setEditingTicket] = useState(null);
    const [updatingTicket, setUpdatingTicket] = useState(null);

    const role = user?.role || '';
    const isAdmin = role.toLowerCase() === 'admin';

    useEffect(() => {
        setMobileMenuOpen(false);
        setSearch('');
        setSelectedCategory('All');
        setOpenFaq([]);
        setReportError('');
    }, [section]);

    const supportFetch = useCallback(
        async (endpoint, options = {}) => {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                ...options,
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    ...(accessToken
                        ? { Authorization: `Bearer ${accessToken}` }
                        : {}),
                    ...options.headers
                }
            });

            const rawText = await response.text();
            let data = {};
            if (rawText) {
                try {
                    data = JSON.parse(rawText);
                } catch {
                    data = { message: rawText };
                }
            }

            if (!response.ok) {
                throw new Error(
                    data.message ||
                        data.error ||
                        `Support request failed (${response.status}).`
                );
            }

            return data;
        },
        [accessToken]
    );

    const fetchMyTickets = useCallback(
        async signal => {
            setTicketsLoading(true);
            setTicketsError('');

            try {
                const data = await supportFetch('/my', { signal });
                if (signal?.aborted) return;
                setMyTickets(Array.isArray(data) ? data : data.tickets || []);
            } catch (error) {
                if (error?.name === 'AbortError' || signal?.aborted) return;
                setTicketsError(error.message);
            } finally {
                if (!signal?.aborted) setTicketsLoading(false);
            }
        },
        [supportFetch]
    );

    const fetchAllTickets = useCallback(
        async signal => {
            setTicketsLoading(true);
            setTicketsError('');

            try {
                const data = await supportFetch('/admin', { signal });
                if (signal?.aborted) return;
                const tickets = Array.isArray(data) ? data : data.tickets || [];

                setAllTickets(tickets);
                setTicketStatuses(
                    Object.fromEntries(
                        tickets.map(ticket => [ticket.ticket_id, ticket.status])
                    )
                );
                setAdminResponses(
                    Object.fromEntries(
                        tickets.map(ticket => [
                            ticket.ticket_id,
                            ticket.admin_response || ''
                        ])
                    )
                );
            } catch (error) {
                if (error?.name === 'AbortError' || signal?.aborted) return;
                setTicketsError(error.message);
            } finally {
                if (!signal?.aborted) setTicketsLoading(false);
            }
        },
        [supportFetch]
    );

    const handleSubmitTicket = async event => {
        event.preventDefault();

        if (!report.title.trim() || !report.description.trim()) {
            setReportError(
                'Please enter both a problem title and description.'
            );
            return;
        }

        setSubmittingTicket(true);
        setReportError('');
        setReportSuccess('');

        try {
            await supportFetch('/', {
                method: 'POST',
                body: JSON.stringify({
                    category: report.category,
                    subject: report.title.trim(),
                    description: report.description.trim(),
                    affectedPage: report.page.trim()
                })
            });

            setReport({
                title: '',
                category: 'Other',
                description: '',
                page: ''
            });

            setReportSuccess(
                'Your support ticket has been submitted successfully.'
            );

            await fetchMyTickets();
        } catch (error) {
            setReportError(error.message);
        } finally {
            setSubmittingTicket(false);
        }
    };

    const handleUpdateTicket = async ticketId => {
        setUpdatingTicket(ticketId);
        setTicketsError('');

        try {
            await supportFetch(`/admin/${ticketId}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    status: ticketStatuses[ticketId] || 'Open',
                    adminResponse: adminResponses[ticketId] || ''
                })
            });

            await fetchAllTickets();
            setEditingTicket(null);
        } catch (error) {
            setTicketsError(error.message);
        } finally {
            setUpdatingTicket(null);
        }
    };

    useEffect(() => {
        if (!accessToken || !role) return;

        const controller = new AbortController();
        if (role.toLowerCase() === 'admin') {
            fetchAllTickets(controller.signal);
        } else {
            fetchMyTickets(controller.signal);
        }

        return () => controller.abort();
    }, [accessToken, role, fetchAllTickets, fetchMyTickets]);

    const dashboardPath = resolveDashboardRoute(role);

    const activeSection =
        helpSections.find(item => item.id === section) || helpSections[0];

    const guide = resolveGuide(role) || {
        title: 'User Guide',
        description:
            'Instructions for the AAGS features enabled for your account.',
        sections: []
    };

    const filteredFaqs = useMemo(() => {
        const query = search.trim().toLowerCase();

        return faqItems.filter(item => {
            const matchesCategory =
                selectedCategory === 'All' || item.category === selectedCategory;

            const matchesQuery =
                !query ||
                `${item.category} ${item.question} ${item.answer}`
                    .toLowerCase()
                    .includes(query);

            return matchesCategory && matchesQuery;
        });
    }, [search, selectedCategory]);

    const initials = (user?.name || 'AAGS User')
        .trim()
        .split(/\s+/)
        .map(part => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    const goHome = () => {
        if (dashboardPath) {
            navigate(dashboardPath, { replace: true });
        } else if (window.history.length > 1) {
            navigate(-1);
        }
    };

    const navigateTo = id => {
        navigate(`/help/${id}`);
    };

    const updateReport = (field, value) => {
        setReportError('');
        setReportSuccess('');
        setReport(prev => ({ ...prev, [field]: value }));
    };

    const toggleFaq = id => {
        setOpenFaq(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const scrollToGuideSection = id => {
        document.getElementById(id)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    };

    const renderGuide = () => (
        <div className="space-y-6">
            <div className="help-panel p-5 sm:p-6">
                <div className="flex items-start gap-4">
                    <div className="help-icon-box">
                        <BookOpen size={21} />
                    </div>

                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            Role Documentation
                        </p>

                        <h2 className="text-xl sm:text-2xl font-bold mt-1">
                            {guide.title}
                        </h2>

                        <p className="text-sm leading-6 mt-2 text-[var(--component-text-secondary)] max-w-4xl">
                            {guide.description}
                        </p>
                    </div>
                </div>
            </div>

            {guide.sections.length > 0 && (
                <div className="help-guide-index">
                    <div className="flex items-center gap-2 mb-3">
                        <BookOpen
                            size={16}
                            className="text-[var(--component-text-muted)]"
                        />
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--component-text-muted)]">
                            On this page
                        </p>
                    </div>

                    <nav
                        aria-label="Guide sections"
                        className="flex flex-wrap gap-2"
                    >
                        {guide.sections.map((item, index) => (
                            <button
                                key={item.title}
                                type="button"
                                onClick={() =>
                                    scrollToGuideSection(makeId(item.title))
                                }
                                className="help-guide-index-link"
                            >
                                <span>
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                {item.title}
                            </button>
                        ))}
                    </nav>
                </div>
            )}

            <div className="space-y-5">
                {guide.sections.map((item, index) => {
                    const Icon = item.icon;

                    return (
                        <article
                            key={item.title}
                            id={makeId(item.title)}
                            className="help-panel help-guide-section p-5 sm:p-7"
                        >
                            <div className="flex items-start gap-4 pb-5 border-b border-[var(--component-border)]">
                                <div className="help-icon-box shrink-0">
                                    <Icon size={20} />
                                </div>

                                <div className="min-w-0">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--component-text-muted)]">
                                        Section{' '}
                                        {String(index + 1).padStart(2, '0')}
                                    </span>

                                    <h3 className="text-lg sm:text-xl font-semibold leading-snug mt-1">
                                        {item.title}
                                    </h3>
                                </div>
                            </div>

                            <p className="text-sm leading-7 mt-5 text-[var(--component-text-secondary)] max-w-5xl">
                                {item.description}
                            </p>

                            <ol className="help-instruction-list mt-5 space-y-3 text-sm leading-7 text-[var(--component-text-secondary)]">
                                {item.items.map((instruction, itemIndex) => (
                                    <li key={`${item.title}-${itemIndex}`}>
                                        <span className="help-instruction-number">
                                            {itemIndex + 1}
                                        </span>
                                        <span>{instruction}</span>
                                    </li>
                                ))}
                            </ol>
                        </article>
                    );
                })}
            </div>
        </div>
    );

    const renderFaqs = () => (
        <div className="space-y-5">
            <div className="help-panel p-5 sm:p-6 space-y-5">
                <div>
                    <label
                        htmlFor="faq-search"
                        className="block text-sm font-semibold mb-2"
                    >
                        Search FAQs
                    </label>

                    <div className="relative">
                        <Search
                            size={17}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--component-text-muted)]"
                        />

                        <input
                            id="faq-search"
                            value={search}
                            onChange={event => {
                                setSearch(event.target.value);
                                setOpenFaq([]);
                            }}
                            placeholder="Search by topic, feature, or keyword..."
                            className="w-full rounded-lg py-2.5 pl-10 pr-4 text-sm outline-none"
                            style={inputStyle}
                        />
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {faqCategories.map(category => {
                        const active = selectedCategory === category;

                        return (
                            <button
                                key={category}
                                type="button"
                                onClick={() => {
                                    setSelectedCategory(category);
                                    setOpenFaq([]);
                                }}
                                className={`help-filter-chip ${
                                    active ? 'help-filter-chip-active' : ''
                                }`}
                            >
                                {category}
                            </button>
                        );
                    })}
                </div>

                <p className="text-xs text-[var(--component-text-muted)]">
                    {filteredFaqs.length}{' '}
                    {filteredFaqs.length === 1 ? 'result' : 'results'}
                </p>
            </div>

            {filteredFaqs.length === 0 ? (
                <div className="help-panel p-8 text-center">
                    <HelpCircle
                        size={27}
                        className="mx-auto text-[var(--component-text-muted)]"
                    />
                    <p className="text-sm font-semibold mt-3">
                        No matching FAQs
                    </p>
                    <p className="text-xs mt-1 text-[var(--component-text-secondary)]">
                        Try another keyword or category, or open Contact Support.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigateTo('contact')}
                        className="inline-flex items-center gap-2 mt-4 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                        Contact Support
                        <ArrowRight size={15} />
                    </button>
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredFaqs.map(item => {
                        const isOpen = openFaq.includes(item.id);

                        return (
                            <article
                                key={item.id}
                                className="help-panel overflow-hidden"
                            >
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => toggleFaq(item.id)}
                                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--component-hover)]"
                                >
                                    <div className="min-w-0">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                            {item.category}
                                        </span>
                                        <h3 className="text-sm sm:text-base font-semibold mt-1 leading-6">
                                            {item.question}
                                        </h3>
                                    </div>

                                    <ChevronDown
                                        size={18}
                                        className={`shrink-0 text-[var(--component-text-muted)] transition-transform ${
                                            isOpen ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>

                                {isOpen && (
                                    <div className="px-5 pb-5 pt-4 border-t border-[var(--component-border)] text-sm leading-7 text-[var(--component-text-secondary)]">
                                        {item.answer}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );

    const renderContact = () => (
        <div className="help-panel p-5 sm:p-7 space-y-6">
            <div>
                <div className="flex items-center gap-3 mb-3">
                    <div className="help-icon-box">
                        <Headset size={20} />
                    </div>
                    <h2 className="text-xl font-bold">Contact Support</h2>
                </div>

                <p className="text-sm leading-7 text-[var(--component-text-secondary)] max-w-4xl">
                    For technical problems, account access issues, or unexpected
                    application behaviour, contact your designated faculty AAGS
                    administrator or university IT desk through verified
                    institutional channels.
                </p>
            </div>

            <div className="border-t border-[var(--component-border)] pt-5">
                <h3 className="text-sm font-semibold mb-4">
                    Before contacting support
                </h3>

                <ol className="help-instruction-list space-y-3 text-sm leading-7 text-[var(--component-text-secondary)]">
                    {[
                        'Describe the action you took and the unexpected result.',
                        'Include the affected route, dashboard, or workflow stage.',
                        'Attach screenshots or exact error messages when available.',
                        'Provide the approximate date, time, and account role.',
                        'Mention whether the problem happens consistently or only occasionally.'
                    ].map((item, index) => (
                        <li key={index}>
                            <span className="help-instruction-number">
                                {index + 1}
                            </span>
                            <span>{item}</span>
                        </li>
                    ))}
                </ol>
            </div>

            {!isAdmin && (
                <div className="help-contact-card">
                    <div className="help-icon-box shrink-0">
                        <Headset size={20} />
                    </div>

                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold">
                            Technical Support
                        </h3>
                        <p className="text-sm leading-6 mt-1 text-[var(--component-text-secondary)]">
                            Need help with account access or a system-related
                            issue? Get in touch with the system administrator.
                        </p>
                        <a
                            href={`mailto:${SUPPORT_EMAIL}`}
                            className="inline-flex items-center gap-2 mt-3 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                            <Mail size={15} />
                            Contact System Administrator
                        </a>
                    </div>
                </div>
            )}

            <div className="pt-2 border-t border-[var(--component-border)]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h3 className="text-sm font-semibold">
                            Need to report a technical problem?
                        </h3>
                        <p className="text-xs leading-5 mt-1 text-[var(--component-text-secondary)]">
                            Submit a support ticket with the issue details so it
                            can be reviewed by the AAGS administration team.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => navigateTo('report-problem')}
                        className="app-button app-button-primary justify-center shrink-0"
                    >
                        <Bug size={16} />
                        Report a Problem
                        <ArrowRight size={16} />
                    </button>
                </div>
            </div>
        </div>
    );

    const renderReport = () => (
        <div className="space-y-5">
            {isAdmin ? (
                <>
                    <div className="help-panel p-5 sm:p-6">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-3">
                                    <div className="help-icon-box">
                                        <Bug size={20} />
                                    </div>
                                    <h2 className="text-xl font-bold">
                                        Support Ticket Management
                                    </h2>
                                </div>

                                <p className="text-sm leading-7 mt-3 text-[var(--component-text-secondary)] max-w-3xl">
                                    Review submitted support tickets, update
                                    their status, and provide responses to
                                    users.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => fetchAllTickets()}
                                disabled={ticketsLoading}
                                className="app-button app-button-secondary text-xs shrink-0"
                            >
                                {ticketsLoading ? 'Refreshing...' : 'Refresh'}
                            </button>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[var(--component-border)]">
                            <p className="text-sm font-semibold">
                                All Support Tickets
                            </p>
                            <p className="text-xs mt-1 text-[var(--component-text-muted)]">
                                {allTickets.length} ticket
                                {allTickets.length === 1 ? '' : 's'} available
                            </p>
                        </div>
                    </div>

                    {ticketsError && (
                        <div className="help-panel p-4 border-red-500/30">
                            <p className="text-sm text-red-600 dark:text-red-400">
                                {ticketsError}
                            </p>
                        </div>
                    )}

                    {ticketsLoading && allTickets.length === 0 ? (
                        <div className="help-panel p-8 text-center text-sm text-[var(--component-text-secondary)]">
                            Loading support tickets...
                        </div>
                    ) : allTickets.length === 0 ? (
                        <div className="help-panel p-8 text-center">
                            <Bug
                                size={28}
                                className="mx-auto text-[var(--component-text-muted)]"
                            />
                            <p className="text-sm font-semibold mt-3">
                                No support tickets found
                            </p>
                            <p className="text-xs mt-1 text-[var(--component-text-secondary)]">
                                Submitted support tickets will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {allTickets.map(ticket => (
                                <TicketCard
                                    key={ticket.ticket_id}
                                    ticket={ticket}
                                    isAdmin
                                    isEditing={editingTicket === ticket.ticket_id}
                                    isUpdating={updatingTicket === ticket.ticket_id}
                                    draftStatus={
                                        ticketStatuses[ticket.ticket_id] ??
                                        ticket.status
                                    }
                                    draftResponse={
                                        adminResponses[ticket.ticket_id] ??
                                        ticket.admin_response ??
                                        ''
                                    }
                                    onStatusChange={value =>
                                        setTicketStatuses(prev => ({
                                            ...prev,
                                            [ticket.ticket_id]: value
                                        }))
                                    }
                                    onResponseChange={value =>
                                        setAdminResponses(prev => ({
                                            ...prev,
                                            [ticket.ticket_id]: value
                                        }))
                                    }
                                    onStartEdit={() => {
                                        setTicketStatuses(prev => ({
                                            ...prev,
                                            [ticket.ticket_id]: ticket.status
                                        }));
                                        setAdminResponses(prev => ({
                                            ...prev,
                                            [ticket.ticket_id]:
                                                ticket.admin_response ?? ''
                                        }));
                                        setEditingTicket(ticket.ticket_id);
                                    }}
                                    onCancelEdit={() => setEditingTicket(null)}
                                    onSave={() =>
                                        handleUpdateTicket(ticket.ticket_id)
                                    }
                                />
                            ))}
                        </div>
                    )}
                </>
            ) : (
                <>
                    <div className="help-panel p-5 sm:p-6">
                        <div className="flex items-center gap-3">
                            <div className="help-icon-box">
                                <Bug size={20} />
                            </div>
                            <h2 className="text-xl font-bold">
                                Submit a Support Ticket
                            </h2>
                        </div>

                        <p className="text-sm leading-7 mt-3 text-[var(--component-text-secondary)] max-w-3xl">
                            Describe the problem you encountered. Your ticket
                            will be submitted to the AAGS administration team.
                            Include enough information to help identify and
                            investigate the issue.
                        </p>
                    </div>

                    <form
                        onSubmit={handleSubmitTicket}
                        className="help-panel p-5 sm:p-7 space-y-5"
                    >
                        <div>
                            <label
                                htmlFor="report-title"
                                className="block text-sm font-semibold mb-1.5"
                            >
                                Problem Title *
                            </label>
                            <input
                                id="report-title"
                                required
                                maxLength={200}
                                value={report.title}
                                onChange={event =>
                                    updateReport('title', event.target.value)
                                }
                                placeholder="Short summary of the issue"
                                className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
                                style={inputStyle}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label
                                    htmlFor="report-category"
                                    className="block text-sm font-semibold mb-1.5"
                                >
                                    Category *
                                </label>
                                <select
                                    id="report-category"
                                    value={report.category}
                                    onChange={event =>
                                        updateReport(
                                            'category',
                                            event.target.value
                                        )
                                    }
                                    className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
                                    style={inputStyle}
                                >
                                    <option>Other</option>
                                    <option>Login and Account</option>
                                    <option>Dashboard</option>
                                    <option>Meetings</option>
                                    <option>Medical Submissions</option>
                                    <option>Attendance</option>
                                    <option>Notifications</option>
                                    <option>Display and Appearance</option>
                                    <option>Technical Error</option>
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="report-page"
                                    className="block text-sm font-semibold mb-1.5"
                                >
                                    Affected Page
                                </label>
                                <input
                                    id="report-page"
                                    maxLength={200}
                                    value={report.page}
                                    onChange={event =>
                                        updateReport('page', event.target.value)
                                    }
                                    placeholder="e.g. Dean Dashboard"
                                    className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
                                    style={inputStyle}
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="report-description"
                                className="block text-sm font-semibold mb-1.5"
                            >
                                Description *
                            </label>
                            <textarea
                                id="report-description"
                                required
                                maxLength={5000}
                                rows={7}
                                value={report.description}
                                onChange={event =>
                                    updateReport(
                                        'description',
                                        event.target.value
                                    )
                                }
                                placeholder="Explain what happened, what you expected, and any error message..."
                                className="w-full rounded-lg px-3.5 py-2.5 text-sm outline-none resize-y"
                                style={inputStyle}
                            />
                            <p className="text-xs text-right mt-1 text-[var(--component-text-muted)]">
                                {report.description.length}/5000 characters
                            </p>
                        </div>

                        {reportError && (
                            <div className="help-message help-message-error">
                                <AlertCircle size={16} className="shrink-0" />
                                <span>{reportError}</span>
                            </div>
                        )}

                        {reportSuccess && (
                            <div className="help-message help-message-success">
                                <CheckCircle2 size={16} className="shrink-0" />
                                <span>{reportSuccess}</span>
                            </div>
                        )}

                        <div className="flex justify-end pt-2 border-t border-[var(--component-border)]">
                            <button
                                type="submit"
                                disabled={submittingTicket}
                                className="app-button app-button-primary justify-center"
                            >
                                {submittingTicket
                                    ? 'Submitting...'
                                    : 'Submit Support Ticket'}
                                <ArrowRight size={16} />
                            </button>
                        </div>
                    </form>

                    <div className="help-panel p-5 sm:p-7">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                            <div>
                                <h3 className="text-base font-bold">
                                    My Support Tickets
                                </h3>
                                <p className="text-sm leading-6 mt-1 text-[var(--component-text-secondary)]">
                                    Track the status and responses for your
                                    submitted issues.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => fetchMyTickets()}
                                disabled={ticketsLoading}
                                className="app-button app-button-secondary text-xs shrink-0"
                            >
                                {ticketsLoading ? 'Refreshing...' : 'Refresh'}
                            </button>
                        </div>

                        {ticketsError && (
                            <p className="text-sm text-red-600 dark:text-red-400 mb-4">
                                {ticketsError}
                            </p>
                        )}

                        {ticketsLoading && myTickets.length === 0 ? (
                            <p className="text-sm text-[var(--component-text-secondary)]">
                                Loading your tickets...
                            </p>
                        ) : myTickets.length === 0 ? (
                            <div className="help-empty-state">
                                <Bug
                                    size={25}
                                    className="text-[var(--component-text-muted)]"
                                />
                                <p className="text-sm font-semibold mt-3">
                                    No support tickets yet
                                </p>
                                <p className="text-xs mt-1 text-[var(--component-text-secondary)]">
                                    Your submitted issues will appear here.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {myTickets.map(ticket => (
                                    <TicketCard
                                        key={ticket.ticket_id}
                                        ticket={ticket}
                                        isAdmin={false}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );

    const renderAbout = () => {
        const features = [
            {
                icon: Users,
                title: 'User Administration',
                description:
                    'Account provisioning, profile lifecycle, and role assignment.'
            },
            {
                icon: CalendarDays,
                title: 'Meeting Management',
                description:
                    'Meeting requests, responses, scheduling, and status tracking.'
            },
            {
                icon: ClipboardList,
                title: 'Academic Activities',
                description:
                    'Attendance management and supporting academic records.'
            },
            {
                icon: Stethoscope,
                title: 'Medical Workflow',
                description:
                    'Medical submissions, departmental reviews, consultations, and final decisions.'
            },
            {
                icon: Bell,
                title: 'Notifications',
                description:
                    'In-app alerts and updates related to application workflows.'
            },
            {
                icon: ShieldCheck,
                title: 'Access Control',
                description:
                    'Role-based routes, permissions, and account-specific features.'
            }
        ];

        return (
            <div className="space-y-6">
                <div className="help-panel p-5 sm:p-7">
                    <div className="flex items-start gap-4">
                        <div className="help-icon-box">
                            <GraduationCap size={23} />
                        </div>

                        <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                Faculty of Technology
                            </p>
                            <h2 className="text-2xl font-bold mt-1">AAGS</h2>
                            <p className="text-sm leading-7 mt-3 text-[var(--component-text-secondary)] max-w-4xl">
                                Academic Administration and Student Support is
                                designed to centralize academic administration
                                and student-support workflows through a
                                role-based application.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {features.map(feature => {
                        const Icon = feature.icon;

                        return (
                            <article
                                key={feature.title}
                                className="help-panel p-5 flex items-start gap-3"
                            >
                                <div className="help-icon-box shrink-0">
                                    <Icon size={19} />
                                </div>

                                <div className="min-w-0">
                                    <h3 className="text-sm font-semibold">
                                        {feature.title}
                                    </h3>
                                    <p className="text-sm leading-6 mt-2 text-[var(--component-text-secondary)]">
                                        {feature.description}
                                    </p>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderContent = () => {
        switch (activeSection.id) {
            case 'faqs':
                return renderFaqs();
            case 'contact':
                return renderContact();
            case 'report-problem':
                return renderReport();
            case 'about':
                return renderAbout();
            default:
                return renderGuide();
        }
    };

    return (
        <div className="help-center min-h-screen bg-[var(--app-bg)] text-[var(--component-text)] flex flex-col">
           
<header className="help-sticky-header sticky top-0 z-50">
    <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="min-h-16 flex items-center justify-between gap-4">

            {/* BRAND */}
            <div className="flex items-center gap-3 min-w-0 shrink-0">
                <div className="help-brand-icon">
                    <GraduationCap size={21} />
                </div>

                <div className="min-w-0 leading-tight">
                    <p className="font-bold text-sm tracking-tight">
                        AAGS Help Center
                    </p>

                    <p className="text-[11px] text-[var(--component-text-muted)] mt-0.5">
                        Faculty of Technology
                    </p>
                </div>
            </div>

            {/* DESKTOP ACTIONS */}
            <div className="hidden md:flex items-center gap-5 min-w-0">

                {/* USER */}
                <div className="flex items-center gap-3 min-w-0">
                    <div className="text-right leading-tight min-w-0">
                        <p className="text-xs font-semibold truncate max-w-48">
                            {user?.name || 'AAGS User'}
                        </p>

                        <p className="text-[11px] text-[var(--component-text-muted)] mt-1">
                            {role || 'User'}
                        </p>
                    </div>

                    <div className="help-avatar shrink-0">
                        {initials}
                    </div>
                </div>

                {/* DIVIDER */}
                <div className="h-8 w-px bg-[var(--component-border)]" />

                {/* THEME */}
                <button
                    type="button"
                    onClick={toggle}
                    aria-label="Toggle theme"
                    title="Toggle theme"
                    className="help-header-button shrink-0"
                >
                    {isLight ? <Moon size={17} /> : <Sun size={17} />}
                </button>

                {/* BACK */}
                <button
                    type="button"
                    onClick={goHome}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-[var(--component-border)] text-[var(--component-text-secondary)] hover:bg-[var(--component-hover)] hover:text-[var(--component-text)] transition-colors shrink-0"
                >
                    <ArrowLeft size={16} />
                    Back to Dashboard
                </button>
            </div>

            {/* MOBILE ACTIONS */}
            <div className="flex md:hidden items-center gap-2 shrink-0">

                <button
                    type="button"
                    onClick={toggle}
                    aria-label="Toggle theme"
                    title="Toggle theme"
                    className="help-header-button"
                >
                    {isLight ? <Moon size={17} /> : <Sun size={17} />}
                </button>

                <button
                    type="button"
                    onClick={goHome}
                    aria-label="Back to dashboard"
                    title="Back to dashboard"
                    className="help-header-button"
                >
                    <ArrowLeft size={17} />
                </button>

                <button
                    type="button"
                    onClick={() => setMobileMenuOpen(prev => !prev)}
                    aria-label="Toggle help navigation"
                    aria-expanded={mobileMenuOpen}
                    className="help-header-button"
                >
                    {mobileMenuOpen ? (
                        <X size={18} />
                    ) : (
                        <Menu size={18} />
                    )}
                </button>
            </div>
        </div>
    </div>

    {/* MOBILE DROPDOWN */}
    {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--component-border)] bg-[var(--component-bg)]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">

                {/* USER PROFILE */}
                <div className="flex items-center gap-3 pb-4 mb-3 border-b border-[var(--component-border)]">
                    <div className="help-avatar shrink-0">
                        {initials}
                    </div>

                    <div className="min-w-0 leading-tight">
                        <p className="text-sm font-semibold truncate">
                            {user?.name || 'AAGS User'}
                        </p>

                        <p className="text-xs text-[var(--component-text-muted)] mt-1">
                            {role || 'User'}
                        </p>
                    </div>
                </div>

                {/* NAVIGATION */}
                <nav className="space-y-1" aria-label="Help navigation">
                    {helpSections.map(item => {
                        const Icon = item.icon;
                        const active = activeSection.id === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => navigateTo(item.id)}
                                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-left transition-colors ${
                                    active
                                        ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold'
                                        : 'text-[var(--component-text-secondary)] hover:bg-[var(--component-hover)]'
                                }`}
                            >
                                <Icon size={17} className="shrink-0" />

                                <span>{item.shortTitle}</span>
                            </button>
                        );
                    })}
                </nav>
            </div>
        </div>
    )}
</header>


           

            <div className="help-nav-wrapper">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <nav
                        aria-label="Help sections"
                        className="hidden md:flex items-center gap-1.5 py-2.5 overflow-x-auto"
                    >
                        {helpSections.map(item => {
                            const Icon = item.icon;
                            const active = activeSection.id === item.id;

                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => navigateTo(item.id)}
                                    className={`help-nav-link ${
                                        active ? 'help-nav-link-active' : ''
                                    }`}
                                >
                                    <Icon size={16} />
                                    {item.shortTitle}
                                </button>
                            );
                        })}
                    </nav>
                </div>
            </div>

            <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
                <div className="w-full min-w-0">
                    {activeSection.id === 'guide' ? (
                        renderContent()
                    ) : (
                        <div className="max-w-4xl mx-auto w-full min-w-0">
                            {renderContent()}
                        </div>
                    )}
                </div>
            </main>

            <footer className="help-footer">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--component-text-muted)]">
                    <span>AAGS Help Center · Faculty of Technology</span>

                    <button
                        type="button"
                        onClick={() =>
                            window.scrollTo({
                                top: 0,
                                behavior: 'smooth'
                            })
                        }
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                        Back to top ↑
                    </button>
                </div>
            </footer>

            <style>{`
                .help-center {
                    min-width: 0;
                }

                .help-sticky-header {
                    background-color: var(--component-bg);
                    border-bottom: 1px solid var(--component-border);
                    box-shadow: 0 3px 12px rgba(15, 23, 42, 0.07);
                    isolation: isolate;
                    width: 100%;
                }

                .dark .help-sticky-header,
                html[data-theme="dark"] .help-sticky-header {
                    box-shadow: 0 3px 14px rgba(0, 0, 0, 0.22);
                }

                .help-panel {
                    position: relative;
                    isolation: isolate;
                    min-width: 0;
                    color: var(--component-text);
                    background: var(--component-card-bg);
                    border: 1px solid var(--component-border);
                    border-radius: 16px;
                    -webkit-backdrop-filter: blur(var(--component-blur)) saturate(150%);
                    backdrop-filter: blur(var(--component-blur)) saturate(150%);
                    box-shadow: var(--component-shadow);
                    transition:
                        background 220ms ease,
                        border-color 220ms ease,
                        box-shadow 220ms ease,
                        transform 220ms ease;
                }

                .help-panel::before {
                    content: "";
                    position: absolute;
                    inset: 0;
                    z-index: 0;
                    pointer-events: none;
                    border-radius: inherit;
                    background: linear-gradient(
                        135deg,
                        rgba(255, 255, 255, 0.075) 0%,
                        rgba(255, 255, 255, 0.025) 35%,
                        transparent 70%
                    );
                }

                .help-panel::after {
                    content: "";
                    position: absolute;
                    top: 0;
                    left: 8%;
                    width: 84%;
                    height: 1px;
                    z-index: 0;
                    pointer-events: none;
                    background: linear-gradient(
                        90deg,
                        transparent,
                        rgba(255, 255, 255, 0.22),
                        transparent
                    );
                }

                .help-panel > * {
                    position: relative;
                    z-index: 1;
                }

                @media (hover: hover) and (pointer: fine) {
                    .help-panel:hover {
                        background: var(--component-card-hover);
                        border-color: var(--component-border);
                        box-shadow: var(--component-shadow-hover);
                        transform: translateY(-2px);
                    }
                }

                html[data-theme="light"] .help-panel::before {
                    background: linear-gradient(
                        135deg,
                        rgba(255, 255, 255, 0.45) 0%,
                        rgba(255, 255, 255, 0.10) 40%,
                        transparent 72%
                    );
                }

                html[data-theme="light"] .help-panel::after {
                    background: linear-gradient(
                        90deg,
                        transparent,
                        rgba(255, 255, 255, 0.75),
                        transparent
                    );
                }

                .help-icon-box,
                .help-brand-icon {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    background: rgba(59, 130, 246, 0.10);
                    color: #2563eb;
                }

                .help-icon-box {
                    width: 42px;
                    height: 42px;
                    border-radius: 11px;
                }

                .help-brand-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 11px;
                }

                .dark .help-icon-box,
                .dark .help-brand-icon,
                html[data-theme="dark"] .help-icon-box,
                html[data-theme="dark"] .help-brand-icon {
                    color: #60a5fa;
                    background: rgba(59, 130, 246, 0.16);
                }

                .help-avatar {
                    width: 36px;
                    height: 36px;
                    border-radius: 999px;
                    background: rgba(59, 130, 246, 0.15);
                    color: #2563eb;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    font-size: 11px;
                    font-weight: 700;
                }

                .dark .help-avatar,
                html[data-theme="dark"] .help-avatar {
                    color: #60a5fa;
                }

                .help-header-button {
                    width: 38px;
                    height: 38px;
                    border-radius: 9px;
                    border: 1px solid var(--component-border);
                    background: var(--component-bg);
                    color: var(--component-text-secondary);
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    transition: background 150ms ease, color 150ms ease;
                }

                .help-header-button:hover {
                    background: var(--component-hover);
                    color: var(--component-text);
                }

                .help-page-header,
                .help-nav-wrapper {
                    background: var(--component-bg);
                    border-bottom: 1px solid var(--component-border);
                }

                .help-nav-link {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 10px 14px;
                    border-radius: 9px;
                    white-space: nowrap;
                    font-size: 13px;
                    font-weight: 500;
                    color: var(--component-text-secondary);
                    transition: background 150ms ease, color 150ms ease;
                }

                .help-nav-link:hover {
                    background: var(--component-hover);
                    color: var(--component-text);
                }

                .help-nav-link-active {
                    background: rgba(59, 130, 246, 0.10);
                    color: #2563eb;
                    font-weight: 600;
                }

                .dark .help-nav-link-active,
                html[data-theme="dark"] .help-nav-link-active {
                    color: #60a5fa;
                    background: rgba(59, 130, 246, 0.16);
                }

                .help-guide-index {
                    background: var(--component-bg);
                    border: 1px solid var(--component-border);
                    border-radius: 14px;
                    padding: 16px 18px;
                }

                .help-guide-index-link {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    max-width: 100%;
                    padding: 8px 11px;
                    border: 1px solid var(--component-border);
                    border-radius: 8px;
                    color: var(--component-text-secondary);
                    background: var(--component-card-bg);
                    font-size: 12px;
                    font-weight: 500;
                    text-align: left;
                    transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
                }

                .help-guide-index-link:hover {
                    background: var(--component-hover);
                    border-color: rgba(59, 130, 246, 0.35);
                    color: var(--component-text);
                }

                .help-guide-index-link span {
                    color: #2563eb;
                    font-size: 10px;
                    font-weight: 700;
                    flex-shrink: 0;
                }

                .dark .help-guide-index-link span,
                html[data-theme="dark"] .help-guide-index-link span {
                    color: #60a5fa;
                }

                .help-guide-section {
                    scroll-margin-top: 90px;
                }

                .help-instruction-list {
                    list-style: none;
                    padding: 0;
                    margin-left: 0;
                }

                .help-instruction-list li {
                    display: flex;
                    align-items: flex-start;
                    gap: 12px;
                    min-width: 0;
                }

                .help-instruction-number {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    width: 23px;
                    height: 23px;
                    margin-top: 2px;
                    border-radius: 7px;
                    background: rgba(59, 130, 246, 0.10);
                    color: #2563eb;
                    font-size: 11px;
                    font-weight: 700;
                }

                .dark .help-instruction-number,
                html[data-theme="dark"] .help-instruction-number {
                    background: rgba(59, 130, 246, 0.16);
                    color: #60a5fa;
                }

                .help-filter-chip {
                    padding: 8px 13px;
                    border: 1px solid var(--component-border);
                    border-radius: 8px;
                    background: var(--component-bg);
                    color: var(--component-text-secondary);
                    font-size: 12px;
                    font-weight: 500;
                    transition: background 150ms ease, color 150ms ease, border-color 150ms ease;
                }

                .help-filter-chip:hover {
                    background: var(--component-hover);
                    color: var(--component-text);
                }

                .help-filter-chip-active {
                    background: #2563eb;
                    border-color: #2563eb;
                    color: #ffffff;
                }

                .help-filter-chip-active:hover {
                    background: #1d4ed8;
                    border-color: #1d4ed8;
                    color: #ffffff;
                }

                .help-contact-card {
                    display: flex;
                    align-items: flex-start;
                    gap: 16px;
                    padding: 18px;
                    border: 1px solid var(--component-border);
                    border-radius: 12px;
                    background: var(--component-bg);
                }

                .help-ticket-card {
                    min-width: 0;
                    padding: 17px;
                    border: 1px solid var(--component-border);
                    border-radius: 12px;
                    background: var(--component-bg);
                }

                .help-ticket-meta {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 14px;
                    padding: 15px;
                    border: 1px solid var(--component-border);
                    border-radius: 10px;
                    background: var(--component-bg);
                }

                .help-ticket-meta span {
                    display: block;
                    margin-bottom: 4px;
                    color: var(--component-text-muted);
                    font-size: 11px;
                    font-weight: 500;
                }

                .help-ticket-meta p {
                    color: var(--component-text);
                    font-size: 12px;
                    line-height: 1.6;
                    overflow-wrap: anywhere;
                }

                .help-ticket-description,
                .help-ticket-response {
                    padding: 15px;
                    border: 1px solid var(--component-border);
                    border-radius: 10px;
                    background: var(--component-card-bg);
                }

                .help-ticket-editor {
                    display: flex;
                    flex-direction: column;
                    gap: 18px;
                    margin-top: 20px;
                    padding-top: 20px;
                    border-top: 1px solid var(--component-border);
                }

                .help-status {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    max-width: 100%;
                    padding: 6px 11px;
                    border-radius: 999px;
                    font-size: 11px;
                    line-height: 1.4;
                    font-weight: 700;
                    white-space: nowrap;
                }

                .help-message {
                    display: flex;
                    align-items: flex-start;
                    gap: 10px;
                    padding: 12px 14px;
                    border-radius: 9px;
                    font-size: 12px;
                    line-height: 1.6;
                }

                .help-message-error {
                    border: 1px solid rgba(239, 68, 68, 0.3);
                    background: rgba(239, 68, 68, 0.08);
                    color: #dc2626;
                }

                .dark .help-message-error,
                html[data-theme="dark"] .help-message-error {
                    color: #fca5a5;
                }

                .help-message-success {
                    border: 1px solid rgba(34, 197, 94, 0.3);
                    background: rgba(34, 197, 94, 0.08);
                    color: #15803d;
                }

                .dark .help-message-success,
                html[data-theme="dark"] .help-message-success {
                    color: #86efac;
                }

                .help-empty-state {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    min-height: 150px;
                    padding: 24px;
                    text-align: center;
                    border: 1px dashed var(--component-border);
                    border-radius: 12px;
                }

                .help-footer {
                    background: var(--component-bg);
                    border-top: 1px solid var(--component-border);
                }

                @media (max-width: 640px) {
                    .help-panel {
                        border-radius: 13px;
                    }

                    .help-guide-index {
                        padding: 14px;
                    }

                    .help-ticket-meta {
                        grid-template-columns: minmax(0, 1fr);
                        gap: 12px;
                    }

                    .help-contact-card {
                        padding: 14px;
                        gap: 12px;
                    }

                    .help-guide-section {
                        scroll-margin-top: 78px;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .help-panel,
                    .help-header-button,
                    .help-nav-link,
                    .help-guide-index-link,
                    .help-filter-chip {
                        transition: none !important;
                    }

                    .help-panel:hover {
                        transform: none;
                    }
                }

                .help-sticky-header {
    position: sticky;
    top: 0;
    z-index: 50;
    background-color: var(--component-bg);
    border-bottom: 1px solid var(--component-border);
    isolation: isolate;
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.04);
}
            `}</style>
        </div>
    );
}