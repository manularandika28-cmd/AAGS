import React from 'react';
import { Link } from 'react-router-dom';
import '../styles/theme.css';
import '../styles/components.css';
import '../styles/layout.css';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const Privacy = () => (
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
          <div className="stat-card-icon stat-icon-green"><ShieldCheck size={20} /></div>
          <div>
            <h1 className="text-2xl font-extrabold">Privacy Policy</h1>
            <p className="text-xs" style={{ color: 'var(--component-text-muted)' }}>
              AAGS — Faculty of Technology, University of Colombo · Last updated: December 2026
            </p>
          </div>
        </div>
        </section>

        <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
          <section className="space-y-1.5 slide-in-left-delayed"
          style={{ animationDelay: '0.1s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>1. Information We Collect</h2>
            <p>
              The Administrative &amp; Academic Governance System (AAGS) collects only the institutional information needed
              to manage academic workflows: user identity credentials (Student ID or institutional email), assigned role
              and department, course attendance records, meeting request details (purpose, date, and time), and uploaded
              medical certificates with supporting descriptions.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.18s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>2. Regulatory Compliance</h2>
            <p>
              AAGS is designed in compliance with the General Data Protection Regulation (GDPR) and applicable local data
              privacy regulations, as well as the existing IT network and data governance policies of the University of Colombo.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.26s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>3. Sensitive Medical Data Protection</h2>
            <p>
              Medical certificates and related health absence records are treated as sensitive personal data. Access is
              strictly limited to the submitting student and authorized reviewers (such as the HOD, Medical Officer, or
              System Administrator). All medical data is encrypted both in transit and at rest.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.34s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>4. Security &amp; Technical Safeguards</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>All data transmissions are secured using HTTPS with SSL/TLS encryption.</li>
              <li>User passwords are stored using a secure cryptographic hashing algorithm—never in plain text.</li>
              <li>Authentication uses JWT-based session tokens that automatically expire after 30 minutes of inactivity.</li>
              <li>Staff accounts may require Multi-Factor Authentication (MFA) via email One-Time Password (OTP).</li>
            </ul>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.42s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>5. Notifications &amp; Email Communications</h2>
            <p>
              Your registered university email is used to dispatch automated in-app and SMTP email alerts for critical
              academic events, including low-attendance threshold warnings, medical submission status changes, and
              meeting request confirmations, declines, or reschedules.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.50s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>6. Data Backups &amp; Audit Logging</h2>
            <p>
              Automated system backups are performed every 24 hours for reliability and disaster recovery. All access to
              and modifications of sensitive records are recorded in a comprehensive audit trail maintained for institutional
              accountability.
            </p>
          </section>

          <section className="space-y-1.5 slide-in-left-delayed" style={{ animationDelay: '0.58s' }}>
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>7. Contact</h2>
            <p>
              For data correction, access inquiries, or privacy concerns, contact the IT Helpdesk at{' '}
              <a href="mailto:ithelpdesk@tech.cmb.ac.lk" className="text-blue-400 hover:underline">
                ithelpdesk@tech.cmb.ac.lk
              </a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  </div>
);

export default Privacy;