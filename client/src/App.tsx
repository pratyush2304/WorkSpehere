import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Activity, Plus, Sparkles } from 'lucide-react';
import type {
  ActivityLogDTO,
  CreateTaskInput,
  OrganizationDTO,
  ProjectAISummaryDTO,
  ProjectDTO,
  TaskDTO,
  TaskStatus,
  UpcomingNotificationDTO,
  UpdateTaskInput,
} from '@shared/types';
import { AISummaryBanner } from './components/AISummaryBanner';
import { ActivityFeed } from './components/ActivityFeed';
import { AuthPage } from './components/AuthPage';
import { KanbanBoard } from './components/KanbanBoard';
import { TaskModal } from './components/TaskModal';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { useAuth } from './context/AuthContext';
import { api } from './lib/api';
import { createProjectSocket } from './lib/socket';

export function App() {
  const { isAuthenticated } = useAuth();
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

  const [activityOpen, setActivityOpen] = useState(true);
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
    const { data } = await api.get<OrganizationDTO[]>('/api/orgs');
    setOrgs(data);
    setSelectedOrgId((prev) => {
      if (prev && data.some((o) => o.id === prev)) return prev;
      return data[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    async function handleGenerateAISummary() {
    if (!selectedProjectId) return;
    setAiState({ open: true, loading: true, error: null, summary: null });
    try {
      const { data } = await api.post<ProjectAISummaryDTO>(
        `/api/projects/${selectedProjectId}/ai-summary`
      );
      setAiState({ open: true, loading: false, error: null, summary: data });
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? ((err.response?.data as { error?: string } | undefined)?.error ??
          'Failed to generate AI brief')
        : 'Failed to generate AI brief';
      setAiState({ open: true, loading: false, error: message, summary: null });
    }
  }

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
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedOrgId]);

  useEffect(() => {
    setAiState({ open: false, loading: false, error: null, summary: null });
    if (!isAuthenticated || !selectedProjectId) {
      setTasks([]);
      setActivities([]);
      return;
    }

    let cancelled = false;

    void Promise.all([
      api.get<TaskDTO[]>(`/api/projects/${selectedProjectId}/tasks`),
      api.get<ActivityLogDTO[]>(`/api/projects/${selectedProjectId}/activities`),
    ]).then(([tasksRes, activitiesRes]) => {
      if (cancelled) return;
      setTasks(tasksRes.data);
      setActivities(activitiesRes.data);
    });

    const socket = createProjectSocket();
    socket.emit('project:join', selectedProjectId);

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

  async function handleCreateOrg(name: string) {
    const { data } = await api.post<OrganizationDTO>('/api/orgs', { name });
    await loadOrgs();
    setSelectedOrgId(data.id);
  }

  async function handleInviteMember(email: string) {
    if (!selectedOrgId) return;
    await api.post(`/api/orgs/${selectedOrgId}/members`, { email, role: 'MEMBER' });
    await loadOrgs();
  }

  async function handleCreateProject(title: string) {
    if (!selectedOrgId) return;
    const { data } = await api.post<ProjectDTO>(`/api/orgs/${selectedOrgId}/projects`, { title });
    setProjects((prev) => [data, ...prev]);
    setSelectedProjectId(data.id);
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
    } catch {
      const { data } = await api.get<TaskDTO[]>(`/api/projects/${selectedProjectId}/tasks`);
      setTasks(data);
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
      const message = axios.isAxiosError(err)
        ? ((err.response?.data as { error?: string } | undefined)?.error ??
          'Failed to generate AI brief')
        : 'Failed to generate AI brief';
      setAiState({ open: true, loading: false, error: message, summary: null });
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
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={(id) => setSelectedProjectId(id)}
        onCreateProject={handleCreateProject}
        notifications={notifications}
        onSelectNotificationProject={(orgId, projectId) => {
          setSelectedOrgId(orgId);
          setSelectedProjectId(projectId);
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight">
              {selectedProject ? selectedProject.title : 'Select or create a project'}
            </h1>
            {selectedOrg && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{selectedOrg.name}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {selectedProject && (
              <>
                <button
                  type="button"
                  onClick={() => void handleGenerateAISummary()}
                  disabled={aiState.loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Project Brief
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setModalState({ open: true, task: null, defaultStatus: 'TODO' })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Task
                </button>
                <button
                  type="button"
                  onClick={() => setActivityOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    activityOpen
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Activity
                </button>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {selectedProject ? (
            <>
              <AISummaryBanner
                open={aiState.open}
                loading={aiState.loading}
                error={aiState.error}
                summary={aiState.summary}
                onClose={() => setAiState((prev) => ({ ...prev, open: false }))}
                onRetry={() => void handleGenerateAISummary()}
              />
              <KanbanBoard
              tasks={tasks}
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
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800">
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
    </div>
  );
}
export default App;
