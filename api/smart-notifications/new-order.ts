import {
  enforceMethod,
  handleSmartNotificationsNewOrder,
} from '../../server/smartNotificationHandlers.js';
import type { ApiRequest, ApiResponse } from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['POST'])) return;
  return handleSmartNotificationsNewOrder(req, res);
}
