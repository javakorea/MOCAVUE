<script setup>
import { computed, isVNode, onBeforeUnmount, ref, watch } from 'vue'
import './MocaVueFloatingButton.css'

// MOCA Vue FloatingButton — 화면 위에 떠 있는 원형/알약형 액션 버튼(FAB)
// (MOCA floatingButton.js 이식 · React 판 MocaReactFloatingButton 과 같은 속성)
//
// - 기본 위치는 우하단(fixed), position 으로 4모서리 지정. absolute 를 주면 fixed 대신
//   부모(positioned ancestor) 기준 절대배치가 된다 — 레이아웃 안에 넣는 버튼용.
// - label 을 주면 아이콘 옆에 텍스트가 붙는 확장형(알약)이 되고, 생략하면 아이콘만 원형.
// - icon 해석 (MOCA 동일 + Vue 확장):
//     ① 'plus'(기본)      = 내장 SVG — stroke currentColor 라 color 를 따라간다
//     ② '/' 나 '.' 포함    = 이미지 경로 <img>. iconMode="mask" 면 CSS mask 로
//                           currentColor 를 채워 그린다(파일 아이콘도 색·테마 자동 추종)
//     ③ 그 외 문자열       = 글리프 텍스트 그대로 출력(이모지 '✏️' 등)
//     ④ VNode(h(...))     = 그대로 렌더 (React 판의 ReactNode 자리). #icon 슬롯도 된다
// - 색: bgColor(배경) / color(아이콘·글자) — 기본은 테마 토큰이라 라이트/다크 자동 추종.
//
// ── 드래그 이동 (기본 켜짐, :draggable="false" 로 끔 — MOCA _bindDrag 이식) ──
//   꾹 누르면(350ms) 드래그 모드로 전환돼 버튼을 옮길 수 있다(마우스·터치 공통, Pointer
//   Events). 짧은 탭/클릭은 그대로 click. 누른 채 8px 이상 움직이면 드래그 의도가
//   아니라고 보고 대기를 취소한다. 드래그로 이동한 직후의 click 은 무시한다.
//
// props : label · icon · iconMode · bgColor · color · position · absolute · draggable · className · title · ariaLabel
// emits : click (React 판 onClick — @click 또는 :onClick 둘 다 된다)

const props = defineProps({
  label: String,
  icon: { type: [String, Object], default: 'plus' },
  iconMode: { type: String, default: 'img' },
  bgColor: String,
  color: String,
  position: { type: String, default: 'rb' },
  absolute: { type: Boolean, default: false },
  draggable: { type: Boolean, default: true },
  className: String,
  title: String,
  ariaLabel: String,
})
const emit = defineEmits(['click'])

const HOLD_MS = 350 // 꾹 누름 판정(ms) — MOCA 동일
const CANCEL_PX = 8 // 대기 중 이 이상 움직이면 드래그 의도 아님 — MOCA 동일

const elRef = ref(null)
let moved = false // 드래그로 이동했으면 이어지는 click 무시

