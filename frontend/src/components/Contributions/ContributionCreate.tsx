// AI-GENERATED — not an architecture reference
import { useMutation, useQuery } from '@vue/apollo-composable'
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ContributionForm,
  type ContributionFormHandle,
  type ContributionFormModel,
} from '@/components/Contributions/ContributionForm'
import { OpenCreationsAmount } from '@/components/Contributions/OpenCreationsAmount'
import { SuccessMessage } from '@/components/SuccessMessage'
import { useMinimalContributionDate } from '@/composables/useMinimalContributionDate'
import { useAppToast } from '@/composables/useToast'
import { GDD_PER_HOUR } from '@/constants'
import { createContribution, openCreationsAmounts } from '@/graphql/contributions.graphql'
import { createContributionMessage } from '@/graphql/mutations.js'
import {
  type ChosenPicture,
  type PictureInput,
  pictureFailure,
  pictureInput,
} from '@/utils/messagePicture'

const emptyForm = (): ContributionFormModel => ({
  contributionDate: undefined,
  memo: '',
  hours: '',
  amount: GDD_PER_HOUR,
})

/** The "contribute" tab: the form, and after a submission the success screen in its place. */
export const ContributionCreate = defineComponent({
  name: 'ContributionCreate',
  setup() {
    const { t } = useI18n()
    const { toastError } = useAppToast()

    const { result: maxForMonths, refetch } = useQuery(
      openCreationsAmounts,
      {},
      { fetchPolicy: 'no-cache' },
    )
    const { mutate: createContributionMutation } = useMutation(createContribution)
    const { mutate: createMessageMutation } = useMutation(createContributionMessage)

    const form = ref(emptyForm())
    const showForm = ref(true)
    const formHandle = ref<ContributionFormHandle | null>(null)

    const maxGddLastMonth = computed(() => parseFloat(maxForMonths.value?.openCreations[1].amount))
    const maxGddThisMonth = computed(() => parseFloat(maxForMonths.value?.openCreations[2].amount))
    const minimalDate = computed(() => useMinimalContributionDate(new Date()))

    // The link to a file and the picture go as the first message of the thread. The contribution is
    // filed by then: a failure here is said as what it is, and the form must not send it a second
    // time.
    const attach = async (contributionId: number, message: string, image: PictureInput | null) => {
      try {
        await createMessageMutation({ contributionId, message, image })
      } catch {
        toastError(t('fileTransfer.notAttached'))
      }
    }

    // The open hours anew. The contribution is filed here as well: where they cannot be read, the
    // thanks stand all the same.
    const reloadOpenCreations = async () => {
      try {
        await refetch()
      } catch (err) {
        toastError((err as Error).message)
      }
    }

    const handleCreateContribution = async (
      { fileLink, ...contribution }: ContributionFormModel,
      picture: ChosenPicture | null,
    ) => {
      try {
        // made small first: a picture that does not become a message files no contribution
        const image = await pictureInput(picture)
        form.value = emptyForm()
        const answer = await createContributionMutation(contribution)
        const link = fileLink?.trim() ?? ''
        if (link || image) {
          await attach(answer?.data.createContribution.id, link, image)
        }
        await reloadOpenCreations()
        showForm.value = false
      } catch (err) {
        toastError(pictureFailure(t, err) ?? (err as Error).message)
        formHandle.value?.reset()
      }
    }

    return () => (
      <div>
        {showForm.value ? (
          <div>
            {maxForMonths.value ? (
              <ContributionForm
                ref={formHandle}
                modelValue={form.value}
                maxGddLastMonth={maxGddLastMonth.value}
                maxGddThisMonth={maxGddThisMonth.value}
                onUpsert-contribution={handleCreateContribution}
              />
            ) : null}
          </div>
        ) : (
          <div>
            <OpenCreationsAmount
              minimalDate={minimalDate.value}
              maxGddLastMonth={maxGddLastMonth.value}
              maxGddThisMonth={maxGddThisMonth.value}
            />
            <div class='mb-3' />
            <SuccessMessage
              message={t('contribution.submitted')}
              onOn-back={() => {
                showForm.value = true
              }}
            />
          </div>
        )}
      </div>
    )
  },
})
