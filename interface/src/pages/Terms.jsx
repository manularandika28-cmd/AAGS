import React from 'react';
import { Link } from 'react-router-dom';
import '../styles/theme.css';
import '../styles/components.css';
import '../styles/layout.css';
import { ArrowLeft, FileText } from 'lucide-react';

const Terms = () => (
  <div className="min-h-screen p-6 md:p-10 font-sans antialiased" style={{ color: 'var(--component-text)' }}>
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-xs font-semibold hover:underline"
        style={{ color: 'var(--component-text-secondary)' }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to Login
      </Link>

      <div className="panel p-8 space-y-6 slide-in-left">
      <section
      className="space-y-1.5 slide-in-left-delayed"
      style={{ animationDelay: '0.1s' }}
        >
        <div className="flex items-center gap-3 pb-4" style={{ borderBottom: '1px solid var(--component-divider)' }}>
          <div className="stat-card-icon stat-icon-blue"><FileText size={20} /></div>
          <div>
            <h1 className="text-2xl font-extrabold">Terms of Use</h1>
            <p className="text-xs" style={{ color: 'var(--component-text-muted)' }}>
              AAGS — Faculty of Technology, University of Colombo · Last updated: December 2026
            </p>
          </div>
        </div>
      </section>
      
        <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
          <section className="space-y-1.5 slide-in-left-delayed"
          style={{ animationDelay: '0.1s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>1. Authorized Users &amp; Role-Based Access</h2>
            <p>
              AAGS is exclusively for authorized stakeholders of the Faculty of Technology, University of Colombo. Access
              is strictly governed by Role-Based Access Control (RBAC) across Student, Lecturer, Head of Department (HOD),
              Dean, Medical Officer, and System Administrator roles. Role assignments and permissions may only be modified
              by the System Administrator.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.18s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>2. Account Security &amp; Lockout Policy</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>You are responsible for keeping your login credentials confidential and must not share your account.</li>
              <li>For security, accounts are automatically locked after <strong>5 consecutive failed login attempts</strong> and require an administrator reset.</li>
              <li>Inactive sessions expire automatically after <strong>30 minutes</strong>.</li>
            </ul>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.26s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>3. Attendance Policies</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Authorized lecturers record session attendance digitally; students are responsible for monitoring their personalized dashboard.</li>
              <li>Automated alerts are dispatched when attendance drops below the configured threshold (default: 75%, or the applicable course eligibility rule).</li>
              <li>Lecturers may correct or update attendance entries within a <strong>24-hour window</strong> after the class session.</li>
            </ul>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.34s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>4. Medical Certificate Submissions</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Submitted medical certificates must be accurate, authentic, and issued for a valid date range.</li>
              <li>Accepted file formats are <strong>PDF, JPEG, or PNG</strong> with a maximum file size of <strong>5 MB</strong>.</li>
              <li>Submissions missing required documents or valid date ranges may be automatically rejected.</li>
            </ul>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.42s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>5. Meeting Requests &amp; Scheduling</h2>
            <p>
              Students must provide a clear purpose, preferred date, and time when requesting appointments with Lecturers,
              HODs, or the Dean. Requests without a stated purpose or submitted outside office hours may be flagged for
              review. Confirmed meetings are synced to prevent double-booking.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.50s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>6. Audit Trails &amp; Misuse</h2>
            <p>
              Unauthorized access attempts, permission conflicts, and sensitive data modifications are logged in the
              administrative audit trail and escalated to the System Administrator. Submitting forged documents or
              attempting to bypass role permissions violates university regulations.
            </p>
          </section>
        </div>
      </div>
    </div>
  </div>
);

export default Terms;