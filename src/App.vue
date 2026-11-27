<script setup>
import { computed, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { MocaVueMdi } from '@teammoca/vue-mdi'
import { configureTran, tran } from '@teammoca/vue-tran'
import { MocaVueMsgHost, msgbox } from '@teammoca/vue-msgbox'
import { MocaVuePopupHost, popup } from '@teammoca/vue-popup'
import { MocaVueSearchCombo } from '@teammoca/vue-search-combo'
import menus from './screens/registry'
import { THEMES, getTheme, setTheme, watchSystem } from './theme'
import ErrorBoundary from './ErrorBoundary.vue'
import VueMark from './VueMark.vue'
import ComLogin from './screens/com/ComLogin.vue'
import './App.css'

// 데모 앱 셸 — React 판 App.jsx 와 같은 구조: 2단 메뉴 + MOCA 서버 세션 인증 + MDI 탭.
// 상단 메뉴바가 1단(그룹), 좌측 메뉴가 선택된 그룹의 2단(화면) 목록.
// 탭 목록(tabs)은 여기(부모)가 소유하고, MDI 는 분할/드래그 이동/활성화를 담당한다.
// 헤더 메뉴 검색(search-combo)은 React 판과 같다 — 화면키·제목·그룹 어느 것으로 쳐도 걸리고 고르면 그 탭이 열린다.

// 로그인 직후 열어 둘 화면 — registry 의 그룹 key · 화면 key. 빈 화면으로 시작하려면 null
const INITIAL_SCREEN = { group: 'sample', screen: 'gridtest' }

const tabs = shallowRef([])
const groupKey = ref(menus[0].key)
const collapsed = ref(false)
const drawerOpen = ref(false) // 모바일(≤768px) 햄버거 드로어
const activeKeys = ref([]) // 지금 보이는 화면 key 목록 — MDI 가 알려준다(분할 중이면 둘)
const theme = ref(getTheme())
const auth = ref({ state: 'checking', user: null }) // checking | out | in | offline
const mdiRef = ref(null)

const group = computed(() => menus.find((g) => g.key === groupKey.value))

// 테마 — 실제 적용은 index.html 부트 스크립트가 페인트 전에 이미 해 뒀다. '시스템'인 동안 OS 변화를 따라간다
watchEffect((onCleanup) => onCleanup(watchSystem(theme.value)))
const onTheme = (v) => { theme.value = v; setTheme(v) }

// 세션 확인(부팅) + 인증 실패 시 로그인 화면으로 되돌리는 통로 연결
onMounted(() => {
  configureTran({
    onAuthFail: () => { auth.value = { state: 'out', user: null } },
    onCsrfFail: () => window.alert('보안 토큰이 유효하지 않습니다. 새로고침 후 다시 시도해 주세요.'),
  })
  tran
    .sessionCheck()
    .then(({ logined, user }) => { auth.value = { state: logined ? 'in' : 'out', user } })
    .catch(() => { auth.value = { state: 'out', user: null, serverDown: true } }) // 서버 미기동 등
})

/* 로그아웃 — 열린 화면이 전부 닫히고 세션이 끊기므로 한 번 묻는다 */
const logout = async () => {
  const opened = tabs.value.length
  const msg = opened > 0 ? `열려 있는 화면 ${opened}개가 닫힙니다.\n로그아웃하시겠습니까?` : '로그아웃하시겠습니까?'
  if (!(await msgbox.confirm(msg))) return
  if (auth.value.state === 'in') {
    try { await tran.logout() } catch { /* 이미 끊긴 세션 — 화면 전환만 하면 된다 */ }
  }
  popup.closeAll()
  tabs.value = []
  auth.value = { state: 'out', user: null }
}

/* 좌측 메뉴에서 화면 닫기 — 그 화면을 보고 있지 않은 채 지우는 동작이라 한 번 묻는다 */
const closeScreenFromMenu = async (screen) => {
  if (!(await msgbox.confirm(`[${screen.title}] 화면을 닫으시겠습니까?`))) return
  tabs.value = tabs.value.filter((t) => t.key !== screen.key)
}

const openScreen = (screen, grp) => {
  if (!tabs.value.some((t) => t.key === screen.key)) {
    // 메뉴정보 주입 — MOCA frame 의 getParameter() 대응. 화면은 props(menuInfo)로 받는다
    const menuInfo = { id: screen.key, label: screen.title, icon: screen.icon, path: [grp.title, screen.title] }
    tabs.value = [...tabs.value, {
      key: screen.key,
      title: `${screen.icon} ${screen.title}`,
      // ErrorBoundary 로 탭 단위 오류 격리 — 한 화면이 죽어도 셸·다른 탭은 산다
      content: h(ErrorBoundary, null, { default: () => h(screen.component, { menuInfo }) }),
    }]
  }
  mdiRef.value?.activate(screen.key) // 이미 열린 화면이면 활성화만 (새 탭은 자동 활성화)
}

/* ── 헤더 메뉴 검색 (MOCA demo 헤더의 searchCombo 메뉴검색 이식) ──
   표시문구에 [화면키] 아이콘 제목 — 그룹 을 전부 넣어 어느 것으로 쳐도 걸리게 한다(필터는 표시문구 부분일치) */
const menuSearchList = menus.flatMap((g) => g.children.map((s) => ({ cd: s.key, nm: `[${s.key}] ${s.icon} ${s.title} — ${g.title}` })))
const openScreenByKey = (key) => {
  for (const g of menus) {
    const s = g.children.find((c) => c.key === key)
    if (!s) continue
    groupKey.value = g.key
    openScreen(s, g)
    drawerOpen.value = false
    return
  }
}

/* 로그인 직후 첫 화면 열기 — auth 가 'in'(또는 오프라인 둘러보기)이 되는 순간에만 */
watch(() => auth.value.state, (st) => {
  if (st !== 'in' && st !== 'offline') return
  // 스튜디오가 미리보기 창(iframe)에 「로그인 끝 — 이제 열 수 있다」를 알린다(로그인 전에 보낸 열기 요청은 받을 곳이 없었다)
  if (window.parent !== window) window.parent.postMessage({ type: 'moca-studio-ready' }, window.location.origin)
  // MOCA Vue Studio 미리보기 — 주소에 ?open=<화면 key> 가 있으면 첫 화면 대신 그 화면을 연다
  const openKey = new URLSearchParams(window.location.search).get('open')
  if (openKey) { openScreenByKey(openKey); return }
  if (!INITIAL_SCREEN) return
  const grp = menus.find((g) => g.key === INITIAL_SCREEN.group)
  const scr = grp?.children.find((s) => s.key === INITIAL_SCREEN.screen)
  if (!scr) return
  groupKey.value = grp.key
  openScreen(scr, grp)
})

/* 스튜디오가 미리보기 창에 「이 화면을 열어라」를 보낸다 — 다시 싣지 않고 탭만 연다(React 판과 같은 약속).
   같은 출처에서 온 것만, 로그인한 뒤에만 받는다(다른 사이트가 이 앱을 iframe 에 넣고 화면을 열지 못하게) */
const onStudioMsg = (e) => {
  if (e.origin !== window.location.origin) return
  if (auth.value.state !== 'in' && auth.value.state !== 'offline') return
  if (e.data?.type === 'moca-studio-open' && typeof e.data.key === 'string') openScreenByKey(e.data.key)
}
window.addEventListener('message', onStudioMsg)
onBeforeUnmount(() => window.removeEventListener('message', onStudioMsg))

/* 모바일 드로어 닫기 통로 — ESC, 그리고 데스크톱 폭으로 넓어졌을 때 */
const mq = window.matchMedia('(max-width: 768px)')
const onKey = (e) => { if (e.key === 'Escape') drawerOpen.value = false }
const onWidth = () => { if (!mq.matches) drawerOpen.value = false }
window.addEventListener('keydown', onKey)
mq.addEventListener('change', onWidth)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  mq.removeEventListener('change', onWidth)
})

