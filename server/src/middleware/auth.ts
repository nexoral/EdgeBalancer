import { verifyToken } from '../utils/jwt';
import { getServerTimer } from '../utils/serverTiming';
import type { AppHandler } from '../types/http';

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

    next();
  } catch (error) {
    res.status(401);
    next(error as Error);
  } finally {
    getServerTimer()?.add('auth', performance.now() - startedAt);
  }
};

