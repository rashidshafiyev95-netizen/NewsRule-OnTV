import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, SignInProviderId } from '../lib/firebase';
import {
  SIGN_IN_PROVIDERS,
  getProviderDisplayLabel,
  resendVerificationEmail,
} from '../services/accountService';
import {
  FAMILY_ACCENT_SWATCHES,
  SavedFamilyEntry,
  getInitials,
} from '../services/familyAccounts';
import { soundFx } from '../services/soundFx';

interface AccountPanelProps {
  user: User | null;
  authReady: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  familyEntries: SavedFamilyEntry[];
  activeLocalProfileId: string | null;
  onSwitchFamilyEntry: (entry: SavedFamilyEntry) => Promise<{ prefillEmail?: string } | void>;
  onSwitchToGuest: () => Promise<void>;
  onAddLocalProfile: (displayName: string, accentColor: string) => void;
  onRemoveFamilyEntry: (entryId: string) => void;
  onSignIn: (providerId: SignInProviderId) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveToCloud: () => Promise<void>;
  onLoadFromCloud: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
  prefillEmail?: string | null;
  onClearPrefillEmail?: () => void;
}

const EQUAL_FEATURES = [
  'All 102 broadcast languages & voice readout',
  'Live global weather & custom city search',
  'StreamScout TV live public broadcasts',
  'MediaCommons archive & Ambient Mode pins',
  'Custom TV cursor, themes & time zones',
  'Support hub, updates & device diagnostics',
];

function ProviderBadgeIcon({ id }: { id: SignInProviderId }) {
  switch (id) {
    case 'google':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.83z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.95H1.27v3.1A12 12 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.3a7.17 7.17 0 0 1 0-4.6V6.6H1.27a12 12 0 0 0 0 10.8l4-3.1z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4 3.1C6.22 6.86 8.87 4.75 12 4.75z"
          />
        </svg>
      );
    case 'facebook':
      return (
        <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white font-sans font-extrabold text-xs flex items-center justify-center shrink-0">
          f
        </span>
      );
    case 'meta':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-[#0668E1]" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M4 15.5c0-3.2 1.8-7.5 4.2-7.5 1.7 0 2.7 1.8 3.8 4 1.1 2.2 2.1 4 3.8 4 2.4 0 4.2-4.3 4.2-7.5" strokeLinecap="round" />
          <path d="M4 15.5c0 1.6.9 2.5 2.1 2.5 1.9 0 3.4-2.8 4.9-5.8C12.5 9.2 14 6.5 16.2 6.5c2 0 3.8 1.9 3.8 5" strokeLinecap="round" />
        </svg>
      );
    case 'apple':
      return (
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
          <path d="M16.36 12.64c.02 2.28 2 3.04 2.02 3.05-.02.05-.32 1.09-1.05 2.15-.63.92-1.29 1.84-2.32 1.86-1.02.02-1.34-.6-2.5-.6s-1.52.58-2.48.62c-1 .04-1.76-.99-2.4-1.91-1.31-1.89-2.31-5.34-.96-7.68.67-1.16 1.86-1.9 3.16-1.92.99-.02 1.92.66 2.52.66.6 0 1.73-.82 2.92-.7.5.02 1.9.2 2.8 1.52-.07.04-1.67.97-1.71 2.95zM14.42 6.66c.53-.64.89-1.54.79-2.43-.77.03-1.7.51-2.25 1.15-.49.57-.92 1.48-.8 2.35.86.07 1.73-.43 2.26-1.07z" />
        </svg>
      );
    case 'outlook':
      return (
        <span className="w-5 h-5 rounded bg-[#0078D4] text-white font-sans font-extrabold text-[10px] flex items-center justify-center shrink-0">
          O
        </span>
      );
    case 'yahoo':
      return (
        <span className="w-5 h-5 rounded bg-[#6001D2] text-white font-sans font-extrabold text-[10px] flex items-center justify-center shrink-0">
          Y!
        </span>
      );
    case 'samsung':
      return (
        <span className="w-5 h-5 rounded-full bg-[#1428A0] text-white font-sans font-extrabold text-[10px] flex items-center justify-center shrink-0">
          S
        </span>
      );
    case 'yandex':
      return (
        <span className="w-5 h-5 rounded-full bg-[#FC3F1D] text-white font-sans font-extrabold text-xs flex items-center justify-center shrink-0">
          Y
        </span>
      );
    default:
      return <UserIcon className="w-4 h-4 shrink-0" />;
  }
}

