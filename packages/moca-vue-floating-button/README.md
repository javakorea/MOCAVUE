# @teammoca/vue-floating-button

MOCA Vue FloatingButton — 화면 위에 떠 있는 원형/알약형 액션 버튼(FAB). React 판 `@teammoca/react-floating-button` 과 같은 속성.

```vue
<MocaVueFloatingButton label="새 글" icon="✏️" position="rb" @click="write" />
```

| 속성 | 설명 |
|---|---|
| `label` | 버튼 글자 — 주면 알약형 |
| `icon` | `'plus'`(기본) · 이미지 경로 · 글리프 문자열 · VNode(`h(...)`). `#icon` 슬롯도 된다 |
| `iconMode` | `'img'`(기본) \| `'mask'` — 경로 아이콘을 currentColor 로 칠하기 |
| `bgColor` / `color` | 배경 / 아이콘·글자 색 |
| `position` | `'rb'`(기본) \| `'lb'` \| `'rt'` \| `'lt'` |
| `absolute` | fixed 대신 부모 기준 절대배치 |
| `draggable` | 꾹 눌러(350ms) 드래그 이동 (기본 true) |
| `className` / `title` / `ariaLabel` | 외형·접근성 |

이벤트: `click` (React 판 `onClick`).
