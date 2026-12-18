export type TeamRole = 'ADMIN' | 'MEMBER';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export interface TeamMemberDTO {
  userId: string;
  organizationId: string;
  role: TeamRole;
  user?: UserDTO;
}

export interface OrganizationDTO {
  id: string;
  name: string;
  ownerId: string;
  role?: TeamRole;
  members?: TeamMemberDTO[];
}

export interface ProjectDTO {
  id: string;
  title: string;
  description: string | null;
  organizationId: string;
  createdAt: string;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  deadline: string | null;
  projectId: string;
  assigneeId: string | null;
  assignee?: UserDTO | null;
}

export interface ActivityLogDTO {
  id: string;
  action: string;
  projectId: string;
  userId: string;
  createdAt: string;
  user?: Pick<UserDTO, 'id' | 'name' | 'email'>;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateOrgInput {
  name: string;
}

export interface AddMemberInput {
  email: string;
  role?: TeamRole;
}

export interface UpdateMemberRoleInput {
  role: TeamRole;
}

export interface CreateProjectInput {
  title: string;
  description?: string;
}

export interface UpdateProjectInput {
  title?: string;
  description?: string | null;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  deadline?: string | null;
  assigneeId?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  position?: number;
  targetIndex?: number;
  deadline?: string | null;
  assigneeId?: string | null;
}

export interface UpcomingNotificationDTO {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string;
  projectId: string;
  projectTitle: string;
  organizationId: string;
  isOverdue: boolean;
}

export interface ServerToClientEvents {
  'task:created': (task: TaskDTO) => void;
  'task:updated': (task: TaskDTO) => void;
  'task:deleted': (payload: { taskId: string; projectId: string }) => void;
  'activity:new': (activity: ActivityLogDTO) => void;
}

export interface ClientToServerEvents {
  'project:join': (
    projectId: string,
    ack?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'project:leave': (projectId: string) => void;
}

export type ProjectHealthStatus = 'On Track' | 'At Risk' | 'Behind';

export interface ProjectAISummaryDTO {
  healthStatus: ProjectHealthStatus;
  executiveSummary: string;
  blockersAndOverdue: string[];
  recommendedNextSteps: string[];
  generatedAt: string;
}

export interface ApiError {
  error: string;
  details?: unknown;
}
