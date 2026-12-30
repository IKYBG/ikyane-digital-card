import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { generateKeyPairSync, verify } from 'node:crypto';
import { EventEmitter } from 'node:events';

const stub = vi.hoisted(() => ({ connect: vi.fn(), rpc: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('node:http2', () => ({ connect: stub.connect }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: stub.rpc }),
}));
import { sendInvitation } from './friend-push';
const device = {
  user_id: 'recipient',
  session_id: 'session',
  token: 'ab'.repeat(32),
};
const key = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('APNS_TEAM_ID', 'demo');
  vi.stubEnv('APNS_KEY_ID', 'test');
  vi.stubEnv(
    'APNS_PRIVATE_KEY',
    key.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  );
});
afterEach(() => vi.unstubAllEnvs());
it('skips Apple when the recipient opted out or the invitation disappeared', async () => {
  stub.rpc.mockResolvedValue({ data: [] });
  await sendInvitation('sender', 'id');
  expect(stub.rpc).toHaveBeenCalledWith('qard_invite_devices', {
    p_user: 'sender',
    p_invite: 'id',
  });
  expect(stub.connect).not.toHaveBeenCalled();
});
it.each([200, 410])(
  'signs the iPhone alert without naming either user and handles APNs %i',
  async (status) => {
    stub.rpc
      .mockResolvedValueOnce({ data: [device] })
      .mockResolvedValueOnce({ data: false });
    const events = new EventEmitter();
    const stream = Object.assign(events, {
      resume: vi.fn(),
      end: vi.fn((_body: string) => {
        events.emit('response', { ':status': status });
      }),
    });
    const session = Object.assign(new EventEmitter(), {
      request: vi.fn().mockReturnValue(stream),
      destroy: vi.fn(),
    });
    stub.connect.mockReturnValue(session);
    await sendInvitation('sender', 'invite-id');
    expect(stub.connect).toHaveBeenCalledWith('https://api.push.apple.com');
    const headers = session.request.mock.calls[0][0];
    expect(headers).toMatchObject({
      ':path': '/3/device/' + device.token,
      'apns-topic': 'app.myqard.ios',
      'apns-push-type': 'alert',
      'apns-collapse-id': 'invite-id',
    });
    const [head, payload, sig] = headers.authorization.slice(7).split('.');
    expect(
      verify(
        'sha256',
        Buffer.from(head + '.' + payload),
        { key: key.publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(sig, 'base64url'),
      ),
    ).toBe(true);
    const body = JSON.parse(stream.end.mock.calls[0][0]);
    expect(body.kind).toBe('friend_invite');
    expect(body.aps.alert.title).toContain('demande');
    expect(JSON.stringify(body)).not.toMatch(/recipient|sender|invite-id/);
    expect(session.destroy).toHaveBeenCalled();
    if (status === 410)
      expect(stub.rpc).toHaveBeenLastCalledWith('qard_push_device', {
        p_user: 'recipient',
        p_session: 'session',
        p_token: device.token,
        p_action: 'expired',
      });
    else expect(stub.rpc).toHaveBeenCalledTimes(1);
  },
);
