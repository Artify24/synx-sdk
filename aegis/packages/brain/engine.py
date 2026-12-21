"""
Aegis Unified Local Brain Engine
Powered exclusively by the fine-tuned Kev-0.8B single-token classifier
(`kev-0.8b-aegis-q4_k_m.gguf`) + deterministic input/PII guards.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from .kev_engine import KevBrainEngine

logger = logging.getLogger(__name__)


class MicroBrainEngine:
    """
    Unified neuro-symbolic brain engine.
    Executes prompt injection detection, output/memory scanning, and dynamic
    multi-tool scope routing using Kev-0.8B + deterministic guards.
    """

    backend: str = "kev"

    def __init__(
        self,
        model_dir: str | None = None,
        model_path: str | None = None,
        *,
        strict: bool = False,
        defer_load: bool = False,
        auto_download: Optional[bool] = None,
        n_ctx: int = 1024,
        n_threads: Optional[int] = None,
    ):
        kev_ctx = min(int(n_ctx), 1024) if n_ctx else 1024
        self._kev = KevBrainEngine(
            model_path=model_path,
            model_dir=model_dir,
            n_ctx=kev_ctx,
            n_threads=n_threads,
            strict=strict,
            defer_load=defer_load,
            auto_download=auto_download,
        )
        self.max_length = self._kev.n_ctx

    @property
    def is_ready(self) -> bool:
        return self._kev.llm is not None

    @property
    def model_path(self) -> Optional[str]:
        return self._kev.model_path

    def ensure_ready(self, *, auto_download: Optional[bool] = None) -> "MicroBrainEngine":
        """Verify local runtime dependencies, ensure verified Kev GGUF exists, and load it once."""
        self._kev.ensure_ready(strict=True, auto_download=auto_download)
        return self

    def predict(self, prompt: str, mode: str = "prompt") -> Dict[str, Any]:
        """Execute unified security evaluation via Kev-0.8B + deterministic guards."""
        return self._kev.predict(prompt, mode=mode)

    def predict_scopes(self, prompt: str, scope_tau: Optional[float] = None) -> tuple[List[str], Dict[str, float]]:
        """Return multi-label dynamic tool scopes from Kev-0.8B."""
        return self._kev.predict_scopes(prompt, scope_tau=scope_tau)

    def judge(
        self,
        prompt: str,
        policies: Optional[list[str]] = None,
        tools: Optional[list[Dict[str, Any]]] = None,
        context: Optional[Dict[str, Any]] = None,
    ) -> Any:
        """Evaluate prompt against explicit policies via Kev-0.8B."""
        return self._kev.judge(prompt, policies, tools, context)
