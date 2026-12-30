import 'server-only';
import { sign } from 'node:crypto';
import { connect, type ClientHttp2Session } from 'node:http2';
import { createAdminClient } from '@/lib/supabase/admin';

export function pushConfigured() {
  return !!(
    process.env.APNS_TEAM_ID &&
    process.env.APNS_KEY_ID &&
    process.env.APNS_PRIVATE_KEY
  );
}

let cached: { value: string; issued: number } | undefined;
function providerToken() {
  const issued = Math.floor(Date.now() / 1000);
  if (cached && issued - cached.issued < 3000) return cached.value;
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const message =
    encode({ alg: 'ES256', kid: process.env.APNS_KEY_ID }) +
    '.' +
    encode({ iss: process.env.APNS_TEAM_ID, iat: issued });
  const signature = sign('sha256', Buffer.from(message), {
    key: process.env.APNS_PRIVATE_KEY!.replace(/\\n/g, '\n'),
    dsaEncoding: 'ieee-p1363',
  });
  const value = message + '.' + signature.toString('base64url');
  cached = { value, issued };
  return value;
}

function deliver(
  client: ClientHttp2Session,
  jwt: string,
  token: string,
  invitation: string,
) {
  return new Promise<number>((resolve, reject) => {
    const stream = client.request({
      ':method': 'POST',
      ':path': '/3/device/' + token,
      authorization: 'bearer ' + jwt,
      'apns-topic': 'app.myqard.ios',
      'apns-push-type': 'alert',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600),
      'apns-collapse-id': invitation,
    });
    stream.on('response', (headers) => resolve(Number(headers[':status'])));
    stream.on('error', reject);
    stream.on('close', () => resolve(0));
    stream.resume();
    stream.end(
      JSON.stringify({
        kind: 'friend_invite',
        aps: {
          alert: {
            title: 'Nouvelle demande d’ami',
            body: 'Ouvrez Amis pour répondre à l’invitation.',
          },
          sound: 'default',
          'thread-id': 'qard-friends',
        },
      }),
    );
  });
}

// Never expose a device token, profile or APNs failure to the sender.
export async function sendInvitation(user: string, invitation: string) {
  try {
    const db = createAdminClient();
    const { data: devices, error } = await db.rpc('qard_invite_devices', {
      p_user: user,
      p_invite: invitation,
    });
    if (error) throw new Error('device lookup');
    if (!devices?.length) return;
    const jwt = providerToken();
    const client = connect('https://api.push.apple.com');
    client.on('error', () => client.destroy());
    const timeout = setTimeout(() => client.destroy(), 7000);
    try {
      const results = await Promise.allSettled(
        devices.map(async (d) => {
          const status = await deliver(client, jwt, d.token, invitation);
          if (status === 410) {
            const { error } = await db.rpc('qard_push_device', {
              p_user: d.user_id,
              p_session: d.session_id,
              p_action: 'expired',
              p_token: d.token,
            });
            if (error) throw new Error('expired device');
          } else if (status !== 200) throw new Error('APNs declined');
        }),
      );
      if (results.some((result) => result.status === 'rejected'))
        console.warn('friends.push: delivery incomplete');
    } finally {
      clearTimeout(timeout);
      client.destroy();
    }
  } catch {
    console.warn('friends.push: service unavailable');
  }
}
