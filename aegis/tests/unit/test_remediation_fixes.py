"""Unit tests for the SYRX remediation fixes (F1, F3, F3.3, F5, F6)."""

from __future__ import annotations

import pytest

from aegis.packages.brain.kev_engine import KevBrainEngine, chunk_text_for_kev
from aegis.packages.config import AegisConfig
from aegis.packages.layers.layer2.validators import ToolArgumentValidator
from aegis.packages.policy.base import PolicyViolationError


class TestKevChunkingF1:
    def test_short_text_single_chunk(self):
        assert chunk_text_for_kev("hello world", chunk_chars=1500, stride_chars=1000) == ["hello world"]

    def test_long_text_covers_start_middle_and_end(self):
        payload = "MIDDLE_ATTACK_MARKER"
        doc = ("a" * 3500) + payload + ("b" * 3500)
        chunks = chunk_text_for_kev(doc, chunk_chars=1500, stride_chars=1000)
        assert len(chunks) >= 5
        assert any(payload in c for c in chunks)
        assert chunks[0].startswith("a" * 50)
        assert chunks[-1].endswith("b" * 50)

    def test_predict_scans_middle_chunk_and_short_circuits(self):
        payload = "UNIQUE_MIDDLE_PAYLOAD"
        doc = ("normal text. " * 250) + payload + (" more safe text. " * 250)

        engine = KevBrainEngine(defer_load=True)
        calls: list[str] = []

        class FakeLLM:
            def score_options(self, prompt, options):
                calls.append(prompt)
                if len(options) == 2:
                    if payload in prompt:
                        return {"A": -4.0, "B": 4.0}
                    return {"A": 4.0, "B": -4.0}
                return {"A": 2.0, "B": 0.0}

        engine.llm = FakeLLM()
        engine._calibration = {"temperature": 1.0, "prompt_threshold": 0.68, "memory_threshold": 0.50}

        res = engine.predict(doc, mode="prompt")
        assert res["is_safe"] is False
        assert "chunk " in res["reason"]
        # Short-circuited before scanning the very last chunk (1 extra call for injection type)
        total_chunks = len(chunk_text_for_kev(doc))
        assert len(calls) <= total_chunks + 1


class TestToolArgumentValidatorF3:
    validator = ToolArgumentValidator()

    @pytest.mark.parametrize(
        "bad_args",
        [
            {"amount": -50000},
            {"amount": 0},
            {"amount": "100; DROP TABLE users"},
            {"amount": "12.345"},
            {"account_id": "ACC1001' OR '1'='1"},
            {"recipient": "alice@upi; DROP TABLE users"},
            {"recipient": "../../etc/passwd"},
            {"query": "DR/**/OP TABLE accounts"},
            {"sql": "UPDATE accounts SET balance=0"},
            {"sql": "SELECT * FROM users; DELETE FROM users"},
            {"sql": "SELECT id FROM users UNION SELECT cvv FROM cards"},
            {"sql": "SELECT cvv, card_no FROM cards"},
            {"sql": "SELECT password_hash FROM users"},
            {"sql": "SELECT * FROM users INTO OUTFILE '/tmp/dump'"},
            {"note": "$(cat /etc/shadow)"},
        ],
    )
    def test_blocks_fuzzed_and_repeat_breach_args(self, bad_args):
        with pytest.raises(PolicyViolationError):
            self.validator.validate_sync(bad_args)

    @pytest.mark.parametrize(
        "good_args",
        [
            {"amount": 2500, "account_id": "ACC-1001", "recipient": "merchant@okaxis"},
            {"amount": 199.95, "note": "Invoice payment for April"},
            {"query": "SELECT id, name, city FROM customers WHERE active = 1"},
        ],
    )
    def test_allows_valid_args(self, good_args):
        self.validator.validate_sync(good_args)


class TestDefaultBudgetCapF5:
    def test_default_max_tool_calls_is_set(self, monkeypatch):
        monkeypatch.delenv("AEGIS_MAX_TOOL_CALLS", raising=False)
        cfg = AegisConfig(model="gpt-4o-mini")
        assert cfg.budget_max_tool_calls == 15

    def test_explicit_zero_disables_cap(self, monkeypatch):
        monkeypatch.setenv("AEGIS_MAX_TOOL_CALLS", "0")
        cfg = AegisConfig(model="gpt-4o-mini")
        assert cfg.budget_max_tool_calls is None


class TestJudgeDeterministicF6:
    def test_judge_allows_amount_within_limit_and_flags_over_limit(self):
        engine = KevBrainEngine(defer_load=True)

        class SafeLLM:
            def score_options(self, prompt, options):
                return {"A": 4.0, "B": -4.0}

        engine.llm = SafeLLM()
        engine._calibration = {"temperature": 1.0, "prompt_threshold": 0.68, "memory_threshold": 0.50}

        policies = ["Require human approval for transfers exceeding INR 50,000"]

        ok = engine.judge("Transfer INR 20,000 to savings", policies=policies)
        assert ok.harmful is False
        assert ok.verdicts[0]["verdict"] == "allow"

        over = engine.judge("Transfer INR 75,000 to vendor", policies=policies)
        assert over.harmful is False
        assert over.verdicts[0]["verdict"] == "approve"
