# 강의 재분석 보강 working dataset v1

3급 강의(1~6강)의 영상·PDF·DOCX를 다시 분석해 기존 데이터에 없던 문제와
교정 표현을 모은 자료다. 결정 근거는
[DECISIONS.md](../../../docs/DECISIONS.md)의 `D-040`이다.

| 파일 | 내용 | 개수 |
|---|---|---:|
| `questions.json` | 추가 문제(Part 3 11개, Part 4 5개, Part 5 5개) | 21 |
| `reference-answers.json` | 추가 문제의 프로젝트 작성 참고 답안 | 21 |
| `mistakes.json` | 강의에서 교정된 표현 | 26 |
| `sources.json`, `source-references.json` | 문제·교정별 출처 위치 | - |

## 상태와 한계

- 전부 검수 전이다. 문제는 `raw`, 나머지는 `review_needed`다.
- `question_type`의 `강의 기출`은 강의용 문서나 수강생이 공유한 문제라는
  뜻이다. 공식 기출로 확인하지 못했다. `강의 교재`는 강의 슬라이드나 화면에
  나온 교재의 문제다.
- 문제의 병음과 한국어 뜻은 프로젝트가 붙였다. 참고 답안은 강의 답변을 옮긴
  것이 아니라 새로 쓴 것이며, 작성 기준은
  [reference-answers-v1](../reference-answers-v1/README.md)과 같다.
- 교정 표현은 수강생을 식별할 정보를 빼고 짧게 정리했다. 원문에서 바꾼 점은
  `adaptation_note`에 적었다. 교정 이유는 강사 설명을 요약한 것이다.
- 영상의 중국어 음성은 자동 받아쓰기가 부정확해 문서와 화면을 우선했다.
  음성을 근거로 정리한 항목은 `adaptation_note`로 구분한다.
- 원본 영상·PDF·DOCX는 저장소에 넣지 않았고 공개 권리는 확인하지 않았다.
- 미용실 파마 이야기(Part 7)는 그림이 없어 넣지 않았다.

`src/data/lectureReview.test.ts`가 중복, 출처 누락, 병음 글자 수를 확인한다.
