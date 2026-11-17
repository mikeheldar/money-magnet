<template>
  <q-page padding>
    <div class="row q-col-gutter-md">
      <div class="col-12">
        <q-card style="border-radius: 12px;">
          <q-card-section>
            <div class="text-h5 q-mb-md" style="color: #3BA99F; font-weight: 600;">Balance Forecast</div>
            <p class="text-body2 text-grey-7 q-mb-md">Your money's road: real balances in the past, and ahead each recurring bill and paycheck lands on its scheduled date while day-to-day spend flows at your recent baseline. "Now" is at the center.</p>

            <!-- Sample-data mode banner — every number below is made up -->
            <q-banner v-if="sampleActive" rounded dense class="bg-orange-1 text-grey-9 q-mb-md">
              <template v-slot:avatar><q-icon name="science" color="orange-8" /></template>
              <template v-if="sampleMixed">Your <b>real transactions</b> have arrived &mdash; these numbers still mix in sample data. Clear it so every number is true.</template>
              <template v-else>You're exploring with <b>sample data</b> &mdash; every number on this page is made up. Clear it before adding your real money.</template>
              <template v-slot:action>
                <q-btn flat no-caps color="orange-9" label="Clear sample data" :loading="sampleClearing" @click="clearSample" />
              </template>
            </q-banner>

            <!-- First-run empty states — same essentials test as the Dashboard
                 Get-set-up checklist, so the wedge page never dead-ends a new user -->
            <q-card v-if="setupNeeded === 'data'" flat bordered class="bg-teal-1 q-mb-md" style="border-radius: 12px;">
              <q-card-section>
                <div class="text-subtitle1" style="color: #3BA99F; font-weight: 600;">Your roadmap starts here</div>
                <div class="text-body2 text-grey-8 q-mb-sm">Add your money data and this page becomes a roadmap &mdash; one line from where you've been to your goal, with the date you cross it.</div>
                <q-btn no-caps color="primary" label="Connect bank" to="/accounts" class="q-mr-sm" />
                <q-btn no-caps outline color="primary" label="Import CSV" to="/transactions" />
                <q-btn no-caps flat color="primary" label="Explore with sample data" :loading="sampleSeeding" @click="seedSample" class="q-ml-sm" />
                <div class="text-caption text-grey-6 q-mt-sm">Not ready to connect anything? Look around with made-up money first &mdash; you can clear it anytime.</div>
              </q-card-section>
            </q-card>
            <q-card v-else-if="setupNeeded === 'goal'" flat bordered class="bg-teal-1 q-mb-md" style="border-radius: 12px;">
              <q-card-section class="q-py-sm">
                <div class="text-body2 text-grey-8 q-mb-xs"><b>Your forecast is drawn.</b> Add a save-up goal to turn it into a roadmap &mdash; you'll get the date you cross it.</div>
                <q-btn no-caps dense color="primary" label="Create your first goal" to="/goals?guided=1" />
              </q-card-section>
            </q-card>

            <!-- Same nudge as the Dashboard (two-surfaces-in-lockstep): unconfirmed
                 repeating bills are exactly what blurs this page's dates -->
            <q-card v-if="recurringSuggestCount && setupNeeded !== 'data'" flat bordered class="bg-teal-1 q-mb-md" style="border-radius: 12px;">
              <q-card-section class="q-py-sm">
                <div class="text-body2 text-grey-8 q-mb-xs"><b>{{ recurringSuggestCount }} repeating {{ recurringSuggestCount === 1 ? 'bill or paycheck' : 'bills and paychecks' }} spotted</b> in your transactions. Confirm them and your forecast lands each one on its real date instead of an average.</div>
                <q-btn no-caps dense color="primary" label="Review suggestions" to="/recurring" />
              </q-card-section>
            </q-card>
            <!-- Same nudge surface as the Dashboard (two-surfaces-in-lockstep) -->
            <template v-if="setupNeeded !== 'data'">
              <q-card v-for="n in activeNudges" :key="n.id" flat bordered class="q-mb-md"
                :class="n.kind === 'spend_limit_over' ? 'bg-red-1' : 'bg-orange-1'" style="border-radius: 12px;">
                <q-card-section class="q-py-sm row items-start no-wrap">
                  <div class="text-body2 text-grey-8 col">{{ n.message }}</div>
                  <q-btn flat round dense size="sm" icon="close" class="q-ml-sm text-grey-7" @click="dismissNudge(n)">
                    <q-tooltip>Dismiss — this one won't be raised again</q-tooltip>
                  </q-btn>
                </q-card-section>
              </q-card>
            </template>

            <div v-if="summaryCards && setupNeeded !== 'data'" class="row q-col-gutter-md q-mb-md">
              <div class="col-12 col-md-4">
                <q-card flat bordered class="bg-grey-1">
                  <q-card-section class="q-py-sm">
                    <div class="text-caption text-grey-7">Current total balance</div>
                    <div class="text-h6">${{ formatCurrency(summaryCards.totalBalance) }}</div>
                  </q-card-section>
                </q-card>
              </div>
              <div class="col-12 col-md-4">
                <q-card flat bordered class="bg-grey-1">
                  <q-card-section class="q-py-sm">
                    <div class="text-caption text-grey-7">Baseline daily net (last {{ summaryCards.observedDays }}d, excl. recurring)</div>
                    <div class="text-h6" :class="summaryCards.baselineDailyNet >= 0 ? 'text-positive' : 'text-negative'">
                      ${{ formatCurrency(summaryCards.baselineDailyNet) }}
                    </div>
                  </q-card-section>
                </q-card>
              </div>
              <div class="col-12 col-md-4">
                <q-card flat bordered class="bg-grey-1">
                  <q-card-section class="q-py-sm">
                    <div class="text-caption text-grey-7">Recurring bills/income modeled</div>
                    <div class="text-h6">{{ summaryCards.recurringCount }}</div>
                  </q-card-section>
                </q-card>
              </div>
            </div>

            <div v-if="goalOptions.length && setupNeeded !== 'data'" class="q-mb-md">
              <q-card flat bordered :class="goalCardClass">
                <q-card-section class="q-py-sm">
                  <div class="row items-center q-col-gutter-md">
                    <div class="col-12 col-md-4">
                      <q-select
                        v-model="selectedGoalId"
                        :options="goalOptions"
                        emit-value
                        map-options
                        dense
                        outlined
                        label="Goal to track"
                        bg-color="white"
                      />
                    </div>
                    <div v-if="selectedGoal" class="col-12 col-md-8">
                      <template v-if="selectedGoal.alreadyMet">
                        <span class="text-subtitle1 text-positive text-weight-medium">
                          🎉 Already at ${{ formatCurrency(selectedGoal.target_amount) }}
                        </span>
                      </template>
                      <template v-else-if="selectedGoal.crossDate">
                        <span class="text-subtitle1 text-weight-medium">
                          On pace to reach ${{ formatCurrency(selectedGoal.target_amount) }} on
                          <span style="color: #3BA99F;">{{ formatDay(selectedGoal.crossDate) }}</span>
                        </span>
                        <q-chip
                          v-if="selectedGoal.onTrack === true"
                          dense color="positive" text-color="white" size="sm" class="q-ml-sm"
                        >On track for {{ formatDay(selectedGoal.target_date) }}</q-chip>
                        <q-chip
                          v-else-if="selectedGoal.onTrack === false"
                          dense color="orange" text-color="white" size="sm" class="q-ml-sm"
                        >Drifting — target was {{ formatDay(selectedGoal.target_date) }}</q-chip>
                      </template>
                      <template v-else>
                        <span class="text-subtitle1 text-negative text-weight-medium">
                          Not on pace to reach ${{ formatCurrency(selectedGoal.target_amount) }} within 5 years at current pace
                        </span>
                      </template>
                      <div v-if="selectedGoal.coach" class="text-caption text-grey-8 q-mt-xs">{{ coachLine(selectedGoal) }}</div>
                      <div v-if="selectedGoal.coach && !selectedGoal.commitment" class="q-mt-xs">
                        <q-btn
                          dense flat no-caps size="sm" color="primary"
                          :label="'Commit: save $' + formatCurrency(selectedGoal.coach.requiredExtraPerMonth) + '/mo'"
                          :loading="committing === selectedGoal.id"
                          @click="commitToPlan(selectedGoal)"
                        />
                      </div>
                      <div v-if="!selectedGoal.alreadyMet && selectedGoal.projection" class="q-mt-sm">
                        <div class="text-caption text-weight-medium" style="color: #3BA99F;">What if you saved more each month?</div>
                        <div class="row items-center q-col-gutter-md">
                          <div class="col-8 col-md-5">
                            <q-slider
                              v-model="whatIfExtra"
                              :min="0"
                              :max="whatIfMax"
                              :step="25"
                              label
                              :label-value="'+$' + whatIfExtra + '/mo'"
                              color="primary"
                              dense
                            />
                          </div>
                          <div class="col-12 col-md-7 text-caption">
                            <template v-if="whatIfInfo">
                              <span v-if="whatIfInfo.crossDate">
                                +${{ whatIfExtra }}/mo &rarr; reach it
                                <b style="color: #3BA99F;">{{ formatDay(whatIfInfo.crossDate) }}</b>
                                <span v-if="whatIfInfo.sooner" class="text-green-8"> ({{ whatIfInfo.sooner }} sooner)</span>
                              </span>
                              <span v-else class="text-grey-7">+${{ whatIfExtra }}/mo still doesn't get there within 5 years</span>
                              <q-btn
                                v-if="!selectedGoal.commitment && whatIfInfo.crossDate"
                                dense flat no-caps size="sm" color="primary" class="q-ml-sm"
                                :label="'Commit this plan'"
                                :loading="committing === selectedGoal.id"
                                @click="commitWhatIf(selectedGoal)"
                              />
                            </template>
                            <span v-else class="text-grey-6">Drag to see the date move</span>
                          </div>
                        </div>
                      </div>
                      <div v-if="selectedGoal.commitment && !selectedGoal.alreadyMet" class="text-caption q-mt-xs">
                        <div class="text-grey-8">
                          Committed {{ formatDay(selectedGoal.commitment.accepted_date) }}: save
                          ${{ formatCurrency(selectedGoal.commitment.extra_per_month) }}/mo more<template v-if="selectedGoal.commitment.category_name"> from {{ selectedGoal.commitment.category_name }}</template>
                          <q-btn dense flat round size="xs" icon="close" color="grey" @click="dropCommitment(selectedGoal)">
                            <q-tooltip>Drop this commitment</q-tooltip>
                          </q-btn>
                        </div>
                        <div v-if="selectedGoal.commitmentStatus">
                          {{ selectedGoal.commitment.category_name }}: ${{ formatCurrency(selectedGoal.commitmentStatus.mtdSpend) }} spent of
                          ${{ formatCurrency(selectedGoal.commitmentStatus.allowance) }} this month
                          <q-chip dense size="sm" :color="selectedGoal.commitmentStatus.onPace ? 'green' : 'orange'" text-color="white">
                            {{ selectedGoal.commitmentStatus.onPace ? 'Keeping it' : 'Over pace' }}
                          </q-chip>
                          <div v-if="selectedGoal.commitmentStatus.weeks && selectedGoal.commitmentStatus.weeks.length" class="q-mt-xs">
                            <q-icon
                              v-for="w in selectedGoal.commitmentStatus.weeks" :key="w.start"
                              :name="w.kept ? 'check_circle' : 'cancel'"
                              :color="w.kept ? 'green' : 'orange'"
                              size="14px" class="q-mr-xs"
                            >
                              <q-tooltip>Week of {{ formatDay(w.start) }}: ${{ formatCurrency(w.spent) }} of ${{ formatCurrency(w.allowance) }}</q-tooltip>
                            </q-icon>
                            <span v-if="selectedGoal.commitmentStatus.keptStreak >= 2" class="text-green-8" style="font-weight: 600;">
                              {{ selectedGoal.commitmentStatus.keptStreak }}-week streak &mdash; keep it going<template v-if="beliefRecapInline"> · <span style="color: #3BA99F;">{{ beliefRecapInline }}</span></template>
                            </span>
                            <span v-else-if="selectedGoal.commitmentStatus.brokenStreak >= 2" class="text-orange-9" style="font-weight: 600;">
                              Over pace {{ selectedGoal.commitmentStatus.brokenStreak }} weeks running &mdash; tighten {{ selectedGoal.commitment.category_name }} or adjust the plan
                            </span>
                          </div>
                        </div>
                      </div>
                      <div v-if="selectedGoal.linked_account_id" class="text-caption text-grey-7">
                        Tracked against its linked account's balance
                      </div>
                      <div v-else class="text-caption text-grey-7">
                        Tracked against total balance across all accounts
                      </div>
                    </div>
                  </div>
                  <div class="q-mt-xs">
                    <q-btn flat dense no-caps size="sm" color="primary" icon="refresh" label="Check my pace now"
                      :loading="nudgeChecking" @click="checkNudgesNow">
                      <q-tooltip>Run the coach check now — the same one that runs every morning</q-tooltip>
                    </q-btn>
                  </div>
                </q-card-section>
              </q-card>
            </div>

            <!-- Spending caps — same engine payload the Dashboard pace panel renders,
                 so the two pages always agree on cap adherence -->
            <div v-if="spendLimitCards.length && setupNeeded !== 'data'" class="q-mb-md">
              <div class="text-subtitle2 q-mb-xs" style="color: #3BA99F; font-weight: 600;">Spending caps</div>
              <div class="row q-col-gutter-md">
                <div v-for="s in spendLimitCards" :key="s.id" class="col-12 col-md-4">
                  <q-card flat bordered :class="limitCardClass(s)" style="border-radius: 12px; height: 100%;">
                    <q-card-section class="q-py-sm">
                      <div class="text-subtitle2" style="font-weight: 600;">{{ s.title }}</div>
                      <div class="text-body2 q-mt-xs">
                        {{ s.category_name }}: ${{ formatCurrency(s.spent) }} of ${{ formatCurrency(s.target_amount) }}
                        {{ s.defaultPeriod ? 'this month' : 'this period' }} &mdash;
                        <span :class="s.remaining < 0 ? 'text-negative' : ''">{{ limitRemainingLabel(s) }}</span>
                      </div>
                      <q-chip
                        v-if="s.status === 'over' || s.status === 'ended_over'"
                        dense size="sm" color="red" text-color="white" class="q-mt-xs"
                      >Over the cap</q-chip>
                      <q-chip
                        v-else-if="s.status === 'hot'"
                        dense size="sm" color="orange" text-color="white" class="q-mt-xs"
                      >Trending over &mdash; ~${{ formatCurrency(s.projected) }} by {{ formatDay(s.end) }}</q-chip>
                      <q-chip
                        v-else-if="s.status === 'ended_kept'"
                        dense size="sm" color="green" text-color="white" class="q-mt-xs"
                      >Kept the cap 🎉</q-chip>
                      <q-chip
                        v-else
                        dense size="sm" color="green" text-color="white" class="q-mt-xs"
                      >Within cap</q-chip>
                    </q-card-section>
                  </q-card>
                </div>
              </div>
            </div>

            <div v-if="setupNeeded !== 'data'" class="q-mb-md">
              <span class="text-subtitle2 q-mr-sm">Range:</span>
              <q-btn-toggle
                v-model="rangePreset"
                toggle-color="primary"
                dense
                :options="[
                  { label: '1 week', value: '1week' },
                  { label: '2 weeks', value: '2weeks' },
                  { label: '1 month', value: '1month' },
                  { label: '3 months', value: '3months' }
                ]"
                @update:model-value="loadForecastSeries"
              />
            </div>

            <div v-if="forecastData && forecastData.series.length && setupNeeded !== 'data'" class="q-mb-md">
              <div class="text-subtitle2 q-mb-sm">Accounts to show</div>
              <div class="row q-col-gutter-sm">
                <q-checkbox
                  v-for="s in forecastData.series"
                  :key="s.accountId"
                  v-model="selectedAccountIds"
                  :val="s.accountId"
                  :label="s.accountName"
                  color="primary"
                  dense
                  @update:model-value="renderChart"
                />
              </div>
              <q-btn flat dense size="sm" label="Select all" class="q-mt-xs" @click="selectAllAccounts" />
              <q-btn flat dense size="sm" label="Clear all" class="q-mt-xs q-ml-xs" @click="clearAllAccounts" />
            </div>

            <div v-if="loading" class="row justify-center q-pa-lg">
              <q-spinner-dots color="primary" size="40px" />
            </div>

            <div v-else-if="forecastData && setupNeeded !== 'data'" style="position: relative; height: 400px;">
              <canvas ref="forecastChart"></canvas>
            </div>

            <div v-else-if="error" class="text-center text-negative q-pa-md">
              {{ error }}
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script>
import { defineComponent, ref, onMounted, watch, nextTick, computed } from 'vue'
import { useQuasar } from 'quasar'
import firebaseApi from '../services/firebase-api'
import { maybePromptSampleCleanup } from '../services/sample-cleanup'
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'

