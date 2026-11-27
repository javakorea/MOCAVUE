<script setup>
import { ref } from 'vue'
import { tran } from '@teammoca/vue-tran'
import VueMark from '../../VueMark.vue'
import './ComLogin.css'

// 로그인 화면 — MOCA /ui/com/COM_LOGIN.html 대응 (React 판 ComLogin 과 같은 흐름).
// 셸(App.vue)이 부팅 시 tran.sessionCheck() 로 세션을 확인하고, 미로그인이면 이 화면만 보여준다.
// 데모 계정 moca/moca (MOCA LoginController 참고).
//
// props  serverDown : 부팅 때 세션 확인 자체가 실패했는가(8080 미기동 등) — 안내 문구와 [서버 없이 둘러보기]를 보인다
// emits  success(user) : 로그인 성공 — React 판 onSuccess
//        offline       : 서버 없이 둘러보기(Vue 판 추가 — 서버가 필요 없는 샘플 화면만 쓸 수 있다)
defineProps({ serverDown: Boolean })
const emit = defineEmits(['success', 'offline'])

const id = ref('moca')
const pw = ref('moca')
const msg = ref('')
const busy = ref(false)

const submit = async () => {
  busy.value = true
  msg.value = ''
  try {
    const { ok, message, user } = await tran.login(id.value, pw.value)
    if (ok) emit('success', user)
    else msg.value = message || '로그인에 실패했습니다.'
  } catch (err) {
    msg.value = `통신 오류: ${err.message}`
  } finally {
    busy.value = false
  }
}
const vFocus = { mounted: (el) => el.focus() }
</script>

<template>
  <div class="com-login">
    <div class="com-login-grid" />
    <form class="com-login-box" @submit.prevent="submit">
      <div class="com-login-logo"><VueMark class="com-login-mark" :size="30" /><span>MOCA <b>Vue</b></span></div>
      <div class="com-login-sub">moca-vue login --server 8080</div>
      <input v-model="id" v-focus class="com-login-input" placeholder="아이디" />
      <input v-model="pw" class="com-login-input" type="password" placeholder="비밀번호" />
      <button class="com-login-btn" type="submit" :disabled="busy">{{ busy ? '로그인중…' : '로그인' }}</button>
      <div v-if="msg" class="com-login-msg">{{ msg }}</div>
      <div v-if="serverDown" class="com-login-msg">MOCA 서버(8080)에 연결할 수 없습니다.</div>
      <button class="com-login-btn com-login-offline" type="button" @click="emit('offline')">서버 없이 둘러보기</button>
      <div class="com-login-hint">데모 계정: moca / moca · 서버 없이는 샘플 화면만 열립니다</div>
    </form>
  </div>
</template>

