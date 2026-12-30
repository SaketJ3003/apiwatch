import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

// 19 MB of memory and 2 passes: the minimum OWASP recommends for Argon2id.
function hash(password: string, salt: Buffer): Promise<Buffer> {
  return argon2Async('argon2id', {
    message: password,
    nonce: salt,
    parallelism: 1,
    tagLength: 32,
    memory: 19456,
    passes: 2,
  });
}

/** Returns "salt:hash". The random salt makes equal passwords look different. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await hash(password, salt)).toString('hex')}`;
}

export async function passwordMatches(password: string, saved: string): Promise<boolean> {
  const [salt = '', savedHash = ''] = saved.split(':');
  const actual = await hash(password, Buffer.from(salt, 'hex'));
  const expected = Buffer.from(savedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
