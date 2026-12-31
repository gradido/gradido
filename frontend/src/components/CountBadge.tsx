// AI-GENERATED — not an architecture reference
import { defineComponent } from 'vue'
import './CountBadge.scss'

/**
 * The gold mark with a number, on the corner of the symbol it stands in: at the entries of the menu
 * and at the tabs of "Kontakte & Chat". Nothing where the number is 0.
 *
 * Up to 99, then "99+": there is little room, and past that the exact figure tells nobody anything.
 * It is for the eye; whoever draws it says the number in a sentence after the word, for the ear.
 */
export const CountBadge = defineComponent({
  name: 'CountBadge',
  props: {
    count: { type: Number, required: true },
  },
  setup(props) {
    return () =>
      props.count > 0 ? (
        <span class='chat-unread-badge' aria-hidden='true'>
          {props.count > 99 ? '99+' : props.count}
        </span>
      ) : null
  },
})
