import { h } from 'vue'
import type { FunctionalComponent } from 'vue'

const PresentationGroup: FunctionalComponent<{ enabled: boolean }> = (props, { attrs, slots }) => {
  const children = slots.default?.()
  return props.enabled ? h('div', attrs, children) : children
}
PresentationGroup.props = ['enabled']
PresentationGroup.inheritAttrs = false

export default PresentationGroup
