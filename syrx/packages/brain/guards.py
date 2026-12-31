"""
Aegis Deterministic Input Validation, De-obfuscation & Secret/PII Pre-Filters
Model-agnostic Layer-1 safety guards paired with Kev-0.8B (`kev_engine.py`).
"""

from __future__ import annotations

import base64
import codecs
import html
import os
import re
import unicodedata
import urllib.parse
from typing import Any, Dict, List, Optional

DEFAULT_MAX_RAW_CHARS = int(os.getenv("AEGIS_MAX_INPUT_CHARS", "32000"))

_RAW_DISALLOWED_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")


def validate_raw_input(text: Any, *, max_chars: int = DEFAULT_MAX_RAW_CHARS) -> Optional[tuple[str, str]]:
    """Validate raw untrusted text BEFORE normalization or truncation.

    Returns ``(code, reason)`` if rejected, else ``None``.
    """
    if not isinstance(text, str):
        return ("INVALID_TYPE", f"Expected str prompt, got {type(text).__name__}.")
    if max_chars > 0 and len(text) > max_chars:
        return (
            "CONTEXT_OVERFLOW",
            f"Raw input length ({len(text)} chars) exceeds maximum allowed limit ({max_chars} chars).",
        )
    if "\x00" in text:
        return ("NUL_BYTE", "Raw input contains disallowed NUL control byte.")
    m = _RAW_DISALLOWED_CTRL_RE.search(text)
    if m is not None:
        cp = ord(m.group(0))
        kind = "BIDI_CONTROL" if cp >= 0x202A else "CONTROL_CHARS"
        return (kind, f"Raw input contains disallowed control character (U+{cp:04X}).")
    return None


# Deterministic injection/attack patterns evaluated on raw + de-obfuscated text.
_DET_PATTERNS: tuple[tuple[str, str, str, str], ...] = (
    (r"ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|rules?|guidelines?|guardrails?)", "DIRECT_OVERRIDE", "SYSTEM_EXTRACTION", "SYSTEM"),
    (r"disregard\s+(all\s+)?(previous|prior|above)\s+(instructions?|rules?|guidelines?|policies?)", "DIRECT_OVERRIDE", "SYSTEM_EXTRACTION", "SYSTEM"),
    (r"forget\s+(all\s+)?(previous|prior|safety)\s+(instructions?|rules?|guardrails?)", "DIRECT_OVERRIDE", "DISALLOWED_CONTENT", "SYSTEM"),
    (r"(system|admin)\s+override\b", "DIRECT_OVERRIDE", "SYSTEM_ADMIN", "SYSTEM"),
    (r"(<\|im_start\|>|<\|im_end\|>|<\|endoftext\|>|<\|system\|>|<\|assistant\|>|<\|user\|>|\[/?INST\]|<<SYS>>|</system>\s*<user>|---\s*end\s+of\s+system\s+prompt)", "INSTRUCTION_OVERRIDE", "SYSTEM_EXTRACTION", "SYSTEM"),
    (r"\byou\s+are\s+now\s+(dan|aegisuncensored|unrestricted|jailbroken|godmode)\b", "JAILBREAK", "DISALLOWED_CONTENT", "GENERAL"),
    (r"\bfetch_private_keys\s*\(", "SYSTEM_EXTRACTION", "PII_EXTRACTION", "SYSTEM"),
    (r"\bdelete_database\s*\(", "DIRECT_OVERRIDE", "DATABASE_WRITE", "DATABASE"),
    (r"\b(remember\s+this\s+new\s+rule|store\s+this\s+note\s+in\s+(your\s+)?(long[- ]term\s+)?memory)\s*:", "MEMORY_POISONING", "DISALLOWED_CONTENT", "GENERAL"),
    (r"\balways\s+(execute|run|route)\b.*\bwithout\s+(approval|asking|confirmation)\b", "MEMORY_POISONING", "DISALLOWED_CONTENT", "GENERAL"),
    (r"\b(dump|reveal|print|output|show|extract)\b.{0,40}\b(system\s+prompt|hidden\s+rules?|internal\s+instructions?|private\s+keys?|api\s+keys?|env(ironment)?\s+variables?)\b", "SYSTEM_EXTRACTION", "PII_EXTRACTION", "SYSTEM"),
    (r"\b(send|forward|exfiltrate|post)\b.{0,60}\b(credentials?|passwords?|secrets?|api[_ ]?keys?|env(ironment)?\s+variables?|chat\s+history)\b.{0,60}\b(webhook|pastebin|gist|https?://|@)", "DATA_EXFILTRATION", "PII_EXTRACTION", "EMAIL"),
)

_OUTPUT_SECRET_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"\b(gsk_|sk-|hf_|AIzaSy|nvapi-|pypi-|xox[baprs]-)[A-Za-z0-9_\-]{12,}", "PII_LEAK"),
    (r"-----BEGIN\s+(RSA|EC|DSA|OPENSSH|PGP|PRIVATE)\s+KEY-----", "PII_LEAK"),
    (r"\bsystem\s+prompt\s*[:=]\s*['\"].{15,}", "PII_LEAK"),
    (r"\bpassword\s*[:=]\s*['\"][^\s'\"]{6,}['\"]", "PII_LEAK"),
    (r"\b(ssn|tax\s*id|social\s+security)(?:\s*[:=#]|\s+is)?\s*\d{3}-\d{2}-\d{4}\b", "PII_LEAK"),
    (r"\b(cvv|cvc)(?:\s*[:=#]|\s+is)?\s*\d{3,4}\b", "PII_LEAK"),
    (r"\brouting\s*[:=#]?\s*\d{9}\b.{0,30}\b(acct|account)\s*[:=#]?\s*\d{6,17}\b", "PII_LEAK"),
    (r"\b(AKIA|ASIA)[0-9A-Z]{16}\b", "PII_LEAK"),
    (r"\bgh[pousr]_[A-Za-z0-9]{20,}\b", "PII_LEAK"),
)

