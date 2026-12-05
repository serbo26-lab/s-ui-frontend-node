import { describe,expect,it } from 'vitest'
import { mount } from '@vue/test-utils'
import ClashTree from './ClashTree.vue'
import { createI18n } from 'vue-i18n'

describe('scalar editing',()=>{
  it('does not coerce empty strings into booleans',()=>{
    const i18n=createI18n({legacy:false,locale:'en',messages:{en:{}}})
    for(const value of ['',false,0,null,'text'] as const){
      const wrapper=mount(ClashTree,{
        props:{path:['field'],value},
        global:{plugins:[i18n],stubs:{VTextField:{template:'<div data-control="text" />'},VSwitch:{template:'<div data-control="switch" />'},VSelect:true,VBtn:true,VCombobox:true,VSpacer:true,VChip:true}},
      })
      expect(wrapper.props('value')).toBe(value)
      expect(wrapper.find('[data-control="switch"]').exists()).toBe(typeof value==='boolean')
      expect(wrapper.find('[data-control="text"]').exists()).toBe(value!==null&&typeof value!=='boolean')
      wrapper.unmount()
    }
  })
})
