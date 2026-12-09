import { createChatrixLocalSessionHandler } from './chatrixLocalSession';

describe('Chatrix local guest session', () => {
  const originalHost = process.env.HOST;
  const originalMode = process.env.CHATRIX_LOCAL_MODE;

  afterEach(() => {
    if (originalHost === undefined) delete process.env.HOST;
    else process.env.HOST = originalHost;
    if (originalMode === undefined) delete process.env.CHATRIX_LOCAL_MODE;
    else process.env.CHATRIX_LOCAL_MODE = originalMode;
  });

  it('creates a standard user for a loopback guest', async () => {
    process.env.HOST = '127.0.0.1';
    process.env.CHATRIX_LOCAL_MODE = 'true';
    const user = { _id: { toString: () => 'guest-user-id' } };
    const findUser = jest.fn().mockResolvedValue(null);
    const createUser = jest.fn().mockResolvedValue(user);
    const setAuthTokens = jest.fn().mockResolvedValue('local-token');
    const req = { socket: { remoteAddress: '::ffff:127.0.0.1' } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      cookie: jest.fn(),
    };

    const handler = createChatrixLocalSessionHandler({ findUser, createUser, setAuthTokens });
    await handler(req as never, res as never);

    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'USER', provider: 'chatrix-local' }),
      undefined,
      true,
      true,
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'local-token', user: expect.objectContaining({ id: 'guest-user-id' }) }),
    );
  });

  it('refuses guest sessions when the server is not bound to loopback', async () => {
    process.env.HOST = '0.0.0.0';
    process.env.CHATRIX_LOCAL_MODE = 'true';
    const findUser = jest.fn();
    const createUser = jest.fn();
    const setAuthTokens = jest.fn();
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      cookie: jest.fn(),
    };

    const handler = createChatrixLocalSessionHandler({ findUser, createUser, setAuthTokens });
    await handler({ socket: { remoteAddress: '::ffff:127.0.0.1' } } as never, res as never);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(createUser).not.toHaveBeenCalled();
  });
});
