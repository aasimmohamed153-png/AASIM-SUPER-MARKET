import {
  enforceMethod,
  handleNotificationsStatus,
  type ApiRequest,
  type ApiResponse,
} from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['GET'])) return;
  return handleNotificationsStatus(req, res);
}