// ── 꾹 눌러 드래그 이동 (MOCA _bindDrag/_moveTo 이식 — Pointer Events) ──
let unbind = null
const bind = () => {
  unbind?.()
  unbind = null
  const el = elRef.value
  if (!props.draggable || !el) return
  let timer = null, sx = 0, sy = 0, dragging = false
  const clamp = (v, range) => Math.max(0, Math.min(v, range))

  const moveTo = (cx, cy) => {
    const r = el.getBoundingClientRect()
    let x = cx - r.width / 2
    let y = cy - r.height / 2
    const vx = window.innerWidth - r.width // 화면 기준 이동 여지
    const vy = window.innerHeight - r.height
    if (getComputedStyle(el).position === 'absolute' && el.offsetParent) {
      const op = el.offsetParent
      const pr = op.getBoundingClientRect()
      const rx = op.clientWidth - r.width // 부모 안에서의 이동 여지
      const ry = op.clientHeight - r.height
      // 부모가 버튼보다 작으면 그 축은 화면 기준으로 클램프한다(React 판 2026-08-19 실측 주석 참조)
      x = rx >= 0 ? clamp(x - pr.left, rx) : clamp(x, vx) - pr.left
      y = ry >= 0 ? clamp(y - pr.top, ry) : clamp(y, vy) - pr.top
    } else {
      x = clamp(x, vx)
      y = clamp(y, vy)
    }
    el.style.left = `${x}px`
    el.style.top = `${y}px`
    el.style.right = 'auto'
    el.style.bottom = 'auto'
  }

  const onDown = (e) => {
    if (!e.isPrimary) return
    sx = e.clientX
    sy = e.clientY
    moved = false
    timer = setTimeout(() => {
      dragging = true
      el.classList.add('mrf-dragging')
      try { el.setPointerCapture(e.pointerId) } catch { /* 포인터 소멸 등 — 드래그만 무산 */ }
    }, HOLD_MS)
  }
  const onMove = (e) => {
    if (!dragging) {
      if (timer && (Math.abs(e.clientX - sx) > CANCEL_PX || Math.abs(e.clientY - sy) > CANCEL_PX)) {
        clearTimeout(timer)
        timer = null
      }
      return
    }
    moved = true
    moveTo(e.clientX, e.clientY)
  }
  const onEnd = () => {
    if (timer) { clearTimeout(timer); timer = null }
    if (dragging) { dragging = false; el.classList.remove('mrf-dragging') }
  }
  const onCtx = (e) => e.preventDefault() // 모바일 길게누름 컨텍스트메뉴 차단(드래그와 충돌)

  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onEnd)
  el.addEventListener('pointercancel', onEnd)
  el.addEventListener('contextmenu', onCtx)
  unbind = () => {
    if (timer) clearTimeout(timer)
    el.removeEventListener('pointerdown', onDown)
    el.removeEventListener('pointermove', onMove)
    el.removeEventListener('pointerup', onEnd)
    el.removeEventListener('pointercancel', onEnd)
    el.removeEventListener('contextmenu', onCtx)
  }
}
watch([elRef, () => props.draggable], bind, { flush: 'post' })
onBeforeUnmount(() => unbind?.())

const handleClick = () => {
  if (moved) { moved = false; return } // 드래그 직후 click 무시
  emit('click')
}

// 아이콘 — 헤더 주석의 4형태 해석
const iconKind = computed(() => {
  const ic = props.icon
  if (isVNode(ic)) return 'vnode'
  if (ic === 'plus') return 'plus'
  if (String(ic).includes('/') || String(ic).includes('.')) return props.iconMode === 'mask' ? 'mask' : 'img'
  return 'txt'
})
const IconNode = (p) => p.node
IconNode.props = ['node']

// 위치 — 기본 우하단(rb, CSS). 나머지 3모서리는 인라인으로 뒤집는다 (MOCA 동일)
const rootStyle = computed(() => {
  const s = {}
  if (props.position === 'lb' || props.position === 'lt') { s.left = '18px'; s.right = 'auto' }
  if (props.position === 'rt' || props.position === 'lt') { s.top = '18px'; s.bottom = 'auto' }
  if (props.bgColor) s.background = props.bgColor
  if (props.color) s.color = props.color
  return s
})
</script>

<template>
  <div
    ref="elRef"
    :class="`mrf${label ? ' mrf-ext' : ''}${absolute ? ' mrf-abs' : ''}${className ? ` ${className}` : ''}`"
    :style="rootStyle"
    role="button"
    tabindex="0"
    :title="title"
    :aria-label="label ?? ariaLabel ?? 'action'"
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <span class="mrf-icon">
      <slot name="icon">
        <IconNode v-if="iconKind === 'vnode'" :node="icon" />
        <svg v-else-if="iconKind === 'plus'" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        </svg>
        <span v-else-if="iconKind === 'mask'" class="mrf-icon-mask" :style="{ '--mrf-icon': `url('${icon}')` }" />
        <img v-else-if="iconKind === 'img'" class="mrf-icon-img" :src="icon" alt="" />
        <span v-else class="mrf-icon-txt">{{ icon }}</span>
      </slot>
    </span>
    <span v-if="label" class="mrf-label">{{ label }}</span>
  </div>
</template>
