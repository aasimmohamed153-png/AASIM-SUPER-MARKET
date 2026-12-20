import {
  enforceMethod,
  handleSmartNotificationsClearSimulated,
} from '../../server/smartNotificationHandlers.js';
import type { ApiRequest, ApiResponse } from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['DELETE', 'POST'])) return;
  return handleSmartNotificationsClearSimulated(req, res);
}
