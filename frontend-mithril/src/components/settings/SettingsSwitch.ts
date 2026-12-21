// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Switch, type SwitchAttrs } from '@/components/ui/Switch'

export type SettingsSwitchAttrs = SwitchAttrs & {
  /** the line below the label: what is so now, or what the switch does */
  info: string
  'data-test'?: string
}

/** A line of the settings that is switched on and off: what it is, and the switch. */
export class SettingsSwitch implements m.ClassComponent<SettingsSwitchAttrs> {
  view({ attrs: { info, 'data-test': dataTest, ...toggle } }: m.CVnode<SettingsSwitchAttrs>) {
    return m(
      '.row.mb-5',
      { 'data-test': dataTest },
      m('.col-12.col-md-6', toggle.label, m('.small', info)),
      m('.col-12.col-md-6.text-end', m(Switch, toggle)),
    )
  }
}
