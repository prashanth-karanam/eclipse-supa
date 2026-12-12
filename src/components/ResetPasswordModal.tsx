import React, { useState } from 'react';
import { X, Lock, Loader2, CheckCircle2 } from 'lucide-react';
import { updatePassword } from '../services/auth';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Opens from the link in the password reset email. */
export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ isOpen, onClose }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!isOpen) return null;

  const close = () => {
    setPassword('');
    setConfirm('');
    setError('');
    setDone(false);
    // Drop the one-time tokens from the address bar.
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('The password needs at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords are not the same.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(close, 1400);
    } catch (err: any) {
      const text = String(err?.message || err);
      setError(
        text.toLowerCase().includes('session')
          ? 'This link has expired. Open the email again or ask for a new link.'
          : text
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={close}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="font-heading text-sm font-bold text-zinc-950 dark:text-white">
            Set a new password
          </h2>
          <button
            onClick={close}
            aria-label="Close password reset"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="p-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
            <p className="text-sm font-semibold text-zinc-950 dark:text-white">
              Password changed
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              You are logged in. Use the new password next time.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="p-5 space-y-3">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Type a new password for your account. Use at least 6 characters.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                New password
              </span>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="at least 6 characters"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Type it again
              </span>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="same password"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            </label>

            {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save new password
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
