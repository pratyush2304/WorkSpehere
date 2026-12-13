import type { TeamRole } from '../../../shared/types.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export interface TenantMembership {
  userId: string;
  organizationId: string;
  role: TeamRole;
}

export interface ProjectContext {
  id: string;
  organizationId: string;
  title: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      membership?: TenantMembership;
      project?: ProjectContext;
    }
  }
}
