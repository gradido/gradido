// AI-GENERATED — not an architecture reference
import { avatarLettering } from '@frontend/utils/avatarLettering'
import m from 'mithril'
import { zoomOf } from '@/components/member/AvatarZoom'
import { MemberAvatar } from '@/components/member/MemberAvatar'
import { reassignedGroups } from '@/data/Contribution.logic'
import { session } from '@/data/Session'
import { d, t } from '@/i18n'
import type { ThreadMessage as Message, MessageImage } from '@/schema'
import { faceOf } from '@/store/pictures'
import { MessagePicture } from './MessagePicture'
import { messageWords } from './messageWords'
import classes from './ThreadMessage.module.css'

// the size of every circle in a list of people
const AVATAR_SIZE = 48

/** A message as the thread shows it: that of a support request may bring a picture. */
export type ShownMessage = Message & { image?: MessageImage | null }

export type ThreadMessageAttrs = { message: ShownMessage }

/**
 * One message of a thread: the member's own on the right, the moderation's on the left with
 * "Gradido senden"; an older version of a contribution, and the line a handing on of a request
 * left, in the frame of a change.
 */
export class ThreadMessage implements m.ClassComponent<ThreadMessageAttrs> {
  #body(message: Message, more = '') {
    return m(
      '.mt-1.message-body',
      { class: `${classes['message-body']} ${more}`, 'data-test': 'message' },
      messageWords(message.message, message.type),
    )
  }

  /** The words, none where a picture came alone, and the picture under them. */
  #content(message: ShownMessage, own: boolean) {
    return [
      message.message && this.#body(message),
      message.image &&
        m(MessagePicture, {
          class: own ? 'mt-2 d-flex justify-content-end' : 'mt-2',
          image: message.image,
          who: own ? t('chatThread.you') : (message.userAlias ?? ''),
          name: message.userAlias ?? '',
          at: message.createdAt,
          caption: message.message,
        }),
    ]
  }

  view({ attrs: { message } }: m.Vnode<ThreadMessageAttrs>) {
    const member = session.state.member
    const own = message.userAlias === member?.alias
    const lettering = avatarLettering(member)
    const ownAvatar = m(MemberAvatar, {
      class: 'vue3-avatar',
      size: AVATAR_SIZE,
      initials: lettering.letters,
      colorSeed: lettering.colorSeed,
      src: member?.avatar ? `data:image/jpeg;base64,${member.avatar}` : undefined,
    })
    // the member's own face is the session's; none where the author's row is gone
    const author =
      !own && message.userGradidoID
        ? {
            gradidoID: message.userGradidoID,
            communityUuid: message.userCommunityUuid,
            avatarUpdatedAt: message.userAvatarUpdatedAt,
          }
        : undefined
    const face = author && faceOf(author)
    const authorAvatar = (more = '') =>
      m(MemberAvatar, {
        class: more,
        size: AVATAR_SIZE,
        initials: avatarLettering({ alias: message.userAlias }).letters,
        colorIndex: message.userAvatarColorIndex,
        src: face?.source,
        zoom: author && face && zoomOf(author, face, message.userAlias),
      })
    const when = d(message.createdAt, 'short')

    if (message.type === 'REASSIGNED') {
      const groups = reassignedGroups(message.message)
      return m(
        '.contribution-messages-list-item',
        m(
          '.row.mb-3.border.border-197.p-1',
          { 'data-test': 'reassigned' },
          m(
            '.col-10',
            m('small', when),
            m(
              '.fw-bold',
              { 'data-test': 'reassigned-by' },
              message.userAlias
                ? t('support.reassignedBy', { name: message.userAlias })
                : t('support.reassigned'),
            ),
            groups &&
              m(
                '.small',
                { 'data-test': 'reassigned-from-to' },
                t('support.reassignedFromTo', {
                  from: groups[0] || t('contribution.creationGroup.none'),
                  to: groups[1] || t('contribution.creationGroup.none'),
                }),
              ),
          ),
          m('.col-2', authorAvatar('vue3-avatar')),
        ),
      )
    }
    if (message.type === 'HISTORY') {
      // written by whoever made the change: the member or the moderation
      return m(
        '.contribution-messages-list-item',
        m(
          '.row.mb-3.border.border-197.p-1',
          m(
            '.col-10',
            m('small', when),
            own
              ? m(
                  '.fw-bold',
                  { 'data-test': 'username' },
                  `${member?.alias} ${t('contribution.isEdited')}`,
                )
              : m(
                  '.fw-bold',
                  { 'data-test': 'moderator-name' },
                  `${t('community.moderator')} ${t('contribution.isEdited')}`,
                ),
            m('.small', t('contribution.oldContribution')),
            this.#body(message, 'p-2'),
          ),
          m('.col-2', own ? ownAvatar : authorAvatar('vue3-avatar')),
        ),
      )
    }
    if (own) {
      return m(
        '.contribution-messages-list-item',
        m(
          '.text-end.pe-4.pe-lg-0.is-not-moderator',
          m(
            '.row.mb-3',
            m(
              '.col-10',
              m('.fw-bold', { 'data-test': 'username' }, message.userAlias),
              m('.small', { 'data-test': 'date' }, when),
              this.#content(message, true),
            ),
            m('.col-2', ownAvatar),
          ),
        ),
      )
    }
    const authorId = `thread-author-${message.id}`
    return m(
      '.contribution-messages-list-item',
      m(
        '.row.mb-3.p-2.is-moderator',
        { class: classes['is-moderator'] },
        m('.col-2', authorAvatar()),
        m(
          '.col-10',
          m(
            '.font-weight-bold',
            { class: classes['moderator-head'] },
            m(
              'span',
              m('span', { id: authorId, 'data-test': 'username' }, message.userAlias),
              m(
                'span.ms-2.text-success.small',
                { 'data-test': 'moderator' },
                t('community.moderator'),
              ),
            ),
            // the send form with the moderator named; none where the author's row is gone
            message.userCommunityUuid &&
              message.userGradidoID &&
              m(
                'button.moderator-send',
                {
                  type: 'button',
                  class: classes['moderator-send'],
                  'data-test': 'moderator-send',
                  'aria-describedby': authorId,
                  onclick: () =>
                    m.route.set(`/send/${message.userCommunityUuid}/${message.userGradidoID}`),
                },
                t('contacts.sendGradido'),
              ),
          ),
          m('.small', { 'data-test': 'date' }, when),
          this.#content(message, false),
        ),
      ),
    )
  }
}
