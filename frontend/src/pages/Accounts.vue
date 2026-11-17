<template>
  <q-page padding>
    <div class="col-12">
      <q-card style="border-radius: 12px;">
        <q-card-section>
          <div class="text-h5 q-mb-md" style="color: #3BA99F; font-weight: 600;">Accounts</div>
          
          <q-table
            :rows="displayRows"
            :columns="columns"
            row-key="id"
            flat
            bordered
            :loading="loading"
            :pagination="{ rowsPerPage: 0 }"
            class="accounts-table"
          >
            <template v-slot:top>
              <div class="row full-width items-center q-gutter-sm">
                <q-btn
                  color="primary"
                  icon="add"
                  label="Add Account"
                  @click="showAddRow = true"
                  :disable="showAddRow"
                />
                <q-btn
                  color="secondary"
                  icon="account_balance"
                  label="Connect with Plaid"
                  @click="connectWithPlaid"
                  :loading="plaidLoading"
                />
                <q-btn
                  color="secondary"
                  icon="sync"
                  label="Sync Transactions"
                  outline
                  @click="syncAllTransactions"
                  :loading="syncingTransactions"
                />
                <q-btn
                  color="accent"
                  icon="camera_alt"
                  label="Add Balance Snapshot"
                  @click="createSnapshot"
                  :loading="creatingSnapshot"
                />
                <q-space />
                <q-btn
                  :color="comparingSnapshot ? 'primary' : 'grey'"
                  :outline="!comparingSnapshot"
                  icon="compare_arrows"
                  :label="comparingSnapshot ? 'Exit Comparison' : 'Compare to Snapshot'"
                  @click="toggleComparison"
                />
              </div>
            </template>

            <template v-slot:body="props">
              <!-- Add new row at top -->
              <template v-if="showAddRow && props.rowIndex === 0">
                <q-tr key="add-row">
                  <q-td colspan="7">
                    <div class="row q-col-gutter-sm items-center q-pa-sm">
                      <div class="col-2">
                        <q-input
                          v-model="newAccount.name"
                          label="Name"
                          dense
                          outlined
                          :rules="[val => !!val || 'Required']"
                        />
                      </div>
                      <div class="col-2">
                        <q-select
                          v-model="newAccount.account_type_id"
                          :options="accountTypeOptions"
                          option-label="name"
                          option-value="id"
                          label="Type"
                          dense
                          outlined
                          emit-value
                          map-options
                          @update:model-value="onAccountTypeChange"
                        />
                      </div>
                      <div class="col-1">
                        <q-input
                          v-model="newAccount.balance_current"
                          label="Balance"
                          type="number"
                          step="0.01"
                          dense
                          outlined
                        />
                      </div>
                      <div class="col-1" v-if="isCreditCardType(newAccount.account_type_id)">
                        <q-input
                          v-model="newAccount.credit_limit"
                          label="Limit"
                          type="number"
                          step="0.01"
                          dense
                          outlined
                        />
                      </div>
                      <div class="col-1" v-else>
                        <div></div>
                      </div>
                      <div class="col-1" v-if="isDebtType(newAccount.account_type_id)">
                        <q-input
                          v-model="newAccount.interest_rate"
                          label="Rate %"
                          type="number"
                          step="0.01"
                          dense
                          outlined
                        />
                      </div>
                      <div class="col-1" v-else>
                        <div></div>
                      </div>
                      <div class="col-1" v-if="isCreditCardType(newAccount.account_type_id)">
                        <q-item-label class="text-caption">
                          ${{ formatCurrency((newAccount.credit_limit || 0) + (newAccount.balance_current || 0)) }}
                        </q-item-label>
                      </div>
                      <div class="col-1" v-else>
                        <div></div>
                      </div>
                      <div class="col-2">
                        <q-btn
                          flat
                          dense
                          icon="check"
                          color="positive"
                          @click="onAddAccount"
                          :loading="adding"
                        />
                        <q-btn
                          flat
                          dense
                          icon="close"
                          color="negative"
                          @click="cancelAdd"
                        />
                      </div>
                    </div>
                  </q-td>
                </q-tr>
              </template>

              <!-- Regular account rows -->
              <q-tr :props="props" v-else>
                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingAccount.name"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else>
                  {{ props.row.name }}
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-select
                    v-model="editingAccount.account_type_id"
                    :options="accountTypeOptions"
                    option-label="name"
                    option-value="id"
                    dense
                    outlined
                    emit-value
                    map-options
                    @update:model-value="onEditAccountTypeChange"
                  />
                </q-td>
                <q-td v-else>
                  {{ getAccountTypeName(props.row.account_type_id) || formatType(props.row.type) }}
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-model="editingAccount.balance_current"
                    type="number"
                    step="0.01"
                    dense
                    outlined
                  />
                </q-td>
                <q-td v-else>
                  <div class="column">
                    <div :class="props.row.balance_current >= 0 ? 'text-positive' : 'text-negative'">
                      ${{ formatCurrency(props.row.balance_current) }}
                    </div>
                    <div v-if="comparingSnapshot && getSnapshotBalance(props.row.id)" class="text-caption">
                      <span :class="getBalanceChange(props.row.id) >= 0 ? 'text-positive' : 'text-negative'">
                        {{ getBalanceChange(props.row.id) >= 0 ? '+' : '' }}${{ formatCurrency(Math.abs(getBalanceChange(props.row.id))) }}
                      </span>
                      <span class="text-grey-6"> vs {{ formatSnapshotDate(selectedSnapshotIndex) }}</span>
                    </div>
                  </div>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-if="isCreditCardType(editingAccount.account_type_id)"
                    v-model="editingAccount.credit_limit"
                    type="number"
                    step="0.01"
                    dense
                    outlined
                  />
                  <div v-else></div>
                </q-td>
                <q-td v-else>
                  <span v-if="props.row.credit_limit">${{ formatCurrency(props.row.credit_limit) }}</span>
                  <span v-else>-</span>
                </q-td>

                <q-td v-if="editingId === props.row.id">
                  <q-input
                    v-if="isDebtType(editingAccount.account_type_id)"
                    v-model="editingAccount.interest_rate"
                    type="number"
                    step="0.01"
                    dense
                    outlined
                  />
                  <div v-else></div>
                </q-td>
                <q-td v-else>
                  <span v-if="props.row.interest_rate">{{ props.row.interest_rate }}%</span>
                  <span v-else>-</span>
                </q-td>

                <q-td>
                  <span v-if="isCreditCardType(props.row.account_type_id) && props.row.credit_limit">
                    ${{ formatCurrency((props.row.credit_limit || 0) + props.row.balance_current) }}
                  </span>
                  <span v-else>-</span>
                </q-td>

                <q-td>
                  <div v-if="editingId === props.row.id">
                    <q-btn
                      flat
                      dense
                      icon="check"
                      color="positive"
                      @click="onUpdateAccount"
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
                      @click="deleteAccount(props.row)"
                    />
                  </div>
                </q-td>
              </q-tr>
            </template>
          </q-table>

          <!-- Snapshot Comparison Controls -->
          <div v-if="comparingSnapshot" class="q-mt-md">
            <q-card flat bordered>
              <q-card-section>
                <div class="row items-center justify-between">
                  <div class="col-auto">
                    <div class="text-subtitle2 text-grey-7">Comparing to:</div>
                    <div class="text-h6">
                      {{ selectedSnapshot ? formatSnapshotDate(selectedSnapshotIndex) : 'No snapshot selected' }}
                      <q-badge v-if="selectedSnapshot && selectedSnapshot.is_end_of_month" color="primary" class="q-ml-sm">
                        End of Month
                      </q-badge>
                      <span v-if="selectedSnapshot" class="text-caption text-grey-6 q-ml-sm">
                        ({{ selectedSnapshot.snapshots?.length || 0 }} account{{ (selectedSnapshot.snapshots?.length || 0) !== 1 ? 's' : '' }})
                      </span>
                    </div>
                  </div>
                  <div class="col-auto">
                    <div class="row items-center q-gutter-sm">
                      <q-btn
                        flat
                        round
                        dense
                        icon="chevron_left"
                        @click="previousSnapshot"
                        :disable="selectedSnapshotIndex === null || selectedSnapshotIndex >= snapshots.length - 1"
                      />
                      <div class="text-caption text-grey-7">
                        {{ selectedSnapshotIndex !== null ? `${selectedSnapshotIndex + 1} of ${snapshots.length}` : 'No snapshots' }}
                      </div>
                      <q-btn
                        flat
                        round
                        dense
                        icon="chevron_right"
                        @click="nextSnapshot"
                        :disable="selectedSnapshotIndex === null || selectedSnapshotIndex <= 0"
                      />
                    </div>
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </div>

          <!-- Unmapped Accounts Section -->
          <div v-if="unmappedAccounts.length > 0" class="q-mt-md">
            <q-card flat bordered class="bg-orange-1">
              <q-card-section>
                <div class="text-h6 text-orange-9 q-mb-md">
                  <q-icon name="warning" class="q-mr-sm" />
                  New Accounts from CSV Import ({{ unmappedAccounts.length }})
                </div>
                <div class="text-caption text-grey-7 q-mb-md">
                  These accounts were found in your CSV but don't match existing accounts. 
                  Map them to existing accounts or keep as new accounts.
                </div>
                <q-list bordered separator>
                  <q-item v-for="account in unmappedAccounts" :key="account.id">
                    <q-item-section>
                      <q-item-label>{{ account.name }}</q-item-label>
                      <q-item-label caption>
                        Balance: ${{ formatCurrency(account.balance_current || 0) }}
                      </q-item-label>
                    </q-item-section>
                    <q-item-section side>
                      <div class="row q-gutter-sm">
                        <q-btn
                          outline
                          color="primary"
                          label="Map to Existing"
                          icon="link"
                          size="sm"
                          @click="openMappingDialog(account)"
                        />
                        <q-btn
                          flat
                          color="positive"
                          label="Keep as New"
                          icon="check"
                          size="sm"
                          @click="keepAsNewAccount(account)"
                        />
                      </div>
                    </q-item-section>
                  </q-item>
                </q-list>
              </q-card-section>
            </q-card>
          </div>
        </q-card-section>
      </q-card>
    </div>

    <!-- Account Mapping Dialog -->
    <q-dialog v-model="showMappingDialog" persistent>
      <q-card style="min-width: 500px">
        <q-card-section>
          <div class="text-h6">Map Account</div>
        </q-card-section>

        <q-card-section v-if="selectedUnmappedAccount">
          <div class="q-mb-md">
            <div class="text-subtitle2 text-grey-7">CSV Account Name:</div>
            <div class="text-h6 text-primary">{{ selectedUnmappedAccount.name }}</div>
          </div>
          
          <q-select
            v-model="selectedTargetAccountId"
            :options="regularAccounts"
            option-label="name"
            option-value="id"
            emit-value
            map-options
            label="Map to existing account"
            outlined
            :rules="[val => !!val || 'Please select an account']"
          >
            <template v-slot:option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section>
                  <q-item-label>{{ scope.opt.name }}</q-item-label>
                  <q-item-label caption>
                    {{ getAccountTypeName(scope.opt.account_type_id) }} • 
                    ${{ formatCurrency(scope.opt.balance_current || 0) }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>
          
          <div class="text-caption text-grey-7 q-mt-sm">
            Future transactions from "{{ selectedUnmappedAccount.name }}" will automatically use the mapped account.
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Cancel" color="grey" v-close-popup @click="closeMappingDialog" />
          <q-btn
            unelevated
            label="Save Mapping"
            color="primary"
            :loading="savingMapping"
            :disable="!selectedTargetAccountId"
            @click="saveAccountMapping"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script>
import { defineComponent, ref, onMounted, computed } from 'vue'
import { useQuasar } from 'quasar'
import firebaseApi from '../services/firebase-api'
import { maybePromptSampleCleanup } from '../services/sample-cleanup'
import plaidService from '../services/plaid-service'

export default defineComponent({
  name: 'AccountsPage',
  setup() {
    const $q = useQuasar()
    const accounts = ref([])
    const accountTypes = ref([])
    const loading = ref(false)
    const adding = ref(false)
    const updating = ref(false)
    const showAddRow = ref(false)
    const editingId = ref(null)
    const plaidLoading = ref(false)
    const syncingTransactions = ref(false)
    const creatingSnapshot = ref(false)
    const comparingSnapshot = ref(false)
    const snapshots = ref([])
    const selectedSnapshotIndex = ref(null)
    
    // Account mapping state
    const showMappingDialog = ref(false)
    const selectedUnmappedAccount = ref(null)
    const selectedTargetAccountId = ref(null)
    const savingMapping = ref(false)
    
    const accountTypeOptions = computed(() => {
      return accountTypes.value.map(type => ({
        id: type.id,
        name: type.name,
        code: type.code
      }))
    })
    
    const columns = [
      { name: 'name', label: 'Account Name', field: 'name', align: 'left', sortable: true },
      { name: 'type', label: 'Type', field: 'type', align: 'left', sortable: true },
      { name: 'balance', label: 'Balance', field: 'balance_current', align: 'right', sortable: true },
      { name: 'credit_limit', label: 'Credit Limit', field: 'credit_limit', align: 'right', sortable: true },
      { name: 'interest_rate', label: 'Interest Rate', field: 'interest_rate', align: 'right', sortable: true },
      { name: 'available', label: 'Available', field: 'available', align: 'right', sortable: false },
      { name: 'actions', label: 'Actions', field: 'actions', align: 'center', sortable: false }
    ]
    
    const newAccount = ref({
      name: '',
      balance_current: 0,
      account_type_id: null,
      type: null,
      interest_rate: null,
      credit_limit: null,
      currency: 'USD'
    })

    const editingAccount = ref({
      id: null,
      name: '',
      balance_current: 0,
      account_type_id: null,
      type: null,
      interest_rate: null,
      credit_limit: null,
      currency: 'USD'
    })

    const formatCurrency = (value) => {
      return Number(value || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    }

    const formatType = (type) => {
      if (!type) return 'Unknown'
      return type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
    }

    const getAccountTypeName = (accountTypeId) => {
      if (!accountTypeId) return null
      const type = accountTypes.value.find(t => t.id === accountTypeId)
      return type ? type.name : null
    }

    const getAccountTypeCode = (accountTypeId) => {
      if (!accountTypeId) return null
      const type = accountTypes.value.find(t => t.id === accountTypeId)
      return type ? type.code : null
    }

    const isCreditCardType = (accountTypeId) => {
      const code = getAccountTypeCode(accountTypeId)
      return code === 'credit_card'
    }

    const isDebtType = (accountTypeId) => {
      const code = getAccountTypeCode(accountTypeId)
      return code === 'credit_card' || code === 'loan' || code === 'mortgage'
    }

    const displayRows = computed(() => {
      return accounts.value || []
    })

    const unmappedAccounts = computed(() => {
      return accounts.value.filter(a => a.needs_mapping && a.csv_imported) || []
    })

    const regularAccounts = computed(() => {
      return accounts.value.filter(a => !a.needs_mapping || !a.csv_imported) || []
    })

    const loadAccounts = async () => {
      loading.value = true
      try {
        accounts.value = await firebaseApi.getAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: 'Failed to load accounts'
        })
      } finally {
        loading.value = false
      }
    }

    const loadAccountTypes = async () => {
      try {
        accountTypes.value = await firebaseApi.getAccountTypes()
        // Set default account type for new account (first one or checking)
        if (accountTypes.value.length > 0 && !newAccount.value.account_type_id) {
          const checkingType = accountTypes.value.find(t => t.code === 'checking')
          newAccount.value.account_type_id = checkingType ? checkingType.id : accountTypes.value[0].id
        }
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: 'Failed to load account types'
        })
      }
    }

    const onAccountTypeChange = () => {
      if (!isDebtType(newAccount.value.account_type_id)) {
        newAccount.value.interest_rate = null
      }
      if (!isCreditCardType(newAccount.value.account_type_id)) {
        newAccount.value.credit_limit = null
      }
    }

    const onEditAccountTypeChange = () => {
      if (!isDebtType(editingAccount.value.account_type_id)) {
        editingAccount.value.interest_rate = null
      }
      if (!isCreditCardType(editingAccount.value.account_type_id)) {
        editingAccount.value.credit_limit = null
      }
    }

    const cancelAdd = () => {
      showAddRow.value = false
      const checkingType = accountTypes.value.find(t => t.code === 'checking')
      newAccount.value = {
        name: '',
        balance_current: 0,
        account_type_id: checkingType ? checkingType.id : (accountTypes.value[0]?.id || null),
        type: null,
        interest_rate: null,
        credit_limit: null,
        currency: 'USD'
      }
    }

    const onAddAccount = async () => {
      if (!newAccount.value.name) {
        $q.notify({
          type: 'negative',
          message: 'Account name is required'
        })
        return
      }

      adding.value = true
      try {
        await firebaseApi.createAccount({
          ...newAccount.value,
          balance_current: parseFloat(newAccount.value.balance_current || 0),
          interest_rate: newAccount.value.interest_rate ? parseFloat(newAccount.value.interest_rate) : null,
          credit_limit: newAccount.value.credit_limit ? parseFloat(newAccount.value.credit_limit) : null
        })
        
        $q.notify({
          type: 'positive',
          message: 'Account added successfully'
        })
        
        cancelAdd()
        await loadAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.response?.data?.error || 'Failed to add account'
        })
      } finally {
        adding.value = false
      }
    }

    const startEdit = (account) => {
      editingId.value = account.id
      editingAccount.value = {
        id: account.id,
        name: account.name,
        balance_current: account.balance_current,
        account_type_id: account.account_type_id,
        type: account.type,
        interest_rate: account.interest_rate,
        credit_limit: account.credit_limit,
        currency: account.currency || 'USD'
      }
    }

    const cancelEdit = () => {
      editingId.value = null
      editingAccount.value = {
        id: null,
        name: '',
        balance_current: 0,
        account_type_id: null,
        type: null,
        interest_rate: null,
        credit_limit: null,
        currency: 'USD'
      }
    }

    const onUpdateAccount = async () => {
      updating.value = true
      try {
        const selectedType = accountTypes.value.find(t => t.id === editingAccount.value.account_type_id)
        await firebaseApi.updateAccount(editingAccount.value.id, {
          name: editingAccount.value.name,
          balance_current: parseFloat(editingAccount.value.balance_current),
          account_type_id: editingAccount.value.account_type_id,
          type: selectedType ? selectedType.code : editingAccount.value.type,
          interest_rate: editingAccount.value.interest_rate ? parseFloat(editingAccount.value.interest_rate) : null,
          credit_limit: editingAccount.value.credit_limit ? parseFloat(editingAccount.value.credit_limit) : null,
          currency: editingAccount.value.currency
        })
        
        $q.notify({
          type: 'positive',
          message: 'Account updated successfully'
        })
        
        cancelEdit()
        await loadAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.response?.data?.error || 'Failed to update account'
        })
      } finally {
        updating.value = false
      }
    }

    const deleteAccount = async (account) => {
      const accountId = typeof account === 'object' ? account.id : account
      const accountName = typeof account === 'object' ? account.name : 'this account'
      
      // Get transactions for this account to check count
      try {
        const accountTransactions = await firebaseApi.getTransactions({ account_id: accountId })
        const transactionCount = accountTransactions.length
        
        let message = `Are you sure you want to delete "${accountName}"?`
        if (transactionCount > 0) {
          message += `\n\n⚠️ WARNING: This account has ${transactionCount} transaction${transactionCount > 1 ? 's' : ''}. All transactions associated with this account will also be permanently deleted.`
        } else {
          message += '\n\nThis account has no transactions.'
        }
        
        $q.dialog({
          title: 'Confirm Deletion',
          message: message,
          cancel: true,
          persistent: true,
          ok: {
            label: 'Delete',
            color: 'negative',
            flat: true
          },
          cancel: {
            label: 'Cancel',
            color: 'primary',
            flat: true
          }
        }).onOk(async () => {
          try {
            const result = await firebaseApi.deleteAccount(accountId)
            const transactionsDeleted = result.transactionsDeleted || 0
            
            let notifyMessage = 'Account deleted successfully'
            if (transactionsDeleted > 0) {
              notifyMessage += `. ${transactionsDeleted} transaction${transactionsDeleted > 1 ? 's were' : ' was'} also deleted.`
            }
            
            $q.notify({
              type: 'positive',
              message: notifyMessage,
              timeout: 3000
            })
            await loadAccounts()
          } catch (err) {
            $q.notify({
              type: 'negative',
              message: err.response?.data?.error || 'Failed to delete account'
            })
          }
        })
      } catch (err) {
        // If we can't get transactions, still allow deletion but show warning
        $q.dialog({
          title: 'Confirm Deletion',
          message: `Are you sure you want to delete "${accountName}"?\n\n⚠️ WARNING: Any transactions associated with this account will also be permanently deleted.`,
          cancel: true,
          persistent: true,
          ok: {
            label: 'Delete',
            color: 'negative',
            flat: true
          },
          cancel: {
            label: 'Cancel',
            color: 'primary',
            flat: true
          }
        }).onOk(async () => {
          try {
            const result = await firebaseApi.deleteAccount(accountId)
            $q.notify({
              type: 'positive',
              message: 'Account deleted successfully'
            })
            await loadAccounts()
          } catch (err) {
            $q.notify({
              type: 'negative',
              message: err.response?.data?.error || 'Failed to delete account'
            })
          }
        })
      }
    }

    const createSnapshot = async () => {
      creatingSnapshot.value = true
      try {
        // Create snapshot for all accounts
        const snapshotPromises = accounts.value.map(account => 
          firebaseApi.createBalanceSnapshot(account.id)
        )
        
        await Promise.all(snapshotPromises)
        
        $q.notify({
          type: 'positive',
          message: `Created balance snapshot for ${accounts.value.length} account(s)`,
          timeout: 3000
        })
        
        // Reload snapshots if comparing
        if (comparingSnapshot.value) {
          await loadSnapshots()
        }
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to create balance snapshot'
        })
      } finally {
        creatingSnapshot.value = false
      }
    }

    const loadSnapshots = async () => {
      try {
        const allSnapshots = (await firebaseApi.getBalanceSnapshots()) || []
        
        // Group snapshots by date and get unique dates
        const snapshotsByDate = {}
        allSnapshots.forEach(snapshot => {
          const date = snapshot.date || ''
          if (!snapshotsByDate[date]) {
            snapshotsByDate[date] = []
          }
          snapshotsByDate[date].push(snapshot)
        })
        
        // Create array of unique dates sorted descending
        const uniqueDates = Object.keys(snapshotsByDate).sort((a, b) => b.localeCompare(a))
        
        // Store snapshots grouped by date
        snapshots.value = uniqueDates.map(date => ({
          date,
          snapshots: snapshotsByDate[date],
          is_end_of_month: snapshotsByDate[date][0]?.is_end_of_month || false
        }))
        
        // Set to most recent snapshot date if available
        if (snapshots.value.length > 0 && selectedSnapshotIndex.value === null) {
          selectedSnapshotIndex.value = 0
        }
      } catch (err) {
        console.error('Error loading snapshots:', err)
        const errorMessage = err.message || String(err)
        
        // Check if it's an index error
        if (errorMessage.includes('index') || errorMessage.includes('FAILED_PRECONDITION')) {
          $q.notify({
            type: 'warning',
            message: 'Firestore index is being built',
            caption: 'This may take a few minutes. Please try again in a moment.',
            timeout: 5000,
            position: 'top'
          })
        } else {
          $q.notify({
            type: 'negative',
            message: 'Failed to load balance snapshots',
            caption: errorMessage,
            timeout: 5000,
            position: 'top'
          })
        }
      }
    }

    const toggleComparison = async () => {
      comparingSnapshot.value = !comparingSnapshot.value
      if (comparingSnapshot.value) {
        await loadSnapshots()
      } else {
        selectedSnapshotIndex.value = null
      }
    }

    const previousSnapshot = () => {
      if (selectedSnapshotIndex.value !== null && selectedSnapshotIndex.value < snapshots.value.length - 1) {
        selectedSnapshotIndex.value++
      }
    }

    const nextSnapshot = () => {
      if (selectedSnapshotIndex.value !== null && selectedSnapshotIndex.value > 0) {
        selectedSnapshotIndex.value--
      }
    }

    const selectedSnapshot = computed(() => {
      if (selectedSnapshotIndex.value === null || !snapshots.value[selectedSnapshotIndex.value]) {
        return null
      }
      return snapshots.value[selectedSnapshotIndex.value]
    })

    const getSnapshotBalance = (accountId) => {
      if (!selectedSnapshot.value) return null
      
      // Find snapshot for this account in the selected date's snapshots
      const accountSnapshot = selectedSnapshot.value.snapshots.find(s => 
        s.account_id === accountId
      )
      
      return accountSnapshot ? accountSnapshot.balance : null
    }

    const getBalanceChange = (accountId) => {
      const account = accounts.value.find(a => a.id === accountId)
      if (!account) return 0
      
      const snapshotBalance = getSnapshotBalance(accountId)
      if (snapshotBalance === null) return 0
      
      return account.balance_current - snapshotBalance
    }

    const formatSnapshotDate = (index) => {
      if (index === null || !snapshots.value[index]) return ''
      const snapshotGroup = snapshots.value[index]
      const date = new Date(snapshotGroup.date)
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      })
    }

    const connectWithPlaid = async () => {
      console.log('🟢 [Accounts] connectWithPlaid called')
      plaidLoading.value = true
      try {
        console.log('🟢 [Accounts] Creating Plaid link token...')
        // Create link token
        const linkToken = await firebaseApi.createPlaidLinkToken()
        console.log('✅ [Accounts] Link token received, length:', linkToken?.length)
        
        console.log('🟢 [Accounts] Initializing Plaid Link service...')
        // Initialize Plaid Link
        await plaidService.initialize(
          linkToken,
          async (publicToken, metadata) => {
            console.log('🟢 [Accounts] Plaid Link success callback')
            console.log('  - Public token received:', publicToken ? 'Yes' : 'No')
            console.log('  - Metadata:', metadata)
            try {
              console.log('🟢 [Accounts] Exchanging public token...')
              // Exchange public token for access token
              const result = await firebaseApi.exchangePlaidPublicToken(publicToken)
              console.log('✅ [Accounts] Token exchanged successfully')
              
              console.log('🟢 [Accounts] Syncing accounts from Plaid...')
              // Sync accounts from Plaid
            const syncResult = await firebaseApi.syncPlaidAccounts(result.access_token)
              console.log('✅ [Accounts] Sync complete:', syncResult)
              
              const accountsCount = syncResult.accountsCount || syncResult.accounts?.length || 0
              const transactionsCount = syncResult.transactionsCount || 0
              
              let message = `Successfully connected ${accountsCount} account(s)`
              if (transactionsCount > 0) {
                message += ` and imported ${transactionsCount} transaction(s)`
              }
              message += ` from ${metadata.institution?.name || 'your bank'}`
              
              $q.notify({
                type: 'positive',
                message: message,
                timeout: 5000
              })
              
              // Reload accounts
              await loadAccounts()
            } catch (err) {
              console.error('❌ [Accounts] Error syncing Plaid accounts:', err)
              console.error('  - Error details:', JSON.stringify(err, null, 2))
              $q.notify({
                type: 'negative',
                message: err.message || 'Failed to sync accounts from Plaid'
              })
            }
          },
          (err, metadata) => {
            console.log('🟡 [Accounts] Plaid Link exit callback')
            console.log('  - Error:', err)
            console.log('  - Metadata:', metadata)
            if (err) {
              console.error('❌ [Accounts] Plaid Link error:', err)
              console.error('  - Error message:', err.error_message)
              console.error('  - Error type:', err.error_type)
              console.error('  - Error code:', err.error_code)
              $q.notify({
                type: 'negative',
                message: err.error_message || 'Failed to connect with Plaid'
              })
            }
          }
        )
        
        console.log('🟢 [Accounts] Opening Plaid Link...')
        // Open Plaid Link
        plaidService.open()
      } catch (err) {
        console.error('❌ [Accounts] Error connecting with Plaid:')
        console.error('  - Error:', err)
        console.error('  - Error message:', err.message)
        console.error('  - Error stack:', err.stack)
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to initialize Plaid connection'
        })
      } finally {
        plaidLoading.value = false
        console.log('🟢 [Accounts] connectWithPlaid completed')
      }
    }

    const syncAllTransactions = async () => {
      syncingTransactions.value = true
      try {
        const result = await firebaseApi.syncPlaidTransactions()
        const { added = 0, modified = 0, removed = 0 } = result
        const parts = []
        if (added > 0) parts.push(`${added} added`)
        if (modified > 0) parts.push(`${modified} updated`)
        if (removed > 0) parts.push(`${removed} removed`)
        const summary = parts.length > 0 ? parts.join(', ') : 'already up to date'
        $q.notify({ type: 'positive', message: `Transactions synced — ${summary}`, timeout: 4000 })
        if (added > 0 || removed > 0) await loadAccounts()
        // Real bank rows just synced in — if sample mode is still on, offer to clear it
        if (added > 0 && await maybePromptSampleCleanup($q, { justArrived: true })) {
          await loadAccounts()
        }
      } catch (err) {
        $q.notify({ type: 'negative', message: err.message || 'Failed to sync transactions' })
      } finally {
        syncingTransactions.value = false
      }
    }

    const openMappingDialog = (account) => {
      selectedUnmappedAccount.value = account
      selectedTargetAccountId.value = null
      showMappingDialog.value = true
    }

    const closeMappingDialog = () => {
      showMappingDialog.value = false
      selectedUnmappedAccount.value = null
      selectedTargetAccountId.value = null
    }

    const saveAccountMapping = async () => {
      if (!selectedUnmappedAccount.value || !selectedTargetAccountId.value) return

      savingMapping.value = true
      try {
        // Create the mapping
        await firebaseApi.createAccountMapping(
          selectedUnmappedAccount.value.name,
          selectedTargetAccountId.value
        )

        // Update the account to remove needs_mapping flag
        await firebaseApi.updateAccount(selectedUnmappedAccount.value.id, {
          needs_mapping: false,
          mapped_to: selectedTargetAccountId.value
        })

        // Optionally delete the unmapped account or keep it for reference
        // For now, let's just mark it as mapped
        
        $q.notify({
          type: 'positive',
          message: `Account "${selectedUnmappedAccount.value.name}" mapped successfully`,
          timeout: 3000
        })

        closeMappingDialog()
        await loadAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to save mapping'
        })
      } finally {
        savingMapping.value = false
      }
    }

    const keepAsNewAccount = async (account) => {
      try {
        await firebaseApi.updateAccount(account.id, {
          needs_mapping: false,
          csv_imported: false
        })

        $q.notify({
          type: 'positive',
          message: `"${account.name}" kept as new account`,
          timeout: 2000
        })

        await loadAccounts()
      } catch (err) {
        $q.notify({
          type: 'negative',
          message: err.message || 'Failed to update account'
        })
      }
    }

    onMounted(async () => {
      await loadAccountTypes()
      await loadAccounts()
    })

    return {
      accounts,
      accountTypes,
      accountTypeOptions,
      columns,
      loading,
      adding,
      updating,
      showAddRow,
      editingId,
      newAccount,
      editingAccount,
      formatCurrency,
      formatType,
      getAccountTypeName,
      isCreditCardType,
      isDebtType,
      displayRows,
      loadAccounts,
      loadAccountTypes,
      onAccountTypeChange,
      onEditAccountTypeChange,
      cancelAdd,
      onAddAccount,
      startEdit,
      cancelEdit,
      onUpdateAccount,
      deleteAccount,
      connectWithPlaid,
      plaidLoading,
      syncAllTransactions,
      syncingTransactions,
      createSnapshot,
      creatingSnapshot,
      comparingSnapshot,
      toggleComparison,
      previousSnapshot,
      nextSnapshot,
      selectedSnapshot,
      selectedSnapshotIndex,
      getSnapshotBalance,
      getBalanceChange,
      formatSnapshotDate,
      unmappedAccounts,
      regularAccounts,
      showMappingDialog,
      selectedUnmappedAccount,
      selectedTargetAccountId,
      savingMapping,
      openMappingDialog,
      closeMappingDialog,
      saveAccountMapping,
      keepAsNewAccount
    }
  }
})
</script>

<style scoped>
.accounts-table {
  font-size: 14px;
}
</style>
