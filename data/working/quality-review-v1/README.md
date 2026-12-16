# quality-review-v1

2026-12 데이터 품질 점검에서 나온 working 교정 overlay다. 사람 검수를 거친
`reviewed` 데이터가 아니다.

## pinyin-corrections.json

- 생성: `python3 scripts/build_pinyin_corrections.py`
- 검증: `python3 scripts/build_pinyin_corrections.py --validate-only`
- 입력: `data/working/full-import-v1/`, `data/working/course-import-v1/`
- 직접 편집하지 않는다. 규칙과 단어 목록은 스크립트 안에 있다.

각 항목은 대상(`target_type`, `target_id`, `field`), 중국어 원문(`text_zh`),
원래 병음(`original`), 교정 병음(`corrected`), `change_kind`를 담는다.

- `corrected`: 원래 병음이 틀려 교정한 것 (140개)
- `added`: 병음이 비어 있던 `LearningExpression`에 채운 것 (34개)

앱은 fixture를 읽을 때(`src/data/pinyinCorrections.ts`) 현재 값이 `original`과
같을 때만 `corrected`로 바꾼다. 원본과 fixture 파일은 그대로다. 점검 내용은
`docs/DATA_QUALITY_AUDIT_2026-12.md`에 있다.
