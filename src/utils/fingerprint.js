const DEVICE_SEED_KEY = 'mc_portal_device_seed_v1';

function getOrCreateSeed() {
  try {
    let seed = window.localStorage.getItem(DEVICE_SEED_KEY);
    if (!seed) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      seed = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      window.localStorage.setItem(DEVICE_SEED_KEY, seed);
    }
    return seed;
  } catch {
    return 'ephemeral';
  }
}

export async function getDeviceFingerprint() {
  const seed = getOrCreateSeed();
  const signals = [
    navigator.userAgent || '',
    navigator.language || '',
    navigator.platform || '',
    String(navigator.hardwareConcurrency || ''),
    String(navigator.deviceMemory || ''),
    String(navigator.maxTouchPoints || ''),
    String(window.screen?.width || ''),
    String(window.screen?.height || ''),
    String(window.screen?.colorDepth || ''),
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    seed
  ].join('|');

  const encoded = new TextEncoder().encode(signals);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
