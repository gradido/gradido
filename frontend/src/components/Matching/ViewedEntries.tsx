// AI-GENERATED — not an architecture reference
import { BModal } from 'bootstrap-vue-next'
import { defineComponent, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { displayType, LABEL_COLORS } from '@/components/Matching/displayCore'
import type { MemberEntry } from '@/composables/useMemberMatching'
import classes from './ViewedEntries.module.scss'

/**
 * What a member entered, sentence by sentence, and under each the words the server made of it --
 * for whoever looks at their matching (MatchingMap, `viewed`). Paused entries as well: they are
 * found by nobody, and that is often the answer.
 *
 * ⚠️ Not quite the words the search reads: the GMS leaves out muted ones and takes a second name
 * for the first. What two entries were found under stands at the match (MatchProfile).
 *
 * The words of what or whom an entry is about stand first and in bold.
 */
export const ViewedEntries = defineComponent({
  name: 'ViewedEntries',
  props: {
    modelValue: { type: Boolean, required: true },
    name: { type: String, required: true },
    entries: { type: Array as PropType<MemberEntry[]>, required: true },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const { t } = useI18n()

    const badge = (words: string) => <span class={['me-1', classes.badge]}>{words}</span>

    const entryOf = (entry: MemberEntry) => {
      const type = displayType(entry.matchingType) as keyof typeof LABEL_COLORS
      return (
        <li key={entry.uuid} class={['viewed-entry', classes.entry]} data-test='viewed-entry'>
          <div class={classes.sentence}>
            <span
              class={classes.dot}
              style={{ backgroundColor: LABEL_COLORS[type] }}
              aria-hidden='true'
            />
            <span>
              {`${t(`matching.type.${type}.prefix`)} `}
              <strong>{entry.summary}</strong>
            </span>
          </div>
          <div class={classes.rest}>
            {entry.details ? <div class={classes.details}>{entry.details}</div> : null}
            <div>
              {entry.active ? null : badge(t('matching.entries.pausedBadge'))}
              {entry.remote ? badge(t('matching.entries.remote')) : null}
              {entry.exactSentence ? badge(t('matching.entries.exactSentence')) : null}
            </div>
            <div class={classes.words} data-test='viewed-entry-words'>
              {entry.coreWords.length || entry.otherWords.length ? (
                <span lang='de'>
                  <strong>{entry.coreWords.join(' · ')}</strong>
                  {entry.coreWords.length && entry.otherWords.length ? ' · ' : ''}
                  {entry.otherWords.join(' · ')}
                </span>
              ) : (
                <em>{t('matching.member.noWords')}</em>
              )}
            </div>
          </div>
        </li>
      )
    }

    return () => (
      <BModal
        modelValue={props.modelValue}
        title={t('matching.member.entries', { name: props.name })}
        size='lg'
        scrollable
        centered
        noFooter
        onUpdate:modelValue={(open: boolean) => emit('update:modelValue', open)}
      >
        {props.entries.length ? (
          <>
            <p class='small text-muted'>{t('matching.member.wordsHint')}</p>
            <ul class={['list-unstyled', 'mb-0']}>{props.entries.map(entryOf)}</ul>
          </>
        ) : (
          <p class='mb-0'>{t('matching.entries.emptyTitle')}</p>
        )}
      </BModal>
    )
  },
})
