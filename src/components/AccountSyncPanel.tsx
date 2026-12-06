import { useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  HardDrive,
  HardDriveDownload,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  registerWithEmailPassword,
  signInWithEmailPassword,
  signOutFirebaseAccount,
  subscribeFirebaseAuth,
  syncWorkspaceWithFirebase,
} from '../services/firebaseSync';
import { useAppBuilderStore } from '../store/useAppBuilderStore';

interface AccountSyncPanelProps {
  onClose: () => void;
}

export function AccountSyncPanel({ onClose }: AccountSyncPanelProps) {
  const buildings = useAppBuilderStore((s) => s.buildings);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const notes = useAppBuilderStore((s) => s.notes);
  const replaceWorkspaceState = useAppBuilderStore(
    (s) => s.replaceWorkspaceState,
  );
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);

  const firebaseReady = isFirebaseConfigured();

  const [authUser, setAuthUser] = useState<{ uid: string; email: string } | null>(
    null,
  );
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<{
    kind: 'idle' | 'success' | 'error';
    message: string;
  }>({ kind: 'idle', message: '' });

  useEffect(() => {
    if (!firebaseReady) return;
    return subscribeFirebaseAuth((user) => {
      setAuthUser(user);
    });
  }, [firebaseReady]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseReady || !email.trim() || password.length < 6) return;

    setBusy(true);
    setStatus({ kind: 'idle', message: '' });
    try {
      const user =
        authMode === 'signin'
          ? await signInWithEmailPassword(email, password)
          : await registerWithEmailPassword(email, password);
      setAuthUser(user);
      setPassword('');
      setStatus({
        kind: 'success',
        message:
          authMode === 'signin'
            ? `Signed in as ${user.email}.`
            : `Account created for ${user.email}.`,
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Authentication failed. Check your email and password.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!authUser) return;
    setSyncing(true);
    setStatus({ kind: 'idle', message: '' });
    try {
      const res = await syncWorkspaceWithFirebase(authUser.uid, {
        buildings,
        bookmarks,
        notes,
      });
      await replaceWorkspaceState(res.merged);
      setStatus({
        kind: 'success',
        message: `Synced ${res.merged.buildings.length} buildings & library (${res.docsWritten} packed docs).`,
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Cloud sync failed. Local IndexedDB data remains intact.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebaseAccount();
    setAuthUser(null);
    setStatus({
      kind: 'success',
      message: 'Signed out. Continuing in Local Only mode.',
    });
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
              Account & Cloud Sync
            </h2>
            <span
              data-testid="sync-mode-pill"
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                authUser
                  ? 'bg-emerald-600/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-stone-900/[0.08] text-stone-700 dark:bg-white/[0.1] dark:text-stone-300'
              }`}
            >
              {authUser ? (
                <>
                  <Cloud className="h-3 w-3" />
                  <span>Spark Sync</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3 w-3" />
                  <span>Local Only</span>
                </>
              )}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            Zero login wall · IndexedDB offline storage always active.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Account"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {/* Local Workspace Storage Card */}
        <div className="rounded-xl border border-stone-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#14171E]">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                Local IndexedDB Storage
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                All buildings, license checks, and notes run 100% offline.
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-900/10 pt-3 text-center dark:border-white/10">
            <div>
              <div className="font-mono text-base font-bold tabular-nums text-[#1C1B18] dark:text-[#F2F0EB]">
                {buildings.length}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                Buildings
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-bold tabular-nums text-[#1C1B18] dark:text-[#F2F0EB]">
                {bookmarks.length}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                Bookmarks
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-bold tabular-nums text-[#1C1B18] dark:text-[#F2F0EB]">
                {notes.length}
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                Notes
              </div>
            </div>
          </div>
        </div>

        {/* Optional Firebase Spark Sync Section */}
        {!firebaseReady ? (
          <div className="space-y-3 rounded-xl border border-stone-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#14171E]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>Optional Firebase Spark Sync</span>
              </div>
              <span className="rounded-md bg-stone-900/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-600 dark:bg-white/[0.08] dark:text-stone-300">
                Local Only
              </span>
            </div>

            <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Cloud calls are disabled because Firebase environment keys are
              blank. Add your free Firebase Spark project keys (
              <code className="rounded bg-stone-900/[0.06] px-1 py-0.5 font-mono text-[10px] dark:bg-white/[0.08]">
                VITE_FIREBASE_API_KEY
              </code>{' '}
              &amp;{' '}
              <code className="rounded bg-stone-900/[0.06] px-1 py-0.5 font-mono text-[10px] dark:bg-white/[0.08]">
                VITE_FIREBASE_PROJECT_ID
              </code>
              ) to enable Email &amp; Password sync across devices.
            </p>

            <div className="rounded-lg bg-stone-900/[0.03] px-3 py-2 font-mono text-[10px] leading-relaxed text-stone-600 dark:bg-white/[0.04] dark:text-stone-400">
              <div>Single-Document Packing ($0 Spark optimized):</div>
              <div>· users/&#123;uid&#125;/buildings/&#123;id&#125;</div>
              <div>· users/&#123;uid&#125;/workspace/library</div>
            </div>

            <button
              type="button"
              onClick={() => setActiveDrawer('backup')}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3.5 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-stone-900/[0.05] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB] dark:hover:bg-white/[0.08]"
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              <span>Open Offline Backup &amp; Exports</span>
            </button>
          </div>
        ) : authUser ? (
          <div className="space-y-3 rounded-xl border border-emerald-600/25 bg-emerald-500/[0.04] p-4 dark:border-emerald-400/25 dark:bg-emerald-500/[0.06]">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                Signed In (Email &amp; Password)
              </div>
              <div className="mt-0.5 truncate text-sm font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
                {authUser.email}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncNow()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1C1B18] px-3.5 text-xs font-semibold text-[#F4F1EA] hover:bg-stone-800 disabled:opacity-50 dark:bg-[#F2F0EB] dark:text-[#161920]"
              >
                {syncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-stone-900/15 bg-white px-3.5 text-xs font-semibold text-stone-700 hover:bg-stone-900/[0.04] dark:border-white/15 dark:bg-[#14171E] dark:text-stone-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleAuthSubmit(e)}
            className="space-y-3 rounded-xl border border-stone-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#14171E]"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                Email &amp; Password Sync
              </span>
              <div className="flex rounded-lg bg-stone-900/[0.06] p-0.5 dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                    authMode === 'signin'
                      ? 'bg-white text-[#1C1B18] shadow-sm dark:bg-[#1E222B] dark:text-[#F2F0EB]'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                    authMode === 'register'
                      ? 'bg-white text-[#1C1B18] shadow-sm dark:bg-[#1E222B] dark:text-[#F2F0EB]'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Create
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Account email"
                className="w-full rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                aria-label="Account password"
                className="w-full rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1C1B18] px-4 text-xs font-semibold text-[#F4F1EA] hover:bg-stone-800 disabled:opacity-50 dark:bg-[#F2F0EB] dark:text-[#161920]"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {authMode === 'signin'
                  ? 'Sign In with Email'
                  : 'Create Free Spark Account'}
              </span>
            </button>
          </form>
        )}

        {status.kind !== 'idle' && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              status.kind === 'success'
                ? 'bg-emerald-600/12 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-600/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            {status.message}
          </div>
        )}
      </div>
    </>
  );
}
