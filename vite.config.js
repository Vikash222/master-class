import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  clearAdminCookie,
  getClientIp,
  requireAdmin,
  setAdminCookie,
  signAdminJwt,
  verifyAdminCredentials
} from './api/_lib/auth.js';
import { createDefaultWorkshopConfig, DEFAULT_CMS_EXTRAS } from './api/_lib/defaults.js';
import { generatePassId } from './api/_lib/razorpay.js';
import {
  isSafeHttpsUrl,
  isValidDeviceHash,
  setNoStore,
  validateAttendeeInput
} from './api/_lib/validation.js';

function loadDotEnv(rootDir) {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(idxOrEnd(eqIdx)).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
  function idxOrEnd(i) {
    return i + 1;
  }
}

function readRequestBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function createLocalDbHelper(rootDir) {
  const dbPath = path.join(rootDir, '.local-dev-db.json');

  function readDb() {
    if (!fs.existsSync(dbPath)) {
      const initial = {
        config: createDefaultWorkshopConfig(),
        attendees: [],
        waitlist: [],
        pendingDemoOrders: {},
        loginAttempts: {}
      };
      fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2));
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    return {
      config: { ...createDefaultWorkshopConfig(), ...DEFAULT_CMS_EXTRAS, ...(parsed.config || {}) },
      attendees: parsed.attendees || [],
      waitlist: parsed.waitlist || [],
      feedback: parsed.feedback || [],
      pendingDemoOrders: parsed.pendingDemoOrders || {},
      loginAttempts: parsed.loginAttempts || {}
    };
  }

  function writeDb(db) {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  }

  return { readDb, writeDb };
}

