import React, { useEffect, useRef } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  Cloud,
  Plus,
  Settings,
  User as UserIcon,
  Users,
} from 'lucide-react';
import {
  SavedFamilyEntry,
  getInitials,
} from '../services/familyAccounts';
import { getProviderDisplayLabel } from '../services/accountService';
import { soundFx } from '../services/soundFx';

interface FamilySwitcherPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: FirebaseUser | null;
  activeLocalProfileId: string | null;
  familyEntries: SavedFamilyEntry[];
  onSwitchToEntry: (entry: SavedFamilyEntry) => void;
  onSwitchToGuest: () => void;
  onOpenManageAccounts: () => void;
}

export const FamilySwitcherPopover: React.FC<FamilySwitcherPopoverProps> = ({
  isOpen,
  onClose,
  authUser,
  activeLocalProfileId,
  familyEntries,
  onSwitchToEntry,
  onSwitchToGuest,
  onOpenManageAccounts,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isGuestActive = !authUser && !activeLocalProfileId;

  return (
    <div
      ref={panelRef}
      role="menu"
      aria-label="Switch Family Account"
      className="absolute end-0 top-full mt-2 w-72 sm:w-80 rounded-2xl border-2 border-zinc-900 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden z-[90] text-zinc-950 dark:text-zinc-100"
    >
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
          <Users className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          <span>Switch Account</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
          All Equal
        </span>
      </div>

      <div className="max-h-72 overflow-y-auto p-2 space-y-1">
        {familyEntries.map((entry) => {
          const isCurrent =
            entry.kind === 'cloud'
              ? Boolean(authUser && entry.firebaseUid === authUser.uid)
              : !authUser && activeLocalProfileId === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                soundFx.playSelect();
                onSwitchToEntry(entry);
                onClose();
              }}
              className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-start transition-colors ${
                isCurrent
                  ? 'bg-zinc-950 text-white dark:bg-amber-400/15 dark:text-white border border-zinc-900 dark:border-amber-400/50'
                  : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {entry.photoURL ? (
                  <img
                    src={entry.photoURL}
                    alt={entry.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-zinc-300 dark:border-zinc-700"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-mono font-bold shrink-0"
                    style={{ backgroundColor: entry.accentColor }}
                  >
                    {getInitials(entry.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold font-display truncate">
                    {entry.displayName}
                  </div>
                  <div
                    className={`text-[10px] font-mono truncate flex items-center gap-1 ${
                      isCurrent
                        ? 'text-zinc-300 dark:text-amber-300'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {entry.kind === 'cloud' ? (
                      <>
                        <Cloud className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {getProviderDisplayLabel(entry.firebaseProviderId)}
                        </span>
                      </>
                    ) : (
                      <span>Family Profile (This TV)</span>
                    )}
                  </div>
                </div>
              </div>
              {isCurrent && (
                <Check className="w-4 h-4 text-emerald-400 dark:text-amber-400 shrink-0" />
              )}
            </button>
          );
        })}

        {/* Guest option */}
        <button
          type="button"
          onClick={() => {
            soundFx.playSelect();
            onSwitchToGuest();
            onClose();
          }}
          className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-start transition-colors ${
            isGuestActive
              ? 'bg-zinc-950 text-white dark:bg-amber-400/15 dark:text-white border border-zinc-900 dark:border-amber-400/50'
              : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold font-display truncate">Guest</div>
              <div
                className={`text-[10px] font-mono truncate ${
                  isGuestActive
                    ? 'text-zinc-300 dark:text-amber-300'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Full features · No sign-in
              </div>
            </div>
          </div>
          {isGuestActive && (
            <Check className="w-4 h-4 text-emerald-400 dark:text-amber-400 shrink-0" />
          )}
        </button>
      </div>

      <div className="p-2 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundFx.playSelect();
            onOpenManageAccounts();
            onClose();
          }}
          className="flex-1 px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-[11px] font-mono font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add / Switch Account</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundFx.playSelect();
            onOpenManageAccounts();
            onClose();
          }}
          title="Manage Accounts & Cloud Sync"
          aria-label="Manage Accounts & Cloud Sync"
          className="p-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-zinc-700 dark:text-zinc-300"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
