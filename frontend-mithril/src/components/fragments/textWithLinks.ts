// AI-GENERATED — not an architecture reference
import { memoParts } from '@frontend/utils/memoParts'
import m from 'mithril'

/** A text with its web and mail addresses as links: a click on one opens it, not the row around. */
export function textWithLinks(text: string) {
  return m(
    'span',
    memoParts(text).map((part) =>
      part.type === 'url'
        ? m(
            'a',
            {
              href: part.value,
              target: '_blank',
              rel: 'noopener noreferrer',
              onclick: (event: MouseEvent) => event.stopPropagation(),
            },
            part.value,
          )
        : part.type === 'email'
          ? m(
              'a',
              {
                href: `mailto:${part.value}`,
                onclick: (event: MouseEvent) => event.stopPropagation(),
              },
              part.value,
            )
          : part.value,
    ),
  )
}
