from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from build_pinyin_corrections import (  # noqa: E402
    DEFAULT_OUTPUT,
    build_corrections,
    review_pinyin,
)

SCRIPT = ROOT / "scripts" / "build_pinyin_corrections.py"
FULL_IMPORT = ROOT / "data" / "working" / "full-import-v1"


class ReviewPinyinTest(unittest.TestCase):
    def test_polyphones_follow_word_context(self) -> None:
        self.assertEqual(
            review_pinyin("你们公司成立多长时间了？", "nǐ men gōng sī chéng lì duō zhǎng shí jiān le ？"),
            "nǐ men gōng sī chéng lì duō cháng shí jiān le ？",
        )
        self.assertEqual(
            review_pinyin("请求降低音量。", "qǐng qiú xiáng dī yīn liàng 。"),
            "qǐng qiú jiàng dī yīn liàng 。",
        )
        self.assertEqual(
            review_pinyin("李部长的电话", "lǐ bù zhǎng de diàn huà"),
            "lǐ bù zhǎng de diàn huà",
        )

    def test_yi_and_bu_tone_sandhi(self) -> None:
        self.assertEqual(review_pinyin("一共", "yī gòng"), "yí gòng")
        self.assertEqual(review_pinyin("一天", "yī tiān"), "yì tiān")
        self.assertEqual(review_pinyin("第一名", "dì yì míng"), "dì yī míng")
        self.assertEqual(review_pinyin("一零三", "yī líng sān"), "yī líng sān")
        self.assertEqual(review_pinyin("说一说", "shuō yī shuō"), "shuō yi shuō")
        self.assertEqual(review_pinyin("同一个", "tóng yī gè"), "tóng yī gè")
        self.assertEqual(review_pinyin("还不下班", "hái bù xià bān"), "hái bú xià bān")
        self.assertEqual(review_pinyin("不想去", "bù xiǎng qù"), "bù xiǎng qù")

    def test_neutral_tone_and_erhua(self) -> None:
        self.assertEqual(
            review_pinyin("你叫什么名字？", "nǐ jiào shén me míng zì ？"),
            "nǐ jiào shén me míng zi ？",
        )
        self.assertEqual(
            review_pinyin("猫在哪儿？", "māo zài nǎ ér ？"), "māo zài nǎr ？"
        )
        self.assertEqual(
            review_pinyin("幼儿园", "yòu ér yuán"), "yòu ér yuán"
        )

    def test_latin_runs_are_kept_together(self) -> None:
        self.assertEqual(
            review_pinyin("你一般AA制吗？", "nǐ yì bān A A zhì ma ？"),
            "nǐ yì bān AA zhì ma ？",
        )


class CorrectionOverlayTest(unittest.TestCase):
    def test_committed_overlay_is_current(self) -> None:
        result = subprocess.run(
            [sys.executable, str(SCRIPT), "--validate-only"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_overlay_matches_working_import_and_changes_only_pinyin(self) -> None:
        overlay = json.loads(DEFAULT_OUTPUT.read_text(encoding="utf-8"))
        self.assertEqual(overlay, build_corrections())
        questions = {
            item["question_id"]: item
            for item in json.loads(
                (FULL_IMPORT / "questions.json").read_text(encoding="utf-8")
            )
        }
        keys = [(item["target_type"], item["target_id"], item["field"]) for item in overlay]
        self.assertEqual(len(keys), len(set(keys)))
        for item in overlay:
            self.assertNotEqual(item["original"], item["corrected"])
            self.assertIn(item["change_kind"], {"corrected", "added"})
            if item["target_type"] == "question":
                source = questions[item["target_id"]]
                self.assertEqual(source["question_pinyin"], item["original"])
                self.assertEqual(source["question_zh"], item["text_zh"])
            if item["change_kind"] == "added":
                self.assertEqual(item["original"], "")


if __name__ == "__main__":
    unittest.main()
