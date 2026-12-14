import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkAgentHealth } from '@skillbridge/ai-agent';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        data: {
            service: 'skillbridge-backend',
            environment: env.NODE_ENV,
            agent: checkAgentHealth(),
        },
        message: 'Backend and AI Agent module are healthy',
    });
});

app.listen(env.PORT, () => {
    console.log(`🚀 SkillBridge Backend berjalan di http://localhost:${env.PORT}`);
});