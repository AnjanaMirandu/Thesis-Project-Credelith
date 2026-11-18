export function assertCloudSigningSecrets() {
  if (!process.env.DATABASE_URL?.trim()) return;
  for (const key of ['JWT_SECRET', 'SD_JWT_SECRET']) {
    const value = process.env[key];
    if (!value || value.length < 32 || /^(change-me|replace-me)/i.test(value)) throw new Error(`${key} must contain a private, persistent secret of at least 32 characters for the cloud-backed app.`);
  }
}
