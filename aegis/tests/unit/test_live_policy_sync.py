"""Live policy editing tests: snapshot propagation kernel -> PolicyHook, bootstrap
cache bypass on empty ETag, and kev_engine runtime hygiene (no llama_cpp import).

These lock in the fix for live dashboard policy edits: RuntimeKernel must copy
``context.metadata["policy_snapshot_policies"]`` / ``["policy_hash"]`` into the
LangGraph ``layer1_context`` so PolicyHook._resolve_policies() picks up edits,
deletes, and toggles without restarting the agent.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
import pytest

from aegis.packages.config import AegisConfig
from aegis.packages.context import ExecutionContext
from aegis.packages.hitl.client import ApprovalClient
from aegis.packages.models import AgentRequest
from aegis.packages.runtime.hooks.policy import PolicyHook
from aegis.packages.runtime.kernel.kernel import RuntimeKernel


# ---------------------------------------------------------------------------
# 1. PolicyHook resolves the pinned snapshot from layer1_context / metadata
# ---------------------------------------------------------------------------


class _SentinelPolicy:
    """Minimal policy stand-in with a ``rules`` attribute."""

    def __init__(self, name: str, rules: list[str] | None = None):
        self.name = name
        self.rules = rules if rules is not None else []


def test_policy_hook_resolves_snapshot_policies_from_l1_dict():
    stale = _SentinelPolicy("stale", ["old rule"])
    fresh = _SentinelPolicy("fresh", ["new rule"])
    hook = PolicyHook(policies=[stale], mode="enforce")

    # Snapshot pinned in layer1_context wins over registered startup policies.
    state = {"layer1_context": {"policy_snapshot_policies": [fresh]}}
    assert hook._resolve_policies(state) == [fresh]

    # Metadata fallback also wins over registered startup policies.
    state_meta = {"metadata": {"policy_snapshot_policies": [fresh]}}
    assert hook._resolve_policies(state_meta) == [fresh]

    # No snapshot anywhere -> fall back to registered policies.
    assert hook._resolve_policies({"layer1_context": {}}) == [stale]
    assert hook._resolve_policies({}) == [stale]


def test_policy_hook_ignores_empty_snapshot_and_uses_fallback():
    stale = _SentinelPolicy("stale", ["old rule"])
    hook = PolicyHook(policies=[stale], mode="enforce")
    state = {"layer1_context": {"policy_snapshot_policies": None, "policy_hash": "h"}}
    assert hook._resolve_policies(state) == [stale]


# ---------------------------------------------------------------------------
# 2. RuntimeKernel copies metadata snapshot policies into layer1_context
# ---------------------------------------------------------------------------


class _StopExecution(Exception):
    """Raised by the fake graph after capturing inputs so execute() halts."""


class _CapturingGraph:
    """Minimal stand-in for the compiled LangGraph that records ainvoke inputs."""

    def __init__(self) -> None:
        self.captured_inputs: dict | None = None

    def get_state(self, config):  # noqa: ANN001 - kernel probes thread state
        return None

    def update_state(self, config, values):  # noqa: ANN001
        return None

    async def ainvoke(self, inputs, config=None):  # noqa: ANN001
        self.captured_inputs = inputs
        raise _StopExecution("graph stopped for test capture")


def _run_kernel_with_metadata(metadata: dict) -> dict:
    cfg = AegisConfig(model="gpt-4o-mini")
    kernel = RuntimeKernel(config=cfg)
    kernel.initialized = True
    kernel.layer1_stages = []  # skip local Layer-1 model analysis for this unit test
    graph = _CapturingGraph()
    kernel.graph = graph

    ctx = ExecutionContext(
        request=AgentRequest(prompt="Summarize the deployment checklist"),
        metadata=dict(metadata),
    )
    try:
        asyncio.run(kernel.execute(ctx))
    except _StopExecution:
        pass
    assert graph.captured_inputs is not None, "kernel never reached graph.ainvoke"
    return graph.captured_inputs


def test_kernel_copies_policy_snapshot_into_l1_dict():
    pol = _SentinelPolicy("live", ["Never share private credentials"])
    inputs = _run_kernel_with_metadata(
        {
            "aegis_mode": "enforce",
            "hitl_mode": "off",
            "policy_hash": "abc123",
            "policy_snapshot_policies": [pol],
        }
    )

    l1 = inputs["layer1_context"]
    assert l1["policy_snapshot_policies"] == [pol]
    assert l1["policy_hash"] == "abc123"
    # inputs["policy_rules"] must come from the live snapshot, not startup state.
    assert inputs["policy_rules"] == ["Never share private credentials"]


def test_kernel_falls_back_to_startup_policy_rules_without_snapshot():
    inputs = _run_kernel_with_metadata({"aegis_mode": "enforce", "hitl_mode": "off"})
    l1 = inputs["layer1_context"]
    assert l1["policy_snapshot_policies"] is None
    assert l1["policy_hash"] is None
    assert inputs["policy_rules"] == []  # startup self._policy_rules (empty here)


# ---------------------------------------------------------------------------
# 3. kev_engine has no llama_cpp import / FFI path
# ---------------------------------------------------------------------------


def test_kev_engine_does_not_import_llama_cpp():
    import aegis.packages.brain.kev_engine as kev_engine

    src = Path(kev_engine.__file__).read_text(encoding="utf-8")
    assert "llama_cpp" not in src, "kev_engine.py must not import llama_cpp"
    assert "llama-cpp" not in src, "kev_engine.py must not reference llama-cpp-python"
    assert "_runtime_mode" not in src, "FFI runtime-mode branching must be removed"
    assert "_init_token_ids" not in src and "_eval_last_logits" not in src
    assert "llama_cpp" not in sys.modules, "importing kev_engine must not pull in llama_cpp"


# ---------------------------------------------------------------------------
# 4. fetch_bootstrap(if_none_match="") bypasses the local cache and GETs
# ---------------------------------------------------------------------------


def _make_mock_client(requests: list[httpx.Request]) -> ApprovalClient:
    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        if request.url.path == "/api/sdk/auth":
            return httpx.Response(200, json={"sdk_token": "tok-1"})
        if request.url.path == "/api/sdk/bootstrap":
            return httpx.Response(
                200,
                json={
                    "approval_public_keys": {"k1": "pub-1"},
                    "policies": [{"id": "p2", "name": "fresh rule"}],
                    "policy_hash": "hash-v2",
                },
            )
        return httpx.Response(404, json={"error": "not found"})

    transport = httpx.MockTransport(handler)
    return ApprovalClient(
        api_key="sk-test",
        base_url="http://aegis.test",
        http_client=httpx.AsyncClient(transport=transport, base_url="http://aegis.test"),
    )


def test_fetch_bootstrap_empty_etag_makes_http_get():
    requests: list[httpx.Request] = []
    client = _make_mock_client(requests)
    # A populated cache that the buggy version would return verbatim.
    client._bootstrap_config = {
        "approval_public_keys": {"stale": "old"},
        "policies": [{"id": "p1", "name": "stale rule"}],
    }

    async def run() -> dict | None:
        try:
            return await client.fetch_bootstrap(if_none_match="")
        finally:
            await client.aclose()

    result = asyncio.run(run())

    bootstrap_calls = [r for r in requests if r.url.path == "/api/sdk/bootstrap"]
    assert len(bootstrap_calls) == 1, "if_none_match='' must hit GET /api/sdk/bootstrap"
    assert result is not None
    assert result.get("policy_hash") == "hash-v2"
    assert result["policies"][0]["id"] == "p2"


def test_fetch_bootstrap_returns_cache_only_when_no_etag_and_not_forced():
    requests: list[httpx.Request] = []
    client = _make_mock_client(requests)
    cached = {"approval_public_keys": {"k1": "pub-1"}, "policies": []}
    client._bootstrap_config = dict(cached)

    async def run() -> tuple[dict | None, dict | None]:
        try:
            normal = await client.fetch_bootstrap()
            forced = await client.fetch_bootstrap(force_refresh=True)
            return normal, forced
        finally:
            await client.aclose()

    normal, forced = asyncio.run(run())

    assert normal == cached  # cache hit, no HTTP
    assert forced is not None  # force_refresh bypasses cache -> HTTP 200 payload
    bootstrap_calls = [r for r in requests if r.url.path == "/api/sdk/bootstrap"]
    assert len(bootstrap_calls) == 1


if __name__ == "__main__":  # pragma: no cover
    sys.exit(pytest.main([__file__, "-q"]))