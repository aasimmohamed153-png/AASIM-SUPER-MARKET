import {
  enforceMethod,
  handleNotificationsNewOrder,
  handleNotificationsStatus,
  handleNotificationsTest,
  resolveApiAction,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  const action = resolveApiAction(req, '/api/notifications');

  switch (action) {
    case 'status':
      if (!enforceMethod(req, res, ['GET'])) return;
      return handleNotificationsStatus(req, res);
    case 'new-order':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleNotificationsNewOrder(req, res);
    case 'test':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleNotificationsTest(req, res);
    default:
      return sendJson(res, 404, { error: 'Unknown notifications endpoint.' });
  }
}
