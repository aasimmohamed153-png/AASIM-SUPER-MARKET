import {
  enforceMethod,
  handleHealth,
  type ApiRequest,
  type ApiResponse,
} from '../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['GET'])) return;
  return handleHealth(req, res);
}
