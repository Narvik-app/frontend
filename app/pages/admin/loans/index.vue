<script setup lang="ts">
import LoanItemQuery from '~/composables/api/query/clubDependent/plugin/loan/LoanItemQuery'
import LoanQuery from '~/composables/api/query/clubDependent/plugin/loan/LoanQuery'
import FileQuery from '~/composables/api/query/FileQuery'
import type {LoanItem} from '~/types/api/item/clubDependent/plugin/loan/loanItem'
import {convertUuidToUrlUuid} from '~/utils/resource'
import {useSelfUserStore} from '~/stores/useSelfUser'
import {Permission} from '~/types/api/permissions'
import {print} from '~/utils/browser'
import LoanModalRecord from '~/components/Loan/LoanModalRecord.vue'
import {formatDateTimeInput} from '~/utils/date'
import {loadImageBase64} from '~/utils/file'
import {effectiveLoanItemStatus, groupLoanItemsByCategory} from '~/utils/loan'

definePageMeta({layout: 'loan'})
useHead({title: ''})

const toast = useToast()
const overlay = useOverlay()
const selfStore = useSelfUserStore()
const canLoan = computed(() => selfStore.can(Permission.LoanEdit))

const itemQuery = new LoanItemQuery()
const loanQuery = new LoanQuery()
const fileQuery = new FileQuery()
const returningItemUuid = ref<string | undefined>()

const allItems = ref<LoanItem[]>([])
const isLoading = ref(true)
const searchQuery = ref('')

// Image cache: uuid -> base64
const imageCache = ref<Record<string, string>>({})

const today = new Date().toLocaleDateString('fr-FR', {day: '2-digit', month: '2-digit', year: 'numeric'})

async function loadAll() {
  isLoading.value = true
  const urlParams = new URLSearchParams({status: 'available'})
  allItems.value = await itemQuery.getAllWithoutPagination(urlParams) ?? []
  isLoading.value = false
  // Pre-load images
  loadImages(allItems.value)
}

async function loadImages(items: LoanItem[]) {
  for (const item of items) {
    if (!item.uuid || imageCache.value[item.uuid]) continue
    const base64 = await loadImageBase64(fileQuery, item.image)
    if (base64) imageCache.value[item.uuid] = base64
  }
}

async function openLoanModal(item: LoanItem) {
  if (item.isCurrentlyLoaned) {
    toast.add({color: 'warning', title: 'Article déjà en prêt', description: 'Enregistrez le retour avant de créer un nouveau prêt.'})
    return
  }
  const instance = overlay.create(LoanModalRecord).open({loanItem: item})
  if (await instance.result) {
    const {retrieved} = await itemQuery.get(item.uuid!)
    if (retrieved) onItemUpdated(retrieved)
  }
}

async function returnItemLoan(item: LoanItem) {
  if (!item.uuid) return
  returningItemUuid.value = item.uuid
  const p = new URLSearchParams({'loanItem.uuid': item.uuid, 'exists[endDate]': 'false'})
  const {items: openLoans, error: fetchError} = await loanQuery.getAll(p)
  if (fetchError || !openLoans[0]) {
    toast.add({color: 'error', title: 'Impossible de trouver le prêt en cours', description: fetchError?.message})
    returningItemUuid.value = undefined
    return
  }
  const {error} = await loanQuery.patch(openLoans[0], {endDate: formatDateTimeInput(new Date())})
  returningItemUuid.value = undefined
  if (error) {
    toast.add({color: 'error', title: 'Erreur lors du retour', description: error.message})
    return
  }
  toast.add({color: 'success', title: 'Retour enregistré'})
  const {retrieved} = await itemQuery.get(item.uuid)
  if (retrieved) onItemUpdated(retrieved)
}

function onItemUpdated(item: LoanItem) {
  const idx = allItems.value.findIndex(i => i.uuid === item.uuid)
  if (idx !== -1) allItems.value.splice(idx, 1, item)
  else allItems.value.push(item)
  if (item.uuid) {
    loadImageBase64(fileQuery, item.image).then(base64 => {
      if (base64 && item.uuid) imageCache.value[item.uuid] = base64
    })
  }
}

loadAll()