const userName = computed(() => (auth.value.state === 'offline'
  ? '오프라인'
  : (auth.value.user?.U_NAME ?? auth.value.user?.U_ID ?? '')))
</script>

<template>
  <!-- 메시지박스·팝업 호스트 — 앱에 한 번만. 로그인 화면에서도 필요하므로 게이트보다 앞에 둔다 -->
  <MocaVueMsgHost />
  <MocaVuePopupHost />

  <div v-if="auth.state === 'checking'" class="mdi-boot">세션 확인중…</div>
  <ComLogin
    v-else-if="auth.state === 'out'"
    :server-down="!!auth.serverDown"
    @success="(user) => (auth = { state: 'in', user })"
    @offline="auth = { state: 'offline', user: null }"
  />

  <div v-else class="mdi-shell">
    <header class="mdi-menubar">
      <!-- 햄버거 — 모바일에서만 보인다(CSS). 좌측 메뉴를 오버레이 드로어로 연다 -->
      <button type="button" :class="`mdi-hamburger${drawerOpen ? ' is-open' : ''}`" aria-label="메뉴"
        :aria-expanded="drawerOpen" @click="drawerOpen = !drawerOpen">
        <span /><span /><span />
      </button>
      <span class="mdi-logo"><VueMark :size="24" /><span>MOCA <b>Vue</b></span></span>
      <nav class="mdi-menu">
        <button v-for="g in menus" :key="g.key" :class="g.key === groupKey ? 'active' : ''" @click="groupKey = g.key">
          {{ g.icon }} {{ g.title }}
        </button>
      </nav>
      <!-- 메뉴 검색 — 좁은 폭(≤768px)에서는 드로어 안의 것을 쓴다(CSS) -->
      <MocaVueSearchCombo class-name="mdi-menu-search" :list="menuSearchList" clear-on-select
        placeholder="메뉴 검색 (이름·화면키)" empty-text="해당하는 메뉴가 없습니다" @change="openScreenByKey" />
      <div class="mdi-user">
        <span>{{ userName }} 님</span>
        <button @click="logout">로그아웃</button>
      </div>
    </header>

    <!-- 드로어 backdrop — 닫는 통로는 여기와 ESC -->
    <div :class="`mdi-drawer-backdrop${drawerOpen ? ' on' : ''}`" @click="drawerOpen = false" />

    <div class="mdi-body">
      <aside :class="`mdi-sidebar${collapsed ? ' collapsed' : ''}${drawerOpen ? ' mob-open' : ''}`">
        <!-- 메뉴 검색(모바일) — 헤더 것과 같은 목록·같은 동작. 데스크톱에서는 CSS 로 숨긴다 -->
        <MocaVueSearchCombo class-name="mdi-menu-search-mob" :list="menuSearchList" clear-on-select
          placeholder="메뉴 검색 (이름·화면키)" empty-text="해당하는 메뉴가 없습니다" @change="openScreenByKey" />
        <div v-if="!collapsed || drawerOpen" class="mdi-theme">
          <label for="mdi-theme-sel">테마</label>
          <select id="mdi-theme-sel" :value="theme" @change="onTheme($event.target.value)">
            <option v-for="t in THEMES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </div>
        <!-- 1단(그룹) — 모바일 드로어 안에서만 보인다(CSS) -->
        <nav class="mdi-sidebar-groups">
          <button v-for="g in menus" :key="g.key" :class="g.key === groupKey ? 'active' : ''" @click="groupKey = g.key">
            {{ g.icon }} {{ g.title }}
          </button>
        </nav>
        <div class="mdi-sidebar-head">
          <span v-if="!collapsed || drawerOpen" class="mdi-sidebar-title">{{ group.title }}</span>
          <button class="mdi-sidebar-toggle" :title="collapsed ? '메뉴 펼치기' : '메뉴 접기'" @click="collapsed = !collapsed">
            {{ collapsed ? '»' : '«' }}
          </button>
        </div>
        <ul v-if="!collapsed || drawerOpen" class="mdi-sidebar-list">
          <li v-for="s in group.children" :key="s.key">
            <button
              :class="(activeKeys.includes(s.key) ? 'active' : '') + (tabs.some((t) => t.key === s.key) ? ' open' : '')"
              @click="openScreen(s, group); drawerOpen = false"
            >
              {{ s.icon }} {{ s.title }}
            </button>
            <!-- 닫기 — 열려 있는 화면에만. 모바일은 탭바가 없어 여기가 유일한 닫기 수단이다 -->
            <button v-if="tabs.some((t) => t.key === s.key)" type="button" class="mdi-sidebar-close"
              :title="`${s.title} 닫기`" :aria-label="`${s.title} 닫기`" @click="closeScreenFromMenu(s)">×</button>
          </li>
        </ul>
      </aside>

      <main class="mdi-main">
        <MocaVueMdi
          ref="mdiRef"
          :tabs="tabs"
          empty-hint="좌측 메뉴에서 화면을 선택하면 탭으로 열립니다"
          @tab-close="(key) => (tabs = tabs.filter((t) => t.key !== key))"
          @active-change="(keys) => (activeKeys = keys)"
        />
      </main>
    </div>
  </div>
</template>
