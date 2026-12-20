import {
  enforceMethod,
  handleAiSearch,
  type ApiRequest,
  type ApiResponse,
} from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['POST'])) return;
  return handleAiSearch(req, res);
}
