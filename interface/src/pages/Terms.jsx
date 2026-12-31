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

      <div className="panel p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4" style={{ borderBottom: '1px solid var(--component-divider)' }}>
          <div className="stat-card-icon stat-icon-blue"><FileText size={20} /></div>
          <div>
            <h1 className="text-2xl font-extrabold">Terms of Use</h1>
            <p className="text-xs" style={{ color: 'var(--component-text-muted)' }}>
              AAGS — Faculty of Technology, University of Colombo · Last updated: December 2026
            </p>
          </div>
        </div>

        <div className="space-y-4 text-sm leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>1. Authorized Use</h2>
            <p>
              This portal is exclusively for authorized students, academic staff, medical officers, and administrators of
              the Faculty of Technology, University of Colombo.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>2. Account Responsibility</h2>
            <p>
              You are responsible for keeping your login credentials confidential. Do not share your account or attempt to
              access records outside your assigned role.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>3. Submission Integrity</h2>
            <p>
              All medical certificates, attendance records, and meeting requests submitted through AAGS must be accurate and
              authentic. Submitting forged or misleading documents violates university regulations.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>4. Audit Logging</h2>
            <p>
              Key actions performed inside the system may be recorded in the administrative audit trail for security and
              academic governance purposes.
            </p>
          </section>
        </div>
      </div>
    </div>
  </div>
);

export default Terms;