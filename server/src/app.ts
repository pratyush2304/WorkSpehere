import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors.js';
import authRoutes from './routes/authRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import orgRoutes from './routes/orgRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/orgs', orgRoutes);
app.use('/api/orgs/:orgId/projects', projectRoutes);
app.use('/api/projects/:projectId', taskRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = typeof (err as { status?: unknown })?.status === 'number'
    ? (err as { status: number }).status
    : 500;

  if (status >= 500) {
    console.error('[server error]', err);
    res.status(status).json({ error: 'Internal server error' });
    return;
  }

  const message = err instanceof Error ? err.message : 'Request failed';
  res.status(status).json({ error: message });
});

export default app;
