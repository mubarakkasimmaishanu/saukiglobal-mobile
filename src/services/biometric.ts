// src/services/biometric.ts
// Client-side WebAuthn / Platform Biometric (Fingerprint / Face ID / Windows Hello) helper
// paired with server-side single-use 60s challenges & HMAC-SHA256 verification.

import { api, setPendingBiometricProof } from './api';

const BIO_STORAGE_KEY = 'sg_biometric_v1';

export interface StoredBiometricState {
  enrolled: boolean;
  deviceId: string;
  credentialId: string;
  deviceSecret: string;
  email: string;
  loginEnabled: boolean;
  purchaseEnabled: boolean;
}

function toBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let str = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getStoredBiometricState(): StoredBiometricState | null {
  try {
    const raw = localStorage.getItem(BIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredBiometricState;
    if (!parsed?.enrolled || !parsed.deviceId || !parsed.credentialId || !parsed.deviceSecret) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredBiometricState(state: StoredBiometricState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(BIO_STORAGE_KEY);
    } else {
      localStorage.setItem(BIO_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export async function enrollDeviceBiometric(params: {
  email: string;
  name: string;
  pin: string;
  enableLogin: boolean;
  enablePurchase: boolean;
}): Promise<StoredBiometricState> {
  const available = await isBiometricAvailable();
  if (!available) {
    throw new Error('Fingerprint / biometric sensor is not available on this device or browser.');
  }

  const randomChallenge = crypto.getRandomValues(new Uint8Array(32));
  const userIdBytes = new TextEncoder().encode(params.email.toLowerCase());

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomChallenge,
      rp: {
        name: 'SaukiGlobal',
        id: window.location.hostname,
      },
      user: {
        id: userIdBytes,
        name: params.email.toLowerCase(),
        displayName: params.name || params.email,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Fingerprint enrollment was cancelled.');
  }

  const credentialId = toBase64Url(credential.rawId);
  const existing = getStoredBiometricState();
  const deviceId = existing?.deviceId || `dev_${toBase64Url(crypto.getRandomValues(new Uint8Array(12)))}`;
  const deviceName = (navigator.userAgent || 'Mobile Device').slice(0, 80);

  const res = await api.biometricEnroll({
    pin: params.pin,
    device_id: deviceId,
    credential_id: credentialId,
    device_name: deviceName,
    platform: 'web',
    enable_login: params.enableLogin,
    enable_purchase: params.enablePurchase,
  });

  if (!res.success || !res.data?.device_secret) {
    throw new Error(res.message || 'Failed to register fingerprint on server.');
  }

  const nextState: StoredBiometricState = {
    enrolled: true,
    deviceId: res.data.device_id || deviceId,
    credentialId,
    deviceSecret: res.data.device_secret,
    email: params.email.toLowerCase(),
    loginEnabled: !!res.data.biometric_login_enabled,
    purchaseEnabled: !!res.data.biometric_purchase_enabled,
  };
  saveStoredBiometricState(nextState);
  return nextState;
}

export async function verifyBiometricChallenge(purpose: 'login' | 'purchase', emailOverride?: string) {
  const stored = getStoredBiometricState();
  if (!stored) {
    throw new Error('Fingerprint is not set up on this device yet. Enable it in Profile Settings.');
  }
  const email = (emailOverride || stored.email || '').toLowerCase();
  if (purpose === 'login' && !email) {
    throw new Error('No email linked to fingerprint login.');
  }

  // 1. Fetch fresh single-use 60s challenge from backend
  const chalRes = await api.biometricChallenge(purpose, stored.deviceId, email);
  if (!chalRes.success || !chalRes.data?.challenge) {
    throw new Error(chalRes.message || 'Unable to start fingerprint verification.');
  }
  const challengeHex: string = chalRes.data.challenge;

  // 2. Trigger OS fingerprint / Face ID prompt via WebAuthn
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: hexToBytes(challengeHex) as unknown as BufferSource,
      rpId: window.location.hostname,
      allowCredentials: [
        {
          id: fromBase64Url(stored.credentialId) as unknown as BufferSource,
          type: 'public-key',
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  if (!assertion) {
    throw new Error('Fingerprint verification was cancelled.');
  }

  // 3. Sign server challenge with enrolled device secret
  const proof = await hmacSha256Hex(`${challengeHex}:${purpose}:${stored.deviceId}`, stored.deviceSecret);

  if (purpose === 'purchase') {
    setPendingBiometricProof({
      challenge: challengeHex,
      device_id: stored.deviceId,
      proof,
    });
    return { challenge: challengeHex, device_id: stored.deviceId, proof };
  }

  return api.biometricLogin(email, stored.deviceId, challengeHex, proof);
}
