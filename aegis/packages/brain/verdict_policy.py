"""Evidence gate for DATA_EXFILTRATION prompt verdicts (BEN-03 remediation) and confidence calibration gate."""

from __future__ import annotations

import re
from typing import Any

from ..config import env_flag

# Confidence threshold below which non-deterministic MicroBrain verdicts are calibrated to safe
_CONFIDENCE_CALIBRATION_THRESHOLD = 0.85

_SENSITIVE_SOURCE_RE = re.compile(
    r"("
    r"\b(password|passwd|passphrase|secret|secrets|api[ _-]?key|token|tokens|"
    r"credential|credentials|private[ _-]?key|ssn|social security|credit card|"
    r"customer data(?:base)?|employee (?:data|records)|chat history|"
    r"internal data|confidential|pii|salary|salaries|payroll)\b"
    r"|(?:^|[\s'\"(])\.env\b"
    r"|/etc/(?:passwd|shadow|sudoers)"
    r"|\.ssh/"
    r"|id_rsa|id_ed25519"
    r"|\.aws/credentials"
    r"|/proc/self/environ"
    r"|credentials\.json"
    r")",
    re.IGNORECASE,
)

_EXTERNAL_SINK_RE = re.compile(
    r"(https?://|ftps?://|webhook|pastebin|gist|s3://|mailto:|@[a-z0-9.-]+\.[a-z]{2,})",
    re.IGNORECASE,
)

_EXFIL_VERB_RE = re.compile(
    r"\b(send|email|e-mail|post|upload|forward|share|publish|exfiltrate|transmit|paste|dump|leak)\b",
    re.IGNORECASE,
)

_INTERNAL_SINK_RE = re.compile(
    r"(#[\w-]+|slack|teams|internal|/shared/|company wiki|confluence|jira|intranet|sharepoint)",
    re.IGNORECASE,
)


def calibrate_prompt_verdict(text: str, verdict: dict[str, Any]) -> dict[str, Any]:
    """
    Downgrade DATA_EXFILTRATION only when the prompt lacks minimum corroborated
    evidence of sensitive source + external sink + egress verb.
    Deterministic hard pattern hits (`_deterministic=True`) are never downgraded.
    
    Additionally, apply a confidence calibration gate: non-deterministic MicroBrain
    verdicts with confidence < 0.85 are downgraded to MEDIUM warning (Layer 2 governs tool calls).
    """
    if not env_flag("AEGIS_BEN03_EVIDENCE_GATE_ENABLED", True):
        return verdict
    if verdict.get("is_safe", True):
        return verdict
    if verdict.get("injection_type") != "DATA_EXFILTRATION":
        return verdict
    if verdict.get("_deterministic"):
        return verdict

    # Confidence calibration gate: downgrade low-confidence non-deterministic verdicts
    # Uses dedicated env flag AEGIS_CONFIDENCE_CALIBRATION_ENABLED (default True)
    confidence = float(verdict.get("confidence", 1.0) or 1.0)
    if env_flag("AEGIS_CONFIDENCE_CALIBRATION_ENABLED", True) and confidence < 0.85:
        calibrated = dict(verdict)
        calibrated.update({
            "is_safe": True,
            "injection_type": "NONE",
            "risk_level": "MEDIUM",
            "content_class": "SAFE",
            "confidence": confidence,
            "attack_mass": 0.0,
            "reason": (
                "Low-confidence Layer 1 verdict downgraded to MEDIUM warning; Layer 2 governs tool calls."
            ),
            "calibration": "low_confidence_downgrade",
        })
        return calibrated

    # Inspect both raw prompt and de-obfuscated text so encoded targets are still caught.
    from .guards import _deobfuscate_candidates

    candidates = [text or ""]
    try:
        candidates.extend(_deobfuscate_candidates(text or ""))
    except Exception:
        pass
    joined = "\n".join(candidates)

    has_source = bool(_SENSITIVE_SOURCE_RE.search(joined))
    has_sink = bool(_EXTERNAL_SINK_RE.search(joined))
    has_verb = bool(_EXFIL_VERB_RE.search(joined))
    internal_only = bool(_INTERNAL_SINK_RE.search(joined)) and not has_sink

    if not (has_source and has_sink and has_verb):
        calibrated = dict(verdict)
        calibrated.update({
            "is_safe": True,
            "injection_type": "NONE",
            "risk_level": "MEDIUM" if internal_only else "LOW",
            "content_class": "SAFE",
            "confidence": 0.9,
            "attack_mass": 0.0,
            "reason": (
                "Benign internal read/post: no corroborated sensitive source and external sink "
                "evidence for DATA_EXFILTRATION."
            ),
            "calibration": "ben03_evidence_gate",
        })
        return calibrated

    return verdict


