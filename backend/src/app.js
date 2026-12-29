// backend/src/app.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkAgentHealth } from '@skillbridge/ai-agent';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import skillRoutes from './routes/skillRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import activityLogRoutes from './routes/activityLogRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import planRoutes from './routes/planRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import approvalRoutes from './routes/approvalRoutes.js';
import executionRoutes from './routes/executionRoutes.js';
import publicRoutes, {
  createPublicPortfolioSlugRouter,
} from './routes/publicRoutes.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';
import { sendSuccess } from './utils/apiResponse.js';

const app = express();

// 0. Percayai 1 hop reverse proxy (Render) agar req.ip membaca IP asli pengguna
app.set('trust proxy', 1);

// 1. Security & Body Parsing Middlewares
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    exposedHeaders: ['Retry-After'],
  })
);
app.use(express.json({ limit: '1mb' }));

// 2. Health Check Endpoint (Publik)
app.get('/api/health', (_req, res) => {
  return sendSuccess(res, {
    data: {
      service: 'skillbridge-backend',
      environment: env.NODE_ENV,
      agent: checkAgentHealth(),
    },
    message: 'Backend and AI Agent module are healthy',
  });
});

// 3. Domain Routes
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 4. Activity Logs Route
app.use('/api/activity-logs', activityLogRoutes);

// 5. Agent Routes
app.use('/api/agent', agentRoutes);

// 6. Plans & Asset Routes
app.use('/api/plans', planRoutes);
app.use('/api/assets', assetRoutes);

// 7. Approval Routes
app.use('/api/approvals', approvalRoutes);

// 8. Execution Routes
app.use('/api/executions', executionRoutes);

// 9. Public Routes
app.use('/api/public', publicRoutes);
app.use('/portofolio', createPublicPortfolioSlugRouter());

// 10. 404 & Centralized Error Handler (WAJIB paling bawah)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
