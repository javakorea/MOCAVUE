# @teammoca/vue-mdi

MOCA Vue MDI — 좌우 화면분할 + 탭 드래그 이동 MDI 탭 셸. React 판 `@teammoca/react-mdi` 와 같은 계약.

```vue
<MocaVueMdi ref="mdi" :tabs="tabs" empty-hint="메뉴에서 화면을 여세요"
  @tab-close="(key) => (tabs = tabs.filter((t) => t.key !== key))"
  @active-change="(keys) => (activeKeys = keys)" />
```

- `tabs`: `[{ key, title, content, pinned? }]` — 부모가 소유. `title` 은 문자열·VNode,
  `content` 는 VNode(`h(Screen, { menuInfo })`) 또는 컴포넌트(+ `contentProps`).
- 이벤트: `tabClose(key)` · `activeChange(keys)` (React 판 `onTabClose` · `onActiveChange`).
- ref: `activate(key)`.
- 탭마다 고정 홀더 div 에 `<Teleport>` 로 그리고 홀더를 패널로 옮긴다 — 패널을 옮겨도 화면이 다시 마운트되지 않아
  그리드 스크롤·선택·입력값이 그대로 남는다.
