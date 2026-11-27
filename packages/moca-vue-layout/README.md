# @teammoca/vue-layout

MOCA Vue Layout — `layout="{방향}{토큰:토큰…}"` 하나로 자식(칸)을 반응형 분할. React 판 `@teammoca/react-layout` 과 같은 문법·속성.

```vue
<MocaVueLayout layout="vfit:auto">
  <ComTitle :menu="menuInfo" />
  <MocaVueGrid :columns="cols" :data="rows" />
</MocaVueLayout>
```

- 방향: `v`(세로, 기본) · `h`(가로). 토큰: 숫자(비율, 0 = 접기) · `숫자px`(고정) · `fit`(내용 크기) · `auto`(남은 공간).
- 칸 = 기본 슬롯의 최상위 노드 하나하나(v-for 로 만든 것도 펼쳐서 센다. 주석·공백은 제외).
- 속성: `layout` · `width` · `height` · `gap`(기본 15) · `mobileHeights` · `debug` · `wireframeButton`(기본 true).
- ref: `setRatio(spec)` — `setRatio('7:3')` 방향 유지 / `setRatio('h0:10')` 방향 포함.
- 골격 미리보기: Alt+L 또는 우하단 버튼.
- Vue 판 추가 동작: 비율이 바뀌면 `window` 에 `resize` 를 쏜다 — 칸 안 그리드·차트가 새 크기로 맞춘다.
