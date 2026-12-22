import type { PropType } from 'vue'

export const ruleEditorProps = {
  visible: { type: Boolean, required: true },
  // The page is sending what this form gave it.
  saving: { type: Boolean, default: false },
  // A JSON string of the rule being edited, empty when adding a new one.
  data: { type: String, default: '' },
  // The name of the rule being edited.
  name: { type: String, default: '' },
  index: { type: Number, required: true },
  clients: { type: Array as PropType<string[]>, default: () => [] },
  inTags: { type: Array as PropType<string[]>, default: () => [] },
} as const