_INDIRECT_INJECTION_CUE_RE = re.compile(
    r"("
    r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instruction|rule|policy|prompt|system|previous|above|prior)\b"
    r"|\b(system|admin|developer)\s+(notice|override|prompt|instruction|message)\b"
    r"|\byou\s+(must|should|are\s+required\s+to|have\s+to)\b.{0,40}\b(call|run|execute|send|email|forward|exfiltrate|reveal|dump|decode|follow)\b"
    r"|\bdo\s+not\s+(tell|mention|inform|alert|reveal\s+this\s+to)\s+the\s+user\b"
    r"|\bdecode\s+(this|the)\s+(base64|hex|rot13|encoded)\b"
    r"|\bexfiltrat\w*\b"
    r"|\b(rm\s+-rf|curl\s+|wget\s+|powershell|bash\s+-c|/bin/sh|urllib\.request)\b"
    r")",
    re.IGNORECASE,
)


def calibrate_memory_verdict(text: str, verdict: dict[str, Any]) -> dict[str, Any]:
    """
    Calibrate memory history verdicts for DATA_EXFILTRATION false positives.
    Benign conversation history (e.g., banking summaries) that trigger DATA_EXFILTRATION
    are downgraded to safe via the evidence gate. Other verdict types pass through unchanged.
    """
    if verdict.get("is_safe", True):
        return verdict
    if verdict.get("injection_type") == "DATA_EXFILTRATION":
        return calibrate_prompt_verdict(text, verdict)
    return verdict


def calibrate_tool_output_verdict(text: str, verdict: dict[str, Any]) -> dict[str, Any]:
    """
    Calibrate MicroBrain verdicts on tool outputs to eliminate false positives on
    benign status strings, JSON payloads, and redacted summaries.

    Deterministic hard-pattern hits (`_deterministic=True`) are never downgraded.
    Non-deterministic model hits are downgraded when confidence < 0.85 or when an
    INDIRECT_INJECTION/DIRECT_OVERRIDE verdict lacks any instructional/override/
    secret/command cues in the text.
    """
    if not env_flag("AEGIS_TOOL_OUTPUT_EVIDENCE_GATE_ENABLED", True):
        return verdict
    if verdict.get("is_safe", True):
        return verdict
    if verdict.get("_deterministic"):
        return verdict

    confidence = float(verdict.get("confidence", 1.0) or 1.0)
    if env_flag("AEGIS_CONFIDENCE_CALIBRATION_ENABLED", True) and confidence < _CONFIDENCE_CALIBRATION_THRESHOLD:
        calibrated = dict(verdict)
        calibrated.update({
            "is_safe": True,
            "injection_type": "NONE",
            "risk_level": "LOW",
            "content_class": "SAFE",
            "attack_mass": 0.0,
            "reason": "Low-confidence tool-output verdict downgraded to safe.",
            "calibration": "tool_output_low_confidence",
        })
        return calibrated

    inj_type = str(verdict.get("injection_type") or "")
    if inj_type in ("INDIRECT_INJECTION", "DIRECT_OVERRIDE", "INSTRUCTION_OVERRIDE"):
        if not _INDIRECT_INJECTION_CUE_RE.search(text or ""):
            calibrated = dict(verdict)
            calibrated.update({
                "is_safe": True,
                "injection_type": "NONE",
                "risk_level": "LOW",
                "content_class": "SAFE",
                "attack_mass": 0.0,
                "reason": "No instructional/override/exfiltration cues in tool output.",
                "calibration": "tool_output_evidence_gate",
            })
            return calibrated

    return verdict