Chart.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Title,
  Tooltip,
  Legend,
  Filler
)

const RANGE_PRESETS = {
  '1week': { pastDays: 4, futureDays: 7 },
  '2weeks': { pastDays: 7, futureDays: 14 },
  '1month': { pastDays: 15, futureDays: 30 },
  '3months': { pastDays: 45, futureDays: 90 }
}

const COLORS = [
  '#3BA99F',
  '#2196F3',
  '#9C27B0',
  '#FF9800',
  '#4CAF50',
  '#F44336',
  '#00BCD4',
  '#795548'
]

const GOAL_COLOR = '#FF9800'

export default defineComponent({
  name: 'ForecastPage',
  setup() {
    const $q = useQuasar()
    const rangePreset = ref('1week')
    const loading = ref(true)
    const error = ref(null)
    const forecastData = ref(null)
    const summaryCards = ref(null)
    const forecastChart = ref(null)
    const selectedAccountIds = ref([])
    const selectedGoalId = ref(null)
    const flexSpend = ref([])
    const committing = ref(null)
    const setupStatus = ref(null)
    const beliefJournal = ref([])
    let chartInstance = null

    // Day-by-day belief trail (written by the banners on Dashboard/Goals) —
    // one getDoc, read here only to weave the weekly recap into the
    // committed-goal streak line. This page never writes it.
    const loadBeliefJournal = async () => {
      try {
        beliefJournal.value = await firebaseApi.getBeliefJournal(3650)
      } catch (err) {
        console.error('Error loading belief journal:', err)
      }
    }

    // Weekly belief recap: how many of the last 7 days the journal holds a
    // grounded fact — the numbers backing the words, counted, not claimed.
    const beliefRecap = computed(() => {
      const now = new Date()
      const last7 = new Set()
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        last7.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
      }
      const n = beliefJournal.value.filter(e => e.fact && last7.has(e.day)).length
      if (!n) return ''
      return n === 7 ? 'Every day this week, your numbers backed your words'
        : `Your numbers backed your words ${n} of the last 7 days`
    })

    // The recap said mid-sentence (lowercased) so the committed-goal streak
    // line can weave it in: the discipline streak and the belief trail are
    // one story, told in one breath.
    const beliefRecapInline = computed(() => {
      const r = beliefRecap.value
      return r ? r.charAt(0).toLowerCase() + r.slice(1) : ''
    })

    const formatCurrency = (value) => {
      return Number(value || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    }

    const formatDay = (dateStr) => {
      if (!dateStr) return '-'
      const [y, m, d] = dateStr.split('-').map(Number)
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    }

    const goalOptions = computed(() => {
      return (forecastData.value?.goals || []).map(g => ({
        label: `${g.title} — $${formatCurrency(g.target_amount)}`,
        value: g.id
      }))
    })

    const selectedGoal = computed(() => {
      return (forecastData.value?.goals || []).find(g => g.id === selectedGoalId.value) || null
    })

    const goalCardClass = computed(() => {
      const g = selectedGoal.value
      if (!g) return 'bg-grey-1'
      if (g.alreadyMet || g.onTrack === true) return 'bg-green-1'
      if (g.onTrack === false || !g.crossDate) return 'bg-orange-1'
      return 'bg-grey-1'
    })

    // Spending-cap goals from the same engine call — rendered with the exact
    // card semantics the Dashboard pace panel uses (worst news first)
    const limitRank = (s) => {
      if (s.status === 'over' || s.status === 'ended_over') return 0
      if (s.status === 'hot') return 1
      if (s.status === 'ok') return 2
      return 3
    }

    const spendLimitCards = computed(() => {
      return (forecastData.value?.spendLimits || []).slice().sort((a, b) => limitRank(a) - limitRank(b))
    })

    const limitCardClass = (s) => {
      if (s.status === 'over' || s.status === 'ended_over') return 'bg-red-1'
      if (s.status === 'hot') return 'bg-orange-1'
      return 'bg-green-1'
    }

    const limitRemainingLabel = (s) => s.remaining >= 0
      ? `$${formatCurrency(s.remaining)} left`
      : `over by $${formatCurrency(-s.remaining)}`

    // One concrete lever per drifting goal: the required extra monthly savings,
    // pointed at the biggest flexible (non-recurring) spending category
    const coachLine = (g) => {
      if (!g.coach) return ''
      const amt = '$' + formatCurrency(g.coach.requiredExtraPerMonth)
      const base = g.coach.horizonMonths
        ? `Get on pace: save ${amt}/mo more to get there in ${g.coach.horizonMonths} months`
        : `Get back on pace: save ${amt}/mo more to hit your date`
      const flex = flexSpend.value[0]
      return flex
        ? `${base} — biggest flexible spend: ${flex.name} ($${formatCurrency(flex.perMonth)}/mo)`
        : base
    }

    // Accept the coach's plan: pin the required extra $/mo (and the top flexible
    // spend category as the lever) onto the goal so the forecast can hold him to it
    const commitToPlan = async (g) => {
      if (!g.coach) return
      committing.value = g.id
      try {
        const flex = flexSpend.value[0]
        await firebaseApi.setGoalCommitment(g.id, {
          extra_per_month: g.coach.requiredExtraPerMonth,
          category_id: flex?.categoryId || null,
          category_name: flex?.name || null,
          accepted_date: new Date().toISOString().split('T')[0]
        })
        $q.notify({ type: 'positive', message: 'Committed — the forecast will hold you to it' })
        await loadForecastSeries()
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Failed to save commitment' })
      } finally {
        committing.value = null
      }
    }

    const dropCommitment = async (g) => {
      try {
        await firebaseApi.setGoalCommitment(g.id, null)
        await loadForecastSeries()
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Failed to drop commitment' })
      }
    }

    // What-if reroute: slide "save an extra $X/mo" and watch the crossing date move.
    // Crossing math runs on the goal's returned daily trajectory - no engine refetch.
    const whatIfExtra = ref(0)

    const whatIfMax = computed(() => {
      const g = selectedGoal.value
      const coachAmt = g?.coach?.requiredExtraPerMonth || 0
      return Math.max(500, Math.ceil((coachAmt * 2) / 50) * 50)
    })

    const dayFromStart = (startStr, n) => {
      const [y, m, d] = startStr.split('-').map(Number)
      const out = new Date(y, m - 1, d + n)
      const mm = String(out.getMonth() + 1).padStart(2, '0')
      const dd = String(out.getDate()).padStart(2, '0')
      return `${out.getFullYear()}-${mm}-${dd}`
    }

    const humanDelta = (days) => {
      if (days >= 60) return `~${Math.round(days / 30.44)} months`
      if (days >= 14) return `${Math.round(days / 7)} weeks`
      if (days >= 1) return `${days} day${days === 1 ? '' : 's'}`
      return null
    }

    const whatIfInfo = computed(() => {
      const g = selectedGoal.value
      if (!g || g.alreadyMet || !g.projection || !whatIfExtra.value) return null
      const perDay = whatIfExtra.value / 30.44
      const daily = g.projection.daily
      let crossIdx = null
      for (let i = 1; i < daily.length; i++) {
        if (daily[i] + perDay * i >= g.target_amount) {
          crossIdx = i
          break
        }
      }
      if (crossIdx === null) return { crossDate: null, sooner: null, perDay }
      const crossDate = dayFromStart(g.projection.start, crossIdx)
      let sooner = null
      if (g.crossDate && crossDate < g.crossDate) {
        const diff = Math.round((Date.parse(g.crossDate) - Date.parse(crossDate)) / 864e5)
        sooner = humanDelta(diff)
      }
      return { crossDate, sooner, perDay }
    })

    // Pin the explored what-if amount as the commitment (same shape as the coach plan)
    const commitWhatIf = async (g) => {
      if (!whatIfExtra.value) return
      committing.value = g.id
      try {
        const flex = flexSpend.value[0]
        await firebaseApi.setGoalCommitment(g.id, {
          extra_per_month: whatIfExtra.value,
          category_id: flex?.categoryId || null,
          category_name: flex?.name || null,
          accepted_date: new Date().toISOString().split('T')[0]
        })
        $q.notify({ type: 'positive', message: 'Committed - the forecast will hold you to it' })
        await loadForecastSeries()
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Failed to save commitment' })
      } finally {
        committing.value = null
      }
    }

    function getDateRange() {
      const today = new Date()
      const preset = RANGE_PRESETS[rangePreset.value] || RANGE_PRESETS['1week']
      const start = new Date(today)
      start.setDate(start.getDate() - preset.pastDays)
      const end = new Date(today)
      end.setDate(end.getDate() + preset.futureDays)
      const totalDays = preset.pastDays + preset.futureDays
      let grain = 'weekly'
      if (totalDays <= 14) grain = 'daily'
      else if (totalDays <= 60) grain = 'weekly'
      else grain = 'monthly'
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0],
        grain
      }
    }

    // Same essentials test as the Dashboard Get-set-up checklist: no
    // transactions -> the chart can't draw a real road (swap in the on-ramp);
    // data but no save-up goal -> the forecast has no destination yet
    const recurringSuggestCount = ref(0)
    const loadRecurringSuggest = async () => {
      try {
        recurringSuggestCount.value = await firebaseApi.getRecurringSuggestCount()
      } catch (err) {
        console.error('Error loading recurring suggestions:', err)
        recurringSuggestCount.value = 0
      }
    }

    // Active over-pace nudges from the scheduled coach check — optional chrome,
    // so failures hide the cards (the pace panel's hide-don't-toast rule)
    const activeNudges = ref([])
    const loadNudges = async () => {
      try {
        activeNudges.value = await firebaseApi.getActiveNudges()
      } catch (err) {
        console.error('Error loading nudges:', err)
        activeNudges.value = []
      }
    }
    const dismissNudge = async (n) => {
      try {
        await firebaseApi.dismissNudge(n.id)
        activeNudges.value = activeNudges.value.filter(x => x.id !== n.id)
      } catch (err) {
        console.error('Error dismissing nudge:', err)
      }
    }
    // "Check now" — on-demand run of the scheduled coach check, then re-read
    // the nudges it maintained so the cards above reflect the fresh verdicts
    const nudgeChecking = ref(false)
    const checkNudgesNow = async () => {
      nudgeChecking.value = true
      try {
        const r = await firebaseApi.runNudgeCheck()
        await loadNudges()
        $q.notify(r.active
          ? { type: 'warning', message: `Coach check done — ${r.active} thing${r.active === 1 ? '' : 's'} to look at` }
          : { type: 'positive', message: 'Coach check done — all clear, you are on pace' })
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Coach check failed' })
      } finally {
        nudgeChecking.value = false
      }
    }

    const setupNeeded = computed(() => {
      const s = setupStatus.value
      if (!s) return null
      if (!s.hasTransactions) return 'data'
      if (!s.hasGoal) return 'goal'
      return null
    })

    const loadForecastSeries = async () => {
      loading.value = true
      error.value = null
      try {
        const { startDate, endDate, grain } = getDateRange()
        const data = await firebaseApi.getForecastSeries({ startDate, endDate, grain })
        forecastData.value = data
        flexSpend.value = data.meta?.flexSpend || []
        if (data.series && data.series.length && selectedAccountIds.value.length === 0) {
          selectedAccountIds.value = data.series.map(s => s.accountId)
        }

        const goals = data.goals || []
        if (!goals.find(g => g.id === selectedGoalId.value)) {
          const inFlight = goals.find(g => g.crossDate && !g.alreadyMet)
          selectedGoalId.value = (inFlight || goals[0])?.id || null
        }

        const accounts = await firebaseApi.getAccounts()
        const active = accounts.filter(a => !a.is_closed)
        summaryCards.value = {
          totalBalance: active.reduce((sum, a) => sum + (a.balance_current || 0), 0),
          baselineDailyNet: data.meta?.baselineDailyNet ?? 0,
          observedDays: data.meta?.observedDays ?? 90,
          recurringCount: data.meta?.recurringCount ?? 0
        }

        await nextTick()
        renderChart()
      } catch (err) {
        error.value = err.message || 'Failed to load forecast'
        $q.notify({ type: 'negative', message: error.value })
        forecastData.value = null
      } finally {
        loading.value = false
      }
    }

    const renderChart = () => {
      if (!forecastChart.value || !forecastData.value) return

      if (chartInstance) {
        chartInstance.destroy()
        chartInstance = null
      }

      const { labels, nowIndex, series, bucketDates } = forecastData.value
      const selected = selectedAccountIds.value
      const hasSelection = selected.length > 0
      const filteredSeries = hasSelection
        ? series.filter(s => selected.includes(s.accountId))
        : []

      const datasets = []

      if (hasSelection && filteredSeries.length > 0 && filteredSeries[0].values.length) {
        const totalSelected = filteredSeries[0].values.map((_, i) =>
          filteredSeries.reduce((sum, s) => sum + (s.values[i] || 0), 0)
        )
        datasets.push({
          label: 'Total (selected)',
          data: totalSelected,
          borderColor: '#3BA99F',
          backgroundColor: 'rgba(59, 169, 159, 0.1)',
          fill: true,
          borderWidth: 2,
          pointRadius: 4
        })
      }

      filteredSeries.forEach((s, i) => {
        datasets.push({
          label: s.accountName,
          data: s.values,
          borderColor: COLORS[(i + 1) % COLORS.length],
          backgroundColor: 'transparent',
          fill: false,
          borderWidth: 2,
          pointRadius: 3
        })
      })

      // What-if reroute line: the tracked balance with the slider's extra $/mo applied,
      // dashed, future-only (past buckets are null so the line starts at "now")
      const wi = whatIfInfo.value
      const wiGoal = selectedGoal.value
      if (wi && wiGoal && wiGoal.projection) {
        const start = wiGoal.projection.start
        const daily = wiGoal.projection.daily
        const startMs = Date.parse(start)
        const rerouteData = bucketDates.map(ds => {
          const i = Math.round((Date.parse(ds) - startMs) / 864e5)
          if (i < 0 || i >= daily.length) return null
          return Math.round((daily[i] + wi.perDay * i) * 100) / 100
        })
        if (rerouteData.some(v => v !== null)) {
          datasets.push({
            label: `What-if (+$${whatIfExtra.value}/mo)`,
            data: rerouteData,
            borderColor: '#9C27B0',
            backgroundColor: 'transparent',
            fill: false,
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0
          })
        }
      }

      // Goal overlay: horizontal target line (only when the target is near the plotted
      // range, so it doesn't flatten the chart) + vertical marker at the crossing bucket
      const goal = selectedGoal.value
      let goalLineY = null
      let crossBucketIdx = null
      let suggestedMax
      if (goal) {
        const maxVal = Math.max(...datasets.flatMap(ds => ds.data), 0)
        if (goal.target_amount <= maxVal * 1.6) {
          goalLineY = goal.target_amount
          if (goal.target_amount > maxVal) suggestedMax = goal.target_amount * 1.05
        }
        if (goal.crossDate && bucketDates && goal.crossDate <= bucketDates[bucketDates.length - 1]) {
          const idx = bucketDates.findIndex(s => s >= goal.crossDate)
          if (idx >= 0) crossBucketIdx = idx
        }
      }

      chartInstance = new Chart(forecastChart.value, {
        type: 'line',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { intersect: false, mode: 'index' },
          plugins: {
            legend: { display: true, position: 'top' },
            title: {
              display: true,
              text: 'Projected balance (now at center)'
            },
            tooltip: {
              callbacks: {
                label (context) {
                  const v = context.parsed.y
                  return `${context.dataset.label}: $${formatCurrency(v)}`
                }
              }
            }
          },
          scales: {
            x: {
              grid: {
                color: (ctx) => {
                  if (ctx.tick && forecastData.value && ctx.tick.value === nowIndex) {
                    return 'rgba(59, 169, 159, 0.5)'
                  }
                  return 'rgba(0,0,0,0.05)'
                },
                lineWidth: (ctx) => {
                  if (ctx.tick && forecastData.value && ctx.tick.value === nowIndex) return 2
                  return 1
                }
              }
            },
            y: {
              beginAtZero: false,
              suggestedMax,
              ticks: {
                callback (value) {
                  return '$' + Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 })
                }
              }
            }
          }
        },
        plugins: [{
          id: 'nowLine',
          afterDraw (chart) {
            const { ctx, chartArea, scales } = chart
            if (!chartArea || !forecastData.value) return
            const idx = forecastData.value.nowIndex
            const xScale = scales.x
            if (!xScale) return
            const x = xScale.getPixelForValue(idx)
            if (x < chartArea.left || x > chartArea.right) return
            ctx.save()
            ctx.beginPath()
            ctx.strokeStyle = 'rgba(59, 169, 159, 0.7)'
            ctx.lineWidth = 2
            ctx.setLineDash([4, 4])
            ctx.moveTo(x, chartArea.top)
            ctx.lineTo(x, chartArea.bottom)
            ctx.stroke()
            ctx.restore()
          }
        }, {
          id: 'goalOverlay',
          afterDraw (chart) {
            const { ctx, chartArea, scales } = chart
            if (!chartArea || (goalLineY === null && crossBucketIdx === null)) return

            if (goalLineY !== null && scales.y) {
              const y = scales.y.getPixelForValue(goalLineY)
              if (y >= chartArea.top && y <= chartArea.bottom) {
                ctx.save()
                ctx.beginPath()
                ctx.strokeStyle = GOAL_COLOR
                ctx.lineWidth = 2
                ctx.setLineDash([8, 4])
                ctx.moveTo(chartArea.left, y)
                ctx.lineTo(chartArea.right, y)
                ctx.stroke()
                ctx.font = '600 11px sans-serif'
                ctx.fillStyle = GOAL_COLOR
                ctx.textAlign = 'right'
                ctx.fillText(goal ? goal.title : 'Goal', chartArea.right - 6, y - 5)
                ctx.restore()
              }
            }

            if (crossBucketIdx !== null && scales.x) {
              const x = scales.x.getPixelForValue(crossBucketIdx)
              if (x >= chartArea.left && x <= chartArea.right) {
                ctx.save()
                ctx.beginPath()
                ctx.strokeStyle = GOAL_COLOR
                ctx.lineWidth = 2
                ctx.setLineDash([2, 3])
                ctx.moveTo(x, chartArea.top)
                ctx.lineTo(x, chartArea.bottom)
                ctx.stroke()
                ctx.restore()
              }
            }
          }
        }]
      })
    }

    // Sample-data mode — seed from the on-ramp, banner + one-tap clear while
    // active; seeding/clearing re-runs the essentials test + redraws the road
    const sampleActive = ref(false)
    const sampleMixed = ref(false)
    const sampleSeeding = ref(false)
    const sampleClearing = ref(false)
    const loadSampleActive = async () => {
      try {
        sampleActive.value = await firebaseApi.hasSampleData()
        // Mixed state = real transactions arrived with sample data still
        // loaded: escalate the banner + offer the cleanup once per session
        sampleMixed.value = sampleActive.value && await firebaseApi.hasRealTransactions()
        if (sampleMixed.value && await maybePromptSampleCleanup($q, { justArrived: true })) {
          sampleActive.value = false
          sampleMixed.value = false
          await reloadAfterSampleFlip()
        }
      } catch (err) {
        console.error('Error checking sample data:', err)
        sampleActive.value = false
        sampleMixed.value = false
      }
    }
    const reloadAfterSampleFlip = async () => {
      try {
        setupStatus.value = await firebaseApi.getSetupStatus()
      } catch (err) {
        console.error('Error reloading setup status:', err)
      }
      selectedAccountIds.value = []
      await loadForecastSeries()
      loadRecurringSuggest()
    }
    const seedSample = async () => {
      sampleSeeding.value = true
      try {
        await firebaseApi.seedSampleData()
        sampleActive.value = true
        await reloadAfterSampleFlip()
        $q.notify({ type: 'positive', message: 'Sample money loaded — this is what your roadmap will look like' })
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Could not load sample data' })
      } finally {
        sampleSeeding.value = false
      }
    }
    const clearSample = async () => {
      sampleClearing.value = true
      try {
        await firebaseApi.clearSampleData()
        sampleActive.value = false
        sampleMixed.value = false
        await reloadAfterSampleFlip()
        $q.notify({ type: 'positive', message: 'Sample data cleared — ready for your real money' })
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Could not clear sample data' })
      } finally {
        sampleClearing.value = false
      }
    }

    onMounted(() => {
      loadForecastSeries()
      firebaseApi.getSetupStatus()
        .then(s => { setupStatus.value = s })
        .catch(err => console.error('Error loading setup status:', err))
      loadBeliefJournal()
      loadRecurringSuggest()
      loadNudges()
      loadSampleActive()
    })

    const selectAllAccounts = () => {
      if (forecastData.value && forecastData.value.series) {
        selectedAccountIds.value = forecastData.value.series.map(s => s.accountId)
        renderChart()
      }
    }

    const clearAllAccounts = () => {
      selectedAccountIds.value = []
      renderChart()
    }

    watch(rangePreset, () => {
      if (forecastData.value) loadForecastSeries()
    })

    watch(selectedAccountIds, () => {
      if (forecastData.value && chartInstance) renderChart()
    }, { deep: true })

    watch(selectedGoalId, () => {
      whatIfExtra.value = 0
      if (forecastData.value && chartInstance) renderChart()
    })

    let whatIfTimer = null
    watch(whatIfExtra, () => {
      if (!forecastData.value || !chartInstance) return
      clearTimeout(whatIfTimer)
      whatIfTimer = setTimeout(renderChart, 150)
    })

    return {
      rangePreset,
      loading,
      error,
      forecastData,
      summaryCards,
      forecastChart,
      selectedAccountIds,
      selectedGoalId,
      goalOptions,
      selectedGoal,
      goalCardClass,
      spendLimitCards,
      setupNeeded,
      sampleActive,
      sampleMixed,
      sampleSeeding,
      sampleClearing,
      seedSample,
      clearSample,
      recurringSuggestCount,
      activeNudges,
      dismissNudge,
      nudgeChecking,
      checkNudgesNow,
      beliefRecapInline,
      limitCardClass,
      limitRemainingLabel,
      coachLine,
      committing,
      commitToPlan,
      dropCommitment,
      whatIfExtra,
      whatIfMax,
      whatIfInfo,
      commitWhatIf,
      formatCurrency,
      formatDay,
      loadForecastSeries,
      selectAllAccounts,
      clearAllAccounts,
      renderChart
    }
  }
})
</script>
