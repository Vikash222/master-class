import loginHandler from './_lib/admin/login.js';
import logoutHandler from './_lib/admin/logout.js';
import meHandler from './_lib/admin/me.js';
import configHandler from './_lib/admin/config.js';
import attendeesHandler from './_lib/admin/attendees.js';
import resetDeviceHandler from './_lib/admin/reset-device.js';
import deleteFeedbackHandler from './_lib/admin/delete-feedback.js';
import togglePassStatusHandler from './_lib/admin/toggle-pass-status.js';

const ROUTES = {
  login: loginHandler,
  logout: logoutHandler,
  me: meHandler,
  config: configHandler,
  attendees: attendeesHandler,
  'reset-device': resetDeviceHandler,
  'delete-feedback': deleteFeedbackHandler,
  'toggle-pass-status': togglePassStatusHandler
};

export default async function handler(req, res) {
  const queryAction = typeof req.query?.action === 'string' ? req.query.action : '';
  const pathAction = (req.url || '').split('?')[0].split('/').filter(Boolean).pop() || '';
  const action = queryAction || (pathAction !== 'admin' ? pathAction : '');

  const target = ROUTES[action];
  if (!target) {
    return res.status(404).json({ error: 'Admin endpoint not found' });
  }

  return target(req, res);
}
