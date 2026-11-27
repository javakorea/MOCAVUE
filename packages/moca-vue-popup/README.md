# @teammoca/vue-popup

MOCA Vue Popup — 화면(컴포넌트)을 모달로 띄우고 결과를 받는다. React 판 `@teammoca/react-popup` 과 같은 함수.

```js
import { popup, MocaVuePopupHost } from '@teammoca/vue-popup'
// App.vue 에 <MocaVuePopupHost /> 한 번
const row = await popup.open(PopItemSearch, { title: '품목 검색', width: 640, data: { keyword } })
popup.open(PopItemSearch, { title: '품목 검색', callback: (row) => setItem(row) })
popup.closeAll()
```

팝업 화면은 `defineProps(['data', 'close'])` 로 받는다 — `close(결과)` = 확정, `close()` = 취소(콜백 미발화).
옵션: `title · width · height · modal(기본 true) · draggable(기본 true) · data · callback`. ESC 는 맨 위 팝업을 취소로 닫는다.
