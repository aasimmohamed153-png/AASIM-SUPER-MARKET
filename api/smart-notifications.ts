import {
  enforceMethod,
  resolveApiAction,
  sendJson,
  type ApiResponse,
} from '../server/handlers.js';
import {
  handleSmartNotificationsClearSimulated,
  handleSmartNotificationsHistory,
  handleSmartNotificationsNewOrder,
  handleSmartNotificationsOrderStatus,
  handleSmartNotificationsSimulateWebhook,
  handleSmartNotificationsStatus,
  handleSmartNotificationsWebhook,
} from '../server/smartNotificationHandlers.js';
import type { SmartApiRequest } from '../server/smartNotifications.js';

export default function handler(req: SmartApiRequest, res: ApiResponse) {
  const action = resolveApiAction(req, '/api/smart-notifications');

  switch (action) {
    case 'status':
      if (!enforceMethod(req, res, ['GET'])) return;
      return handleSmartNotificationsStatus(req, res);
    case 'history':
      if (!enforceMethod(req, res, ['GET'])) return;
      return handleSmartNotificationsHistory(req, res);
    case 'new-order':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleSmartNotificationsNewOrder(req, res);
    case 'order-status':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleSmartNotificationsOrderStatus(req, res);
    case 'webhook':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleSmartNotificationsWebhook(req, res);
    case 'simulate-webhook':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleSmartNotificationsSimulateWebhook(req, res);
    case 'clear-simulated':
      if (!enforceMethod(req, res, ['DELETE', 'POST'])) return;
      return handleSmartNotificationsClearSimulated(req, res);
    default:
      return sendJson(res, 404, { error: 'Unknown smart-notifications endpoint.' });
  }
}
