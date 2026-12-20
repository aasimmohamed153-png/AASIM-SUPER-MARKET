import {
  enforceMethod,
  handlePaymentsCreateOrder,
  handlePaymentsVerify,
  resolveApiAction,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  const action = resolveApiAction(req, '/api/payments');

  switch (action) {
    case 'create-order':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handlePaymentsCreateOrder(req, res);
    case 'verify':
      if (!enforceMethod(req, res, ['POST'])) return;
      return handlePaymentsVerify(req, res);
    default:
      return sendJson(res, 404, { error: 'Unknown payments endpoint.' });
  }
}
