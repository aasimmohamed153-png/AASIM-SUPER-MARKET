import {
  enforceMethod,
  handlePincodeCheck,
  resolveApiAction,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  const action = resolveApiAction(req, '/api/pincode');

  switch (action) {
    case 'check':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handlePincodeCheck(req, res);
    default:
      return sendJson(res, 404, { error: 'Unknown pincode endpoint.' });
  }
}
