<template>
  <v-container
    class="fill-height"
    style="margin-top: 100px;"
    :class="{ 'modern-login': isModern }"
  >
    <v-row
      justify="center"
      align="center"
      :class="{ 'modern-login__row': isModern }"
    >
      <v-col
        cols="12"
        sm="8"
        md="4"
        :class="{ 'modern-login__column': isModern }"
      >
        <v-card>
          <div
            v-if="isModern"
            class="modern-login__brand"
          >
            <v-avatar
              image="@/assets/logo.svg"
              size="40"
              aria-hidden="true"
            />
            <span>S-UI</span>
          </div>
          <v-card-title class="headline">
            {{ $t('login.title') }}
          </v-card-title>
          <p
            v-if="isModern"
            class="modern-login__intro"
          >
            {{ $t('modern.loginIntro') }}
          </p>
          <v-card-text>
            <v-form
              ref="form"
              @submit.prevent="login"
            >
              <v-text-field
                v-model="username"
                :label="$t('login.username')"
                :rules="usernameRules"
                required
              />
              <v-text-field
                v-model="password"
                :label="$t('login.password')"
                :rules="passwordRules"
                type="password"
                required
              />
              <v-btn
                :loading="loading"
                type="submit"
                color="primary"
                block
                class="mt-2"
              >
                {{ $t(isModern ? 'modern.signIn' : 'actions.submit') }}
              </v-btn>
            </v-form>
            <v-select
              v-model="$i18n.locale"
              density="compact"
              class="mt-2"
              :class="{ 'modern-login__controls': isModern }"
              :aria-label="isModern ? $t('a11y.language') : undefined"
              hide-details
              variant="solo"
              :items="languages"
              @update:model-value="changeLocale"
            >
              <template #append>
                <v-menu>
                  <template #activator="{ props }">
                    <v-btn
                      :aria-label="$t('a11y.theme')"
                      :icon="!isModern"
                      :variant="isModern ? 'outlined' : undefined"
                      :class="{ 'modern-login__theme': isModern }"
                      v-bind="props"
                    >
                      <v-icon>mdi-theme-light-dark</v-icon>
                      <span v-if="isModern">{{ $t('theme.modern') }}</span>
                    </v-btn>
                  </template>
                  <v-list>
                    <v-list-item
                      v-for="th in themes"
                      :key="th.value"
                      :prepend-icon="th.icon"
                      :active="isActiveTheme(th.value)"
                      @click="changeTheme(th.value)"
                    >
                      <v-list-item-title>{{ $t(`theme.${th.value}`) }}</v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
              </template>
            </v-select>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>
  
<script lang="ts" setup>
import { ref } from "vue"
import { useLocale } from 'vuetify'
import { i18n, languages } from '@/locales'
import { useRouter } from 'vue-router'
import HttpUtil from '@/plugins/httputil'
import { setAuthenticated } from '@/plugins/auth'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'


const locale = useLocale()
const { themes, changeTheme, isActiveTheme, isModern } = useThemeSwitcher()

const username = ref('')
const usernameRules = [
  (value: string) => {
    if (value?.length > 0) return true
    return i18n.global.t('login.unRules')
  },
]

const password = ref('')
const passwordRules = [
  (value: string) => {
    if (value?.length > 0) return true
    return i18n.global.t('login.pwRules')
  },
]

const loading = ref(false)
const router = useRouter()

const login = async () => {
  if (username.value == '' || password.value == '') return
  loading.value=true
  const response = await HttpUtil.post('api/login',{user: username.value, pass: password.value})
  if(response.success){
    setAuthenticated()
    setTimeout(() => {
      loading.value=false
      router.push('/')
    }, 500)
  } else {
    loading.value=false
  }
}
const changeLocale = (l: string | null) => {
  locale.current.value = l ?? 'en'
  localStorage.setItem('locale', locale.current.value)
}
</script>
  