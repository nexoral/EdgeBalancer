import { User, type IUser } from '../models/User';
import { generateUsername } from '../utils';
import {
  CHALLENGE_COOKIE,
  PASSKEY_REG_COOKIE,
  availableMethods,
  hasSecondFactor,
  hasUnusedBackupCodes,
  issueChallengeCookie,
  issueSessionCookie,
  toUserPayload,
} from '../utils/authSession';
import { verifyFirebaseToken, isFirebaseConfigured } from '../config/firebase';
import { getServerTimer } from '../utils/serverTiming';
import { resolveAndSaveUserPhone } from '../modules/payment/services/subscription.service';
import type { AppRequest as Request, AppResponse as Response, NextFunction } from '../types/http';

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.clearCookie('token');
    res.clearCookie(CHALLENGE_COOKIE);
    res.clearCookie(PASSKEY_REG_COOKIE);
    res.json({
      success: true,
      message: 'Logout successful',
      data: null,
    });
  } catch (error) {
    next(error as Error);
  }
};

const USER_ME_SELECT =
  'name email phoneNumber username authProvider cloudflareAccountId cloudflareApiToken cloudflareOAuthConnected totpDevices._id totpDevices.name totpDevices.confirmed totpDevices.createdAt passkeys._id passkeys.name passkeys.createdAt backupCodes.usedAt preferredSecondFactor paymentId hasEverSubscribed dpdpConsentAt dpdpConsentVersion';

export const getCurrentUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401);
      throw new Error('Not authenticated');
    }

    const user = await User.findById(userId)
      .select(USER_ME_SELECT)
      .populate('paymentId', 'plan expiresAt')
      .lean();
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    const timer = getServerTimer();
    const payload = timer
      ? timer.timeSync('serialize', () => toUserPayload(user as unknown as IUser))
      : toUserPayload(user as unknown as IUser);

    res.json({
      success: true,
      message: 'User retrieved successfully',
      data: { user: payload },
    });
  } catch (error) {
    next(error as Error);
  }
};

export const googleAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check if Firebase is configured
    if (!isFirebaseConfigured()) {
      res.status(503);
      throw new Error('Authentication is not configured on this server');
    }

    const { idToken } = req.body;
    const rawConsentVersion = typeof req.body?.dpdpConsentVersion === 'string'
      ? req.body.dpdpConsentVersion.trim().slice(0, 32)
      : '';

    if (!idToken) {
      res.status(400);
      throw new Error('Social login requires an ID token');
    }

    // 1. Verify Firebase ID token
    const decodedToken = await verifyFirebaseToken(idToken);
    const { email, name, uid } = decodedToken;

    if (!uid) {
      res.status(400);
      throw new Error('Invalid Firebase ID token');
    }

    const claimedEmail = email ? email.toLowerCase() : null;
    const rawSignInProvider = (decodedToken as any)?.firebase?.sign_in_provider;
    const authProvider: 'google' | 'github' | null =
      rawSignInProvider === 'github.com'
        ? 'github'
        : rawSignInProvider === 'google.com'
          ? 'google'
          : null;

    // 2. Find or create user
    let user = claimedEmail
      ? await User.findOne({ $or: [{ firebaseUid: uid }, { email: claimedEmail }] }).populate('paymentId')
      : await User.findOne({ firebaseUid: uid }).populate('paymentId');

    if (!user) {
      const base = name?.trim() || (claimedEmail ? claimedEmail.split('@')[0] : '') || 'user';
      const username = await generateUsername(base);
      const displayName = base.length >= 2 ? base : 'EdgeBalancer User';

      try {
        user = await User.create({
          name: displayName,
          email: claimedEmail,
          username,
          firebaseUid: uid,
          ...(authProvider ? { authProvider } : {}),
          ...(rawConsentVersion ? { dpdpConsentAt: new Date(), dpdpConsentVersion: rawConsentVersion } : {}),
        });
      } catch (error: any) {
        if (error?.code === 11000 && claimedEmail) {
          user = await User.findOne({ email: claimedEmail }).populate('paymentId');
        }
        if (!user) {
          throw error;
        }
      }
    } else {
      let changed = false;
      // Sync firebaseUid if not already set (e.g., if user registered with email previously)
      if (!user.firebaseUid) {
        user.firebaseUid = uid;
        changed = true;
      }

      if (authProvider && user.authProvider !== authProvider) {
        user.authProvider = authProvider;
        changed = true;
      }

      if (rawConsentVersion && (!user.dpdpConsentAt || user.dpdpConsentVersion !== rawConsentVersion)) {
        user.dpdpConsentAt = new Date();
        user.dpdpConsentVersion = rawConsentVersion;
        changed = true;
      }

      if (changed) {
        await user.save();
      }

      // Backfill the provider email onto an account created without one (e.g. unverified GitHub)
      if (claimedEmail && !user.email) {
        try {
          user.email = claimedEmail;
          await user.save();
        } catch (error: any) {
          // Email already owned by someone else — keep the account as-is rather than failing login.
          if (error?.code !== 11000) {
            throw error;
          }
        }
      }
    }

    // 3. Google proved the identity — with 2FA on, that only earns a challenge, not a session.
    if (hasSecondFactor(user)) {
      issueChallengeCookie(res, user);

      res.json({
        success: true,
        message: 'Confirm it is you to finish signing in',
        data: {
          twoFactorRequired: true,
          methods: [...availableMethods(user), ...(hasUnusedBackupCodes(user) ? ['backup' as const] : [])],
          preferred: user.preferredSecondFactor ?? null,
        },
      });
      return;
    }

    issueSessionCookie(res, user);

    res.json({
      success: true,
      message: 'Authentication successful',
      data: { user: toUserPayload(user) },
    });
  } catch (error) {
    next(error as Error);
  }
};

export const updatePhoneNumber = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401);
      throw new Error('Not authenticated');
    }

    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!rawPhone) {
      res.status(400);
      throw new Error('Phone number is required');
    }

    const phoneNumber = await resolveAndSaveUserPhone(userId, rawPhone, res);
    res.json({
      success: true,
      message: 'Phone number updated',
      data: { phoneNumber },
    });
  } catch (error) {
    next(error as Error);
  }
};
