import {
  enforceMethod,
  handleSmartNotificationsWebhook,
} from '../../server/smartNotificationHandlers.js';
import type { ApiResponse } from '../../server/handlers.js';
import type { SmartApiRequest } from '../../server/smartNotifications.js';

export default function handler(req: SmartApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['POST'])) return;
  return handleSmartNotificationsWebhook(req, res);
}
