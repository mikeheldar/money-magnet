<template>
  <q-page padding>
    <div class="col-12">
      <q-card style="border-radius: 12px;">
        <q-card-section>
          <div class="row items-center q-mb-md">
            <div class="text-h5" style="color: #3BA99F; font-weight: 600;">Transactions</div>
            <q-space />
            <div class="row items-center q-gutter-sm">
              <template v-if="period !== 'all'">
                <q-btn flat round dense icon="chevron_left" aria-label="Previous period" @click="goToPrevPeriod" />
                <span class="text-body2 text-grey-8" style="min-width: 180px; text-align: center;">
                  {{ periodHeaderLabel }}
                </span>
                <q-btn
                  flat
                  round
                  dense
                  icon="chevron_right"
                  aria-label="Next period"
                  :disable="isCurrentPeriod(period, periodOffset)"
                  @click="goToNextPeriod"
                />
              </template>
              <q-btn-toggle
                v-model="period"
                toggle-color="primary"
                :options="[
                  { label: 'Weekly', value: 'weekly' },
                  { label: 'Monthly', value: 'monthly' },
                  { label: 'Yearly', value: 'yearly' },
                  { label: 'All', value: 'all' }
                ]"
                @update:model-value="loadTransactions"
              />
            </div>
          </div>
          
          <q-table
            :rows="displayRows"
            :columns="columns"
            row-key="id"
            flat
            bordered
            :loading="loading"
            :pagination="{ rowsPerPage: 0 }"
            :filter="filter"
            class="transactions-table"
            :rows-per-page-options="[0]"
          >
            <template v-slot:top>
              <div class="row full-width items-center q-gutter-sm">
                <q-btn
                  color="primary"
                  icon="add"
                  label="Add Transaction"
                  @click="showAddRow = true"
                  :disable="showAddRow"
                />
                <q-btn
                  :color="showUncategorized ? 'accent' : 'grey'"
                  :outline="!showUncategorized"
                  icon="category"
                  label="Uncategorized"
                  @click="showUncategorized = !showUncategorized"
                />
                <q-btn
                  color="secondary"
                  icon="upload_file"
                  label="Import CSV"
                  @click="$refs.fileInput.click()"
                  :loading="importing"
                />
                <input
                  type="file"
                  ref="fileInput"
                  accept=".csv"
                  style="display: none"
                  @change="importTransactions"
                />
                <q-space />
                <q-input
                  v-model="filter"
                  placeholder="Search transactions..."
                  dense
                  outlined
                  clearable
                  class="col-12 col-sm-4"
                >
                  <template v-slot:prepend>
                    <q-icon name="search" />
                  </template>
                </q-input>
              </div>
            </template>
            

            <template v-slot:body="props">
              <!-- Add new row at top -->
              <template v-if="showAddRow && props.rowIndex === 0">
                <q-tr key="add-row" class="add-transaction-row">
                  <q-td class="date-cell">
                    <q-input
                      v-model="newTransaction.date"
                      type="date"
                      dense
                      outlined
                      hide-bottom-space
                      :rules="[val => !!val || 'Required']"
                    />
                  </q-td>
                  <q-td class="merchant-cell">
                    <q-input
                      v-model="newTransaction.merchant"
                      dense
                      outlined
                      hide-bottom-space
                    />
                  </q-td>
                  <q-td class="description-cell">
                    <q-input
                      v-model="newTransaction.description"
                      dense
                      outlined
                      hide-bottom-space
                    />
                  </q-td>
                  <q-td class="type-cell">
                    <q-select
                      v-model="newTransaction.type"
                      :options="['income', 'expense']"
                      dense
                      outlined
                      hide-bottom-space
                      :rules="[val => !!val || 'Required']"
                    />
                  </q-td>
                  <q-td class="amount-cell">
                    <q-input
                      v-model="newTransaction.amount"
                      type="number"
                      step="0.01"
                      dense
                      outlined
                      hide-bottom-space
                      :rules="[val => val > 0 || 'Required']"
                    />
                  </q-td>
                  <q-td class="account-cell">
                    <q-select
                      v-model="newTransaction.account_id"
                      :options="accountOptions"
                      option-label="name"
                      option-value="id"
                      dense
                      outlined
                      hide-bottom-space
                      clearable
                      emit-value
                      map-options
                    />
                  </q-td>
                  <q-td class="category-cell">
                    <q-select
                      v-model="newTransaction.category_id"
                      :options="categoryOptions"
                      option-label="name"
                      option-value="id"
                      dense
                      outlined
                      hide-bottom-space
                      clearable
                      emit-value
                      map-options
                    >
                      <template v-slot:option="scope">
                        <q-item v-bind="scope.itemProps">
                          <q-item-section avatar v-if="getCategoryIcon(scope.opt.id)">
                            <q-icon 
                              :name="getCategoryIcon(scope.opt.id).name"
                              :style="{ color: getCategoryIcon(scope.opt.id).color }"
                              size="18px"
                            />
                          </q-item-section>
                          <q-item-section>
                            <q-item-label>{{ scope.opt.name }}</q-item-label>
                          </q-item-section>
                        </q-item>
                      </template>
                    </q-select>
                  </q-td>
                  <q-td class="actions-cell">
                    <div class="row items-center q-gutter-xs">
                      <q-btn
                        flat
                        dense
                        round
                        icon="check"
                        color="positive"
                        size="sm"
                        @click="onAddTransaction"
                        :loading="adding"
                      />
                      <q-btn
                        flat
                        dense
                        round
                        icon="close"
                        color="negative"
                        size="sm"
                        @click="cancelAdd"
                      />
                    </div>
                  </q-td>
                </q-tr>
              </template>

              <!-- Regular transaction rows -->
              <q-tr :props="props" v-else>
                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingTransaction.date"
                    type="date"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else>
                  <span :title="getFullDateTime(props.row)">
                    {{ formatDate(props.row.date) }}
                  </span>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingTransaction.merchant"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else class="merchant-cell">
                  <q-tooltip v-if="props.row.merchant && props.row.merchant.length > 20">
                    {{ props.row.merchant }}
                  </q-tooltip>
                  <span class="text-ellipsis">{{ props.row.merchant || '-' }}</span>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingTransaction.description"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else class="description-cell">
                  <q-tooltip v-if="props.row.description && props.row.description.length > 30">
                    {{ props.row.description }}
                  </q-tooltip>
                  <span class="text-ellipsis">{{ props.row.description || 'No description' }}</span>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-select
                    v-model="editingTransaction.type"
                    :options="['income', 'expense']"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else>
                  {{ props.row.type }}
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingTransaction.amount"
                    type="number"
                    step="0.01"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else :class="props.row.type === 'income' ? 'text-positive' : 'text-negative'">
                  ${{ formatCurrency(Math.abs(props.row.amount)) }}
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-select
                    v-model="editingTransaction.account_id"
                    :options="accountOptions"
                    option-label="name"
                    option-value="id"
                    dense
                    outlined
                    clearable
                    emit-value
                    map-options
                  />
                </q-td>
                <q-td v-else class="account-cell">
                  <q-tooltip v-if="props.row.account_name && props.row.account_name.length > 20">
                    {{ props.row.account_name }}
                  </q-tooltip>
                  <span class="text-ellipsis">{{ props.row.account_name || '-' }}</span>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-select
                    v-model="editingTransaction.category_id"
                    :options="categoryOptions"
                    option-label="name"
                    option-value="id"
                    dense
                    outlined
                    clearable
                    emit-value
                    map-options
                  >
                    <template v-slot:option="scope">
                      <q-item v-bind="scope.itemProps">
                        <q-item-section avatar v-if="getCategoryIcon(scope.opt.id)">
                          <q-icon 
                            :name="getCategoryIcon(scope.opt.id).name"
                            :style="{ color: getCategoryIcon(scope.opt.id).color }"
                            size="18px"
                          />
                        </q-item-section>
                        <q-item-section>
                          <q-item-label>{{ scope.opt.name }}</q-item-label>
                        </q-item-section>
                      </q-item>
                    </template>
                  </q-select>
                </q-td>
                <q-td v-else class="category-cell">
                  <div class="row items-center no-wrap">
                    <q-icon 
                      v-if="getCategoryIcon(props.row.category_id)"
                      :name="getCategoryIcon(props.row.category_id).name"
                      :style="{ color: getCategoryIcon(props.row.category_id).color }"
                      size="18px"
                      class="q-mr-xs"
                    />
                    <q-select
                      :model-value="props.row.category_id"
                      @update:model-value="(val) => onCategoryChange(props.row, val)"
                      :options="getCategoryOptionsForType(props.row.type)"
                      option-label="name"
                      option-value="id"
                      dense
                      outlined
                      clearable
                      emit-value
                      map-options
                      style="min-width: 150px;"
                      :loading="categoryUpdating[props.row.id]"
                    >
                      <template v-slot:option="scope">
                        <q-item v-bind="scope.itemProps">
                          <q-item-section avatar v-if="getCategoryIcon(scope.opt.id)">
                            <q-icon 
                              :name="getCategoryIcon(scope.opt.id).name"
                              :style="{ color: getCategoryIcon(scope.opt.id).color }"
                              size="18px"
                            />
                          </q-item-section>
                          <q-item-section>
                            <q-item-label>{{ scope.opt.name }}</q-item-label>
                          </q-item-section>
                        </q-item>
                      </template>
                      <template v-slot:selected>
                        <div class="row items-center no-wrap">
                          <q-icon 
                            v-if="getCategoryIcon(props.row.category_id)" 
                            :name="getCategoryIcon(props.row.category_id).name" 
                            :style="{ color: getCategoryIcon(props.row.category_id).color }"
                            size="18px"
                            class="q-mr-xs"
                          />
                          <span v-if="props.row.category_name || getCategoryName(props.row.category_id)">
                            {{ props.row.category_name || getCategoryName(props.row.category_id) }}
                          </span>
                          <span v-else-if="props.row.category_id" class="text-grey-6 text-caption">
                            Invalid Category
                          </span>
                          <span v-else>Select Category</span>
                        </div>
                      </template>
                    </q-select>
                    <q-icon 
                      v-if="props.row.category_source === 'ai'" 
                      name="auto_awesome" 
                      color="primary"
                      size="16px"
                      class="q-ml-xs"
                    >
                      <q-tooltip>Auto-categorized by AI</q-tooltip>
                    </q-icon>
                  </div>
                </q-td>

                <q-td v-if="editingId === props.row.id" class="recurring-cell">
                  <div class="column q-gutter-xs">
                    <q-toggle
                      v-model="editingTransaction.recurring"
                      label="Recurring"
                      dense
                      color="primary"
                    />
                    <q-select
                      v-if="editingTransaction.recurring"
                      v-model="editingTransaction.recurring_frequency"
                      :options="[
                        { label: 'Weekly', value: 'weekly' },
                        { label: 'Monthly', value: 'monthly' },
                        { label: 'Yearly', value: 'yearly' }
                      ]"
                      option-label="label"
                      option-value="value"
                      emit-value
                      map-options
                      dense
                      outlined
                      hide-bottom-space
                      placeholder="Frequency"
                    />
                  </div>
                </q-td>
                <q-td v-else class="recurring-cell">
                  <div class="column items-center">
                    <q-icon
                      v-if="props.row.recurring"
                      name="repeat"
                      :color="props.row.recurring_frequency === 'weekly' ? 'blue' : props.row.recurring_frequency === 'monthly' ? 'green' : 'orange'"
                      size="20px"
                    />
                    <span v-if="props.row.recurring" class="text-caption">
                      {{ props.row.recurring_frequency || 'N/A' }}
                    </span>
                    <span v-else class="text-grey-6 text-caption">-</span>
                  </div>
                </q-td>

                <q-td>
                  <div v-if="editingId === props.row.id">
                    <q-btn
                      flat
                      dense
                      icon="check"
                      color="positive"
                      @click="onUpdateTransaction"
                      :loading="updating"
                    />
                    <q-btn
                      flat
                      dense
                      icon="close"
                      color="negative"
                      @click="cancelEdit"
                    />
                  </div>
                  <div v-else>
                    <q-btn
                      flat
                      dense
                      icon="edit"
                      @click="startEdit(props.row)"
                    />
                    <q-btn
                      flat
                      dense
                      icon="delete"
                      color="negative"
                      @click="deleteTransaction(props.row.id)"
                    />
                  </div>
                </q-td>
              </q-tr>
            </template>

            <template v-slot:no-data>
              <div class="full-width column items-center q-pa-lg text-grey-7">
                <q-icon name="info" size="2em" class="q-mb-sm" />
                <span>{{ getEmptyMessage(period) }}</span>
                <q-btn
                  v-if="period !== 'all'"
                  flat
                  color="primary"
                  :label="getLoadPreviousLabel(period)"
                  icon="expand_less"
                  class="q-mt-md"
                  :loading="loadingMore"
                  @click="loadPreviousPeriod"
                />
              </div>
            </template>

            <template v-slot:bottom>
              <div v-if="period !== 'all'" class="row full-width items-center justify-between q-pa-sm">
                <q-btn
                  flat
                  color="primary"
                  :label="getLoadPreviousLabel(period)"
                  icon="expand_less"
                  :loading="loadingMore"
                  @click="loadPreviousPeriod"
                />
                <span v-if="loadedRangeStart && loadedRangeEnd" class="text-caption text-grey-7">
                  Showing {{ displayRows.length }} transaction{{ displayRows.length !== 1 ? 's' : '' }}
                  <span v-if="loadedRangeStart !== loadedRangeEnd"> ({{ loadedRangeStart }} – {{ loadedRangeEnd }})</span>
                </span>
              </div>
            </template>
          </q-table>
        </q-card-section>
      </q-card>
    </div>

    <!-- CSV import preview — how we read your bank's file; nothing saves until Confirm -->
    <q-dialog v-model="showImportPreview" persistent>
      <q-card style="min-width: 340px; max-width: 480px">
        <q-card-section class="q-pb-none">
          <div class="text-h6">Here's how we read your file</div>
          <div class="text-caption text-grey-7">{{ importPreview ? importPreview.fileName : '' }}</div>
        </q-card-section>
        <q-card-section v-if="importPreview">
          <div class="text-body2 q-mb-xs">
            <b>{{ importPreview.rows.length }}</b> transactions,
            {{ importPreview.minDate }} → {{ importPreview.maxDate }}
            <span v-if="importPreview.skipped"> · {{ importPreview.skipped }} unreadable row{{ importPreview.skipped !== 1 ? 's' : '' }} skipped</span>
          </div>
          <div class="text-caption text-grey-8 q-mb-sm">
            <div v-for="m in previewMapping" :key="m[0]">
              {{ m[0] }} ← <b>"{{ m[1] }}"</b>
            </div>
          </div>
          <q-markup-table dense flat bordered>
            <tbody>
              <tr v-for="(r, i) in importPreview.sample" :key="i">
                <td class="text-no-wrap">{{ r.Date }}</td>
                <td class="ellipsis" style="max-width: 170px">{{ r.Merchant || '—' }}</td>
                <td class="text-right" :class="previewAmt(r) < 0 ? 'text-red-8' : 'text-green-8'">
                  {{ formatPreviewAmount(previewAmt(r)) }}
                </td>
              </tr>
            </tbody>
          </q-markup-table>
          <div v-if="flipHint" class="text-caption text-orange-8 q-mt-xs">
            Almost every row reads as money in — some banks (e.g. Discover) export
            purchases as positive. If these are mostly purchases, flip the signs.
          </div>
          <q-toggle
            v-model="flipSigns"
            dense
            size="sm"
            color="primary"
            label="Flip signs — amounts are reversed"
            class="q-mt-xs"
          />
          <div class="text-caption text-grey-6 q-mt-xs">
            Nothing is saved yet — duplicates are skipped automatically on import.
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" color="grey-7" @click="cancelImport" />
          <q-btn
            unelevated
            color="primary"
            :label="'Import ' + (importPreview ? importPreview.rows.length : 0) + ' transactions'"
            @click="confirmImport"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script>
