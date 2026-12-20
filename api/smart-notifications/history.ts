import {
  enforceMethod,
  handleSmartNotificationsHistory,
} from '../../server/smartNotificationHandlers.js';
import type { ApiRequest, ApiResponse } from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['GET'])) return;
  return handleSmartNotificationsHistory(req, res);
}
