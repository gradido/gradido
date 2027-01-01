// AI-GENERATED — not an architecture reference

/** What makes a row's action a button to the keys as well: Enter and Space click it. */
export function clickable(onclick: () => void) {
  return {
    role: 'button',
    tabindex: 0,
    onclick,
    onkeydown: (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onclick()
      }
    },
  }
}
