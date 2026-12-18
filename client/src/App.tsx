import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Activity, AlertCircle, Menu, Plus, Search, Sparkles, X } from 'lucide-react';
import type {
  ActivityLogDTO,
  CreateTaskInput,
  OrganizationDTO,
  ProjectAISummaryDTO,
  ProjectDTO,
  TaskDTO,
  TaskPriority,
  TaskStatus,
  TeamRole,
  UpcomingNotificationDTO,
  UpdateTaskInput,
} from '@shared/types';
import { AISummaryBanner } from './components/AISummaryBanner';
import { ActivityFeed } from './components/ActivityFeed';
import { AuthPage } from './components/AuthPage';
import { KanbanBoard } from './components/KanbanBoard';
import { MembersModal } from './components/MembersModal';
import { TaskModal } from './components/TaskModal';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { useAuth } from './context/AuthContext';
import { api } from './lib/api';
import { createProjectSocket } from './lib/socket';

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return (err.response?.data as { error?: string } | undefined)?.error ?? fallback;
  }
  return fallback;
}

export function App() {
  const { isAuthenticated, user } = useAuth();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('worksphere_theme');
    return saved ? saved === 'dark' : false;
  });

  const [orgs, setOrgs] = useState<OrganizationDTO[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [activities, setActivities] = useState<ActivityLogDTO[]>([]);
  const [notifications, setNotifications] = useState<UpcomingNotificationDTO[]>([]);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL');

  const [aiState, setAiState] = useState<{
    open: boolean;
    loading: boolean;
    error: string | null;
    summary: ProjectAISummaryDTO | null;
  }>({ open: false, loading: false, error: null, summary: null });

  const [modalState, setModalState] = useState<{
    open: boolean;
    task: TaskDTO | null;
    defaultStatus: TaskStatus;
  }>({ open: false, task: null, defaultStatus: 'TODO' });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('worksphere_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get<UpcomingNotificationDTO[]>('/api/notifications/upcoming');
      setNotifications(data);
    } catch {
      setNotifications([]);
    }
  }, []);

  const loadOrgs = useCallback(async () => {
    try {
      const { data } = await api.get<OrganizationDTO[]>('/api/orgs');
      setOrgs(data);
      setSelectedOrgId((prev) => {
        if (prev && data.some((o) => o.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to load organizations'));
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setOrgs([]);
      setProjects([]);
      setTasks([]);
      setActivities([]);
      setNotifications([]);
      return;
    }
    void loadOrgs();
    void loadNotifications();
  }, [isAuthenticated, loadOrgs, loadNotifications]);

  useEffect(() => {
    if (!isAuthenticated || !selectedOrgId) {
      setProjects([]);
      setSelectedProjectId(null);
      return;
    }

    let cancelled = false;
    void api
      .get<ProjectDTO[]>(`/api/orgs/${selectedOrgId}/projects`)
      .then(({ data }) => {
        if (cancelled) return;
        setProjects(data);
        setSelectedProjectId((prev) =>
          prev && data.some((p) => p.id === prev) ? prev : (data[0]?.id ?? null)
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setActionError(extractErrorMessage(err, 'Failed to load projects'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedOrgId]);

  useEffect(() => {
    setAiState({ open: false, loading: false, error: null, summary: null });
    setSearchQuery('');
    setPriorityFilter('ALL');
    setAssigneeFilter('ALL');

    if (!isAuthenticated || !selectedProjectId) {
      setTasks([]);
      setActivities([]);
      return;
    }

    let cancelled = false;

    const fetchProjectBoard = () =>
      Promise.all([
        api.get<TaskDTO[]>(`/api/projects/${selectedProjectId}/tasks`),
        api.get<ActivityLogDTO[]>(`/api/projects/${selectedProjectId}/activities`),
      ])
        .then(([tasksRes, activitiesRes]) => {
          if (cancelled) return;
          setTasks(tasksRes.data);
          setActivities(activitiesRes.data);
        })
        .catch((err) => {
          if (!cancelled) {
            setActionError(extractErrorMessage(err, 'Failed to load project board'));
          }
        });

    void fetchProjectBoard();

    const socket = createProjectSocket();
    let hasConnectedOnce = false;

    socket.on('connect', () => {
      socket.emit('project:join', selectedProjectId);
      if (hasConnectedOnce) {
        void fetchProjectBoard();
      }
      hasConnectedOnce = true;
    });

    socket.on('task:created', (task) => {
      setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev, task]));
    });

    socket.on('task:updated', (task) => {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    });

    socket.on('task:deleted', ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    });

    socket.on('activity:new', (activity) => {
      setActivities((prev) =>
        prev.some((a) => a.id === activity.id) ? prev : [activity, ...prev].slice(0, 50)
      );
    });

    return () => {
      cancelled = true;
      socket.emit('project:leave', selectedProjectId);
      socket.disconnect();
    };
  }, [isAuthenticated, selectedProjectId]);

  const selectedOrg = useMemo(
    () => orgs.find((o) => o.id === selectedOrgId) ?? null,
    [orgs, selectedOrgId]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (assigneeFilter === 'UNASSIGNED' && t.assigneeId !== null) return false;
      if (
        assigneeFilter !== 'ALL' &&
        assigneeFilter !== 'UNASSIGNED' &&
        t.assigneeId !== assigneeFilter
      ) {
        return false;
      }
      if (query) {
        const hay = `${t.title} ${t.description ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, priorityFilter, assigneeFilter]);

  const boardMetrics = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'DONE').length;
    const overdue = tasks.filter(
      (t) =>
        t.status !== 'DONE' &&
        t.deadline !== null &&
        new Date(t.deadline).getTime() < Date.now()
    ).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, overdue, pct };
  }, [tasks]);

  async function handleCreateOrg(name: string) {
    try {
      const { data } = await api.post<OrganizationDTO>('/api/orgs', { name });
      await loadOrgs();
      setSelectedOrgId(data.id);
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to create organization'));
    }
  }

  async function handleInviteMember(email: string) {
    if (!selectedOrgId) return;
    await api.post(`/api/orgs/${selectedOrgId}/members`, { email, role: 'MEMBER' });
    await loadOrgs();
  }

  async function handleUpdateMemberRole(userId: string, role: TeamRole) {
    if (!selectedOrgId) return;
    await api.patch(`/api/orgs/${selectedOrgId}/members/${userId}`, { role });
    await loadOrgs();
  }

  async function handleRemoveMember(userId: string) {
    if (!selectedOrgId) return;
    await api.delete(`/api/orgs/${selectedOrgId}/members/${userId}`);
    await loadOrgs();
  }

  async function handleCreateProject(title: string) {
    if (!selectedOrgId) return;
    try {
      const { data } = await api.post<ProjectDTO>(`/api/orgs/${selectedOrgId}/projects`, { title });
      setProjects((prev) => [data, ...prev]);
      setSelectedProjectId(data.id);
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to create project'));
    }
  }

  async function handleRenameProject(projectId: string, title: string) {
    if (!selectedOrgId) return;
    try {
      const { data } = await api.patch<ProjectDTO>(
        `/api/orgs/${selectedOrgId}/projects/${projectId}`,
        { title }
      );
      setProjects((prev) => prev.map((p) => (p.id === data.id ? data : p)));
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to rename project'));
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (!selectedOrgId) return;
    try {
      await api.delete(`/api/orgs/${selectedOrgId}/projects/${projectId}`);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        if (selectedProjectId === projectId) {
          setSelectedProjectId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to delete project'));
    }
  }

  async function handleCreateTask(input: CreateTaskInput) {
    if (!selectedProjectId) return;
    const { data } = await api.post<TaskDTO>(`/api/projects/${selectedProjectId}/tasks`, input);
    setTasks((prev) => (prev.some((t) => t.id === data.id) ? prev : [...prev, data]));
    void loadNotifications();
  }

  async function handleUpdateTask(taskId: string, input: UpdateTaskInput) {
    if (!selectedProjectId) return;
    const { data } = await api.patch<TaskDTO>(
      `/api/projects/${selectedProjectId}/tasks/${taskId}`,
      input
    );
    setTasks((prev) => prev.map((t) => (t.id === data.id ? data : t)));
    void loadNotifications();
  }

  async function handleDeleteTask(taskId: string) {
    if (!selectedProjectId) return;
    await api.delete(`/api/projects/${selectedProjectId}/tasks/${taskId}`);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    void loadNotifications();
  }

  async function handlePersistMove(taskId: string, status: TaskStatus, targetIndex: number) {
    if (!selectedProjectId) return;
    try {
      const { data } = await api.patch<TaskDTO>(
        `/api/projects/${selectedProjectId}/tasks/${taskId}`,
        { status, targetIndex }
      );
      setTasks((prev) => prev.map((t) => (t.id === data.id ? data : t)));
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Could not save card position'));
      try {
        const { data } = await api.get<TaskDTO[]>(`/api/projects/${selectedProjectId}/tasks`);
        setTasks(data);
      } catch {
        // Ignore secondary reload failure
      }
    }
  }

  async function handleGenerateAISummary() {
    if (!selectedProjectId) return;
    setAiState({ open: true, loading: true, error: null, summary: null });
    try {
      const { data } = await api.post<ProjectAISummaryDTO>(
        `/api/projects/${selectedProjectId}/ai-summary`
      );
      setAiState({ open: true, loading: false, error: null, summary: data });
    } catch (err) {
      setAiState({
        open: true,
        loading: false,
        error: extractErrorMessage(err, 'Failed to generate AI brief'),
        summary: null,
      });
    }
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <WorkspaceSidebar
        orgs={orgs}
        selectedOrgId={selectedOrgId}
        onSelectOrg={(id) => setSelectedOrgId(id)}
        onCreateOrg={handleCreateOrg}
        onInviteMember={handleInviteMember}
        onOpenMembersModal={() => setMembersModalOpen(true)}
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={(id) => setSelectedProjectId(id)}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
        notifications={notifications}
        onSelectNotificationProject={(orgId, projectId) => {
          setSelectedOrgId(orgId);
          setSelectedProjectId(projectId);
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3 sm:px-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open workspace navigation"
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 md:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight">
                {selectedProject ? selectedProject.title : 'Select or create a project'}
              </h1>
              {selectedOrg && (
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedOrg.name}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedProject && (
              <>
                <button
                  type="button"
                  onClick={() => void handleGenerateAISummary()}
                  disabled={aiState.loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 sm:px-3 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">AI Project Brief</span>
                  <span className="sm:hidden">AI Brief</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setModalState({ open: true, task: null, defaultStatus: 'TODO' })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 sm:px-3 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Task
                </button>
                <button
                  type="button"
                  onClick={() => setActivityOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                    activityOpen
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Activity</span>
                </button>
              </>
            )}
          </div>
        </header>

        {actionError && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 sm:px-6 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {actionError}
            </span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
              className="rounded p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900/40"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {selectedProject ? (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter tasks..."
                      aria-label="Filter tasks"
                      className="w-44 rounded-lg border border-zinc-200 bg-white py-1.5 pr-2.5 pl-8 text-xs outline-none focus:border-zinc-900 sm:w-56 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-400"
                    />
                  </div>

                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | TaskPriority)}
                    aria-label="Filter by priority"
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium outline-none dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="ALL">All Priorities</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>

                  <select
                    value={assigneeFilter}
                    onChange={(e) => setAssigneeFilter(e.target.value)}
                    aria-label="Filter by assignee"
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium outline-none dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="ALL">All Assignees</option>
                    <option value="UNASSIGNED">Unassigned</option>
                    {(selectedOrg?.members ?? []).map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user?.name ?? m.userId}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-medium">
                  <span className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                    {boardMetrics.done}/{boardMetrics.total} Done ({boardMetrics.pct}%)
                  </span>
                  {boardMetrics.overdue > 0 && (
                    <span className="rounded-md bg-rose-50 px-2 py-1 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                      {boardMetrics.overdue} Overdue
                    </span>
                  )}
                </div>
              </div>

              <AISummaryBanner
                open={aiState.open}
                loading={aiState.loading}
                error={aiState.error}
                summary={aiState.summary}
                onClose={() => setAiState((prev) => ({ ...prev, open: false }))}
                onRetry={() => void handleGenerateAISummary()}
              />

              <KanbanBoard
                tasks={filteredTasks}
                onOptimisticReorder={setTasks}
                onPersistMove={handlePersistMove}
                onAddTask={(status) =>
                  setModalState({ open: true, task: null, defaultStatus: status })
                }
                onSelectTask={(task) =>
                  setModalState({ open: true, task, defaultStatus: task.status })
                }
              />
            </>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-800">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Create an organization and project in the sidebar to open the Kanban board.
              </p>
            </div>
          )}
        </div>
      </main>

      {selectedProject && (
        <ActivityFeed
          activities={activities}
          open={activityOpen}
          onClose={() => setActivityOpen(false)}
        />
      )}

      {modalState.open && (
        <TaskModal
          task={modalState.task}
          defaultStatus={modalState.defaultStatus}
          members={selectedOrg?.members ?? []}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          onCreate={handleCreateTask}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
        />
      )}

      {membersModalOpen && selectedOrg && user && (
        <MembersModal
          org={selectedOrg}
          currentUserId={user.id}
          onClose={() => setMembersModalOpen(false)}
          onUpdateRole={handleUpdateMemberRole}
          onRemoveMember={handleRemoveMember}
        />
      )}
    </div>
  );
}
export default App;
