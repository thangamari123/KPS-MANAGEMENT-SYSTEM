import React, { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { IconShip, IconAlert } from './Icons.jsx';

export default function LoginPage() {
  const { login, data } = useApp();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setTimeout(() => {
      const res = login(username, password);
      if (!res.ok) {
        setError(res.error);
      }
      setSubmitting(false);
    }, 220);
  };

  const fillDemo = () => {
    setUsername('admin');
    setPassword('admin123');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Enterprise Brand Panel */}
      <div className="lg:w-5/12 bg-[#0B1B3B] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-blue-600/25 border border-blue-400/30 flex items-center justify-center text-blue-200">
              <IconShip className="w-5 h-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight whitespace-nowrap">
              {data.settings.company.name}
            </span>
          </div>

          <div className="mt-12 max-w-md">
            <p className="text-xs font-medium text-blue-300 tracking-wide">
              Phase 1 Operations & Reporting Prototype
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-white">
              Centralized Import, Export & Financial Control
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Designed to replace fragmented spreadsheets with a unified operational register synchronized from E-Royal and Tally — powering live management dashboards, Daily Status Reports, and KPI tracking.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-2 gap-6 max-w-md">
            <div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-white">
                {data.importJobs.length + data.exportJobs.length}
              </div>
              <div className="mt-1 text-xs text-slate-300">Active Sample Jobs</div>
            </div>
            <div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-white">
                E-Royal + Tally
              </div>
              <div className="mt-1 text-xs text-slate-300">Simulated Sync Pipeline</div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 text-xs text-slate-400">
          {data.settings.company.address}
        </div>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-7 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Sign in to Operations Portal
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Client presentation & workflow validation environment (simulated frontend authentication).
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="kps-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Username
              </label>
              <input
                id="kps-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Enter username"
              />
            </div>

            <div>
              <label htmlFor="kps-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                id="kps-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <div>
                <span className="font-medium text-slate-800 dark:text-slate-200">Demo Credentials:</span>{' '}
                <span className="font-mono">admin</span> / <span className="font-mono">admin123</span>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="text-blue-700 dark:text-blue-400 hover:underline font-medium whitespace-nowrap"
              >
                Autofill
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Prototype Notice: Session state and all sample records are persisted locally in your browser. No real ERP or server authentication is active.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
