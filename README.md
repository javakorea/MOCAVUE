# MOCA Vue

MOCA 프레임워크의 Vue 3 구현체. MOCA React(`javakorea/MOCAREACT`)와 **같은 패키지 구성 · 같은 API 이름**으로 만든다 —
React 판에서 Vue 판으로 옮길 때 속성·함수 이름을 바꾸지 않게 하는 것이 목표다.

- 데모 앱: `src/` (Vue 3 `<script setup>` + Vite)
- 패키지: `packages/moca-vue-*` (npm `@teammoca/vue-*`)
- 라이선스: [MIT](LICENSE)

## 실행

```bash
npm install
npm run dev      # http://localhost:5174 (React 판 5173 과 같이 띄울 수 있게 5174)
npm run build    # dist/
```

**MOCA Vue Studio**(브라우저에서 화면을 만드는 웹 IDE)는 `npm run dev` 뒤 http://localhost:5174/studio.html — 쓰는 법은 가이드 7절,
컴포넌트 API 목록(자동완성의 원본)은 `docs/catalog.js`.

데이터 화면(사용자 목록)은 MOCA 서버(8080)를 쓴다 — Vite 프록시가 `/common` 을 8080 으로 넘긴다.
서버가 없으면 로그인 화면의 **[서버 없이 둘러보기]** 로 샘플 화면(그리드·레이아웃·달력·차트·검색 콤보·메시지박스·팝업 등)을 볼 수 있다.

## 패키지 (11종 — MOCA React 와 같은 구성)

| 패키지 | 내보내는 것 | React 판 |
|---|---|---|
| `@teammoca/vue-layout` | `MocaVueLayout` | `MocaReactLayout` |
| `@teammoca/vue-grid` | `MocaVueGrid` | `MocaReactGrid` |
| `@teammoca/vue-mdi` | `MocaVueMdi` | `MocaReactMdi` |
| `@teammoca/vue-popup` | `popup`, `MocaVuePopupHost` | `popup`, `MocaReactPopupHost` |
| `@teammoca/vue-msgbox` | `msgbox`, `MocaVueMsgHost` | `msgbox`, `MocaReactMsgHost` |
| `@teammoca/vue-tran` | `tran`, `configureTran`, `useSelect` | 같은 이름 |
| `@teammoca/vue-floating-button` | `MocaVueFloatingButton` | `MocaReactFloatingButton` |
| `@teammoca/vue-input-calendar` | `MocaVueInputCalendar` · `MocaVueMultiCalendar` · `MocaVueCalendar` · `mdate` | 같은 구성 |
| `@teammoca/vue-search-combo` | `MocaVueSearchCombo` | `MocaReactSearchCombo` |
| `@teammoca/vue-echart` | `MocaVueEchart` | `MocaReactEchart` |
| `@teammoca/vue-schedule-calendar` | `MocaVueScheduleCalendar` | `MocaReactScheduleCalendar` |

## React → Vue 이름 대응 규칙

| React | Vue |
|---|---|
| 컴포넌트 `MocaReactX` | `MocaVueX` |
| 콜백 속성 `onRowSelected={fn}` | 이벤트 `@row-selected="fn"` (`:onRowSelected="fn"` 도 된다) |
| `ref.current.setRatio()` | `ref.value.setRatio()` (defineExpose) |
| ReactNode (`<b>…</b>`) | VNode (`h('b', …)`) 또는 슬롯 |
| CSS class `mrg-* · mrm-* · mrl-* · mmb-* · mrp-* · mrf-*` | **그대로** — 테마·디자인을 React 판과 같이 쓴다 |

## 후원

MOCA는 개인이 만들고 있습니다. 도움이 되셨다면 후원으로 개발을 이어 갈 수 있게 해 주세요.

[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-ea4aaa?logo=githubsponsors)](https://github.com/sponsors/javakorea)

→ <https://github.com/sponsors/javakorea>

## 라이선스

[MIT](LICENSE) © teammoca
