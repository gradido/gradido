// AI-GENERATED — not an architecture reference

import m, { type ClassComponent, type Vnode } from 'mithril'
import * as v from 'valibot'
import { ConfirmModal } from '@/components/bootstrap/ConfirmModal'
import { ThemedSelect } from '@/components/ThemedSelect'
import { toastError, toastSuccess } from '@/components/Toasts'
import {
  type NumberedCreationGroup,
  numberedCreationGroupSchema,
} from '@/data/CreationGroup.schema'
import { isTheModerator } from '@/data/Member.logic'
import type { SearchedMember } from '@/data/SearchedMember.schema'
import { graphqlRequest } from '@/graphql/client'
import {
  creationGroups,
  moderatorCreationGroupScope,
  setModeratorCreationGroupScope,
  setUserCreationGroups,
  userCreationGroups,
} from '@/graphql/creationGroups.graphql'
import { setCreationAllowed } from '@/graphql/setCreationAllowed'
import { setUserRole } from '@/graphql/setUserRole'
import { adminSetSupportDuty } from '@/graphql/supportTickets.graphql'
import { t } from '@/i18n'
import { adminStore } from '@/store/admin.store'
import {
  creationGroupLabel,
  creationGroupOption,
  creationGroupsByLabel,
} from '@/utils/creationGroupLabel'
// after ThemedSelect's sheet: the width of `role-select` wins over its full width
import '@/components/ChangeUserRoleFormular.css'

interface Attrs {
  /** the row of the member: a new role and the switch are written to it */
  member: SearchedMember
}

const ROLES = [
  ['USER', 'userRole.selectRoles.user'],
  ['MODERATOR', 'userRole.selectRoles.moderator'],
  ['MODERATOR_AI', 'userRole.selectRoles.moderatorAi'],
  ['ADMIN', 'userRole.selectRoles.admin'],
] as const

const groupsSchema = v.array(numberedCreationGroupSchema)
const scopeSchema = v.array(v.string())

/**
 * The role of a member, their main creation group, the groups a moderator sees, and whether the
 * account may create. All of it an administrator's to change; a moderator sees where the switch
 * stands, and nobody changes their own role.
 */
export class ChangeUserRoleFormular implements ClassComponent<Attrs> {
  private role = 'USER'
  private selected = 'USER'
  private asking = false
  private groups: NumberedCreationGroup[] = []
  // the id of the main group as the dropdown takes it, '' for none
  private mainGroupId = ''
  private scope: string[] = []
  private creationAllowed = true
  // one switch at a time: an older answer must not win over a newer flip
  private savingCreationAllowed = false
  // the tick "may handle support requests" (Support-Anfragen K6), as the member's row has it
  private supportDuty = false
  private savingSupportDuty = false

  oninit({ attrs: { member } }: Vnode<Attrs>) {
    this.role = member.role ?? 'USER'
    this.selected = this.role
    this.creationAllowed = member.creationAllowed
    this.supportDuty = member.supportDuty ?? false
    if (this.formShown(member)) {
      this.loadGroups(member.userId)
      if (this.scopeShown()) {
        this.loadScope(member.userId)
      }
    }
  }

  private formShown(member: SearchedMember) {
    return adminStore.moderator?.role === 'ADMIN' && !isTheModerator(adminStore.moderator, member)
  }

  // both moderator kinds see a scope: a KI-Moderator is a moderator who may also use Crea
  private scopeShown() {
    return this.selected === 'MODERATOR' || this.selected === 'MODERATOR_AI'
  }

  // The tick stands for both moderator kinds as well, but by the role SAVED, not the one chosen in
  // the list: the server writes it on a moderator's row only, and a chosen role is not on it yet.
  private supportDutyShown() {
    return this.role === 'MODERATOR' || this.role === 'MODERATOR_AI'
  }

  private async loadGroups(userId: number) {
    const [all, theirs] = await Promise.all([
      graphqlRequest<{ creationGroups: unknown }>(creationGroups),
      graphqlRequest<{ userCreationGroups: unknown }>(userCreationGroups, { userId }),
    ])
    if (all.success) {
      this.groups = creationGroupsByLabel(v.parse(groupsSchema, all.value.creationGroups))
    }
    if (theirs.success) {
      this.mainGroupId = String(v.parse(groupsSchema, theirs.value.userCreationGroups)[0]?.id ?? '')
    }
  }

  // Only an administrator may read a scope, and only a moderator has one: asked where it shows.
  private async loadScope(userId: number) {
    const answer = await graphqlRequest<{ moderatorCreationGroupScope: unknown }>(
      moderatorCreationGroupScope,
      { userId },
    )
    if (answer.success) {
      this.scope = v.parse(scopeSchema, answer.value.moderatorCreationGroupScope)
    }
  }

