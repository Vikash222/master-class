function toUtcCalendarStamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl({ title, startIso, durationMins = 60, joinUrl, passId }) {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return 'https://calendar.google.com/calendar/render?action=TEMPLATE';
  const end = new Date(start.getTime() + Math.max(10, Number(durationMins)) * 60 * 1000);

  const details = [
    passId ? `Verified Pass ID: ${passId}` : 'Live Masterclass Session',
    `Join Gate: ${joinUrl}`,
    'Note: Join using your registered Gmail ID only.'
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title || 'Live Masterclass',
    dates: `${toUtcCalendarStamp(start)}/${toUtcCalendarStamp(end)}`,
    details,
    location: joinUrl
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsEvent({ title, startIso, durationMins = 60, joinUrl, passId }) {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return;
  const end = new Date(start.getTime() + Math.max(10, Number(durationMins)) * 60 * 1000);

  const safeTitle = String(title || 'Live Masterclass').replace(/[\r\n]/g, ' ');
  const desc = [
    passId ? `Pass ID: ${passId}` : 'Live Masterclass',
    `Join Gate: ${joinUrl}`,
    'Join with your registered Gmail ID.'
  ].join('\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Masterclass Portal//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@masterclass-portal`,
    `DTSTAMP:${toUtcCalendarStamp(new Date())}`,
    `DTSTART:${toUtcCalendarStamp(start)}`,
    `DTEND:${toUtcCalendarStamp(end)}`,
    `SUMMARY:${safeTitle}`,
    `DESCRIPTION:${desc}`,
    `LOCATION:${joinUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Masterclass starts in 30 minutes!',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Join Gate is now open (10 mins before start)!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'masterclass-event.ics';
  a.click();
  URL.revokeObjectURL(url);
}

export function buildWhatsAppReminderUrl({ title, timeIST, joinUrl, passId }) {
  const lines = [
    `Reminder: ${title}`,
    `When: ${timeIST}`,
    passId ? `Pass ID: ${passId}` : null,
    `Join Gate: ${joinUrl}`
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
