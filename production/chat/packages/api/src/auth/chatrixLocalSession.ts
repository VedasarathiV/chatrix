import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

type LocalUser = {
  _id: { toString(): string };
  toObject?: () => Record<string, unknown>;
  [key: string]: unknown;
};

type LocalSessionDependencies = {
  findUser: (filter: { email: string }) => Promise<LocalUser | null>;
  createUser: (
    data: Record<string, unknown>,
    balanceConfig?: unknown,
    disableTTL?: boolean,
    returnUser?: boolean,
  ) => Promise<LocalUser>;
  setAuthTokens: (userId: LocalUser['_id'], res: unknown, session: null, req: unknown) => Promise<string>;
};

type LocalRequest = {
  socket: { remoteAddress?: string };
  cookies?: { chatrixGuest?: string };
};

type LocalResponse = {
  status: (code: number) => LocalResponse;
  json: (body: unknown) => void;
  cookie: (name: string, value: string, options: Record<string, unknown>) => void;
};

const COOKIE_NAME = 'chatrixGuest';
const LOCAL_GUEST_MAX_AGE = 365 * 24 * 60 * 60 * 1000;

function signGuestId(id: string): string {
  return createHmac('sha256', process.env.JWT_SECRET ?? '').update(id).digest('hex');
}

function verifiedGuestId(cookie: string | undefined): string | null {
  const [id, signature] = cookie?.split('.') ?? [];
  if (!id || !signature || !/^[a-f0-9]{36}$/.test(id) || !/^[a-f0-9]{64}$/.test(signature)) {
    return null;
  }
  const received = Buffer.from(signature, 'hex');
  const expected = Buffer.from(signGuestId(id), 'hex');
  return timingSafeEqual(received, expected) ? id : null;
}

/** Loopback-only local preview; each browser receives a separate workspace identity. */
export function createChatrixLocalSessionHandler(
  deps: LocalSessionDependencies,
): (req: LocalRequest, res: LocalResponse) => Promise<void> {
  return async (req: LocalRequest, res: LocalResponse) => {
    const address = req.socket.remoteAddress;
    if (
      process.env.CHATRIX_LOCAL_MODE !== 'true' ||
      !['127.0.0.1', 'localhost', '::1'].includes(process.env.HOST ?? '') ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '')
    ) {
      res.status(404).json({ message: 'Not found' });
      return;
    }

    try {
      const guestId = verifiedGuestId(req.cookies?.chatrixGuest) ?? randomBytes(18).toString('hex');
      const email = `guest+${guestId}@chatrix.local`;
      let user = await deps.findUser({ email });
      if (!user) {
        user = await deps.createUser(
          {
            provider: 'chatrix-local',
            email,
            username: `chatrix-${guestId}`,
            name: 'Chatrix guest',
            role: 'ADMIN',
            emailVerified: true,
          },
          undefined,
          true,
          true,
        );
      }

      res.cookie(COOKIE_NAME, `${guestId}.${signGuestId(guestId)}`, {
        httpOnly: true,
        sameSite: 'strict',
        secure: false,
        maxAge: LOCAL_GUEST_MAX_AGE,
      });
      const token = await deps.setAuthTokens(user._id, res, null, req);
      const { password: _password, totpSecret: _totp, __v: _version, ...safeUser } =
        user.toObject?.() ?? user;
      res.json({ token, user: { ...safeUser, id: user._id.toString() } });
    } catch {
      res.status(500).json({ message: 'Could not open the local workspace' });
    }
  };
}
