import crypto from 'crypto';
import { assertCloudSigningSecrets } from './config';

function getSecret(): Buffer {
  assertCloudSigningSecrets();
  const value = process.env.SD_JWT_SECRET ?? 'northbridge-academic-credential-secret';
  return Buffer.from(value.padEnd(32, '0').slice(0, 32));
}

async function createSdJwtInstance() {
  const { SdJwtInstance } = await import('@sd-jwt/core');
  const secret = getSecret();
  return new SdJwtInstance<Record<string, unknown>>({
    signAlg: 'HS256',
    signer: data => crypto.createHmac('sha256', secret).update(data).digest('base64url'),
    verifier: (data, signature) => {
      const header = JSON.parse(Buffer.from(data.split('.')[0], 'base64url').toString('utf8'));
      if (header.alg !== 'HS256') return false;
      const expected = crypto.createHmac('sha256', secret).update(data).digest();
      const actual = Buffer.from(signature, 'base64url');
      return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    },
    hasher: (data, algorithm) => {
      if (algorithm !== 'sha-256') throw new Error('Unsupported disclosure hash algorithm');
      return crypto.createHash('sha256').update(typeof data === 'string' ? data : Buffer.from(data)).digest();
    },
    hashAlg: 'sha-256',
    allowedDisclosureHashAlgorithms: ['sha-256'],
    saltGenerator: () => crypto.randomBytes(16).toString('base64url'),
  });
}

export async function issueSdJwt(payload: Record<string, any>) {
  const claims: Record<string, unknown> = {
    ...payload,
    iss: process.env.CREDENTIAL_ISSUER || 'urn:ppdacv:thesis-demo',
    vct: payload.documentType === 'enrolment' ? 'Academic-Enrolment' : 'University-Degree',
    iat: Math.floor(Date.now() / 1000),
  };

  const selectivelyDisclosableKeys = Object.keys(claims).filter(
    (key) => !['iss', 'iat', 'vct'].includes(key),
  );

  const sdjwt = await createSdJwtInstance();
  // The SDK's recursive frame type cannot infer runtime attribute names.
  const disclosureFrame = { _sd: selectivelyDisclosableKeys } as Parameters<typeof sdjwt.issue>[1];
  return sdjwt.issue(claims, disclosureFrame, { header: { typ: 'dc+sd-jwt' } });
}

export async function verifySdJwtToken(sd_jwt_token: string) {
  if (!sd_jwt_token) return null;

  try {
    const sdjwt = await createSdJwtInstance();
    const verified = await sdjwt.verify(sd_jwt_token, { requiredClaimKeys: ['iss', 'vct'] });
    return verified.payload;
  } catch (error) {
    return null;
  }
}