export const AccountPanel: React.FC<AccountPanelProps> = ({
  user,
  authReady,
  isSyncing,
  lastSyncedAt,
  syncError,
  familyEntries,
  activeLocalProfileId,
  onSwitchFamilyEntry,
  onSwitchToGuest,
  onAddLocalProfile,
  onRemoveFamilyEntry,
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSendPasswordReset,
  onSignOut,
  onSaveToCloud,
  onLoadFromCloud,
  onDeleteAccountData,
  prefillEmail,
  onClearPrefillEmail,
}) => {
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<SignInProviderId | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(false);
  const [copiedUri, setCopiedUri] = useState<boolean>(false);

  // Add Family Profile inline state
  const [showAddProfile, setShowAddProfile] = useState<boolean>(false);
  const [newProfileName, setNewProfileName] = useState<string>('');
  const [newProfileColor, setNewProfileColor] = useState<string>(FAMILY_ACCENT_SWATCHES[0]);

  // Other Email (Email & Password) form state
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [displayNameInput, setDisplayNameInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [verificationSent, setVerificationSent] = useState<boolean>(false);

  useEffect(() => {
    setVerificationSent(false);
    setConfirmDelete(false);
  }, [user?.uid]);

  useEffect(() => {
    if (prefillEmail) {
      setEmailMode('signin');
      setEmailInput(prefillEmail);
      setPasswordInput('');
      setActionMessage(`Enter the password for ${prefillEmail} below to finish switching.`);
      onClearPrefillEmail?.();
    }
  }, [prefillEmail, onClearPrefillEmail]);

  const callbackUrl = `https://${FIREBASE_AUTH_DOMAIN}/__/auth/handler`;

  const handleCreateFamilyProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newProfileName.trim();
    if (!cleaned) return;
    soundFx.playSelect();
    onAddLocalProfile(cleaned, newProfileColor);
    setNewProfileName('');
    setShowAddProfile(false);
    setActionMessage(`Added family profile "${cleaned}" and switched to it.`);
  };

  const handleEntryClick = async (entry: SavedFamilyEntry) => {
    setActionMessage(null);
    soundFx.playSelect();
    try {
      const result = await onSwitchFamilyEntry(entry);
      if (result && result.prefillEmail) {
        setEmailMode('signin');
        setEmailInput(result.prefillEmail);
        setPasswordInput('');
        setActionMessage(`Enter the password for ${result.prefillEmail} below to finish switching.`);
      } else if (entry.kind === 'local') {
        setActionMessage(`Switched to "${entry.displayName}".`);
      } else {
        setActionMessage(`Switched to ${entry.displayName}.`);
      }
    } catch {
      // Error surfaced via syncError prop
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMessage(null);
    soundFx.playSelect();
    const cleanedEmail = emailInput.trim();
    if (!cleanedEmail || !passwordInput) return;

    try {
      if (emailMode === 'signup') {
        await onEmailSignUp(cleanedEmail, passwordInput, displayNameInput.trim());
        setActionMessage('Account created! A verification email has been sent to your inbox.');
      } else {
        await onEmailSignIn(cleanedEmail, passwordInput);
        setActionMessage('Signed in with Email & Password.');
      }
      setPasswordInput('');
    } catch {
      // Error surfaced via syncError prop
    }
  };

  const handleForgotPassword = async () => {
    setActionMessage(null);
    soundFx.playSelect();
    const cleanedEmail = emailInput.trim();
    if (!cleanedEmail) {
      setActionMessage('Enter your email address above first, then click Forgot Password.');
      return;
    }
    try {
      await onSendPasswordReset(cleanedEmail);
      setActionMessage(`Password reset link sent to ${cleanedEmail}.`);
    } catch {
      // Error surfaced via syncError prop
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setActionMessage(null);
    soundFx.playSelect();
    try {
      await resendVerificationEmail(user);
      setVerificationSent(true);
      setActionMessage('Verification email sent. Check your inbox and spam folder.');
    } catch {
      setActionMessage('Could not resend verification email right now. Please try again shortly.');
    }
  };

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setActionMessage(null);
    soundFx.playSelect();
    try {
      await fn();
      setActionMessage(successText);
    } catch {
      // Error surfaced via syncError prop
    }
  };

  const handleProviderSignIn = async (providerId: SignInProviderId, label: string) => {
    setActionMessage(null);
    setActiveProvider(providerId);
    soundFx.playSelect();
    try {
      await onSignIn(providerId);
      setActionMessage(`Signed in with ${label}.`);
    } catch {
      // Error surfaced via syncError prop
    } finally {
      setActiveProvider(null);
    }
  };

  const handleCopyCallbackUrl = async () => {
    soundFx.playSelect();
    let ok = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(callbackUrl);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok && typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = callbackUrl;
      ta.setAttribute('readonly', 'true');
      ta.setAttribute('data-nr-clipboard', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (ok) {
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 2000);
    }
  };

  const activeProviderLabel = user?.providerData?.[0]?.providerId
    ? getProviderDisplayLabel(user.providerData[0].providerId)
    : 'Google';

  return (
    <div className="space-y-6">
      {/* Equal Access Guarantee Banner */}
      <div className="p-4 sm:p-5 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/70 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-600/30 text-emerald-700 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold font-display text-zinc-950 dark:text-white">
              Fair & Equal Access for Everyone
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Every NewsRule TV account — regardless of sign-in provider, and even as a guest — has
              the exact same features with no subscriptions, locked channels, or special tiers.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-700 dark:text-zinc-300">
          {EQUAL_FEATURES.map((feat) => (
            <div key={feat} className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{feat}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Family Accounts & Household Profiles Switcher */}
      <div className="p-4 sm:p-5 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
              <Users className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Family Accounts & Switcher</span>
            </div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
              Switch quickly between household profiles on this TV or jump back into saved cloud accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              setShowAddProfile((prev) => !prev);
            }}
            className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Profile</span>
          </button>
        </div>

        {showAddProfile && (
          <form
            onSubmit={handleCreateFamilyProfile}
            className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                  Family Member Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="e.g. Mom, Dad, Leyla, Kids"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                  Avatar Color
                </span>
                <div className="flex items-center gap-2 h-8">
                  {FAMILY_ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewProfileColor(hex)}
                      aria-label={`Choose color ${hex}`}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        newProfileColor === hex
                          ? 'scale-110 ring-2 ring-offset-2 ring-zinc-950 dark:ring-amber-400 dark:ring-offset-zinc-900'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddProfile(false)}
                className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold"
              >
                Save Family Profile
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {familyEntries.map((entry) => {
            const isCurrent =
              entry.kind === 'cloud'
                ? Boolean(user && entry.firebaseUid === user.uid)
                : !user && activeLocalProfileId === entry.id;
            return (
              <div
                key={entry.id}
                className={`relative group rounded-xl border p-3 flex flex-col items-center text-center gap-2 transition-colors ${
                  isCurrent
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/15 dark:text-white'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    onRemoveFamilyEntry(entry.id);
                    setActionMessage(`Removed "${entry.displayName}" from this TV.`);
                  }}
                  title={`Remove ${entry.displayName} from this TV`}
                  aria-label={`Remove ${entry.displayName}`}
                  className={`absolute top-1.5 end-1.5 p-1 rounded-full transition-opacity ${
                    isCurrent
                      ? 'text-zinc-300 hover:bg-white/15 opacity-70 hover:opacity-100'
                      : 'text-zinc-400 hover:text-red-500 hover:bg-zinc-200 dark:hover:bg-zinc-800 opacity-0 group-hover:opacity-100 focus:opacity-100'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => void handleEntryClick(entry)}
                  className="w-full flex flex-col items-center gap-1.5 disabled:opacity-60"
                >
                  {entry.photoURL ? (
                    <img
                      src={entry.photoURL}
                      alt={entry.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border-2 border-white/20"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white text-sm font-mono font-bold shadow-sm"
                      style={{ backgroundColor: entry.accentColor }}
                    >
                      {getInitials(entry.displayName)}
                    </div>
                  )}
                  <div className="text-xs font-bold font-display truncate w-full">
                    {entry.displayName}
                  </div>
                  <div
                    className={`text-[10px] font-mono truncate w-full flex items-center justify-center gap-1 ${
                      isCurrent
                        ? 'text-emerald-400 dark:text-amber-300 font-bold'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {isCurrent ? (
                      <>
                        <Check className="w-3 h-3 shrink-0" />
                        <span>Active</span>
                      </>
                    ) : entry.kind === 'cloud' ? (
                      <>
                        <Cloud className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {getProviderDisplayLabel(entry.firebaseProviderId)}
                        </span>
                      </>
                    ) : (
                      <span>This TV</span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}

          {/* Built-in Guest Tile */}
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => {
              soundFx.playSelect();
              setActionMessage(null);
              void onSwitchToGuest().then(() => {
                setActionMessage('Switched to Guest (Full Features).');
              });
            }}
            className={`rounded-xl border p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-colors disabled:opacity-60 ${
              !user && !activeLocalProfileId
                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/15 dark:text-white'
                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 hover:border-zinc-400 dark:hover:border-zinc-600'
            }`}
          >
            <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
              <UserIcon className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
            </div>
            <div className="text-xs font-bold font-display">Guest</div>
            <div
              className={`text-[10px] font-mono ${
                !user && !activeLocalProfileId
                  ? 'text-emerald-400 dark:text-amber-300 font-bold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {!user && !activeLocalProfileId ? 'Active' : 'No sign-in'}
            </div>
          </button>
        </div>
      </div>

      {/* Sign-In / Profile Card */}
      {!authReady ? (
        <div className="p-6 rounded-xl border border-zinc-200 dark:border-zinc-800 text-center text-xs font-mono text-zinc-500">
          Checking account status...
        </div>
      ) : !user ? (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
              </div>
              <div>
                <div className="text-sm font-bold font-display text-zinc-950 dark:text-white">
                  Browsing as Guest (Full Features)
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Choose any sign-in provider below to back up and sync your personal TV settings.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SIGN_IN_PROVIDERS.map((prov) => {
                const isLoadingThis = isSyncing && activeProvider === prov.id;
                return (
                  <button
                    key={prov.id}
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleProviderSignIn(prov.id, prov.label)}
                    className={`px-4 py-2.5 rounded-xl border text-start transition-colors flex items-center justify-between gap-2 disabled:opacity-60 ${
                      prov.id === 'google'
                        ? 'sm:col-span-2 bg-zinc-950 hover:bg-zinc-800 text-white border-zinc-950 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 dark:border-amber-400'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-950 border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProviderBadgeIcon id={prov.id} />
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold leading-tight truncate">
                          {isLoadingThis ? `Signing in with ${prov.label}...` : `Continue with ${prov.label}`}
                        </div>
                        <div
                          className={`text-[10px] font-mono leading-tight truncate ${
                            prov.id === 'google'
                              ? 'text-zinc-300 dark:text-zinc-800'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {prov.subtitle}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Other Email (Email & Password) */}
          <div className="p-5 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                <Mail className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <span>Other Email (Email & Password)</span>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setEmailMode('signin');
                    setActionMessage(null);
                  }}
                  className={`px-2.5 py-1 rounded font-bold transition-colors ${
                    emailMode === 'signin'
                      ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setEmailMode('signup');
                    setActionMessage(null);
                  }}
                  className={`px-2.5 py-1 rounded font-bold transition-colors ${
                    emailMode === 'signup'
                      ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
              {emailMode === 'signup' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                    Display Name (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={emailMode === 'signup' ? 'At least 6 characters' : '••••••••'}
                      autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                      className="w-full ps-3 pe-9 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 end-2 flex items-center text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {emailMode === 'signin' ? (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleForgotPassword()}
                    className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-400 underline underline-offset-2"
                  >
                    Forgot password?
                  </button>
                ) : (
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    Works with any email provider (Proton, iCloud, GMX, Mail.ru, work, etc.)
                  </span>
                )}

                <button
                  type="submit"
                  disabled={isSyncing}
                  className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>
                    {isSyncing
                      ? 'Working...'
                      : emailMode === 'signup'
                      ? 'Create Free Account'
                      : 'Sign In with Email'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Collapsible Firebase Console Setup Guide */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                soundFx.playFocus();
                setShowSetupGuide((prev) => !prev);
              }}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            >
              <span>Provider Setup Guide (Facebook, Meta, Apple, Samsung, Outlook, Yahoo, Yandex & Email)</span>
              {showSetupGuide ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showSetupGuide && (
              <div className="px-4 pb-4 pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-3 text-xs text-zinc-700 dark:text-zinc-300">
                <p className="leading-relaxed">
                  Google is already active automatically. To turn on any additional provider, open{' '}
                  <strong className="font-mono">
                    Firebase Console → Project {FIREBASE_PROJECT_ID} → Authentication → Sign-in method
                  </strong>{' '}
                  and paste this OAuth redirect/callback URL into that provider’s developer app:
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 font-mono text-[11px]">
                  <span className="break-all select-all">{callbackUrl}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCallbackUrl()}
                    className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 flex items-center gap-1 shrink-0 font-bold"
                  >
                    {copiedUri ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedUri ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <ul className="space-y-1.5 font-mono text-[11px]">
                  {SIGN_IN_PROVIDERS.filter((p) => p.id !== 'google').map((p) => (
                    <li key={p.id} className="leading-snug">
                      <strong className="text-zinc-950 dark:text-white">{p.label}:</strong>{' '}
                      <span className="text-zinc-600 dark:text-zinc-400">{p.consoleNote}</span>
                    </li>
                  ))}
                  <li className="leading-snug">
                    <strong className="text-zinc-950 dark:text-white">Other Email (Password):</strong>{' '}
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Toggle on Email/Password under Authentication → Sign-in method (no callback URL needed).
                    </span>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-zinc-300 dark:border-zinc-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
                  <UserIcon className="w-6 h-6 text-amber-700 dark:text-amber-400" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-base font-bold font-display text-zinc-950 dark:text-white truncate">
                  {user.displayName || 'NewsRule Viewer'}
                </div>
                {user.email && (
                  <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 truncate">
                    {user.email}
                  </div>
                )}
                <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Signed in via {activeProviderLabel} · Full Equal Access</span>
                </div>
                {user.providerData?.[0]?.providerId === 'password' && !user.emailVerified && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-amber-800 dark:text-amber-300">
                    <span>Email not verified yet.</span>
                    <button
                      type="button"
                      disabled={verificationSent}
                      onClick={() => void handleResendVerification()}
                      className="underline underline-offset-2 font-bold disabled:opacity-60"
                    >
                      {verificationSent ? 'Sent!' : 'Resend verification email'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={() =>
                void runAction(onSignOut, 'Signed out. Continuing with all features as Guest.')
              }
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Cloud Preferences Sync */}
          <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                <Cloud className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <span>Cloud Preferences Sync</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                {lastSyncedAt
                  ? `Last synced: ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : 'Not synced yet'}
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Your language, theme, TV profile, weather city, time zone, temperature unit, pointer
              cursor, and sound preferences are stored privately so only your account can read them.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSyncing}
                onClick={() =>
                  void runAction(onSaveToCloud, 'Preferences saved to your account.')
                }
                className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{isSyncing ? 'Syncing...' : 'Save Settings to Cloud'}</span>
              </button>

              <button
                type="button"
                disabled={isSyncing}
                onClick={() =>
                  void runAction(onLoadFromCloud, 'Cloud preferences applied.')
                }
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                <span>Load from Cloud</span>
              </button>
            </div>
          </div>

          {/* Delete Account Data */}
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-600 dark:text-zinc-400">
              Permanently remove your saved profile and cloud preferences from NewsRule TV.
            </div>
            {!confirmDelete ? (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => setConfirmDelete(true)}
                className="px-3.5 py-1.5 rounded-lg border border-red-500/40 text-red-700 dark:text-red-400 hover:bg-red-500/10 text-xs font-mono font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => {
                    setConfirmDelete(false);
                    void runAction(onDeleteAccountData, 'Account data deleted.');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-mono font-bold"
                >
                  Confirm Delete
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {actionMessage && !syncError && (
        <div className="px-3.5 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {syncError && (
        <div className="px-3.5 py-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-900 dark:text-red-300 text-xs font-mono leading-relaxed">
          {syncError}
        </div>
      )}
    </div>
  );
};
