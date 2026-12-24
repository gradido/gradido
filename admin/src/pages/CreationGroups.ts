// AI-GENERATED — not an architecture reference

import m, { type Children, type ClassComponent } from 'mithril'
import * as v from 'valibot'
import { toastError, toastSuccess } from '@/components/Toasts'
import { tagFromName } from '@/data/CreationGroup.logic'
import {
  type NumberedCreationGroup,
  numberedCreationGroupSchema,
} from '@/data/CreationGroup.schema'
import { graphqlRequest } from '@/graphql/client'
import {
  addCreationGroup,
  creationGroups,
  editCreationGroup,
} from '@/graphql/creationGroups.graphql'
import { t } from '@/i18n'
import classes from '@/pages/CreationGroups.module.css'
import { creationGroupsByLabel } from '@/utils/creationGroupLabel'

const value = (event: Event) => (event.target as HTMLInputElement).value

// a labelled field of the form, its hint below
const formGroup = (id: string, label: string, input: Children, hint?: string) =>
  m('.b-form-group.mb-2', { role: 'group' }, [
    m('label.form-label.d-block', { for: id }, label),
    input,
    hint ? m('small.text-muted.d-block.mt-1', hint) : null,
  ])

/** The creation groups, for administrators: added and renamed. */
export class CreationGroups implements ClassComponent {
  private groups: NumberedCreationGroup[] = []
  private newName = ''
  private newTag = ''
  // typed by hand: the name no longer suggests it
  private tagTouched = false
  private creating = false
  private editing: { id: number; name: string; tag: string } | null = null
  private saving = false

  oninit() {
    this.load()
  }

  private async load() {
    const answer = await graphqlRequest(creationGroups)
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    this.groups = creationGroupsByLabel(
      v.parse(v.object({ creationGroups: v.array(numberedCreationGroupSchema) }), answer.value)
        .creationGroups,
    )
  }

  private async create() {
    this.creating = true
    const answer = await graphqlRequest(addCreationGroup, {
      tag: this.newTag.trim(),
      name: this.newName.trim() || null,
    })
    this.creating = false
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    toastSuccess(t('creationGroupsAdmin.created'))
    this.newName = ''
    this.newTag = ''
    this.tagTouched = false
    await this.load()
  }

  private async save(editing: NonNullable<CreationGroups['editing']>) {
    this.saving = true
    const answer = await graphqlRequest(editCreationGroup, {
      id: editing.id,
      tag: editing.tag.trim(),
      name: editing.name.trim() || null,
    })
    this.saving = false
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    toastSuccess(t('creationGroupsAdmin.updated'))
    this.editing = null
    await this.load()
  }

  view() {
    return m('.creation-groups', [
      m('.h2.mb-3', t('creationGroupsAdmin.title')),
      m('div', { class: classes.creationGroupsBody }, [
        m('p.text-muted', t('creationGroupsAdmin.intro')),
        m('.mb-4', { class: classes.creationGroupsForm }, [
          m('.h5.mb-2', t('creationGroupsAdmin.addTitle')),
          formGroup(
            'creation-group-name',
            t('creationGroupsAdmin.name'),
            m('input.form-control#creation-group-name', {
              type: 'text',
              placeholder: t('creationGroupsAdmin.namePlaceholder'),
              value: this.newName,
              oninput: (event: Event) => {
                this.newName = value(event)
                if (!this.tagTouched) {
                  this.newTag = tagFromName(this.newName)
                }
              },
            }),
          ),
          formGroup(
            'creation-group-tag',
            t('creationGroupsAdmin.tag'),
            m('input.form-control#creation-group-tag', {
              type: 'text',
              placeholder: t('creationGroupsAdmin.tagPlaceholder'),
              value: this.newTag,
              oninput: (event: Event) => {
                this.newTag = value(event)
                this.tagTouched = true
              },
            }),
            t('creationGroupsAdmin.tagHint'),
          ),
          m(
            'button.btn.btn-md.btn-primary',
            {
              type: 'button',
              disabled: this.creating || this.newTag.trim() === '',
              onclick: () => this.create(),
            },
            t('creationGroupsAdmin.add'),
          ),
        ]),
        m('.h5.mb-2', t('creationGroupsAdmin.existingTitle')),
        this.groups.length === 0
          ? m('.text-muted', t('creationGroupsAdmin.empty'))
          : m(
              'ul.creation-group-list.list-unstyled',
              this.groups.map((group) =>
                m('li', { key: group.id, class: classes.creationGroupRow }, this.row(group)),
              ),
            ),
      ]),
    ])
  }

  private row(group: NumberedCreationGroup) {
    const { editing } = this
    if (editing?.id === group.id) {
      const field = (key: 'name' | 'tag') =>
        m('input.form-control', {
          type: 'text',
          class: classes.creationGroupInput,
          placeholder: t(`creationGroupsAdmin.${key}`),
          value: editing[key],
          oninput: (event: Event) => {
            editing[key] = value(event)
          },
        })
      return [
        field('name'),
        field('tag'),
        m(
          'button.btn.btn-sm.btn-primary.text-nowrap',
          { type: 'button', disabled: this.saving, onclick: () => this.save(editing) },
          t('creationGroupsAdmin.save'),
        ),
        m(
          'button.btn.btn-sm.btn-secondary.text-nowrap',
          {
            type: 'button',
            onclick: () => {
              this.editing = null
            },
          },
          t('creationGroupsAdmin.cancel'),
        ),
      ]
    }
    return [
      m('div', { class: classes.creationGroupWords }, [
        m('span', { class: classes.creationGroupName }, group.name || '—'),
        m('span.text-muted', { class: classes.creationGroup }, `#${group.tag}`),
      ]),
      m(
        'button.btn.btn-sm.btn-outline-secondary.text-nowrap',
        {
          type: 'button',
          onclick: () => {
            this.editing = { id: group.id, name: group.name ?? '', tag: group.tag }
          },
        },
        t('creationGroupsAdmin.edit'),
      ),
    ]
  }
}
