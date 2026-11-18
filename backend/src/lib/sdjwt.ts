import crypto from 'crypto';
import { SdJwt } from '@sd-jwt/core';
import { assertCloudSigningSecrets } from './config';

function getSecret(): Buffer {
  assertCloudSigningSecrets();
  const value = process.env.SD_JWT_SECRET ?? 'northbridge-academic-credential-secret';
  return Buffer.from(value.padEnd(32, '0').slice(0, 32));
}

function createSignerAndVerifier() {
  const secret = getSecret();

  const signer = async (data: string) =>
    crypto.createHmac('sha256', secret).update(Buffer.from(data)).digest();

  const verifier = async ({ message, signature, header }: { message: string; signature: Uint8Array; header: Record<string, unknown> }) => {
    if (header.alg !== 'HS256') return false;
    const expected = crypto.createHmac('sha256', secret).update(message).digest();
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  };

  return { signer, verifier };
}

export async function issueSdJwt(payload: Record<string, any>) {
  const claims = {
    ...payload,
    iss: process.env.CREDENTIAL_ISSUER || 'urn:ppdacv:thesis-demo',
    vct: payload.documentType === 'enrolment' ? 'Academic-Enrolment' : 'University-Degree',
    iat: Math.floor(Date.now() / 1000),
  };

  const selectivelyDisclosableKeys = Object.keys(claims).filter(
    (key) => !['iss', 'iat', 'vct'].includes(key),
  );

  // The installed 0.2 API expects a boolean map, rather than an _sd list.
  const disclosureFrame = Object.fromEntries(selectivelyDisclosableKeys.map(key => [key, true]));

  const { signer, verifier } = createSignerAndVerifier();
  const sdjwt = new SdJwt({
    header: { alg: 'HS256', typ: 'dc+sd-jwt' },
    payload: claims,
  })
    .withSigner(signer as any)
    .withSaltGenerator(() => crypto.randomBytes(16).toString('base64url'))
    .withHasher({
      hasher: (data: string) => crypto.createHash('sha256').update(data).digest(),
      algorithm: 'sha-256',
    })
    .withDisclosureFrame(disclosureFrame as any);

  // toCompact applies the frame once and signs the resulting payload.
  const token = await sdjwt.toCompact();

  return token;
}

export async function verifySdJwtToken(sd_jwt_token: string) {
  if (!sd_jwt_token) return null;

  try {
    const { verifier } = createSignerAndVerifier();
    const sdjwt = SdJwt.fromCompact(sd_jwt_token);
    sdjwt.withHasher({ hasher: (data: string) => crypto.createHash('sha256').update(data).digest(), algorithm: 'sha-256' });
    const verified = await sdjwt.verify(verifier as any, ['iss', 'vct']);
    if (!verified.isValid || !verified.isSignatureValid) return null;
    return await sdjwt.getPrettyClaims();
  } catch (error) {
    return null;
  }
}
