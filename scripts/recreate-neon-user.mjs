import { createAuthClient } from '@neon/auth';
import { argumentsFor, fail } from './migration-db.mjs';

async function main() {
  const { values, positionals: [mode] } = argumentsFor({
    email: { type: 'string' }, name: { type: 'string' }, 'auth-host': { type: 'string' },
  });
  const { email, name } = values;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const configuredOrigin = process.env.NEON_AUTH_PROVISION_ORIGIN;
  if (!email || /@agenticiq\.demo$/i.test(email) || !baseUrl || !configuredOrigin) {
    throw new Error('Provide an existing non-demo email, Auth URL, and trusted provisioning origin');
  }
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || url.hostname !== values['auth-host']) {
    throw new Error('Confirm the exact host of the configured Auth endpoint');
  }
  const auth = createAuthClient(baseUrl);
  const fetchOptions = { headers: { origin: new URL(configuredOrigin).origin } };
  if (mode === 'register') {
    const password = process.env.NEON_USER_PASSWORD;
    if (!password || !name) throw new Error('A name and a private NEON_USER_PASSWORD are required');
    const { error } = await auth.signUp.email({ email, password, name, fetchOptions });
    if (error) throw new Error('Account registration failed. If already registered, request a verification code.');
  } else if (mode === 'request-code') {
    const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: 'email-verification', fetchOptions });
    if (error) throw new Error('Could not send a verification code. Check the Neon Email OTP configuration.');
  } else if (mode === 'verify') {
    const otp = process.env.NEON_VERIFICATION_CODE;
    if (!otp) throw new Error('Enter the one-time email code in NEON_VERIFICATION_CODE');
    const { error } = await auth.emailOtp.verifyEmail({ email, otp, fetchOptions });
    if (error) throw new Error('Verification failed. Request a new code if it has expired.');
  } else {
    throw new Error('Expected register, request-code, or verify');
  }
  console.log(JSON.stringify({ operation: mode, success: true }));
}

main().catch(fail);
