import { h } from 'vue'
import type { FunctionalComponent } from 'vue'

// Keep the original reading order in Classic and the rule-first order in Nodes.
const PolicyWorkspace: FunctionalComponent<{ enabled: boolean }> = (props, { attrs, slots }) => {
  const config = slots.config?.() ?? []
  const library = slots.library?.() ?? []
  const sequence = slots.sequence?.() ?? []
  return props.enabled
    ? h('div', attrs, [...config, ...sequence, ...library])
    : [...config, ...library, ...sequence]
}
PolicyWorkspace.props = ['enabled']
PolicyWorkspace.inheritAttrs = false

export default PolicyWorkspace