  private selectRole(role: string, userId: number) {
    const scopeBefore = this.scopeShown()
    this.selected = role
    if (!scopeBefore && this.scopeShown()) {
      this.loadScope(userId)
    }
  }

  private async saveRole(member: SearchedMember) {
    const role = this.selected
    // a usual member has no role: USER is the absence of one, null on the wire
    const value = role === 'USER' ? null : role
    const answer = await graphqlRequest(setUserRole, { userId: member.userId, role: value })
    if (!answer.success) {
      this.selected = this.role
      toastError(answer.error.message)
      return
    }
    this.role = role
    member.role = value
    // The tick lives on the role row: it goes along to another role -- and back to a moderator,
    // also by way of administrator --, and goes with the row where the role is taken away.
    if (value === null) {
      this.supportDuty = false
      member.supportDuty = false
    }
    const text = ROLES.find(([key]) => key === role)?.[1] ?? ''
    toastSuccess(t('userRole.successfullyChangedTo', { role: t(text) }))
  }

  private async saveMainGroup(userId: number, groupId: string) {
    this.mainGroupId = groupId
    const answer = await graphqlRequest<{ setUserCreationGroups: unknown }>(setUserCreationGroups, {
      userId,
      creationGroupIds: groupId ? [Number(groupId)] : [],
    })
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    this.mainGroupId = String(
      v.parse(groupsSchema, answer.value.setUserCreationGroups)[0]?.id ?? '',
    )
    toastSuccess(t('userRole.savedCreationGroups'))
  }

  private async saveScope(userId: number, scope: string[]) {
    this.scope = scope
    const answer = await graphqlRequest<{ setModeratorCreationGroupScope: unknown }>(
      setModeratorCreationGroupScope,
      { userId, scope },
    )
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    this.scope = v.parse(scopeSchema, answer.value.setModeratorCreationGroupScope)
    toastSuccess(t('userRole.savedScope'))
  }

  private async saveCreationAllowed(member: SearchedMember, allowed: boolean) {
    this.creationAllowed = allowed
    this.savingCreationAllowed = true
    const answer = await graphqlRequest<{ setCreationAllowed: boolean | null }>(
      setCreationAllowed,
      { userId: member.userId, allowed },
    )
    this.savingCreationAllowed = false
    if (!answer.success) {
      // the switch shows the row, not the wish
      this.creationAllowed = !allowed
      toastError(answer.error.message)
      return
    }
    this.creationAllowed = answer.value.setCreationAllowed ?? allowed
    member.creationAllowed = this.creationAllowed
    toastSuccess(
      t(
        this.creationAllowed
          ? 'userRole.creationAllowed.switchedOn'
          : 'userRole.creationAllowed.switchedOff',
      ),
    )
  }

  // as "may create": written on the flip, the switch then shows what the server answers
  private async saveSupportDuty(member: SearchedMember, supportDuty: boolean) {
    this.supportDuty = supportDuty
    this.savingSupportDuty = true
    const answer = await graphqlRequest<{ adminSetSupportDuty: boolean }>(adminSetSupportDuty, {
      userId: member.userId,
      supportDuty,
    })
    this.savingSupportDuty = false
    if (!answer.success) {
      this.supportDuty = !supportDuty
      // the role was taken away or changed meanwhile, in another window
      toastError(
        answer.error.messages.includes('SUPPORT_DUTY_NOT_A_MODERATOR')
          ? t('userRole.supportDuty.notAModerator')
          : t('support.failed'),
      )
      return
    }
    this.supportDuty = answer.value.adminSetSupportDuty
    member.supportDuty = this.supportDuty
    toastSuccess(
      t(this.supportDuty ? 'userRole.supportDuty.switchedOn' : 'userRole.supportDuty.switchedOff'),
    )
  }

