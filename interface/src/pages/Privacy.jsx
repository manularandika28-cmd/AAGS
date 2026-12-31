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

      <div className="panel p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4" style={{ borderBottom: '1px solid var(--component-divider)' }}>
          <div className="stat-card-icon stat-icon-green"><ShieldCheck size={20} /></div>
          <div>
            <h1 className="text-2xl font-extrabold">Privacy Policy</h1>
            <p className="text-xs" style={{ color: 'var(--component-text-muted)' }}>
              AAGS — Faculty of Technology, University of Colombo · Last updated: December 2026
            </p>
          </div>
        </div>

        <div className="space-y-4 text-sm leading-relaxed" style={{ color: 'var(--component-text-secondary)' }}>
          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>1. Information We Collect</h2>
            <p>
              AAGS stores only institutional academic information required to operate the platform: your name, university
              email, department, role, course enrollments, attendance records, meeting requests, and submitted medical certificates.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>2. How Your Data Is Used</h2>
            <p>
              Data is used strictly for tracking attendance, reviewing medical excuses, scheduling academic advising meetings,
              sending system notifications/reminders, and maintaining administrative audit logs.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>3. Role-Based Access & Security</h2>
            <p>
              Access to records is restricted by institutional role (Student, Lecturer, Medical Officer, HOD, Dean, and Administrator).
              Medical documents are accessible only to authorized review roles.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="font-bold text-base" style={{ color: 'var(--component-text)' }}>4. Contact</h2>
            <p>
              For data correction or privacy questions, contact{' '}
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