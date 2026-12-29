// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chatImageViewState, closeChatImageView } from '@/composables/useChatImages'
import { supportTicketImage } from '@/graphql/supportTickets.graphql'
import { MessagePicture } from './MessagePicture'

const IMAGE = { imageUuid: 'picture-1', width: 640, height: 480 }

// The bubble's picture has the chat for its spec; here it matters what it is asked with.
vi.mock('@/components/Chat/ChatBubbleImage', () => ({
  ChatBubbleImage: {
    name: 'ChatBubbleImage',
    props: ['image', 'query'],
    emits: ['open'],
    template: '<button @click="$emit(\'open\', $event.currentTarget)" />',
  },
}))

describe('MessagePicture', () => {
  afterEach(closeChatImageView)

  it('is asked for with the query of its thread, and opens large on the page', async () => {
    const wrapper = mount(MessagePicture, {
      props: {
        image: IMAGE,
        query: supportTicketImage,
        who: 'Du',
        name: 'bibi',
        at: '2026-12-29T08:00:00.000Z',
        caption: 'Hier',
      },
    })
    expect(wrapper.findComponent({ name: 'ChatBubbleImage' }).props()).toEqual({
      image: IMAGE,
      query: supportTicketImage,
    })
    await wrapper.find('button').trigger('click')
    expect(chatImageViewState.value).toEqual({
      ...IMAGE,
      who: 'Du',
      name: 'bibi',
      at: '2026-12-29T08:00:00.000Z',
      caption: 'Hier',
      opener: wrapper.find('button').element,
      query: supportTicketImage,
      place: 'page',
    })
  })
})