import { defineComponent, ref, onMounted, watch, computed } from 'vue'
import { useQuasar } from 'quasar'
import firebaseApi from '../services/firebase-api'
import { maybePromptSampleCleanup } from '../services/sample-cleanup'
import { auth, db } from '../config/firebase'
import { collection, addDoc, query, where, getDocs, updateDoc, doc, serverTimestamp } from 'firebase/firestore'
import Papa from 'papaparse'
import { normalizeCsvRows } from '../services/csv-normalize'

export default defineComponent({
  name: 'TransactionsPage',
  setup() {
    const $q = useQuasar()
    const period = ref('monthly')
    const periodOffset = ref(0) // 0 = current period, -1 = previous, etc.
    const transactions = ref([])
    const loadedRangeStart = ref(null) // when in "load more" mode or single period
    const loadedRangeEnd = ref(null)
    const periodCache = ref(new Map()) // key: "startDate|endDate", value: transactions[]
    const loadingMore = ref(false) // for "Load previous" button
    const accounts = ref([])
    const categories = ref([])
    const loading = ref(false)
    const adding = ref(false)
    const updating = ref(false)
    const showAddRow = ref(false)
    const editingId = ref(null)
    const categoryUpdating = ref({}) // Track which transactions are updating categories
    const showUncategorized = ref(false)
    const fileInput = ref(null)
    const importing = ref(false)
    
    const filter = ref('')

    // Period bounds: offset 0 = current, -1 = previous, 1 = next
    const getPeriodBounds = (periodType, offset) => {
      const today = new Date()
      let start, end
      if (periodType === 'weekly') {
        const weekStart = new Date(today)
        weekStart.setDate(today.getDate() - today.getDay())
        weekStart.setDate(weekStart.getDate() + offset * 7)
        const weekEnd = new Date(weekStart)
        weekEnd.setDate(weekStart.getDate() + 6)
        start = weekStart
        end = weekEnd
      } else if (periodType === 'monthly') {
        start = new Date(today.getFullYear(), today.getMonth() + offset, 1)
        end = new Date(today.getFullYear(), today.getMonth() + offset + 1, 0)
      } else if (periodType === 'yearly') {
        start = new Date(today.getFullYear() + offset, 0, 1)
        end = new Date(today.getFullYear() + offset, 11, 31)
      } else {
        return { startDate: null, endDate: null }
      }
      const startDate = start.toISOString().split('T')[0]
      const endDate = end.toISOString().split('T')[0]
      return { startDate, endDate }
    }

    const isCurrentPeriod = (periodType, offset) => {
      return periodType !== 'all' && offset === 0
    }

    const getPeriodLabel = (periodType, offset) => {
      if (periodType === 'all') return 'All time'
      const { startDate, endDate } = getPeriodBounds(periodType, offset)
      if (!startDate || !endDate) return ''
      const start = new Date(startDate)
      const end = new Date(endDate)
      if (periodType === 'weekly') {
        return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
      }
      if (periodType === 'monthly') {
        return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      }
      if (periodType === 'yearly') {
        return start.getFullYear().toString()
      }
      return `${startDate} – ${endDate}`
    }

    // Format loaded date range for header (single period or merged "Load previous" range)
    const formatLoadedRange = (startDateStr, endDateStr) => {
      if (!startDateStr || !endDateStr) return ''
      const start = new Date(startDateStr)
      const end = new Date(endDateStr)
      return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
    }

    const periodHeaderLabel = computed(() => {
      if (period.value === 'all') return 'All time'
      if (loadedRangeStart.value && loadedRangeEnd.value) {
        return formatLoadedRange(loadedRangeStart.value, loadedRangeEnd.value)
      }
      return getPeriodLabel(period.value, periodOffset.value)
    })

    const getEmptyMessage = (periodType) => {
      if (periodType === 'weekly') return 'No transactions this week'
      if (periodType === 'monthly') return 'No transactions this month'
      if (periodType === 'yearly') return 'No transactions this year'
      return 'No transactions'
    }

    const getLoadPreviousLabel = (periodType) => {
      if (periodType === 'weekly') return 'Load previous week'
      if (periodType === 'monthly') return 'Load previous month'
      if (periodType === 'yearly') return 'Load previous year'
      return 'Load previous period'
    }
    
    const columns = [
      { 
        name: 'date', 
        label: 'Date', 
        field: 'date', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 120px; min-width: 120px;',
        classes: 'date-cell'
      },
      { 
        name: 'merchant', 
        label: 'Merchant', 
        field: 'merchant', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 180px; min-width: 150px; max-width: 250px;',
        classes: 'merchant-cell'
      },
      { 
        name: 'description', 
        label: 'Description', 
        field: 'description', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 250px; min-width: 200px; max-width: 300px;',
        classes: 'description-cell'
      },
      { 
        name: 'type', 
        label: 'Type', 
        field: 'type', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 100px; min-width: 100px;',
        classes: 'type-cell'
      },
      { 
        name: 'amount', 
        label: 'Amount', 
        field: 'amount', 
        align: 'right', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 120px; min-width: 120px;',
        classes: 'amount-cell'
      },
      { 
        name: 'account', 
        label: 'Account', 
        field: 'account_name', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 180px; min-width: 150px;',
        classes: 'account-cell'
      },
      { 
        name: 'category', 
        label: 'Category', 
        field: 'category_name', 
        align: 'left', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 150px; min-width: 120px;',
        classes: 'category-cell'
      },
      { 
        name: 'recurring', 
        label: 'Recurring', 
        field: 'recurring', 
        align: 'center', 
        sortable: true,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 120px; min-width: 120px;',
        classes: 'recurring-cell'
      },
      { 
        name: 'actions', 
        label: 'Actions', 
        field: 'actions', 
        align: 'center', 
        sortable: false,
        headerClasses: 'text-weight-bold bg-grey-2',
        style: 'width: 100px; min-width: 100px;',
        classes: 'actions-cell'
      }
    ]
    
    const newTransaction = ref({
      amount: '',
      date: new Date().toISOString().split('T')[0],
      type: 'expense',
      description: '',
      merchant: '',
      category_id: null,
      account_id: null,
      recurring: false,
      recurring_frequency: null
    })

    const editingTransaction = ref({
      id: null,
      amount: '',
      date: '',
      type: 'expense',
      description: '',
      merchant: '',
      category_id: null,
      account_id: null,
      category_source: null,
      original_category_id: null,
      original_merchant: null,
      recurring: false,
      recurring_frequency: null
    })

    const accountOptions = ref([])
    
    const categoryOptions = computed(() => {
      // Filter categories based on transaction type
      const type = editingId.value ? editingTransaction.value.type : newTransaction.value.type
      // Show all categories (both parent groups and children) for the selected type
      return categories.value
        .filter(c => c.type === type)
        .map(c => {
          const parent = c.parent_id ? categories.value.find(p => p.id === c.parent_id) : null
          return {
            id: c.id,
            name: parent ? `${parent.name} - ${c.name}` : c.name,
            type: c.type
          }
        })
    })
    
    const getCategoryOptionsForType = (type) => {
      // Get category options for a specific transaction type
      return categories.value
        .filter(c => c.type === type)
        .map(c => {
          const parent = c.parent_id ? categories.value.find(p => p.id === c.parent_id) : null
          return {
            id: c.id,
            name: parent ? `${parent.name} - ${c.name}` : c.name,
            type: c.type
          }
        })
    }
    
    const getCategoryName = (categoryId) => {
      if (!categoryId) return null
      const category = categories.value.find(c => c.id === categoryId)
      return category ? category.name : null
    }

    const normalize = (str) => {
      if (!str) return ''
      return str
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    const onCategoryChange = async (transaction, newCategoryId) => {
      // If category is cleared, just update the transaction
      if (!newCategoryId) {
        try {
          categoryUpdating.value[transaction.id] = true
          const updateData = {
            category_id: null,
            category_source: null,
            category_suggested: null,
            category_confidence: null
          }
          await firebaseApi.updateTransaction(transaction.id, updateData)
          await loadTransactions()
          $q.notify({
            type: 'positive',
            message: 'Category removed'
          })
        } catch (error) {
          $q.notify({
            type: 'negative',
            message: `Failed to update category: ${error.message}`
          })
        } finally {
          categoryUpdating.value[transaction.id] = false
        }
        return
      }

      const oldCategoryId = transaction.category_id
      const categoryName = getCategoryName(newCategoryId)
      const hasMerchant = transaction.merchant && transaction.merchant.trim().length > 0

      // Show dialog to ask about learning the rule
      if (hasMerchant) {
        const result = await new Promise((resolve) => {
          $q.dialog({
            title: 'Learn This Category Rule?',
            message: `Should future transactions from "${transaction.merchant}" automatically be categorized as "${categoryName}"?`,
            cancel: true,
            persistent: true,
            ok: {
              label: 'Learn Rule',
              color: 'primary'
            },
            cancel: {
              label: 'Just This Transaction',
              flat: true
            },
            prompt: {
              model: [],
              type: 'checkbox',
              items: [
                { label: 'Update all historical transactions for this merchant', value: 'updateHistorical' }
              ]
            }
          }).onOk((data) => {
            resolve({
              learn: true,
              updateHistorical: Array.isArray(data) && data.includes('updateHistorical')
            })
          }).onCancel(() => {
            resolve({
              learn: false,
              updateHistorical: false
            })
          })
        })

        if (result.learn) {
          // Learn the rule and optionally update historical transactions
          try {
            categoryUpdating.value[transaction.id] = true
            
            const normalizedMerchant = normalize(transaction.merchant)
            
            if (result.updateHistorical) {
              // Update all historical transactions and learn the rule
              await firebaseApi.updateTransactionsForMerchant({
                user_id: auth.currentUser?.uid,
                merchant: transaction.merchant,
                pattern: normalizedMerchant,
                category_id: newCategoryId,
                category_name: categoryName,
                transaction_type: transaction.type
              })
              
              $q.notify({
                type: 'positive',
                message: `Updated all transactions from "${transaction.merchant}" and learned this pattern`,
                timeout: 3000
              })
            } else {
              // Just learn the rule for future transactions
              // Update this transaction first
              const updateData = {
                category_id: newCategoryId,
                category_source: null,
                category_suggested: null,
                category_confidence: null
              }
              await firebaseApi.updateTransaction(transaction.id, updateData)
              
              // Save the mapping for future transactions (without updating historical)
              const mappingsRef = collection(db, 'category_mappings')
              const existing = await getDocs(query(
                mappingsRef,
                where('user_id', '==', auth.currentUser?.uid),
                where('pattern', '==', normalizedMerchant),
                where('transaction_type', '==', transaction.type)
              ))
              
              if (!existing.empty) {
                await updateDoc(doc(db, 'category_mappings', existing.docs[0].id), {
                  category_id: newCategoryId,
                  category_name: categoryName,
                  confidence: 1.0,
                  match_type: 'exact',
                  updated_at: serverTimestamp()
                })
              } else {
                await addDoc(mappingsRef, {
                  user_id: auth.currentUser?.uid,
                  pattern: normalizedMerchant,
                  category_id: newCategoryId,
                  category_name: categoryName,
                  transaction_type: transaction.type,
                  match_type: 'exact',
                  confidence: 1.0,
                  usage_count: 1,
                  created_at: serverTimestamp(),
                  updated_at: serverTimestamp()
                })
              }
              
              $q.notify({
                type: 'positive',
                message: `Category updated. Future transactions from "${transaction.merchant}" will use this category.`,
                timeout: 3000
              })
            }
            
            await loadTransactions()
          } catch (error) {
            console.error('Error updating category:', error)
            $q.notify({
              type: 'negative',
              message: `Failed to update: ${error.message}`
            })
          } finally {
            categoryUpdating.value[transaction.id] = false
          }
          return
        }
      }

      // Just update this transaction
      try {
        categoryUpdating.value[transaction.id] = true
        const updateData = {
          category_id: newCategoryId,
          category_source: null,
          category_suggested: null,
          category_confidence: null
        }
        await firebaseApi.updateTransaction(transaction.id, updateData)
        await loadTransactions()
        $q.notify({
          type: 'positive',
          message: 'Category updated'
        })
      } catch (error) {
        $q.notify({
          type: 'negative',
          message: `Failed to update category: ${error.message}`
        })
      } finally {
        categoryUpdating.value[transaction.id] = false
      }
    }

    const displayRows = computed(() => {
      let filtered = transactions.value
      
      // Filter by uncategorized if enabled
      if (showUncategorized.value) {
        filtered = filtered.filter(t => !t.category_id)
      }
      
      if (filter.value) {
        const searchTerm = filter.value.toLowerCase()
        filtered = filtered.filter(t => {
          return (
            (t.description || '').toLowerCase().includes(searchTerm) ||
            (t.merchant || '').toLowerCase().includes(searchTerm) ||
            (t.type || '').toLowerCase().includes(searchTerm) ||
            (t.account_name || '').toLowerCase().includes(searchTerm) ||
            (t.category_name || '').toLowerCase().includes(searchTerm) ||
            formatCurrency(Math.abs(t.amount || 0)).includes(searchTerm) ||
            formatDate(t.date).toLowerCase().includes(searchTerm)
          )
        })
      }
      
      return filtered
    })

    const getCategoryIcon = (categoryId) => {
      if (!categoryId) return null
      const category = categories.value.find(c => c.id === categoryId)
      if (!category || !category.icon) return null
      return {
        name: category.icon,
        color: category.icon_color || '#757575'
      }
    }

    const getFullDateTime = (transaction) => {
      if (!transaction.date) return ''
      // Use the transaction date field, which should be the actual transaction date
      const date = new Date(transaction.date)
      // If date is invalid, try created_at as fallback
      if (isNaN(date.getTime())) {
        if (transaction.created_at && transaction.created_at.toDate) {
          return transaction.created_at.toDate().toLocaleString()
        }
        return transaction.date // Return as-is if can't parse
      }
      return date.toLocaleString()
    }

    const formatCurrency = (value) => {
      return Number(value || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    }

    const formatDate = (dateString) => {
      if (!dateString) return ''
      return new Date(dateString).toLocaleDateString()
    }

    const cacheKey = (startDate, endDate) => `${startDate}|${endDate}`

    const loadTransactionsForPeriod = async (offset, useCache = true) => {
      const periodType = period.value
      if (periodType === 'all') {
        const list = await firebaseApi.getTransactions({ period: 'all' })
        transactions.value = list
        loadedRangeStart.value = null
        loadedRangeEnd.value = null
        periodCache.value.clear()
        return
      }
      const { startDate, endDate } = getPeriodBounds(periodType, offset)
      const key = cacheKey(startDate, endDate)
      if (useCache && periodCache.value.has(key)) {
        transactions.value = periodCache.value.get(key)
        loadedRangeStart.value = startDate
        loadedRangeEnd.value = endDate
        return
      }
      const list = await firebaseApi.getTransactionsByDateRangeWithDetails(startDate, endDate)
      periodCache.value.set(key, list)
      transactions.value = list
      loadedRangeStart.value = startDate
      loadedRangeEnd.value = endDate
    }

    const preloadAdjacent = async () => {
      const periodType = period.value
      if (periodType === 'all') return
      const offset = periodOffset.value
      const prevBounds = getPeriodBounds(periodType, offset - 1)
      const nextBounds = getPeriodBounds(periodType, offset + 1)
      const toFetch = []
      if (prevBounds.startDate && !periodCache.value.has(cacheKey(prevBounds.startDate, prevBounds.endDate))) {
        toFetch.push(prevBounds)
      }
      if (nextBounds.startDate && !periodCache.value.has(cacheKey(nextBounds.startDate, nextBounds.endDate))) {
        toFetch.push(nextBounds)
      }
      await Promise.all(
        toFetch.map(async ({ startDate, endDate }) => {
          const list = await firebaseApi.getTransactionsByDateRangeWithDetails(startDate, endDate)
          periodCache.value.set(cacheKey(startDate, endDate), list)
        })
      )
    }

    const loadTransactions = async () => {
      loading.value = true
      try {
        if (period.value === 'all') {
          periodOffset.value = 0
          await loadTransactionsForPeriod(0, false)
        } else {
          periodOffset.value = 0
          await loadTransactionsForPeriod(0, false)
          preloadAdjacent()
        }
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: 'Failed to load transactions'
        })
      } finally {
        loading.value = false
      }
    }

    const goToPrevPeriod = async () => {
      if (period.value === 'all') return
      periodOffset.value -= 1
      loading.value = true
      try {
        await loadTransactionsForPeriod(periodOffset.value, true)
        preloadAdjacent()
      } catch (err) {
        periodOffset.value += 1
        $q.notify({ type: 'negative', message: 'Failed to load transactions' })
      } finally {
        loading.value = false
      }
    }

    const goToNextPeriod = async () => {
      if (period.value === 'all' || isCurrentPeriod(period.value, periodOffset.value)) return
      periodOffset.value += 1
      loading.value = true
      try {
        await loadTransactionsForPeriod(periodOffset.value, true)
        preloadAdjacent()
      } catch (err) {
        periodOffset.value -= 1
        $q.notify({ type: 'negative', message: 'Failed to load transactions' })
      } finally {
        loading.value = false
      }
    }

    const loadPreviousPeriod = async () => {
      if (period.value === 'all') return
      const periodType = period.value
      const currentStart = loadedRangeStart.value
      if (!currentStart) {
        const b = getPeriodBounds(periodType, periodOffset.value)
        if (b.startDate) {
          const prev = getPeriodBounds(periodType, periodOffset.value - 1)
          if (!prev.startDate) return
          loadingMore.value = true
          try {
            const list = await firebaseApi.getTransactionsByDateRangeWithDetails(prev.startDate, prev.endDate)
            const merged = [...list, ...transactions.value]
            merged.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
            transactions.value = merged
            loadedRangeStart.value = prev.startDate
            loadedRangeEnd.value = loadedRangeEnd.value || getPeriodBounds(periodType, periodOffset.value).endDate
            periodCache.value.set(cacheKey(prev.startDate, prev.endDate), list)
          } finally {
            loadingMore.value = false
          }
        }
        return
      }
      const periodTypeForBounds = periodType
      const start = new Date(currentStart)
      let prevStart, prevEnd
      if (periodTypeForBounds === 'weekly') {
        prevEnd = new Date(start)
        prevEnd.setDate(prevEnd.getDate() - 1)
        prevStart = new Date(prevEnd)
        prevStart.setDate(prevStart.getDate() - 6)
      } else if (periodTypeForBounds === 'monthly') {
        prevStart = new Date(start.getFullYear(), start.getMonth() - 1, 1)
        prevEnd = new Date(start.getFullYear(), start.getMonth(), 0)
      } else if (periodTypeForBounds === 'yearly') {
        prevStart = new Date(start.getFullYear() - 1, 0, 1)
        prevEnd = new Date(start.getFullYear() - 1, 11, 31)
      } else {
        return
      }
      const prevStartStr = prevStart.toISOString().split('T')[0]
      const prevEndStr = prevEnd.toISOString().split('T')[0]
      loadingMore.value = true
      try {
        const list = await firebaseApi.getTransactionsByDateRangeWithDetails(prevStartStr, prevEndStr)
        const merged = [...list, ...transactions.value]
        merged.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        transactions.value = merged
        loadedRangeStart.value = prevStartStr
        periodCache.value.set(cacheKey(prevStartStr, prevEndStr), list)
      } finally {
        loadingMore.value = false
      }
    }

    const loadAccounts = async () => {
      try {
        accounts.value = await firebaseApi.getAccounts()
        accountOptions.value = accounts.value
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: 'Failed to load accounts'
        })
      }
    }
    
    const loadCategories = async () => {
      try {
        categories.value = await firebaseApi.getCategories()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: 'Failed to load categories'
        })
      }
    }

    const cancelAdd = () => {
      showAddRow.value = false
      newTransaction.value = {
        amount: '',
        date: new Date().toISOString().split('T')[0],
        type: 'expense',
        description: '',
        merchant: '',
        category_id: null,
        account_id: null,
        recurring: false,
        recurring_frequency: null
      }
    }

    const onAddTransaction = async () => {
      console.log('🔵 [Transactions Page] ============================================')
      console.log('🔵 [Transactions Page] onAddTransaction called')
      console.log('🔵 [Transactions Page] New transaction data:', JSON.stringify(newTransaction.value, null, 2))
      
      if (!newTransaction.value.amount || !newTransaction.value.date || !newTransaction.value.type) {
        console.warn('⚠️ [Transactions Page] Validation failed - missing required fields')
        $q.notify({
          type: 'negative',
          message: 'Amount, date, and type are required'
        })
        return
      }

      adding.value = true
      try {
        const transactionData = {
          ...newTransaction.value,
          amount: parseFloat(newTransaction.value.amount),
          recurring: newTransaction.value.recurring || false,
          recurring_frequency: newTransaction.value.recurring ? (newTransaction.value.recurring_frequency || null) : null
        }
        
        console.log('🔵 [Transactions Page] Calling firebaseApi.createTransaction...')
        console.log('🔵 [Transactions Page] Transaction data:', JSON.stringify(transactionData, null, 2))
        
        const result = await firebaseApi.createTransaction(transactionData)
        
        console.log('✅ [Transactions Page] Transaction created successfully!')
        console.log('✅ [Transactions Page] Result:', JSON.stringify(result, null, 2))
        console.log('✅ [Transactions Page] Transaction ID:', result.id)
        console.log('✅ [Transactions Page] This should trigger Firebase Function onTransactionCreated')
        console.log('✅ [Transactions Page] Which should call N8N webhook')
        console.log('🔵 [Transactions Page] ============================================')
        
        $q.notify({
          type: 'positive',
          message: 'Transaction added successfully'
        })
        
        cancelAdd()
        periodCache.value.clear()

        // A real transaction just landed — if sample mode is still on, offer to clear it
        maybePromptSampleCleanup($q, { justArrived: true }).then(async cleared => {
          if (cleared) {
            periodCache.value.clear()
            await loadTransactions()
            await loadAccounts()
          }
        })

        console.log('🔵 [Transactions Page] Reloading transactions in 3 seconds to see if category was added...')
        setTimeout(async () => {
          await loadTransactions()
          await loadAccounts()
          console.log('✅ [Transactions Page] Transactions reloaded - check if category was added')
        }, 3000)
      } catch (err) {
        console.error('❌ [Transactions Page] Error creating transaction:', err)
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to add transaction'
        })
      } finally {
        adding.value = false
      }
    }

    const startEdit = (transaction) => {
      editingId.value = transaction.id
      editingTransaction.value = {
        id: transaction.id,
        amount: Math.abs(transaction.amount),
        date: transaction.date,
        type: transaction.type,
        description: transaction.description || '',
        merchant: transaction.merchant || '',
        category_id: transaction.category_id || null,
        account_id: transaction.account_id || null,
        category_source: transaction.category_source || null,
        original_category_id: transaction.category_id || null,
        original_merchant: transaction.merchant || '',
        recurring: transaction.recurring || false,
        recurring_frequency: transaction.recurring_frequency || null
      }
    }

    const cancelEdit = () => {
      editingId.value = null
      editingTransaction.value = {
        id: null,
        amount: '',
        date: '',
        type: 'expense',
        description: '',
        merchant: '',
        category_id: null,
        account_id: null,
        category_source: null,
        original_category_id: null,
        original_merchant: null,
        recurring: false,
        recurring_frequency: null
      }
    }

    const onUpdateTransaction = async () => {
      if (!editingTransaction.value.amount || !editingTransaction.value.date || !editingTransaction.value.type) {
        $q.notify({
          type: 'negative',
          message: 'Amount, date, and type are required'
        })
        return
      }

      const tx = editingTransaction.value
      const wasAICategorized = tx.category_source === 'ai'
      const categoryChanged = tx.category_id !== tx.original_category_id
      const hasMerchant = tx.merchant && tx.merchant.trim().length > 0

      // If AI-categorized transaction category was changed, ask about updating all transactions for merchant
      if (wasAICategorized && categoryChanged && hasMerchant && tx.category_id) {
        const result = await new Promise((resolve) => {
          $q.dialog({
            title: 'Update All Transactions?',
            message: `Update all transactions from "${tx.merchant}" to use this category? This will also learn this pattern for future transactions.`,
            cancel: true,
            persistent: true,
            ok: {
              label: 'Update All & Learn',
              color: 'primary'
            },
            cancel: {
              label: 'Just This One',
              flat: true
            }
          }).onOk(() => resolve(true)).onCancel(() => resolve(false))
        })

        if (result) {
          // Update all transactions for this merchant pattern and save mapping
          try {
            await firebaseApi.updateTransactionsForMerchant({
              user_id: auth.currentUser?.uid,
              merchant: tx.merchant,
              category_id: tx.category_id,
              transaction_type: tx.type
            })
            
            $q.notify({
              type: 'positive',
              message: `Updated all transactions from "${tx.merchant}" and learned this pattern`,
              timeout: 3000
            })
          } catch (err) {
            console.error('Error updating transactions for merchant:', err)
            $q.notify({
              type: 'warning',
              message: 'Updated this transaction, but failed to update others: ' + err.message
            })
          }
        }
      }

      updating.value = true
      try {
        // Remove AI indicators when user manually changes category
        const updateData = {
          ...editingTransaction.value,
          amount: parseFloat(editingTransaction.value.amount),
          recurring: editingTransaction.value.recurring || false,
          recurring_frequency: editingTransaction.value.recurring ? (editingTransaction.value.recurring_frequency || null) : null
        }
        
        // Remove AI indicators if category was changed or confirmed
        if (categoryChanged || !wasAICategorized) {
          delete updateData.category_source
          delete updateData.category_suggested
          delete updateData.category_confidence
        }
        
        await firebaseApi.updateTransaction(tx.id, updateData)
        
        $q.notify({
          type: 'positive',
          message: 'Transaction updated successfully'
        })
        
        cancelEdit()
        periodCache.value.clear()
        await loadTransactions()
        await loadAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to update transaction'
        })
      } finally {
        updating.value = false
      }
    }

    const deleteTransaction = async (id) => {
      $q.dialog({
        title: 'Confirm',
        message: 'Are you sure you want to delete this transaction?',
        cancel: true,
        persistent: true
      }).onOk(async () => {
        try {
          await firebaseApi.deleteTransaction(id)
          $q.notify({
            type: 'positive',
            message: 'Transaction deleted'
          })
          periodCache.value.clear()
          await loadTransactions()
          await loadAccounts()
        } catch (err) {
          $q.notify({
            type: 'negative',
            message: 'Failed to delete transaction'
          })
        }
      })
    }

    onMounted(async () => {
      await loadAccounts()
      await loadCategories()
      await loadTransactions()
    })

    // Watch for period changes
    watch(period, () => {
      loadTransactions()
    })

    // CSV import preview — parse + normalize only; NOTHING is written until
    // the user confirms in the dialog. Shows exactly how the file's columns
    // were read (trust in the header normalizer at the moment it matters)
    // plus a sample of normalized rows.
    const importPreview = ref(null)
    const showImportPreview = ref(false)

    const previewMapping = computed(() => {
      const d = (importPreview.value && importPreview.value.detected) || {}
      const out = []
      if (d.date) out.push(['Date', d.date])
      if (d.amount) out.push(['Amount', d.amount])
      else if (d.debit || d.credit) out.push(['Amount', [d.debit, d.credit].filter(Boolean).join(' / ')])
      if (d.merchant) out.push(['Merchant', d.merchant])
      if (d.account) out.push(['Account', d.account])
      if (d.category) out.push(['Category', d.category])
      return out
    })

    const formatPreviewAmount = (a) => {
      const n = parseFloat(a)
      return (n < 0 ? '-$' : '+$') + formatCurrency(Math.abs(n))
    }

    // User-controlled global sign flip for the whole file (the remedy for the
    // normalizer's documented Discover limitation: purchases exported positive
    // with no type column import as income). Visible in the sample rows live;
    // applied to every row only at Confirm. Never auto-applied.
    const flipSigns = ref(false)
    const previewAmt = (r) => {
      const n = parseFloat(r.Amount)
      return flipSigns.value ? -n : n
    }
    // Discover-shaped file: one signed amount column, no type column and no
    // debit/credit split to sign it, yet nearly every row is positive.
    const flipHint = computed(() => {
      const p = importPreview.value
      if (!p) return false
      const d = p.detected || {}
      if (!d.amount || d.type || d.debit || d.credit) return false
      if (p.rows.length < 5) return false
      const pos = p.rows.filter(r => parseFloat(r.Amount) > 0).length
      return pos / p.rows.length >= 0.9
    })

    const importTransactions = (event) => {
      const file = event.target.files[0]
      if (!file) return

      importing.value = true
      console.log('📥 [CSV Import] ========== PARSE ==========')
      console.log('📥 [CSV Import] File:', file.name, 'Size:', (file.size / 1024).toFixed(1), 'KB')

      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            if (results.errors.length) {
              console.warn('📥 [CSV Import] Parse warnings:', results.errors)
            }

            // Normalize real-bank export formats (Chase/BofA/Amex/CapOne/Mint/…)
            // to the canonical shape; dates come out YYYY-MM-DD — the forecast
            // engine compares date strings, so this is correctness, not polish.
            // Throws a friendly error (caught below) when no date/amount column.
            const normalized = normalizeCsvRows(results.data)
            console.log('📥 [CSV Import] Raw rows from CSV:', results.data.length,
              '- normalized:', normalized.rows.length, '- unparsable:', normalized.skipped,
              '- detected columns:', normalized.detected)

            if (normalized.rows.length === 0) {
              $q.notify({ type: 'warning', message: 'No transactions found in file' })
              return
            }

            const dates = normalized.rows.map(row => row.Date).sort()
            importPreview.value = {
              fileName: file.name,
              rows: normalized.rows,
              skipped: normalized.skipped,
              detected: normalized.detected,
              minDate: dates[0],
              maxDate: dates[dates.length - 1],
              sample: normalized.rows.slice(0, 5)
            }
            flipSigns.value = false
            showImportPreview.value = true
          } catch (err) {
            console.error('❌ [CSV Import] Parse failed:', err)
            $q.notify({ type: 'negative', message: 'Import failed: ' + err.message })
          } finally {
            importing.value = false
            if (fileInput.value) fileInput.value.value = ''
          }
        }
      })
    }

    const cancelImport = () => {
      showImportPreview.value = false
      importPreview.value = null
      flipSigns.value = false
      console.log('📥 [CSV Import] Cancelled at preview — nothing written')
    }

    const confirmImport = async () => {
      const preview = importPreview.value
      if (!preview) return
      showImportPreview.value = false
      importing.value = true
      const importStartTime = Date.now()
      console.log('📥 [CSV Import] ========== IMPORT ==========')
      try {
        const rawTransactions = flipSigns.value
          ? preview.rows.map(r => ({ ...r, Amount: String(-parseFloat(r.Amount)) }))
          : preview.rows
        if (flipSigns.value) console.log('📥 [CSV Import] Sign flip ON — all amounts negated')
        const unparsableCount = preview.skipped
        const minDate = preview.minDate
        const maxDate = preview.maxDate

        console.log('🔍 [CSV Import] Date range:', minDate, 'to', maxDate, '- checking for duplicates...')
        const dedupeStartTime = Date.now()
        
        // 2. Fetch existing for dedupe
        const existing = await firebaseApi.getTransactionsByDateRange(minDate, maxDate)
        const dedupeFetchTime = Date.now() - dedupeStartTime
        console.log('🔍 [CSV Import] Duplicate check: built existingSet from', existing.length, 'transactions in', dedupeFetchTime, 'ms')
        
        const existingSet = new Set(existing.map(t => `${t.date}|${parseFloat(t.amount || 0).toFixed(2)}|${t.merchant}`))
        console.log('🔍 [CSV Import] existingSet size:', existingSet.size, '- starting filter/map...')
        
        // 3. Load account and category mappings (fallback to empty if collections don't exist yet)
        let accountMappings = []
        let categoryMappings = []
        try {
          accountMappings = await firebaseApi.getAccountMappings()
          categoryMappings = await firebaseApi.getCategoryMappings()
        } catch (mappingErr) {
          console.warn('[CSV Import] Could not load mappings, using empty:', mappingErr.message)
        }
        const accountMappingMap = new Map(
          accountMappings.filter(m => m.csv_name).map(m => [(m.csv_name || '').toLowerCase(), m.target_account_id])
        )
        const categoryMappingMap = new Map(
          categoryMappings.filter(m => m.csv_name).map(m => [(m.csv_name || '').toLowerCase(), m.target_category_id])
        )
        console.log('🔍 [CSV Import] Account mappings:', accountMappingMap.size, 'Category mappings:', categoryMappingMap.size)

        // Build account and category maps (skip entries without names)
        const accountMap = new Map(
          accounts.value.filter(a => a.name).map(a => [(a.name || '').toLowerCase(), a.id])
        )
        const categoryMap = new Map(
          categories.value.filter(c => c.name).map(c => [(c.name || '').toLowerCase(), c.id])
        )
        console.log('🔍 [CSV Import] Existing accounts:', accountMap.size, 'Existing categories:', categoryMap.size)

        // Track new accounts/categories to create
        const newAccountsToCreate = new Set()
        const newCategoriesToCreate = new Set()
        
        // 4. Filter & Map
        const newTransactions = []
        let skippedCount = 0

        for (const row of rawTransactions) {
          if (!row.Date || !row.Amount) continue
          
          const amount = parseFloat(row.Amount)
          // CSV key based on exact string match used in Set
          const key = `${row.Date}|${amount.toFixed(2)}|${row.Merchant}`
          
          if (existingSet.has(key)) {
            skippedCount++
            continue
          }
          
          // Resolve Account ID
          let accountId = null
          if (row.Account) {
            const csvAcc = row.Account.toLowerCase().trim()
            
            // First check if there's a mapping
            if (accountMappingMap.has(csvAcc)) {
              accountId = accountMappingMap.get(csvAcc)
            } else {
              // Try fuzzy match with existing accounts
              for (const [name, id] of accountMap.entries()) {
                if (csvAcc.includes(name) || name.includes(csvAcc)) {
                  accountId = id
                  break
                }
              }
              
              // If no match, mark for creation
              if (!accountId) {
                newAccountsToCreate.add(row.Account.trim())
              }
            }
          }

          // Resolve Category ID
          let categoryId = null
          if (row.Category) {
            const csvCat = row.Category.toLowerCase().trim()
            
            // First check if there's a mapping
            if (categoryMappingMap.has(csvCat)) {
              categoryId = categoryMappingMap.get(csvCat)
            } else {
              // Try exact match with existing categories
              if (categoryMap.has(csvCat)) {
                categoryId = categoryMap.get(csvCat)
              } else {
                // If no match, mark for creation
                newCategoriesToCreate.add(row.Category.trim())
              }
            }
          }

          newTransactions.push({
            date: row.Date,
            merchant: row.Merchant || 'Unknown',
            description: row['Original Statement'] || row.Original_Statement || row.Notes || '',
            amount: Math.abs(amount), 
            type: amount < 0 ? 'expense' : 'income', 
            category_id: categoryId,
            category_name: row.Category || null,
            account_id: accountId,
            csv_account_name: row.Account || null,
            status: 'pending' 
          })
        }
        
        // 5. Create new accounts and categories
        console.log('🆕 [CSV Import] New accounts to create:', newAccountsToCreate.size, 'New categories to create:', newCategoriesToCreate.size)
        
        const newAccountIds = new Map()
        for (const accountName of newAccountsToCreate) {
          if (!accountName || typeof accountName !== 'string') continue
          try {
            const newAccount = await firebaseApi.createAccount({
              name: accountName.trim(),
              balance_current: 0,
              needs_mapping: true,
              csv_imported: true
            })
            newAccountIds.set(accountName.toLowerCase().trim(), newAccount.id)
            console.log('✅ [CSV Import] Created new account:', accountName, newAccount.id)
          } catch (err) {
            console.error('❌ [CSV Import] Failed to create account:', accountName, err)
          }
        }
        
        const newCategoryIds = new Map()
        for (const categoryName of newCategoriesToCreate) {
          if (!categoryName || typeof categoryName !== 'string') continue
          try {
            const newCategory = await firebaseApi.createCategory({
              name: categoryName.trim(),
              needs_mapping: true,
              csv_imported: true
            })
            newCategoryIds.set(categoryName.toLowerCase().trim(), newCategory.id)
            console.log('✅ [CSV Import] Created new category:', categoryName, newCategory.id)
          } catch (err) {
            console.error('❌ [CSV Import] Failed to create category:', categoryName, err)
          }
        }
        
        // 6. Update transactions with new IDs
        for (const txn of newTransactions) {
          if (!txn.account_id && txn.csv_account_name && typeof txn.csv_account_name === 'string') {
            const newId = newAccountIds.get(txn.csv_account_name.toLowerCase().trim())
            if (newId) txn.account_id = newId
          }
          if (!txn.category_id && txn.category_name && typeof txn.category_name === 'string') {
            const newId = newCategoryIds.get(txn.category_name.toLowerCase().trim())
            if (newId) txn.category_id = newId
          }
          // Clean up temporary fields
          delete txn.csv_account_name
          delete txn.category_name
        }
        
        const filterTime = Date.now() - dedupeStartTime
        console.log('✅ [CSV Import] Filter done:', newTransactions.length, 'new,', skippedCount, 'duplicates skipped in', filterTime, 'ms total')
        console.log('✅ [CSV Import] Created', newAccountIds.size, 'new accounts,', newCategoryIds.size, 'new categories')
        
        if (newTransactions.length === 0) {
          $q.notify({ type: 'info', message: `All ${skippedCount} transactions were duplicates.` })
          return
        }
        
        // 7. Batch Upload
        console.log('📤 [CSV Import] Starting batch upload of', newTransactions.length, 'transactions...')
        const uploadStartTime = Date.now()

        await firebaseApi.batchCreateTransactions(newTransactions)
        
        const uploadTime = Date.now() - uploadStartTime
        const totalTime = Date.now() - importStartTime
        console.log('✅ [CSV Import] Upload complete in', uploadTime, 'ms. Total import:', totalTime, 'ms')
        console.log('📥 [CSV Import] ========== DONE ==========')
        
        $q.notify({ 
          type: 'positive', 
          message: `Imported ${newTransactions.length} transactions. Created ${newAccountIds.size} accounts, ${newCategoryIds.size} categories. Skipped ${skippedCount} duplicates.` + (unparsableCount > 0 ? ` ${unparsableCount} rows had unreadable dates/amounts and were skipped.` : ''),
          timeout: 5000
        })
        
        // Switch to "All" period so user sees imported transactions (default Monthly only shows current month)
        period.value = 'all'
        
        // Reload data to show new accounts/categories and transactions
        await Promise.all([
          loadTransactions(),
          loadCategories(),
          firebaseApi.getAccounts().then(accs => accounts.value = accs)
        ])

        // Real rows just landed — if sample mode is still on, offer to clear it
        if (await maybePromptSampleCleanup($q, { justArrived: true })) {
          periodCache.value.clear()
          await loadTransactions()
          await loadAccounts()
        }
      } catch (err) {
        console.error('❌ [CSV Import] Import failed:', err)
        $q.notify({ type: 'negative', message: 'Import failed: ' + err.message })
      } finally {
        importing.value = false
        importPreview.value = null
      }
    }

    return {
      period,
      periodOffset,
      loadedRangeStart,
      loadedRangeEnd,
      loadingMore,
      transactions,
      accounts,
      categories,
      accountOptions,
      categoryOptions,
      columns,
      filter,
      loading,
      adding,
      updating,
      showAddRow,
      editingId,
      newTransaction,
      editingTransaction,
      displayRows,
      formatCurrency,
      formatDate,
      getCategoryName,
      getCategoryOptionsForType,
      getCategoryIcon,
      getFullDateTime,
      categoryUpdating,
      showUncategorized,
      onCategoryChange,
      loadTransactions,
      loadCategories,
      cancelAdd,
      onAddTransaction,
      startEdit,
      cancelEdit,
      onUpdateTransaction,
      deleteTransaction,
      getPeriodLabel,
      periodHeaderLabel,
      getEmptyMessage,
      getLoadPreviousLabel,
      isCurrentPeriod,
      goToPrevPeriod,
      goToNextPeriod,
      loadPreviousPeriod,
      // Import
      fileInput,
      importing,
      importTransactions,
      importPreview,
      showImportPreview,
      previewMapping,
      formatPreviewAmount,
      flipSigns,
      flipHint,
      previewAmt,
      cancelImport,
      confirmImport
    }
  }
})
</script>

