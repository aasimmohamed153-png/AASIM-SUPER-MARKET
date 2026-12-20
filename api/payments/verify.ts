import {
  enforceMethod,
  handlePaymentsVerify,
  type ApiRequest,
  type ApiResponse,
} from '../../server/handlers.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (!enforceMethod(req, res, ['POST'])) return;
  return handlePaymentsVerify(req, res);
}
