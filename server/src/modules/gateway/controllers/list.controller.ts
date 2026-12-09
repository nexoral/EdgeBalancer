import { Gateway } from '../../../models/Gateway';
import { formatGateway } from '../services/formatter.service';
import { ServerTimer } from '../../../utils/serverTiming';
import type { AppRequest as Request, AppResponse as Response, NextFunction } from '../../../types/http';

export async function listGateways(req: Request, res: Response, next: NextFunction) {
  try {
    const timer = new ServerTimer();
    const userId = req.user?.userId;
    if (!userId) { res.status(401); throw new Error('Not authenticated'); }

    const gateways = await timer.time('db', () => Gateway.find({ userId }).sort({ createdAt: -1 }));
    const formatted = timer.timeSync('serialize', () => gateways.map(formatGateway));
    timer.flush(res);

    res.json({ success: true, data: { gateways: formatted } });
  } catch (e) {
    next(e as Error);
  }
}
