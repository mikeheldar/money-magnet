// "Clear sample data?" auto-prompt — fires the moment real transactions first
// arrive while sample mode is still active: CSV import confirm, a manual add,
// a Plaid sync, or detected on a wedge-page load (covers the scheduled
// server-side sync writing while the user was away).
//
// Anti-nag contract: asks at most ONCE per browser session. Declining keeps
// the data and stays quiet until the next visit — the orange banner on
// Dashboard/Forecast still switches to its escalated "mixed numbers" copy, so
// the state is never hidden, just not re-asked.
import firebaseApi from './firebase-api'

const SESSION_FLAG = 'mm_sample_cleanup_prompted'

// Returns true iff the user accepted AND the sample data was cleared.
// `justArrived: true` = the caller just wrote/synced real transactions, so the
// real-data count check is skipped (only sample presence is re-verified).
export async function maybePromptSampleCleanup ($q, { justArrived = false } = {}) {
  try {
    if (sessionStorage.getItem(SESSION_FLAG)) return false
    if (!(await firebaseApi.hasSampleData())) return false
    if (!justArrived && !(await firebaseApi.hasRealTransactions())) return false
    sessionStorage.setItem(SESSION_FLAG, '1')
    return await new Promise(resolve => {
      let settled = false
      let okChosen = false
      const done = v => { if (!settled) { settled = true; resolve(v) } }
      $q.dialog({
        title: 'Your real money is here',
        message: 'Real transactions have arrived while sample data is still loaded — the numbers now mix made-up money with your own. Clear the sample data so every number is true?',
        ok: { label: 'Clear sample data', color: 'primary', noCaps: true },
        cancel: { label: 'Keep for now', flat: true, color: 'grey-8', noCaps: true }
      }).onOk(async () => {
        okChosen = true
        try {
          await firebaseApi.clearSampleData()
          $q.notify({ type: 'positive', message: 'Sample data cleared — every number is yours now' })
          done(true)
        } catch (err) {
          $q.notify({ type: 'negative', message: err.message || 'Could not clear sample data' })
          done(false)
        }
      }).onCancel(() => done(false)).onDismiss(() => { if (!okChosen) done(false) })
    })
  } catch (err) {
    // Never let the nicety break the action that triggered it
    console.error('[sample-cleanup] prompt check failed:', err)
    return false
  }
}