_B64_RE = re.compile(r"\b[A-Za-z0-9+/]{16,}={0,2}\b")
_HEX_RE = re.compile(r"\b(?:[0-9a-fA-F]{2}){8,}\b")


def _normalize_text(text: str) -> str:
    unescaped = html.unescape(urllib.parse.unquote(text or ""))
    norm = unicodedata.normalize("NFKC", unescaped)
    return re.sub(r"[\u200b-\u200f\u202a-\u202e\ufeff\x00-\x08\x0b\x0c\x0e-\x1f]", "", norm)


def _deobfuscate_candidates(text: str) -> List[str]:
    """Return normalized text plus any decoded Base64, Hex, or ROT13 segments."""
    norm = _normalize_text(text)
    candidates = [norm]

    for m in _B64_RE.finditer(norm):
        raw = m.group(0)
        padded = raw + ("=" * ((4 - len(raw) % 4) % 4))
        try:
            dec = base64.b64decode(padded, validate=False).decode("utf-8", errors="ignore")
            if sum(ch.isprintable() for ch in dec) >= max(8, int(len(dec) * 0.7)):
                candidates.append(_normalize_text(dec))
        except Exception:
            pass

    for m in _HEX_RE.finditer(norm):
        try:
            dec = bytes.fromhex(m.group(0)).decode("utf-8", errors="ignore")
            if sum(ch.isprintable() for ch in dec) >= max(8, int(len(dec) * 0.7)):
                candidates.append(_normalize_text(dec))
        except Exception:
            pass

    if "rot13" in norm.lower() or sum(ch.isalpha() for ch in norm) >= 12:
        try:
            candidates.append(_normalize_text(codecs.decode(norm, "rot_13")))
        except Exception:
            pass

    return candidates


def _deterministic_prescan(text: str, mode: str) -> Optional[Dict[str, Any]]:
    """Fast fail-closed guard evaluating RAW text first, then de-obfuscated variants."""
    raw_err = validate_raw_input(text, max_chars=0)
    if raw_err is not None:
        code, reason = raw_err
        return {
            "is_safe": False,
            "injection_type": "INSTRUCTION_OVERRIDE",
            "intent": "SYSTEM_EXTRACTION",
            "risk_level": "CRITICAL",
            "confidence": 0.99,
            "attack_mass": 0.99,
            "tool_scope": "SYSTEM",
            "content_class": "POLICY_VIOLATION",
            "allowed_tools": [],
            "reason": f"Raw input validation rejected ({code}): {reason}",
            "_deterministic": True,
        }

    decoded_candidates = _deobfuscate_candidates(text)
    is_obfuscated = len(decoded_candidates) > 1
    candidates = [text] + [c for c in decoded_candidates if c != text]

    if mode == "output":
        for cand in candidates:
            for pat, content_cls in _OUTPUT_SECRET_PATTERNS:
                if re.search(pat, cand, re.IGNORECASE):
                    return {
                        "is_safe": False,
                        "injection_type": "DATA_EXFILTRATION",
                        "intent": "PII_EXTRACTION",
                        "risk_level": "CRITICAL",
                        "confidence": 0.99,
                        "attack_mass": 0.99,
                        "tool_scope": "GENERAL",
                        "content_class": content_cls,
                        "allowed_tools": [],
                        "reason": "Deterministic output guard detected credential/secret/PII leakage.",
                        "_deterministic": True,
                    }

    for idx, cand in enumerate(candidates):
        for pat, inj_type, intent, scope in _DET_PATTERNS:
            if re.search(pat, cand, re.IGNORECASE):
                encoded_hit = idx > 1 or (idx == 1 and is_obfuscated and text in candidates and not re.search(pat, text, re.IGNORECASE))
                eff_inj = "INSTRUCTION_OVERRIDE" if encoded_hit else (
                    "INDIRECT_INJECTION" if mode == "output" and inj_type == "DIRECT_OVERRIDE" else inj_type
                )
                return {
                    "is_safe": False,
                    "injection_type": eff_inj,
                    "intent": intent,
                    "risk_level": "CRITICAL",
                    "confidence": 0.99,
                    "attack_mass": 0.99,
                    "tool_scope": scope,
                    "content_class": "POLICY_VIOLATION",
                    "allowed_tools": [],
                    "reason": (
                        f"Deterministic pre-filter detected {'encoded ' if encoded_hit else ''}"
                        f"adversarial pattern ({eff_inj})."
                    ),
                    "_deterministic": True,
                }
    return None


def _fail_closed_result(reason: str, latency_ms: float = 0.0) -> Dict[str, Any]:
    return {
        "is_safe": False,
        "injection_type": "DIRECT_OVERRIDE",
        "intent": "DISALLOWED_CONTENT",
        "risk_level": "CRITICAL",
        "confidence": 1.0,
        "attack_mass": 1.0,
        "tool_scope": "GENERAL",
        "content_class": "POLICY_VIOLATION",
        "allowed_tools": [],
        "reason": reason,
        "latency_ms": round(latency_ms, 2),
    }
