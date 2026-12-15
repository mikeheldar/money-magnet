// Calendar-math regressions for the forecast engine (2026-12-15 fix).
// (1) Month-end recurring items must return to their day after a short month
//     (chained clamping parked a 31st rent on the 28th forever after February).
// (2) The engine must produce IDENTICAL output in every time zone. npm test pins
//     TZ=UTC, which is exactly why local-vs-UTC mixing went unseen: in US zones
//     the day grid duplicated/skipped a date at each DST shift. This test re-runs
//     one scenario (spanning spring DST, fall DST and New Year) in child
//     processes under real US / southern-hemisphere zones and diffs against UTC.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'mm-cal-'))
const enginePath = join(dir, 'forecast-engine.mjs')
writeFileSync(enginePath, readFileSync(join(here, '../src/services/forecast-engine.js'), 'utf8'))
const { computeForecastSeries } = await import(pathToFileURL(enginePath))

const mkDeps = (accounts, txns, goals = []) => ({
  getAccounts: async () => accounts,
  getTransactionsByDateRange: async (s, e) => txns.filter(t => t.date >= s && t.date <= e),
  getCategories: async () => [],
  getGoals: async () => goals
})

// Dates on which the projected total drops by more than `min`
function hitDates (res, min) {
  const { start, daily } = res.totalProjection
  const out = []
  for (let i = 1; i < daily.length; i++) {
    if (daily[i - 1] - daily[i] > min) {
      const d = new Date(start + 'T00:00:00Z')
      d.setUTCDate(d.getUTCDate() + i)
      out.push(d.toISOString().slice(0, 10))
    }
  }
  return out
}

test('monthly bill on the 31st returns to month-end after February (no clamp drift)', async () => {
  const res = await computeForecastSeries(
    mkDeps([{ id: 'a1', balance_current: 20000 }], [
      { account_id: 'a1', date: '2026-12-31', amount: 1000, type: 'expense', recurring: true, recurring_frequency: 'monthly', merchant: 'Rent' }
    ]),
    { startDate: '2026-12-25', endDate: '2027-01-10', grain: 'daily', today: '2027-01-02T15:00:00Z' }
  )
  assert.deepEqual(hitDates(res, 500).slice(0, 6),
    ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30'])
})

test('yearly item on Feb 29 lands Feb 28 in common years and Feb 29 again in 2028', async () => {
  const res = await computeForecastSeries(
    mkDeps([{ id: 'a1', balance_current: 20000 }], [
      { account_id: 'a1', date: '2024-02-29', amount: 900, type: 'expense', recurring: true, recurring_frequency: 'yearly', merchant: 'Insurance' }
    ]),
    { startDate: '2024-01-01', endDate: '2026-12-31', grain: 'monthly', today: '2026-12-15T15:00:00Z' }
  )
  assert.deepEqual(hitDates(res, 500).slice(0, 3), ['2027-02-28', '2028-02-29', '2029-02-28'])
})

test('monthly buckets roll across New Year with correct labels', async () => {
  const res = await computeForecastSeries(mkDeps([{ id: 'a1', balance_current: 100 }], []),
    { startDate: '2026-11-15', endDate: '2027-02-10', grain: 'monthly', today: '2026-12-15T15:00:00Z' })
  assert.deepEqual(res.bucketDates, ['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01'])
  assert.deepEqual(res.labels, ['Nov 26', 'Dec 26', 'Jan 27', 'Feb 27'])
})

// One scenario exercising every calendar path: daily grid across both 2026 US
// DST shifts + New Year, weekly + monthly recurrences, a 31st anchor, a
// committed goal (Mon-Sun adherence weeks) and a default-month spend limit.
const SCENARIO = {
  accounts: [{ id: 'a1', balance_current: 5000 }],
  txns: [
    { account_id: 'a1', date: '2026-01-31', amount: 1500, type: 'expense', recurring: true, recurring_frequency: 'monthly', merchant: 'Rent' },
    { account_id: 'a1', date: '2026-03-06', amount: 2000, type: 'income', recurring: true, recurring_frequency: 'weekly', merchant: 'Pay' },
    { account_id: 'a1', date: '2026-03-08', amount: 40, type: 'expense', category_id: 'food' },
    { account_id: 'a1', date: '2026-11-01', amount: 60, type: 'expense', category_id: 'food' },
    { account_id: 'a1', date: '2026-12-14', amount: 25, type: 'expense', category_id: 'food' }
  ],
  goals: [
    { id: 'g1', name: 'Fund', goal_type: 'save_up', target_amount: 40000, target_date: '2027-06-30', is_pinned: true,
      commitment: { extra_per_month: 50, category_id: 'food', category_name: 'Food', accepted_date: '2026-11-04' } },
    { id: 'g2', name: 'Food cap', goal_type: 'spend_limit', category_id: 'food', target_amount: 300 }
  ]
}
const OPTS = { startDate: '2026-02-20', endDate: '2027-01-15', grain: 'daily', today: '2026-12-15T15:00:00Z' }

test('engine output is identical in UTC, US and southern-hemisphere time zones', () => {
  const script = `
    const { computeForecastSeries } = await import(${JSON.stringify(pathToFileURL(enginePath).href)})
    const s = ${JSON.stringify(SCENARIO)}
    const deps = {
      getAccounts: async () => s.accounts,
      getTransactionsByDateRange: async (a, b) => s.txns.filter(t => t.date >= a && t.date <= b),
      getCategories: async () => [{ id: 'food', name: 'Food' }],
      getGoals: async () => s.goals
    }
    const r = await computeForecastSeries(deps, ${JSON.stringify(OPTS)})
    const days = r.bucketDates
    if (new Set(days).size !== days.length) throw new Error('duplicate day in grid')
    process.stdout.write(JSON.stringify(r))`
  const run = (tz) => execFileSync(process.execPath, ['--input-type=module', '-e', script],
    { env: { ...process.env, TZ: tz }, encoding: 'utf8' })
  const utc = run('UTC')
  const parsed = JSON.parse(utc)
  // grid is contiguous: window start..end inclusive, one entry per day
  assert.equal(parsed.bucketDates.length, 330)
  assert.equal(parsed.bucketDates[0], '2026-02-20')
  assert.equal(parsed.bucketDates.at(-1), '2027-01-15')
  for (const tz of ['America/New_York', 'America/Los_Angeles', 'Pacific/Auckland']) {
    assert.equal(run(tz), utc, `engine output differs under TZ=${tz}`)
  }
})
