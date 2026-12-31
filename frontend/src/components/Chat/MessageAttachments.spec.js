// AI-GENERATED — not an architecture reference
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { CHAT_IMAGE_UNEDITED } from '@/utils/chatImageEdit'
import { isComputer } from '@/utils/isComputer'
import { useAttachments } from '@/composables/useAttachments'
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
const LINK = 'https://www.swisstransfer.com/d/7f3a9c2e'
const photo = () => new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })

let attachments
const mountIn = (props = {}) => {
  attachments = useAttachments()
  return mount(
    () => [
      h('form', [
        h(
          MessageAttachments,
          { attachments, ...props },
          { default: ({ withClip }) => withClip(h('textarea')) },
        ),
      ]),
      h('input', { class: 'other' }),
    ],
    {
      attachTo: document.body,
      global: { stubs: { BModal: true }, mocks: { $i18n: { locale: 'de' } } },
    },
  )
}

const clip = (wrapper) => wrapper.find('[data-test="chat-compose-attach"]')
const menu = (wrapper) => wrapper.find('[data-test="chat-compose-menu"]')
const hint = (wrapper) => wrapper.findComponent({ name: 'ChatFileHint' })

const choose = async (wrapper, file, field = 'chat-compose-picker') => {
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

  it("sets the chat's paperclip beside the field, and sends nothing with it", async () => {
    wrapper = mountIn()
    const row = wrapper.find('textarea').element.parentElement
    expect(row.firstElementChild.contains(clip(wrapper).element)).toBe(true)
    expect(clip(wrapper).attributes('type')).toBe('button')
    expect(menu(wrapper).classes()).not.toContain('is-open')
    await clip(wrapper).trigger('click')
    expect(menu(wrapper).classes()).toContain('is-open')
  })

  it('takes a picture chosen', async () => {
    wrapper = mountIn()
    await choose(wrapper, photo())
    expect(attachments.picture.value).toEqual(PICTURE)
  })

  it('offers the camera where there is one, not on a computer', async () => {
    wrapper = mountIn()
    const camera = () => wrapper.find('[data-test="chat-compose-camera-field"]')
    await clip(wrapper).trigger('click')
    expect(camera().exists()).toBe(false)
    wrapper.unmount()
    isComputer.mockReturnValue(false)
    wrapper = mountIn()
    await clip(wrapper).trigger('click')
    expect(camera().attributes('capture')).toBe('environment')
    await choose(wrapper, photo(), 'chat-compose-camera-field')
    expect(attachments.picture.value).toEqual(PICTURE)
  })

  it('says why a picture cannot be opened, until the menu opens for the next one', async () => {
    mockOpenChatImage.mockRejectedValueOnce({ problem: 'HEIC' })
    wrapper = mountIn()
    await choose(wrapper, photo())
    const problem = () => wrapper.find('[data-test="attach-picture-problem"]')
    expect(problem().text()).toBe('chatThread.imageHeic')
    await clip(wrapper).trigger('click')
    expect(problem().exists()).toBe(false)
  })

  it('takes a picture pasted in its form, and no other paste', async () => {
    wrapper = mountIn()
    const field = wrapper.find('textarea').element
    expect((await paste(wrapper.find('.other').element, photo())).defaultPrevented).toBe(false)
    expect((await paste(field, photo(), 'words win')).defaultPrevented).toBe(false)
    expect(mockOpenChatImage).not.toHaveBeenCalled()
    await clip(wrapper).trigger('click')
    expect((await paste(field, photo())).defaultPrevented).toBe(true)
    expect(attachments.picture.value).toEqual(PICTURE)
    expect(menu(wrapper).classes()).not.toContain('is-open')
  })

  it('changes nothing while the message is on its way', async () => {
    wrapper = mountIn({ held: true })
    attachments.picture.value = PICTURE
    attachments.fileLinkShown.value = true
    await flushPromises()
    expect(clip(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.find('input[name="fileLink"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="chat-compose-attached-remove"]').exists()).toBe(false)
    await paste(wrapper.find('textarea').element, photo())
    expect(mockOpenChatImage).not.toHaveBeenCalled()
  })

  it('shows the picture chosen, lets it be edited, and takes it off, not the link', async () => {
    wrapper = mountIn()
    attachments.picture.value = PICTURE
    attachments.fileLink.value = LINK
    await flushPromises()
    const editor = wrapper.findComponent({ name: 'ChatImageEditor' })
    expect(editor.props('source')).toEqual(SOURCE)
    await wrapper.find('[data-test="chat-compose-attached-edit"]').trigger('click')
    expect(editor.props('modelValue')).toBe(true)
    const turned = { ...CHAT_IMAGE_UNEDITED, rotation: 90 }
    await editor.vm.$emit('done', turned)
    expect(attachments.picture.value).toEqual({ source: SOURCE, edit: turned })
    await wrapper.find('[data-test="chat-compose-attached-remove"]').trigger('click')
    expect(attachments.picture.value).toBeNull()
    expect(attachments.fileLink.value).toBe(LINK)
    expect(document.activeElement).toBe(clip(wrapper).element)
  })

  it('has the field for the link once the hint to SwissTransfer was opened', async () => {
    wrapper = mountIn()
    // whose last step leads into it
    expect(hint(wrapper).props('lastStep')).toBe('fileTransfer.stepField')
    const field = () => wrapper.find('input[name="fileLink"]')
    expect(field().exists()).toBe(false)
    await clip(wrapper).trigger('click')
    await wrapper.find('[data-test="chat-compose-file"]').trigger('click')
    expect(hint(wrapper).props('modelValue')).toBe(true)
    await field().setValue(LINK)
    expect(attachments.fileLink.value).toBe(LINK)
    expect(wrapper.find('.invalid-feedback').exists()).toBe(false)
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    field().element.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)

    await field().setValue('meine Datei')
    await field().trigger('blur')
    expect(wrapper.find('.invalid-feedback').text()).toBe('form.validation.fileLink')
  })
})