async function handleLocalPreviewApi(reqPath, req, res, rootDir) {
  setNoStore(res);
  const { readDb, writeDb } = createLocalDbHelper(rootDir);
  const db = readDb();
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const razorpayMode = keyId.startsWith('rzp_live_') ? 'live' : 'test';

  if (reqPath === '/api/workshop-public' && req.method === 'GET') {
    const { meet_url: _omit, ...publicFields } = db.config;
    return res.status(200).json({
      ...publicFields,
      seats_left: Math.max(0, db.config.max_seats - db.config.seats_booked),
      razorpay_mode: razorpayMode,
      preview_mode: true
    });
  }

  if (reqPath === '/api/apply-coupon' && req.method === 'POST') {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!rawCode) return res.status(400).json({ error: 'Please enter a coupon code.' });
    const coupons = Array.isArray(db.config.coupons) ? db.config.coupons : [];
    const match = coupons.find(
      (c) => c?.active !== false && String(c?.code || '').trim().toUpperCase() === rawCode
    );
    if (!match) return res.status(404).json({ error: 'Invalid or expired coupon code.' });
    const basePrice = Math.max(1, Number(db.config.price_inr) || 50);
    const finalPrice = Math.max(1, basePrice - Math.max(0, Math.round(Number(match.discount_inr) || 0)));
    return res.status(200).json({
      valid: true,
      code: rawCode,
      discount_inr: basePrice - finalPrice,
      final_price_inr: finalPrice
    });
  }

  if (reqPath === '/api/create-order' && req.method === 'POST') {
    if (db.config.registration_open === false) {
      return res.status(403).json({
        code: 'REGISTRATION_CLOSED',
        error: 'Registrations are currently closed by the host.'
      });
    }
    const validation = validateAttendeeInput(req.body);
    if (!validation.ok) return res.status(400).json({ error: validation.error });
    const existingPaid = db.attendees.find(
      (a) => a.gmail.toLowerCase() === validation.data.gmail && a.payment_status === 'PAID'
    );
    if (existingPaid) {
      return res.status(409).json({
        code: 'ALREADY_REGISTERED',
        error:
          'This Gmail ID already has a confirmed seat. Use Pass Recovery on the Join Gate if you lost your Pass ID.'
      });
    }
    if (db.config.seats_booked >= db.config.max_seats) {
      return res.status(409).json({
        code: 'BATCH_FULL',
        error: 'Batch is full. Please join the waitlist.'
      });
    }
    const orderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
    let finalPriceInr = Number(db.config.price_inr);
    const rawCoupon =
      typeof req.body?.coupon_code === 'string' ? req.body.coupon_code.trim().toUpperCase() : '';
    if (rawCoupon && Array.isArray(db.config.coupons)) {
      const match = db.config.coupons.find(
        (c) => c?.active !== false && String(c?.code || '').trim().toUpperCase() === rawCoupon
      );
      if (match) {
        finalPriceInr = Math.max(1, finalPriceInr - Math.max(0, Math.round(Number(match.discount_inr) || 0)));
      }
    }
    const amountPaise = Math.max(100, Math.round(finalPriceInr * 100));
    db.pendingDemoOrders[orderId] = {
      amount_inr: finalPriceInr,
      attendee: validation.data,
      created_at: new Date().toISOString()
    };
    writeDb(db);
    return res.status(200).json({
      demo_mode: true,
      order_id: orderId,
      amount: amountPaise,
      currency: 'INR',
      key_id: keyId || 'rzp_test_demo',
      workshop_title: db.config.title
    });
  }

  if (reqPath === '/api/verify-payment' && req.method === 'POST') {
    const { razorpay_order_id, razorpay_payment_id, attendee } = req.body || {};
    const validation = validateAttendeeInput(attendee);
    if (!validation.ok) return res.status(400).json({ error: validation.error });
    if (!razorpay_order_id || !razorpay_payment_id || !db.pendingDemoOrders[razorpay_order_id]) {
      return res.status(400).json({ error: 'Invalid or expired demo order.' });
    }
    const existing = db.attendees.find(
      (a) => a.razorpay_payment_id === razorpay_payment_id || a.razorpay_order_id === razorpay_order_id
    );
    if (existing) {
      return res.status(200).json({
        verified: true,
        pass_id: existing.pass_id,
        name: existing.name,
        gmail: existing.gmail,
        razorpay_payment_id: existing.razorpay_payment_id,
        idempotent: true
      });
    }
    if (db.config.seats_booked >= db.config.max_seats) {
      return res.status(409).json({ code: 'BATCH_FULL', error: 'Batch is full.' });
    }
    const passId = generatePassId();
    const record = {
      id: `att_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      pass_id: passId,
      name: validation.data.name,
      gmail: validation.data.gmail,
      whatsapp: validation.data.whatsapp,
      college_year: validation.data.college_year,
      razorpay_order_id,
      razorpay_payment_id,
      amount_paid_inr: db.pendingDemoOrders[razorpay_order_id].amount_inr,
      payment_status: 'PAID',
      device_hash: null,
      device_bound_at: null,
      created_at: new Date().toISOString()
    };
    db.attendees.unshift(record);
    db.config.seats_booked += 1;
    delete db.pendingDemoOrders[razorpay_order_id];
    writeDb(db);
    return res.status(200).json({
      verified: true,
      pass_id: record.pass_id,
      name: record.name,
      gmail: record.gmail,
      razorpay_payment_id: record.razorpay_payment_id,
      idempotent: false
    });
  }

  if (reqPath === '/api/feedback') {
    if (req.method === 'GET') {
      return res.status(200).json({ feedback: (db.feedback || []).slice(0, 12) });
    }
    if (req.method === 'POST') {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
      const gmail = typeof req.body?.gmail === 'string' ? req.body.gmail.trim().toLowerCase().slice(0, 120) : '';
      const college_year = typeof req.body?.college_year === 'string' ? req.body.college_year.trim().slice(0, 80) : '';
      const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';
      const rating = Number(req.body?.rating);
      if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Please provide your name, rating (1-5), and feedback.' });
      }
      const item = {
        id: `fb_${Date.now()}`,
        name,
        gmail,
        college_year,
        rating,
        comment,
        created_at: new Date().toISOString()
      };
      db.feedback = [item, ...(db.feedback || [])];
      writeDb(db);
      return res.status(200).json({ submitted: true, item, email_sent: false });
    }
  }

  if (reqPath === '/api/waitlist' && req.method === 'POST') {
    const v = validateAttendeeInput(req.body);
    if (!v.ok) return res.status(400).json({ error: v.error });
    db.waitlist.unshift({
      id: `wl_${Date.now()}`,
      ...v.data,
      created_at: new Date().toISOString()
    });
    writeDb(db);
    return res.status(200).json({ joined: true });
  }

  if (reqPath === '/api/recover-pass' && req.method === 'POST') {
    const g = String(req.body?.gmail || '').trim().toLowerCase();
    const pid = String(req.body?.razorpay_payment_id || '').trim();
    const found = db.attendees.find(
      (a) => a.payment_status === 'PAID' && a.gmail.toLowerCase() === g && a.razorpay_payment_id === pid
    );
    if (!found) {
      return res.status(404).json({
        error: 'No paid registration found matching that Gmail ID and Payment ID.'
      });
    }
    return res.status(200).json({
      found: true,
      pass_id: found.pass_id,
      name: found.name,
      gmail: found.gmail
    });
  }

  if (reqPath === '/api/unlock-meet' && req.method === 'POST') {
    const { pass_id, gmail, device_fingerprint } = req.body || {};
    if (!pass_id?.trim() || !gmail?.trim() || !isValidDeviceHash(device_fingerprint)) {
      return res.status(400).json({
        code: 'INVALID_INPUT',
        error: 'Valid Pass ID, Registered Gmail ID, and browser device verification are required.'
      });
    }
    const attendee = db.attendees.find(
      (a) =>
        a.pass_id === pass_id.trim().toUpperCase() &&
        a.payment_status === 'PAID' &&
        a.gmail.toLowerCase() === gmail.trim().toLowerCase()
    );
    if (!attendee) {
      return res.status(403).json({
        code: 'INVALID_PASS',
        error: 'Invalid Pass ID, unpaid registration, or Gmail does not match our records.'
      });
    }
    if (!db.config.force_open_gate) {
      const now = Date.now();
      const start = new Date(db.config.session_start_time).getTime();
      const openAt = start - db.config.early_join_buffer_mins * 90 * 1000;
      const closeAt = start + db.config.session_duration_mins * 90 * 1000;
      if (now < openAt) {
        return res.status(403).json({
          code: 'TOO_EARLY',
          opens_at: new Date(openAt).toISOString(),
          seconds_remaining: Math.max(1, Math.ceil((openAt - now) / 1000)),
          error: `Join gate opens ${db.config.early_join_buffer_mins} minutes before the session starts.`
        });
      }
      if (now > closeAt) {
        return res.status(403).json({
          code: 'SESSION_ENDED',
          error: 'This masterclass session has already concluded.'
        });
      }
    }
    const fp = device_fingerprint.trim().toLowerCase();
    if (!attendee.device_hash) {
      attendee.device_hash = fp;
      attendee.device_bound_at = new Date().toISOString();
      writeDb(db);
    } else if (attendee.device_hash !== fp) {
      return res.status(403).json({
        code: 'DEVICE_BLOCKED',
        error: 'This pass is already locked to another device. Contact host if you switched devices.'
      });
    }
    const meetUrl = db.config.meet_url?.trim() || process.env.MEET_URL?.trim() || '';
    if (!isSafeHttpsUrl(meetUrl)) {
      return res.status(503).json({
        code: 'MEET_NOT_CONFIGURED',
        error: 'The host has not published a valid Google Meet link yet.'
      });
    }
    return res.status(200).json({
      authorized: true,
      meetUrl,
      attendeeName: attendee.name,
      sessionTitle: db.config.title
    });
  }

  if (reqPath === '/api/admin/login' && req.method === 'POST') {
    const ip = getClientIp(req);
    const attempt = db.loginAttempts[ip] || { failed: 0, lockedUntil: null };
    if (attempt.lockedUntil && new Date(attempt.lockedUntil).getTime() > Date.now()) {
      const mins = Math.ceil((new Date(attempt.lockedUntil).getTime() - Date.now()) / 90000);
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: `Too many failed login attempts. Try again in ${mins} minute(s).`
      });
    }
    const { admin_id, password } = req.body || {};
    if (!verifyAdminCredentials(admin_id, password)) {
      const prev = attempt.lockedUntil && new Date(attempt.lockedUntil).getTime() <= Date.now() ? 0 : attempt.failed;
      const next = prev + 1;
      const lockedUntil = next >= 5 ? new Date(Date.now() + 15 * 90 * 1000).toISOString() : null;
      db.loginAttempts[ip] = { failed: next, lockedUntil };
      writeDb(db);
      if (lockedUntil) {
        return res.status(429).json({
          code: 'RATE_LIMITED',
          error: '5 failed attempts reached. IP blocked for 15 minutes.'
        });
      }
      return res.status(401).json({
        error: `Invalid Admin ID or password. ${5 - next} attempt(s) remaining before 15-minute lockout.`
      });
    }
    delete db.loginAttempts[ip];
    writeDb(db);
    setAdminCookie(req, res, signAdminJwt({ role: 'admin', ip }));
    return res.status(200).json({ authenticated: true });
  }

  if (reqPath === '/api/admin/logout' && req.method === 'POST') {
    clearAdminCookie(req, res);
    return res.status(200).json({ authenticated: false });
  }

  if (reqPath === '/api/admin/me' && req.method === 'GET') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    return res.status(200).json({ authenticated: true });
  }

  if (reqPath === '/api/admin/config') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const maskedKey =
        keyId.length > 10 ? `${keyId.slice(0, 9)}••••${keyId.slice(-4)}` : keyId ? 'Configured' : 'Not Set';
      return res.status(200).json({
        config: db.config,
        env_payment: { razorpay_key_id_masked: maskedKey, razorpay_mode: razorpayMode }
      });
    }
    if (req.method === 'PUT') {
      const b = req.body || {};
      if (typeof b.meet_url === 'string' && b.meet_url.trim() && !isSafeHttpsUrl(b.meet_url.trim())) {
        return res.status(400).json({ error: 'Google Meet URL must start with https://' });
      }
      db.config = {
        ...db.config,
        ...b,
        updated_at: new Date().toISOString()
      };
      writeDb(db);
      return res.status(200).json({ config: db.config });
    }
  }

  if (reqPath === '/api/admin/attendees' && req.method === 'GET') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    return res.status(200).json({
      attendees: db.attendees,
      waitlist: db.waitlist,
      waitlist_count: db.waitlist.length,
      feedback: db.feedback || []
    });
  }

  if (reqPath === '/api/admin/reset-device' && req.method === 'POST') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const target = db.attendees.find((a) => a.id === req.body?.attendee_id);
    if (!target) return res.status(404).json({ error: 'Attendee not found.' });
    target.device_hash = null;
    target.device_bound_at = null;
    writeDb(db);
    return res.status(200).json({ reset: true, attendee: target });
  }

  if (reqPath === '/api/admin/delete-feedback' && req.method === 'POST') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const id = req.body?.feedback_id;
    if (!id) return res.status(400).json({ error: 'feedback_id is required.' });
    db.feedback = (db.feedback || []).filter((f) => f.id !== id);
    writeDb(db);
    return res.status(200).json({ deleted: true, feedback_id: id });
  }

  if (reqPath === '/api/admin/toggle-pass-status' && req.method === 'POST') {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { attendee_id, next_status } = req.body || {};
    const target = db.attendees.find((a) => a.id === attendee_id);
    if (!target || !['PAID', 'REFUNDED'].includes(next_status)) {
      return res.status(400).json({ error: 'Invalid attendee_id or next_status.' });
    }
    if (target.payment_status !== next_status) {
      target.payment_status = next_status;
      db.config.seats_booked = Math.max(
        0,
        (db.config.seats_booked || 0) + (next_status === 'REFUNDED' ? -1 : 1)
      );
      writeDb(db);
    }
    return res.status(200).json({ updated: true, attendee: target });
  }

  return null;
}

function localApiDevPlugin() {
  return {
    name: 'local-vercel-api-dev',
    configureServer(server) {
      loadDotEnv(server.config.root);

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next();

        const reqPath = req.url.split('?')[0];
        let relativeFile = path.join(server.config.root, `${reqPath}.js`);
        if (reqPath.startsWith('/api/admin/')) {
          relativeFile = path.join(server.config.root, 'api/admin.js');
          req.query = { ...(req.query || {}), action: reqPath.slice('/api/admin/'.length) };
        }
        if (!fs.existsSync(relativeFile)) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'API route not found' }));
          return;
        }

        try {
          const rawBody = await readRequestBuffer(req);
          const modUrl = `${pathToFileURL(relativeFile).href}?t=${Date.now()}`;
          const mod = await import(modUrl);
          const handler = mod.default;

          if (mod.config?.api?.bodyParser === false) {
            req.body = rawBody;
          } else if (rawBody.length > 0 && req.headers['content-type']?.includes('application/json')) {
            try {
              req.body = JSON.parse(rawBody.toString('utf8'));
            } catch {
              req.body = {};
            }
          } else {
            req.body = {};
          }

          const wrappedRes = {
            status(code) {
              res.statusCode = code;
              return wrappedRes;
            },
            setHeader(name, value) {
              res.setHeader(name, value);
              return wrappedRes;
            },
            json(payload) {
              if (!res.getHeader('Content-Type')) {
                res.setHeader('Content-Type', 'application/json');
              }
              res.end(JSON.stringify(payload));
              return wrappedRes;
            },
            send(body) {
              res.end(body);
              return wrappedRes;
            }
          };

          const isPlaceholderSupabase =
            !process.env.SUPABASE_URL ||
            process.env.SUPABASE_URL.includes('your-project-id') ||
            !process.env.SUPABASE_SERVICE_ROLE_KEY ||
            process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase');

          if (isPlaceholderSupabase) {
            const handled = await handleLocalPreviewApi(reqPath, req, wrappedRes, server.config.root);
            if (handled !== null) return;
          }

          await handler(req, wrappedRes);
        } catch (err) {
          console.error('Local API dev error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Local API execution error' }));
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), localApiDevPlugin()],
  server: {
    port: 5173
  }
});
