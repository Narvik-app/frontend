<script setup lang="ts">
import type {PropType, Ref} from "vue";
import type {FormError} from "#ui/types";
import type {Member} from "~/types/api/item/clubDependent/member";
import type {Season} from "~/types/api/item/season";
import MemberQuery from "~/composables/api/query/clubDependent/MemberQuery";
import dayjs from "dayjs";
import {formatDateInput, formatDateTimeInput} from "~/utils/date";

const props = defineProps({
  item: {
    type: Object as PropType<Member>,
    required: false,
    default: undefined,
  },
  seasons: {
    type: Object as PropType<Season[]>,
    required: false,
    default: undefined,
  },
  viewOnly: {
    type: Boolean,
    required: false,
    default: false
  }
})

const item: Ref<Member> = props.item ? ref(props.item) : ref(getDefaultItem())

watch(props, async (_value) => {
  item.value = props.item ?? getDefaultItem()
})

const emit = defineEmits([
  'updated',
])

const isUpdating = ref(false)

const toast = useToast()
const memberQuery = new MemberQuery()

const memberAge = computed(() => {
  if (item.value.birthday) {
    return dayjs().diff(dayjs(item.value.birthday), 'year')
  }
  return 0
})

function getDefaultItem() {
  const item: Member = {
    uuid: undefined,
  }
  return item
}

// Form validation

const validate = (state: Member): FormError[] => {
  const errors = []

  if (!state.firstname) errors.push({ name: 'firstname', message: 'Champ requis' })
  if (!state.lastname) errors.push({ name: 'lastname', message: 'Champ requis' })

  return errors
}

const onError = useFormScrollToFirstError()

// Api Query

async function submitItem() {
  isUpdating.value = true
  const isCreate = !item.value.uuid

  const birthday = item.value.birthday
  const payload: Member = {
    ...item.value,
    // Date only: a picked Date is the local day, an unchanged value is the API string (keep its day as is)
    birthday: birthday instanceof Date ? formatDateInput(birthday) : birthday?.slice(0, 10) ?? null,
    medicalCertificateExpiration: formatDateTimeInput(item.value.medicalCertificateExpiration),
  }

  let errorMessage = null
  if (isCreate) {
    const { created, error } = await memberQuery.post(payload)
    if (created) {
      item.value = created
    }

    if (error) {
      errorMessage = error.message
    }
  } else {
    const { updated, error } = await memberQuery.patch(item.value, payload)
    if (updated) {
      item.value = updated
    }
    if (error) {
      errorMessage = error.message
    }
  }

  isUpdating.value = false

  if (errorMessage) {
    toast.add({
      title: "Une erreur est survenue",
      description: errorMessage,
      color: "error"
    })
    return
  }

  emit('updated', item.value)
}

</script>

<template>
  <UForm class="flex gap-2 flex-col" :state="item" :validate="validate" @submit="submitItem" @error="onError">
    <div class="flex justify-between">
      <UFormField label="Genre" name="gender">
        <USelect v-model="item.gender" class="min-w-32" :items="[{label: 'Homme', value: 'M'}, {label: 'Femme', value: 'F'}]" option-attribute="name" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      </UFormField>

      <UFormField label="Newsletter">
        <USwitch v-model="item.clubNewsletter" :disabled="props.viewOnly" />
      </UFormField>

      <UFormField label="Blacklisté">
        <USwitch v-model="item.blacklisted" :disabled="props.viewOnly" />
      </UFormField>
    </div>

    <div class="flex justify-between">
      <UFormField label="Date de naissance" name="birthday">
        <GenericDatePickerField v-model="item.birthday" mode="date" calendar-class="!w-full">
          <template #hint>
            <div class="p-2 text-xs text-center">
              <p>Vous pouvez cliquer sur l'année</p>
              <p>afin de changer celle-ci</p>
            </div>
          </template>
        </GenericDatePickerField>
      </UFormField>

      <UFormField label="Certificat médical" name="medicalCertificateExpiration">
        <GenericDatePickerField v-model="item.medicalCertificateExpiration" mode="date" calendar-class="!w-full">
          <template #hint>
            <div class="p-2 text-xs text-center">
              <p>Date d'expiration du</p>
              <p>certificat médical</p>
            </div>
          </template>
        </GenericDatePickerField>
      </UFormField>
    </div>
    <UAlert v-if="memberAge < 18" icon="i-heroicons-exclamation-triangle" color="error" variant="subtle" title="Consentement recueil des données (RGPD)">
      <template #description>
        <p v-if="memberAge < 15">-15 ans, le consentement pour le recueil doit être effectué auprès des parents.</p>
        <p v-if="memberAge === 0 || memberAge >= 15">15-18 ans, le consentement pour le recueil doit être effectué auprès de l'enfant.</p>
      </template>
    </UAlert>

    <UFormField label="Licence" name="licence">
      <UInput v-model="item.licence" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>

    <UFormField label="Nom" name="lastname" required>
      <UInput v-model="item.lastname" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>

    <UFormField label="Prénom" name="firstname" required>
      <UInput v-model="item.firstname" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>

    <UFormField label="Email" name="email">
      <UInput v-model="item.email" type="email" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>

    <USeparator class="mt-4" label="Téléphone" />

    <div class="flex justify-between">
      <UFormField label="Fixe" name="phone">
        <UInput v-model="item.phone" type="tel" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      </UFormField>

      <UFormField label="Mobile" name="mobilePhone">
        <UInput v-model="item.mobilePhone" type="tel" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      </UFormField>
    </div>

    <USeparator class="mt-4" label="Adresse" />

    <UFormField label="Pays" name="country">
      <UInput v-model="item.country" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>

    <div class="flex justify-between">
      <UFormField label="Code postal" name="zipCode">
        <UInput v-model="item.zipCode" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      </UFormField>

      <UFormField label="Ville" name="city">
        <UInput v-model="item.city" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      </UFormField>
    </div>

    <UFormField label="Adresse" name="postal">
      <UInput v-model="item.postal1" placeholder="Adresse ligne 1" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      <UInput v-model="item.postal2" class="my-2" placeholder="Adresse ligne 2" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
      <UInput v-model="item.postal3" placeholder="Adresse ligne 3" :class="props.viewOnly ? 'pointer-events-none' : ''" :tabindex="props.viewOnly ? '-1' : '0'" />
    </UFormField>


    <UButton
v-if="!props.viewOnly" type="submit"
      block
      class="mt-2"
      :loading="isUpdating"
    >
      <template v-if="item.uuid">
        Modifier
      </template>
      <template v-else>
        Créer
      </template>
    </UButton>
  </UForm>
</template>

<style scoped lang="css">

</style>
