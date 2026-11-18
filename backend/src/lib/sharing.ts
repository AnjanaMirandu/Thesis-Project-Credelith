export function linkStatus(request: any, credential: any, now = Date.now()): string {
  if (request.cancelled_at) return 'cancelled';
  if (!credential) return 'unavailable';
  if (Number(credential.revoked) === 1) return 'revoked';
  if (credential.expires_at && (!Number.isFinite(Date.parse(credential.expires_at)) || Date.parse(credential.expires_at) <= now)) return 'credential_expired';
  if (!Number.isFinite(Date.parse(request.expires_at)) || Date.parse(request.expires_at) <= now) return 'expired';
  if (Number(request.single_use) === 1 && Number(request.used) === 1) return 'used';
  return 'active';
}
