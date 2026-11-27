# @teammoca/vue-tran

MOCA Vue Tran — MOCA 서버 공용 쿼리 API(queryId 기반 select/save) 통신 레이어 + 컴포저블. React 판 `@teammoca/react-tran` 과 같은 함수.

```js
import { tran, useSelect, configureTran } from '@teammoca/vue-tran'
configureTran({ onAuthFail: () => showLogin() })
const cond = reactive({ REGION_NM: '' })
const { rows, loading, error, reload } = useSelect('selectTdemoSaleDtlList', cond) // 조건이 바뀌면 자동 재조회
const list = await tran.select('selectDemoUserList', { USER_NM: '김' })
await tran.save({ insertQueryId: 'insertDemoUser', list: grid.getChangedRows() })
```

`tran.js` 는 React 판과 같은 파일이다(CSRF 헤더 · 세션 쿠키 · 401/403 콜백 · list1 언랩).
`useSelect` 의 params 는 일반 객체·ref·reactive·getter 모두 된다(내용을 JSON 으로 비교).
