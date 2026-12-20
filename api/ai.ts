import {
  enforceMethod,
  handleAiAssistant,
  handleAiSearch,
  resolveApiAction,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  const action = resolveApiAction(req, '/api/ai');

  switch (action) {
    case 'search':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleAiSearch(req, res);
    case 'assistant':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handleAiAssistant(req, res);
    default:
      return sendJson(res, 404, { error: 'Unknown AI endpoint.' });
  }
}
