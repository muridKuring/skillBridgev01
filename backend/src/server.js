// backend/src/server.js
import { env } from './config/env.js';
import app from './app.js';

app.listen(env.PORT, () => {
  console.log(`🚀 SkillBridge Backend berjalan di http://localhost:${env.PORT}`);
});
