import { Router } from 'express';
import { APP_NAME } from '../constants/index.js';
import { env } from '../config/env.js';
import { getDbHealth } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/', (req, res) => {
  return sendSuccess(res, {
    message: `${APP_NAME} API is healthy`,
    data: {
      app: APP_NAME,
      status: 'ok',
      environment: env.nodeEnv,
      database: getDbHealth(),
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
