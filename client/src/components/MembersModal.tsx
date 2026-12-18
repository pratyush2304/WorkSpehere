import { useEffect, useState } from 'react';
import axios from 'axios';
import { Shield, Trash2, Users, X } from 'lucide-react';
import type { OrganizationDTO, TeamRole } from '@shared/types';

interface MembersModalProps {
  org: OrganizationDTO;
  currentUserId: string;
  onClose: () => void;
  onUpdateRole: (userId: string, role: TeamRole) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

export function MembersModal({
  org,
  currentUserId,
  onClose,
  onUpdateRole,
  onRemoveMember,
}: MembersModalProps) {
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = org.role === 'ADMIN';
  const members = org.members ?? [];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleRoleChange(userId: string, role: TeamRole) {
    setBusyUserId(userId);
    setError(null);
    try {
      await onUpdateRole(userId, role);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? ((err.response?.data as { error?: string } | undefined)?.error ?? 'Failed to update role')
        : 'Failed to update role';
      setError(msg);
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRemove(userId: string) {
    setBusyUserId(userId);
    setError(null);
    try {
      await onRemoveMember(userId);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? ((err.response?.data as { error?: string } | undefined)?.error ?? 'Failed to remove member')
        : 'Failed to remove member';
      setError(msg);
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="members-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-zinc-500" />
            <h3 id="members-modal-title" className="text-sm font-semibold">
              {org.name} — Members ({members.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close members modal"
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        <ul className="max-h-72 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
          {members.map((m) => {
            const isOwner = m.userId === org.ownerId;
            const isSelf = m.userId === currentUserId;
            const busy = busyUserId === m.userId;

            return (
              <li key={m.userId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {m.user?.name ?? m.userId}
                    {isSelf && <span className="ml-1 text-zinc-400">(you)</span>}
                    {isOwner && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <Shield className="h-2.5 w-2.5" />
                        Owner
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">{m.user?.email}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isAdmin && !isOwner ? (
                    <select
                      value={m.role}
                      disabled={busy}
                      onChange={(e) => void handleRoleChange(m.userId, e.target.value as TeamRole)}
                      aria-label={`Role for ${m.user?.name ?? m.userId}`}
                      className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium outline-none dark:border-zinc-700 dark:bg-zinc-800"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="MEMBER">MEMBER</option>
                    </select>
                  ) : (
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {m.role}
                    </span>
                  )}

                  {isAdmin && !isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemove(m.userId)}
                      title="Remove member"
                      aria-label={`Remove ${m.user?.name ?? m.userId}`}
                      className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