const searchLower = computed(() => searchQuery.value.toLowerCase().trim())

function matchesSearch(item: LoanItem): boolean {
  if (!searchLower.value) return true
  return (
    item.name?.toLowerCase().includes(searchLower.value) ||
    item.description?.toLowerCase().includes(searchLower.value) ||
    false
  )
}

const filteredItems = computed(() =>
  allItems.value.filter(matchesSearch)
)

const grouped = computed(() => groupLoanItemsByCategory(filteredItems.value))

</script>

<template>
  <div>
    <!-- Top bar — hidden on print -->
    <div class="flex items-center gap-2 mb-4 flex-wrap print:hidden">
      <UInput
        v-model="searchQuery"
        placeholder="Rechercher…"
        class="w-64"
      >
        <template v-if="searchQuery" #trailing>
          <UIcon class="cursor-pointer" name="i-heroicons-x-mark" @click="searchQuery = ''" />
        </template>
      </UInput>

      <div class="flex-1" />

      <UButton icon="i-heroicons-printer" variant="ghost" color="neutral" @click="print()">
        Imprimer
      </UButton>
    </div>

    <!-- Print-only date header -->
    <div class="hidden print:block mb-4">
      <h1 class="text-xl font-bold print:text-black">Articles en prêt</h1>
      <p class="text-xs print:text-black">Imprimé le {{ today }}</p>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="flex justify-center py-12 print:hidden">
      <UIcon name="i-heroicons-arrow-path" class="animate-spin text-2xl text-muted" />
    </div>

    <template v-else>
      <div v-if="grouped.size === 0" class="text-center py-8 text-muted italic text-sm print:hidden">
        Aucun article.
      </div>

      <!-- Items grouped by category -->
      <div v-for="[catName, items] in grouped" :key="catName" class="mb-6 print:break-inside-avoid">
        <h2 class="text-base font-semibold mb-2 border-b pb-1 print:text-black print:border-black">
          {{ catName }}
        </h2>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 print:grid-cols-2 print:gap-1">
          <NuxtLink
            v-for="item in items"
            :key="item.uuid"
            :to="selfStore.can(Permission.LoanItemsAccess) ? '/admin/loans/items/' + convertUuidToUrlUuid(item.uuid) : undefined"
            class="block h-full"
          >
            <UCard
              class="h-full flex flex-col print:border print:border-black print:rounded-none print:break-inside-avoid hover:bg-muted/50 transition-colors"
              :ui="{body: 'flex flex-col gap-2 flex-1'}"
            >
              <!-- Image — full width, capped height -->
              <img
                v-if="item.uuid && imageCache[item.uuid]"
                :src="imageCache[item.uuid]"
                :alt="item.name"
                class="w-full h-44 object-contain rounded-md"
              >

              <!-- Name / description / price -->
              <div class="flex-1">
                <p class="font-medium truncate print:text-black">{{ item.name }}</p>
                <p v-if="item.description" class="text-xs text-muted truncate print:text-black print:text-xs">
                  {{ item.description }}
                </p>
                <p v-if="item.loanPrice" class="text-xs text-muted print:text-black">
                  {{ item.loanPrice }} €/prêt
                </p>
              </div>

              <!-- Loan/return action (left) + status (right) -->
              <div class="flex items-center justify-between gap-2 print:hidden">
                <UButton
                  v-if="canLoan && !item.isCurrentlyLoaned"
                  size="xs"
                  variant="soft"
                  color="primary"
                  icon="i-heroicons-archive-box-arrow-down"
                  label="Prêter"
                  @click.prevent.stop="openLoanModal(item)"
                />
                <UButton
                  v-else-if="canLoan"
                  size="xs"
                  variant="soft"
                  color="success"
                  icon="i-heroicons-arrow-uturn-left"
                  label="Retourner"
                  :loading="returningItemUuid === item.uuid"
                  @click.prevent.stop="returnItemLoan(item)"
                />
                <div v-else />

                <UBadge
                  v-if="effectiveLoanItemStatus(item) === 'loaned'"
                  variant="soft"
                >
                  Prêté
                </UBadge>
              </div>
            </UCard>
          </NuxtLink>
        </div>
      </div>
    </template>
  </div>
</template>
