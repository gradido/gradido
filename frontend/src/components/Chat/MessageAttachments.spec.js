// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAT_IMAGE_UNEDITED } from '@/utils/chatImageEdit'
import { isComputer } from '@/utils/isComputer'
import { MessageAttachments } from './MessageAttachments'

const mockOpenChatImage = vi.hoisted(() => vi.fn())

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key, n: String }) }))
vi.mock('@/utils/isComputer', () => ({ isComputer: vi.fn(() => true) }))
// jsdom decodes and paints nothing: the opening of a picture has its own spec (chatImage.spec.js)
vi.mock('@/utils/chatImage', async (original) => ({
  ...(await original()),
  openChatImage: mockOpenChatImage,
}))
vi.mock('./ChatImageEditor', () => ({
  ChatImageEditor: {
    name: 'ChatImageEditor',
    props: ['modelValue', 'source', 'edit'],
    emits: ['update:modelValue', 'done'],
    template: '<div />',
  },
}))

const SOURCE = { image: {}, width: 1600, height: 1200 }
const PICTURE = { source: SOURCE, edit: CHAT_IMAGE_UNEDITED }
const photo = () => new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })

const mountIn = (props = {}) =>
  mount(
    {
      components: { MessageAttachments },
      props: ['more'],
      template:
        '<form><textarea /><MessageAttachments v-bind="more" /></form><input class="other">',
    },
    { props: { more: props }, attachTo: document.body, global: { stubs: { BModal: true } } },
  )
const attachments = (wrapper) => wrapper.findComponent(MessageAttachments)

const choose = async (wrapper, file, field = 'attach-picture') => {
  const input = wrapper.find(`[data-test="${field}"]`)
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

const paste = async (element, file, text = '') => {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  event.clipboardData = { files: [file], items: [], getData: () => text }
  element.dispatchEvent(event)
  await flushPromises()
  return event
}

describe('MessageAttachments', () => {
  let wrapper
  beforeEach(() => {
    wrapper?.unmount()
    vi.clearAllMocks()
    isComputer.mockReturnValue(true)
    mockOpenChatImage.mockResolvedValue(SOURCE)
  })

  it('hands on a picture chosen, whole and unedited, and says while it is opened', async () => {
    wrapper = mountIn()
    await choose(wrapper, photo())
    expect(attachments(wrapper).emitted('update:picture')).toEqual([[PICTURE]])
    expect(attachments(wrapper).emitted('update:opening')).toEqual([[true], [false]])
  })

  it('offers the camera where there is one, not on a computer', async () => {
    wrapper = mountIn()
    expect(wrapper.find('[data-test="attach-camera"]').exists()).toBe(false)
    wrapper.unmount()
    isComputer.mockReturnValue(false)
    wrapper = mountIn()
    expect(wrapper.find('[data-test="attach-camera"]').attributes('capture')).toBe('environment')
    await choose(wrapper, photo(), 'attach-camera')
    expect(attachments(wrapper).emitted('update:picture')).toEqual([[PICTURE]])
  })

  it('keeps the newest of two pictures, however long the first one takes', async () => {
    let first
    mockOpenChatImage.mockReturnValueOnce(
      new Promise((resolve) => {
        first = resolve
      }),
    )
    wrapper = mountIn()
    await choose(wrapper, photo())
    await choose(wrapper, photo())
    first({ image: {}, width: 1, height: 1 })
    await flushPromises()
    expect(attachments(wrapper).emitted('update:picture')).toEqual([[PICTURE]])
  })

  it('is emptied by its form: nothing chosen, none on its way, nothing said of the last one', async () => {
    mockOpenChatImage.mockRejectedValueOnce({ problem: 'HEIC' })
    wrapper = mountIn()
    await choose(wrapper, photo())
    let opened
    mockOpenChatImage.mockReturnValueOnce(
      new Promise((resolve) => {
        opened = resolve
      }),
    )
    await choose(wrapper, photo())
    attachments(wrapper).vm.$.exposed.clear()
    opened(SOURCE)
    await flushPromises()
    expect(attachments(wrapper).emitted('update:picture')).toEqual([[null]])
    expect(attachments(wrapper).emitted('update:opening').at(-1)).toEqual([false])
    expect(wrapper.find('[data-test="attach-picture-problem"]').exists()).toBe(false)
  })

  it('leaves no form waiting for a picture that was opening as it was taken off the page', async () => {
    wrapper = mountIn()
    let open
    mockOpenChatImage.mockReturnValueOnce(new Promise((resolve) => (open = resolve)))
    await choose(wrapper, photo())
    const taken = attachments(wrapper)
    wrapper.unmount()
    expect(taken.emitted('update:opening')).toEqual([[true], [false]])
    open(SOURCE)
    await flushPromises()
    expect(taken.emitted('update:picture')).toBeUndefined()
  })

  it('says why a picture cannot be opened, until the next one', async () => {
    mockOpenChatImage.mockRejectedValueOnce({ problem: 'HEIC' })
    wrapper = mountIn()
    await choose(wrapper, photo())
    const problem = () => wrapper.find('[data-test="attach-picture-problem"]')
    expect(problem().text()).toBe('chatThread.imageHeic')
    expect(attachments(wrapper).emitted('update:picture')).toBeUndefined()
    await choose(wrapper, photo())
    expect(problem().exists()).toBe(false)
  })

  it('takes a picture pasted in its form, and no other paste', async () => {
    wrapper = mountIn()
    const field = wrapper.find('textarea').element
    expect((await paste(wrapper.find('.other').element, photo())).defaultPrevented).toBe(false)
    expect((await paste(field, photo(), 'words win')).defaultPrevented).toBe(false)
    expect(mockOpenChatImage).not.toHaveBeenCalled()
    expect((await paste(field, photo())).defaultPrevented).toBe(true)
    expect(attachments(wrapper).emitted('update:picture')).toEqual([[PICTURE]])
  })

  it('changes nothing while the message is on its way', async () => {
    wrapper = mountIn({ held: true, picture: PICTURE })
    expect(wrapper.find('[data-test="attach-picture"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="chat-compose-attached-remove"]').exists()).toBe(false)
    await paste(wrapper.find('textarea').element, photo())
    expect(mockOpenChatImage).not.toHaveBeenCalled()
  })

  it('shows the picture chosen, lets it be edited, and takes it off', async () => {
    wrapper = mountIn({ picture: PICTURE })
    const editor = wrapper.findComponent({ name: 'ChatImageEditor' })
    expect(editor.props('source')).toEqual(SOURCE)
    await wrapper.find('[data-test="chat-compose-attached-edit"]').trigger('click')
    expect(editor.props('modelValue')).toBe(true)
    const turned = { ...CHAT_IMAGE_UNEDITED, rotation: 90 }
    await editor.vm.$emit('done', turned)
    await wrapper.find('[data-test="chat-compose-attached-remove"]').trigger('click')
    expect(attachments(wrapper).emitted('update:picture')).toEqual([
      [{ source: SOURCE, edit: turned }],
      [null],
    ])
    expect(document.activeElement).toBe(wrapper.find('[data-test="attach-picture"]').element)
  })
})
