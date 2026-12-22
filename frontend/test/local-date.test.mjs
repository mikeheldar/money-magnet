// localDateStr must return the LOCAL calendar date in every time zone — the
// toISOString().split('T')[0] it replaced rolled US evenings to tomorrow and
// UTC+ month starts back to the previous month. npm test pins TZ=UTC, so the
// real checks run in child processes under other zones.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const mod = fileURLToPath(new URL('../src/services/local-date.js', import.meta.url))

function inTz(tz, body) {
  const script = `import { localDateStr } from ${JSON.stringify(mod)};\n${body}`
  return execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...process.env, TZ: tz }, encoding: 'utf8'
  }).trim()
}

test('US evening stays today (toISOString would say tomorrow)', () => {
  // 2026-12-22 21:30 in New York = 2026-12-23T02:30Z
  const out = inTz('America/New_York',
    `const d = new Date('2026-12-23T02:30:00Z'); console.log(localDateStr(d) + ' ' + d.toISOString().split('T')[0])`)
  assert.equal(out, '2026-12-22 2026-12-23')
})

test('UTC+ local-midnight month start stays in its month', () => {
  const out = inTz('Pacific/Auckland',
    `const d = new Date(2026, 11, 1); console.log(localDateStr(d) + ' ' + d.toISOString().split('T')[0])`)
  assert.equal(out, '2026-12-01 2026-11-30')
})

test('month/year bounds built from local parts round-trip in every zone', () => {
  for (const tz of ['UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/Berlin', 'Asia/Kolkata', 'Pacific/Auckland']) {
    const out = inTz(tz, `console.log([new Date(2026,0,1), new Date(2026,1,0), new Date(2026,11,31), new Date(2027,2,0)].map(d => localDateStr(d)).join(','))`)
    assert.equal(out, '2026-01-01,2026-01-31,2026-12-31,2027-02-28', tz)
  }
})

test('defaults to now', async () => {
  const { localDateStr } = await import(mod)
  assert.match(localDateStr(), /^\d{4}-\d{2}-\d{2}$/)
})
