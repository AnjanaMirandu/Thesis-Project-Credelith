import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { assertCloudSigningSecrets } from './config';

const getSecret = () => {
  assertCloudSigningSecrets();
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be configured for production');
  return 'ppdacv-local-thesis-demonstration-only';
};

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signJwt(payload: object, expiresIn = '1h') {
  return jwt.sign(payload as any, getSecret(), { expiresIn } as any);
}

export function verifyJwt(token: string) {
  try {
    return jwt.verify(token, getSecret());
  } catch (e) {
    return null;
  }
}

export function createId() {
  return randomUUID();
}
