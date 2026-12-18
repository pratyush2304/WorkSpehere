import { useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Bell,
  Building2,
  Check,
  FolderKanban,
  Layers,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { OrganizationDTO, ProjectDTO, UpcomingNotificationDTO } from '@shared/types';
import { useAuth } from '../context/AuthContext';

interface WorkspaceSidebarProps {
  orgs: OrganizationDTO[];
  selectedOrgId: string | null;
  onSelectOrg: (orgId: string) => void;
  onCreateOrg: (name: string) => Promise<void>;
  onInviteMember: (email: string) => Promise<void>;
  onOpenMembersModal: () => void;
  projects: ProjectDTO[];
  selectedProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (title: string) => Promise<void>;
  onRenameProject: (projectId: string, title: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  notifications: UpcomingNotificationDTO[];
  onSelectNotificationProject: (orgId: string, projectId: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function WorkspaceSidebar({
  orgs,
  selectedOrgId,
  onSelectOrg,
  onCreateOrg,
  onInviteMember,
  onOpenMembersModal,
  projects,
  selectedProjectId,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  notifications,
  onSelectNotificationProject,
  darkMode,
  onToggleDarkMode,
  mobileOpen,
  onCloseMobile,
}: WorkspaceSidebarProps) {
  const { user, logout } = useAuth();
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectTitle, setEditingProjectTitle] = useState('');
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<{ text: string; isError: boolean } | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const selectedOrg = orgs.find((o) => o.id === selectedOrgId) ?? null;

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    await onCreateOrg(newOrgName.trim());
    setNewOrgName('');
    setShowNewOrg(false);
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!newProjectTitle.trim()) return;
    await onCreateProject(newProjectTitle.trim());
    setNewProjectTitle('');
    setShowNewProject(false);
  }

  async function handleRenameSubmit(e: FormEvent, projectId: string) {
    e.preventDefault();
    if (!editingProjectTitle.trim()) return;
    await onRenameProject(projectId, editingProjectTitle.trim());
    setEditingProjectId(null);
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteStatus(null);
    try {
      await onInviteMember(inviteEmail.trim());
      setInviteEmail('');
      setInviteStatus({ text: 'Member added', isError: false });
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? ((err.response?.data as { error?: string } | undefined)?.error ?? 'Could not add member')
        : 'Could not add member';
      setInviteStatus({ text: message, isError: true });
    }
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex shadow-xl' : 'hidden'
        } h-screen w-64 shrink-0 flex-col border-r border-zinc-200 bg-white md:static md:flex md:shadow-none dark:border-zinc-800 dark:bg-zinc-900`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              <Layers className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight">WorkSphere</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowNotifications((prev) => !prev)}
              title="Upcoming deadlines"
              aria-label="Upcoming deadlines"
              className="relative rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white">
                  {notifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              title="Toggle theme"
              aria-label="Toggle theme"
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 md:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showNotifications && (
          <div className="fixed top-14 left-4 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-zinc-200 bg-white p-3 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Deadlines (24h & Overdue)
              </span>
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                Close
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="py-3 text-center text-xs text-zinc-500">No upcoming deadlines</p>
            ) : (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNotificationProject(n.organizationId, n.projectId);
                        setShowNotifications(false);
                        onCloseMobile();
                      }}
                      className="w-full rounded-md border border-zinc-100 p-2 text-left transition hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium">{n.title}</span>
                        {n.isOverdue && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                            <AlertCircle className="h-2.5 w-2.5" />
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-zinc-500">
                        <span className="truncate">{n.projectTitle}</span>
                        <span>{new Date(n.deadline).toLocaleDateString()}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="border-b border-zinc-200 p-3 dark:border-zinc-800">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <Building2 className="h-3 w-3" />
              Organization
            </span>
            <div className="flex items-center gap-1">
              {selectedOrg && (
                <button
                  type="button"
                  onClick={onOpenMembersModal}
                  title="Team members"
                  aria-label="Team members"
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <Users className="h-3.5 w-3.5" />
                </button>
              )}
              {selectedOrg?.role === 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => setShowInvite((v) => !v)}
                  title="Invite member"
                  aria-label="Invite member"
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewOrg((v) => !v)}
                title="New organization"
                aria-label="New organization"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <select
            value={selectedOrgId ?? ''}
            onChange={(e) => onSelectOrg(e.target.value)}
            aria-label="Select organization"
            className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:focus:border-zinc-400"
          >
            {orgs.length === 0 && <option value="">No organizations</option>}
            {orgs.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          {showNewOrg && (
            <form onSubmit={handleCreateOrg} className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="Org name..."
                className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700"
              />
              <button
                type="submit"
                className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              >
                Add
              </button>
            </form>
          )}

          {showInvite && selectedOrg && (
            <form onSubmit={handleInvite} className="mt-2 space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@email.com"
                  className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700"
                />
                <button
                  type="submit"
                  className="rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Invite
                </button>
              </div>
              {inviteStatus && (
                <p
                  className={`text-[11px] ${
                    inviteStatus.isError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {inviteStatus.text}
                </p>
              )}
            </form>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <FolderKanban className="h-3 w-3" />
              Projects
            </span>
            {selectedOrgId && (
              <button
                type="button"
                onClick={() => setShowNewProject((v) => !v)}
                title="New project"
                aria-label="New project"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {showNewProject && (
            <form onSubmit={handleCreateProject} className="mb-2 flex gap-1.5">
              <input
                type="text"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Project title..."
                className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-transparent px-2 py-1 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700"
              />
              <button
                type="submit"
                className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              >
                Add
              </button>
            </form>
          )}

          <ul className="space-y-1">
            {projects.map((project) => {
              const active = project.id === selectedProjectId;
              const isEditing = editingProjectId === project.id;
              const isDeleting = confirmDeleteProjectId === project.id;

              if (isEditing) {
                return (
                  <li key={project.id}>
                    <form
                      onSubmit={(e) => void handleRenameSubmit(e, project.id)}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={editingProjectTitle}
                        onChange={(e) => setEditingProjectTitle(e.target.value)}
                        className="min-w-0 flex-1 rounded border border-zinc-300 bg-transparent px-2 py-1 text-xs outline-none dark:border-zinc-700"
                      />
                      <button
                        type="submit"
                        aria-label="Save project name"
                        className="rounded p-1 text-emerald-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProjectId(null)}
                        aria-label="Cancel rename"
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </li>
                );
              }

              return (
                <li key={project.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(project.id);
                      onCloseMobile();
                    }}
                    className={`min-w-0 flex-1 truncate rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                    }`}
                  >
                    {project.title}
                  </button>

                  {isDeleting ? (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteProject(project.id);
                          setConfirmDeleteProjectId(null);
                        }}
                        className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-medium text-white"
                      >
                        Del
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProjectId(null)}
                        className="rounded p-0.5 text-zinc-400 hover:text-zinc-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProjectId(project.id);
                          setEditingProjectTitle(project.title);
                        }}
                        title="Rename project"
                        aria-label={`Rename ${project.title}`}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProjectId(project.id)}
                        title="Delete project"
                        aria-label={`Delete ${project.title}`}
                        className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
            {selectedOrgId && projects.length === 0 && (
              <li className="px-2 py-3 text-xs text-zinc-400">
                No projects yet — click + above to create one.
              </li>
            )}
          </ul>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{user?.name}</p>
            <p className="truncate text-[11px] text-zinc-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
