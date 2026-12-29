import { User } from '../models/User';
import { consumeBackupCode, replaceBackupCodes } from '../services/backupCodeService';
import {
  CHALLENGE_COOKIE,
  hasSecondFactor,
  issueSessionCookie,
  toUserPayload,
} from '../utils/authSession';
import { verifyToken } from '../utils/jwt';
import type { AppRequest as Request, AppResponse as Response, NextFunction } from '../types/http';

export const generateBackupCodes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401);
      throw new Error('Not authenticated');
    }

    const user = await User.findById(userId).populate('paymentId');
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (!hasSecondFactor(user)) {
      res.status(400);
      throw new Error('Enable an authenticator app or passkey before generating backup codes');
    }

    const { codes, user: updated } = await replaceBackupCodes(userId);

    res.json({
      success: true,
      message: 'Backup codes generated',
      data: { codes, user: toUserPayload(updated) },
    });
  } catch (error) {
    next(error as Error);
  }
};

export const verifyBackupCodeLogin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const challenge = req.cookies?.[CHALLENGE_COOKIE];
    if (!challenge) {
      res.status(401);
      throw new Error('Your sign-in session expired. Start again.');
    }

    let userId: string;
    try {
      const payload = verifyToken(challenge);
      if (payload.stage !== 'pending-2fa') {
        throw new Error('Invalid challenge');
      }
      userId = payload.userId;
    } catch {
      res.status(401);
      throw new Error('Your sign-in session expired. Start again.');
    }

    const updated = await consumeBackupCode(userId, req.body.code);
    if (!updated) {
      res.status(401);
      throw new Error('That backup code is not valid or has already been used.');
    }

    res.clearCookie(CHALLENGE_COOKIE);
    issueSessionCookie(res, updated);

    res.json({
      success: true,
      message: 'Signed in with backup code',
      data: { user: toUserPayload(updated) },
    });
  } catch (error) {
    next(error as Error);
  }
};
