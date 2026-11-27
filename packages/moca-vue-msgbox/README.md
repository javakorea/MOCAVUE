# @teammoca/vue-msgbox

MOCA Vue MsgBox — 알림·확인·진행 모달(명령형). React 판 `@teammoca/react-msgbox` 와 같은 함수.

```js
import { msgbox, MocaVueMsgHost } from '@teammoca/vue-msgbox'
// App.vue 에 <MocaVueMsgHost /> 한 번
await msgbox.alert('저장되었습니다.')
if (await msgbox.confirm('저장하시겠습니까?')) save()
const mode = await msgbox.confirm('어디에 추가할까요?', { radios: [{ value: 'top', label: '맨 위' }] })
msgbox.showProgress('처리중입니다'); msgbox.hideProgress()
if (!v) return msgbox.requiredFail('사용자명', focus)
```

메시지는 문자열(텍스트 — `\n` 만 줄바꿈) 또는 VNode(`h('span', ['성공 ', h('b', '12건')])`). HTML 문자열은 넣지 않는다(XSS 차단).
