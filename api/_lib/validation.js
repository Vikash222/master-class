const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEVICE_HASH_RE = /^[a-f0-9]{64}$/i;

export function validateAttendeeInput(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const gmail = typeof input?.gmail === 'string' ? input.gmail.trim().toLowerCase() : '';
  const whatsapp = typeof input?.whatsapp === 'string' ? input.whatsapp.trim() : '';
  const college_year = typeof input?.college_year === 'string' ? input.college_year.trim() : '';

  if (!name || !gmail || !EMAIL_RE.test(gmail) || !whatsapp || !college_year) {
    return {
      ok: false,
      error: 'Please provide valid Full Name, Gmail ID, WhatsApp Number, and College/Year.'
    };
  }

  if (whatsapp.replace(/\D/g, '').length < 7) {
    return {
      ok: false,
      error: 'Please enter a valid WhatsApp phone number.'
    };
  }

  return {
    ok: true,
    data: {
      name: name.slice(0, 100),
      gmail: gmail.slice(0, 120),
      whatsapp: whatsapp.slice(0, 30),
      college_year: college_year.slice(0, 100)
    }
  };
}

export function isValidDeviceHash(hash) {
  return typeof hash === 'string' && DEVICE_HASH_RE.test(hash.trim());
}

export function isSafeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function setNoStore(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}
