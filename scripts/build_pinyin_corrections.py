#!/usr/bin/env python3
"""Build the reviewed pinyin correction overlay for working fixtures.

The raw workbook carries per-character pinyin that ignores word context
(polyphones, neutral tones, 一/不 tone sandhi, erhua). This builder never edits
the raw workbook, the full import, or any app fixture. It reads the working
import, applies the reviewed rules below, and writes only the differences to
`data/working/quality-review-v1/pinyin-corrections.json`. The app applies that
overlay when it loads a fixture, so the original value stays traceable.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
FULL_IMPORT = ROOT / "data" / "working" / "full-import-v1"
COURSE_IMPORT = ROOT / "data" / "working" / "course-import-v1"
DEFAULT_OUTPUT = (
    ROOT / "data" / "working" / "quality-review-v1" / "pinyin-corrections.json"
)

# word -> one syllable per character.
# "=" keeps the current syllable, "" drops it (erhua merged into the previous one).
WORD_READINGS: dict[str, str] = {
    # polyphones read by context
    "多长": "= cháng",
    "长椅": "cháng =",
    "长途": "cháng =",
    "重新": "chóng =",
    "降低": "jiàng =",
    "教我": "jiāo =",
    "落在": "là =",
    "生病了": "= = le",
    "准备得": "= = de",
    "过得": "= de",
    "干的": "gān =",
    "电子": "= zǐ",
    "第一": "= yī",
    "谁": "shéi",
    # erhua
    "哪儿": "nǎr ",
    "这儿": "zhèr ",
    "那儿": "nàr ",
    "一点儿": "= diǎnr ",
    "有点儿": "= diǎnr ",
    "一会儿": "= huìr ",
    # neutral tone words
    "名字": "= zi",
    "时候": "= hou",
    "地方": "= fang",
    "喜欢": "= huan",
    "朋友": "= you",
    "漂亮": "= liang",
    "头发": "= fa",
    "告诉": "= su",
    "休息": "= xi",
    "东西": "= xi",
    "认识": "= shi",
    "关系": "= xi",
    "消息": "= xi",
    "舒服": "= fu",
    "衣服": "= fu",
    "妈妈": "= ma",
    "爸爸": "= ba",
    "哥哥": "= ge",
    "姐姐": "= jie",
    "弟弟": "= di",
    "妹妹": "= mei",
    "奶奶": "= nai",
    "爷爷": "= ye",
    "行李": "= li",
    "葡萄": "= tao",
    "爱人": "= ren",
    "孩子": "= zi",
    "桌子": "= zi",
    "椅子": "= zi",
    "帽子": "= zi",
    "裤子": "= zi",
    "鞋子": "= zi",
    "房子": "= zi",
    "屋子": "= zi",
    "橘子": "= zi",
    "学生": "= sheng",
    "先生": "= sheng",
    "晚上": "= shang",
    "早上": "= shang",
    "地上": "= shang",
    "路上": "= shang",
    "墙上": "= shang",
    "车上": "= shang",
    "桌子上": "= zi shang",
    "长椅上": "cháng = shang",
    "打扮": "= ban",
    "困难": "= nan",
    "部分": "= fen",
    "多少": "= shao",
    "左边": "= bian",
    "右边": "= bian",
    "外边": "= bian",
    "出来": "= lai",
    "起来": "= lai",
    "回来": "= lai",
    "谢谢": "= xie",
    "说说": "= shuo",
    "谈谈": "= tan",
    "这个": "= ge",
    "那个": "= ge",
    "哪个": "= ge",
    "还是": "= shi",
    "差不多": "= bu =",
    "对不起": "= bu =",
    "怎么": "= me",
    "什么": "= me",
    "我们": "= men",
    "你们": "= men",
    "他们": "= men",
    "人们": "= men",
    # aspect particle 过
    "养过": "= guo",
    "见过": "= guo",
    "称赞过": "= = guo",
}
MAX_WORD_LENGTH = max(len(word) for word in WORD_READINGS)
DIGITS = "零一二三四五六七八九十"
KEEP_FIRST_TONE_AFTER = "第同统唯之万"
TONE_MARKS = {
    **dict.fromkeys("āēīōūǖ", 1),
    **dict.fromkeys("áéíóúǘ", 2),
    **dict.fromkeys("ǎěǐǒǔǚ", 3),
    **dict.fromkeys("àèìòùǜ", 4),
}
HANZI = re.compile(r"[一-鿿]")

# Expressions whose source pinyin cell was empty. Written by hand in this review.
ADDED_EXPRESSION_PINYIN: dict[str, str] = {
    "le-course-001": "Wǒ jiào XX.",
    "le-course-002": "Wǒ jiā yǒu XX kǒu rén.",
    "le-course-003": "Wǒ zài XX gōngzuò.",
    "le-course-004": "Gēge bǐ dìdi gèng gāo.",
    "le-course-005": "Jīntiān méiyǒu zuótiān lěng.",
    "le-course-006": "Gōngsī fùjìn yǒu hěn duō cāntīng.",
    "le-course-007": "Miànbāo zài niúnǎi pángbiān.",
    "le-course-008": "Xiāngjiāo gèng zhòng.",
    "le-course-009": "Bú shì, tā zài tiàowǔ.",
    "le-course-010": "Dāngrán kěyǐ.",
    "le-course-011": "Méi wèntí.",
    "le-course-012": "Bù hǎoyìsi, wǒ xiànzài hěn máng.",
    "le-course-013": "Qǐng děng yíxià.",
    "le-course-014": "Nǐ néng bāng wǒ yí gè máng ma?",
    "le-course-015": "Xièxie, búyòng le.",
    "le-course-019": "Jiéguǒ chūlai dehuà, wǒ mǎshàng gàosu nǐ.",
    "le-course-020": "Zài jiā zuò cài yòu shěng qián yòu jiànkāng.",
    "le-course-021": "Wǒ yǒu hěn duō yòng wàiyǔ de jīhuì.",
    "le-course-022": "Yí bùfen cúnqián hé tóuzī.",
    "le-course-023": "Wǒ juéde yǒu lì yǒu bì.",
    "le-course-024": "Gēnjù qíngkuàng bù yíyàng.",
    "le-course-025": "Wǒ bǐjiào zàiyì jiàgé.",
    "le-course-026": "Wǒ yì yǒu shíjiān, jiù qù shūdiàn.",
    "le-course-027": "Wǒ gèng xǐhuan qiūtiān.",
    "le-course-028": "Wǒ juéde qiūtiān hěn shìhé lǚxíng.",
    "le-course-029": "Qízhōng wǒ zuì mǎnyì de shì gōngsī shítáng.",
    "le-course-030": "Duì wǒ lái shuō, hěn yǒu yìyì.",
    "le-course-031": "Wǒ juéde mǎi èrshǒuhuò hěn huásuàn.",
    "le-course-032": "Wǒ xiǎng qù nǎr jiù qù nǎr.",
    "le-course-033": "Yìbiān lǚxíng, yìbiān xué Hànyǔ.",
    "le-course-034": "Dì-yī, gōngzī hé fúlì dàiyù.",
    "le-course-035": "Wǒmen kěyǐ hùbǔ.",
    "le-course-036": "Dì-yī, wǒ juéde rénmen yīnggāi tígāo ānquán yìshí.",
    "le-course-037": "Yǐshàng shì wǒ de xiǎngfǎ.",
}


class CorrectionError(RuntimeError):
    """Raised when the working import no longer matches the reviewed rules."""


def split_text(text: str) -> list[tuple[str, str]]:
    """Split Chinese text into ("h", hanzi), ("o", latin run), ("p", punctuation)."""
    tokens: list[tuple[str, str]] = []
    buffer = ""

    def flush() -> None:
        nonlocal buffer
        if buffer:
            tokens.append(("o", buffer))
        buffer = ""

    for char in text:
        if HANZI.match(char):
            flush()
            tokens.append(("h", char))
        elif char.isspace():
            flush()
        elif char.isalnum():
            buffer += char
        else:
            flush()
            tokens.append(("p", char))
    flush()
    return tokens


def tone_of(syllable: str) -> int:
    for char in syllable:
        if char in TONE_MARKS:
            return TONE_MARKS[char]
    return 0


def align(tokens: list[tuple[str, str]], syllables: list[str]) -> list[str]:
    if len(tokens) == len(syllables):
        return list(syllables)
    merged: list[str] = []
    index = 0
    for kind, value in tokens:
        if kind == "o":
            run = ""
            while index < len(syllables) and len(run) < len(value):
                run += syllables[index]
                index += 1
            merged.append(run)
        else:
            if index >= len(syllables):
                raise CorrectionError("pinyin is shorter than the Chinese text")
            merged.append(syllables[index])
            index += 1
    if index != len(syllables) or len(merged) != len(tokens):
        raise CorrectionError("pinyin does not align with the Chinese text")
    return merged


def review_pinyin(text: str, pinyin: str) -> str:
    """Return the reviewed pinyin for one Chinese sentence."""
    tokens = split_text(text)
    syllables = align(tokens, pinyin.split())
    citation = list(syllables)
    count = len(tokens)
    locked = [False] * count

    index = 0
    while index < count:
        if tokens[index][0] != "h":
            index += 1
            continue
        matched = False
        for length in range(min(MAX_WORD_LENGTH, count - index), 0, -1):
            window = tokens[index : index + length]
            if any(kind != "h" for kind, _ in window):
                continue
            word = "".join(value for _, value in window)
            reading = WORD_READINGS.get(word)
            if reading is None:
                continue
            parts = reading.split(" ")
            if len(parts) != length:
                raise CorrectionError(f"reading length mismatch for {word}")
            for offset, part in enumerate(parts):
                if part == "=":
                    continue
                syllables[index + offset] = part
                locked[index + offset] = True
            index += length
            matched = True
            break
        if not matched:
            index += 1

    def hanzi_at(position: int) -> str | None:
        if 0 <= position < count and tokens[position][0] == "h":
            return tokens[position][1]
        return None

    for position in range(count):
        char = hanzi_at(position)
        if locked[position] or char not in ("一", "不"):
            continue
        previous = hanzi_at(position - 1)
        following = hanzi_at(position + 1)
        repeated = previous is not None and previous == following
        if char == "一":
            if repeated and previous not in DIGITS:
                syllables[position] = "yi"
            elif previous is not None and (
                previous in KEEP_FIRST_TONE_AFTER or previous in DIGITS
            ):
                syllables[position] = "yī"
            elif following is None or following in DIGITS[:10]:
                syllables[position] = "yī"
            else:
                syllables[position] = (
                    "yí" if tone_of(citation[position + 1]) == 4 else "yì"
                )
        else:
            if repeated:
                syllables[position] = "bu"
            elif following is None:
                syllables[position] = "bù"
            else:
                syllables[position] = (
                    "bú" if tone_of(citation[position + 1]) == 4 else "bù"
                )

    return " ".join(part for part in syllables if part)


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def build_corrections() -> list[dict[str, str]]:
    corrections: list[dict[str, str]] = []

    def review(target_type: str, target_id: str, field: str, text: str, pinyin: str):
        if not pinyin:
            return
        corrected = review_pinyin(text, pinyin)
        if corrected != pinyin:
            corrections.append(
                {
                    "target_type": target_type,
                    "target_id": target_id,
                    "field": field,
                    "text_zh": text,
                    "original": pinyin,
                    "corrected": corrected,
                    "change_kind": "corrected",
                }
            )

    for item in read_json(FULL_IMPORT / "questions.json"):
        review(
            "question",
            item["question_id"],
            "question_pinyin",
            item["question_zh"],
            item.get("question_pinyin", ""),
        )
    for item in read_json(FULL_IMPORT / "visual-questions.json"):
        review(
            "visual_question",
            item["visual_question_id"],
            "question_pinyin",
            item["question_zh"],
            item.get("question_pinyin", ""),
        )
    for item in read_json(FULL_IMPORT / "model-answers.json"):
        review(
            "model_answer",
            item["answer_id"],
            "answer_pinyin",
            item["answer_zh"],
            item.get("answer_pinyin", ""),
        )

    expressions = {
        item["expression_id"]: item
        for item in read_json(COURSE_IMPORT / "learning-expressions.json")
    }
    for expression_id, pinyin in ADDED_EXPRESSION_PINYIN.items():
        expression = expressions.get(expression_id)
        if expression is None:
            raise CorrectionError(f"unknown LearningExpression: {expression_id}")
        if expression["language"].get("pinyin"):
            raise CorrectionError(
                f"{expression_id} already has pinyin; remove the manual entry"
            )
        corrections.append(
            {
                "target_type": "learning_expression",
                "target_id": expression_id,
                "field": "pinyin",
                "text_zh": expression["language"]["zh"],
                "original": "",
                "corrected": pinyin,
                "change_kind": "added",
            }
        )

    return sorted(
        corrections, key=lambda item: (item["target_type"], item["target_id"])
    )


def render(corrections: list[dict[str, str]]) -> str:
    return json.dumps(corrections, ensure_ascii=False, indent=2) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--validate-only", action="store_true")
    arguments = parser.parse_args()

    try:
        rendered = render(build_corrections())
    except CorrectionError as error:
        print(f"pinyin corrections invalid: {error}", file=sys.stderr)
        return 1

    if arguments.validate_only:
        if (
            not arguments.output.exists()
            or arguments.output.read_text(encoding="utf-8") != rendered
        ):
            print(
                "pinyin corrections are stale; run npm run fixture:pinyin-corrections",
                file=sys.stderr,
            )
            return 1
        print(f"pinyin corrections valid: {len(json.loads(rendered))} entries")
        return 0

    arguments.output.parent.mkdir(parents=True, exist_ok=True)
    arguments.output.write_text(rendered, encoding="utf-8")
    print(f"pinyin corrections written: {len(json.loads(rendered))} entries")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
