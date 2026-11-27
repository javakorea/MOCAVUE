import { ref, toValue, watch, onScopeDispose } from 'vue'
import tran from './tran.js'

// useSelect — queryId 조회를 화면에서 선언적으로 쓰는 컴포저블 (React 판 useSelect 와 같은 계약).
// MOCA 는 onpageload 에서 tran.exe 를 부르고 콜백에서 setValue 했지만, Vue 는
// "이 화면은 이 데이터를 쓴다"고 선언하고 로딩/오류 상태를 함께 받는다.
//
//   const cond = reactive({ REGION_NM: '' })
//   const { rows, loading, error, reload } = useSelect('selectTdemoSaleDtlList', cond)
//
// - params 는 일반 객체 · ref · reactive · getter(() => ({…})) 어느 것이든 된다.
//   내용이 바뀌면 자동 재조회한다(검색조건 변경 = 재조회). 값 비교는 JSON 직렬화 기준이라
//   매번 새 객체를 넘겨도 내용이 같으면 재조회하지 않는다.
// - reload() 는 같은 조건으로 다시 조회(새로고침 버튼용).
// - enabled: false(또는 ref/getter) 면 조회를 미룬다(로그인 전 등).
// - 조건 변경·화면 해제 시 이전 응답은 버린다(늦게 온 응답이 새 결과를 덮지 않게).
// - rows 는 shallowRef 가 아니라 ref 이지만 **배열을 통째로 갈아끼운다** — 그리드는 data 참조가
//   바뀌는 것을 재조회 신호로 본다(MocaVueGrid 의 data 계약).
export function useSelect(queryId, params, { enabled = true } = {}) {
  const rows = ref([])
  const loading = ref(!!toValue(enabled))
  const error = ref(null)
  const nonce = ref(0)
  let seq = 0

  const key = () => JSON.stringify(toValue(params) ?? {}) // 내용 기반 의존성

  const run = () => {
    if (!toValue(enabled)) {
      loading.value = false
      return
    }
    const my = ++seq
    loading.value = true
    error.value = null
    tran
      .select(toValue(queryId), JSON.parse(key()))
      .then((list) => {
        if (my !== seq) return // 늦게 온 응답 폐기
        rows.value = list
        loading.value = false
      })
      .catch((e) => {
        if (my !== seq) return
        error.value = e
        rows.value = []
        loading.value = false
      })
  }

  // 문자열 키로 비교하므로 내용이 같은 새 객체는 다시 조회하지 않는다
  watch(() => [toValue(queryId), key(), !!toValue(enabled), nonce.value].join('\u0001'), run, { immediate: true })
  onScopeDispose(() => { seq++ }) // 화면이 닫힌 뒤 온 응답은 버린다

  const reload = () => { nonce.value++ }
  return { rows, loading, error, reload }
}
