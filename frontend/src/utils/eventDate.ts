const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'medium',
});

function eventDate(value: string) {
  // SQLite returns UTC timestamps without an offset, unlike PostgreSQL.
  const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
  return new Date(utc.test(value) ? `${value}Z` : value);
}

export function formatEventTime(value: string) {
  const date = eventDate(value);
  return Number.isNaN(date.getTime()) ? 'Không rõ thời gian' : dateTimeFormat.format(date);
}

export function calendarDate(value: string | Date) {
  const date = typeof value === 'string' ? eventDate(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
