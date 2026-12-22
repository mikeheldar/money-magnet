// The user's LOCAL calendar date as YYYY-MM-DD.
//
// Use this — never `d.toISOString().split('T')[0]` — whenever a page turns a
// browser Date into a date string. toISOString is UTC: on a US evening "now"
// becomes tomorrow, and in UTC+ time zones a local-midnight month start
// (new Date(y, m, 1)) becomes the last day of the previous month. Transaction
// dates, period windows and the forecast engine's "today" are all local
// calendar dates (the engine itself is all-UTC internally; see
// forecast-engine.js), so page code must speak the same language.
export function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