<style scoped>
.transactions-table {
  font-size: 14px;
}

/* Add transaction row styling */
.add-transaction-row {
  background-color: #f9f9f9;
}

.add-transaction-row :deep(.q-field) {
  margin-bottom: 0;
}

.add-transaction-row :deep(.q-field__control) {
  min-height: 32px;
}

.add-transaction-row :deep(.q-input),
.add-transaction-row :deep(.q-select) {
  font-size: 13px;
}

/* Prominent headers */
.transactions-table :deep(thead th) {
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 14px 8px;
  border-bottom: 2px solid #3BA99F;
  background-color: #f5f5f5 !important;
  position: sticky;
  top: 0;
  z-index: 1;
}

/* Fixed column widths with ellipsis */
.transactions-table :deep(.description-cell) {
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transactions-table :deep(.description-cell .text-ellipsis) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.transactions-table :deep(.merchant-cell) {
  max-width: 250px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transactions-table :deep(.merchant-cell .text-ellipsis) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.transactions-table :deep(.account-cell),
.transactions-table :deep(.category-cell) {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Responsive column hiding */
@media (max-width: 1024px) {
  .transactions-table :deep(.category-cell) {
    display: none;
  }
}

@media (max-width: 768px) {
  .transactions-table :deep(.account-cell) {
    display: none;
  }
  
  .transactions-table :deep(.description-cell) {
    max-width: 150px;
  }
}

@media (max-width: 600px) {
  .transactions-table :deep(.type-cell) {
    display: none;
  }
}

/* Table cell padding */
.transactions-table :deep(td) {
  padding: 10px 8px;
}

/* Hover effects */
.transactions-table :deep(tbody tr:hover) {
  background-color: #f9f9f9;
}
</style>