  private roleForm(member: SearchedMember) {
    if (adminStore.moderator?.role !== 'ADMIN') {
      return m('.m-3.mb-4')
    }
    if (isTheModerator(adminStore.moderator, member)) {
      return m('.m-3.mb-4', t('userRole.notChangeYourSelf'))
    }
    const { userId } = member
    const roleId = `role-${userId}`
    const scopeId = `scope-${userId}`
    const supportDutyId = `support-duty-${userId}`
    return m('.m-3', [
      m('label.me-3', { for: roleId }, t('userRole.selectLabel')),
      m(
        'select.form-select.role-select',
        {
          id: roleId,
          onchange: (event: Event) =>
            this.selectRole((event.target as HTMLSelectElement).value, userId),
        },
        ROLES.map(([value, text]) =>
          m('option', { value, selected: value === this.selected }, t(text)),
        ),
      ),
      m(
        '.mt-3.mb-5',
        m(
          'button.btn.btn-md.btn-danger',
          {
            type: 'button',
            onclick: () => {
              this.asking = true
            },
          },
          t('change_user_role'),
        ),
      ),
      m('hr'),
      m('.mb-3', [
        m('label.d-block.mb-1', t('userRole.creationGroups.label')),
        m(ThemedSelect, {
          class: 'role-select',
          'data-test': 'user-main-tag',
          value: this.mainGroupId,
          options: [
            { value: '', text: t('userRole.creationGroups.none') },
            ...this.groups.map(creationGroupOption),
          ],
          onchange: (groupId: string) => this.saveMainGroup(userId, groupId),
        }),
        m('small.d-block.text-muted.mt-1', t('userRole.creationGroups.help')),
      ]),
      this.scopeShown()
        ? m('.mb-3', [
            m('label.d-block.mb-1', { for: scopeId }, t('userRole.scope.label')),
            m(
              'select.form-select.role-select',
              {
                id: scopeId,
                multiple: true,
                size: 5,
                'data-test': 'moderator-scope',
                onchange: (event: Event) =>
                  this.saveScope(
                    userId,
                    [...(event.target as HTMLSelectElement).selectedOptions].map(
                      (option) => option.value,
                    ),
                  ),
              },
              [
                { value: '*all', text: t('userRole.scope.all') },
                { value: '*untagged', text: t('userRole.scope.untagged') },
                ...this.groups.map((group) => ({
                  value: group.tag,
                  text: creationGroupLabel(group),
                })),
              ].map(({ value, text }) =>
                m('option', { value, selected: this.scope.includes(value) }, text),
              ),
            ),
            m('small.d-block.text-muted.mt-1', t('userRole.scope.help')),
          ])
        : null,
      this.supportDutyShown()
        ? m('.mb-3', { 'data-test': 'support-duty' }, [
            m('.form-check.form-switch', [
              m('input.form-check-input', {
                id: supportDutyId,
                type: 'checkbox',
                role: 'switch',
                'data-test': 'support-duty-switch',
                checked: this.supportDuty,
                disabled: this.savingSupportDuty,
                onchange: (event: Event) =>
                  this.saveSupportDuty(member, (event.target as HTMLInputElement).checked),
              }),
              m('label.form-check-label', { for: supportDutyId }, t('userRole.supportDuty.label')),
            ]),
            m('small.d-block.text-muted.mt-1', t('userRole.supportDuty.help')),
          ])
        : null,
      this.asking
        ? m(ConfirmModal, {
            title: t('overlay.changeUserRole.title'),
            body: t('overlay.changeUserRole.question', {
              username: `${member.firstName} ${member.lastName}`,
              newRole: t(ROLES.find(([key]) => key === this.selected)?.[1] ?? ''),
            }),
            yes: t('overlay.changeUserRole.yes'),
            variant: 'danger',
            onyes: () => this.saveRole(member),
            onclose: () => {
              this.asking = false
            },
          })
        : null,
    ])
  }

  view({ attrs: { member } }: Vnode<Attrs>) {
    const isAdmin = adminStore.moderator?.role === 'ADMIN'
    const switchId = `creation-allowed-${member.userId}`
    // half the padding below 992px: a phone has no room to spare inside the card
    return m(
      '.change-user-role-formular',
      m('.shadow.p-2.p-lg-3.mb-5.rounded', [
        this.roleForm(member),
        // "may create" next to the roles, because it is a right, but not a role -- an
        // administrator may flip it on their own account as well
        m('hr'),
        m('.m-3', { 'data-test': 'creation-allowed' }, [
          isAdmin
            ? m('.form-check.form-switch', [
                m('input.form-check-input', {
                  id: switchId,
                  type: 'checkbox',
                  role: 'switch',
                  'data-test': 'creation-allowed-switch',
                  checked: this.creationAllowed,
                  disabled: this.savingCreationAllowed,
                  onchange: (event: Event) =>
                    this.saveCreationAllowed(member, (event.target as HTMLInputElement).checked),
                }),
                m('label.form-check-label', { for: switchId }, t('userRole.creationAllowed.label')),
              ])
            : m(
                'div',
                { 'data-test': 'creation-allowed-readonly' },
                `${t('userRole.creationAllowed.label')}: ${t(
                  this.creationAllowed
                    ? 'userRole.creationAllowed.yes'
                    : 'userRole.creationAllowed.no',
                )}`,
              ),
          m('small.d-block.text-muted.mt-1', t('userRole.creationAllowed.help')),
        ]),
      ]),
    )
  }
}
