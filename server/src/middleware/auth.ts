import { verifyToken } from '../utils/jwt';
import { refreshSessionCookie } from '../utils/authSession';
import { getServerTimer } from '../utils/serverTiming';
import type { AppHandler } from '../types/http';

const REFRESH_THRESHOLD_SECONDS = 6 * 60 * 60;

export const authenticate: AppHandler = async (req, res, next): Promise<void> => {
  const startedAt = performance.now();
  try {
    // Get token from httpOnly cookie
    const token = req.cookies?.token;

    if (!token) {
      res.status(401);
      throw new Error('Authentication required');
    }

    // Verify token
    const payload = verifyToken(token);

    // A challenge token copied into the session cookie must not grant access.
    if (payload.stage) {
      res.status(401);
      throw new Error('Two-factor verification required');
    }

    req.user = payload;

    if (payload.exp && payload.exp - Math.floor(Date.now() / 1000) < REFRESH_THRESHOLD_SECONDS) {
      refreshSessionCookie(res, payload);
    }

    next();
  } catch (error) {
    res.status(401);
    next(error as Error);
  } finally {
    getServerTimer()?.add('auth', performance.now() - startedAt);
  }
};

