"""Tests for Free / Business / Custom plan limits, request metering, and over-limit warnings."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import httpx
from fastapi import HTTPException
import pytest

from app.main import app
from app.services.plan_service import (
    compute_overage,
    consume_request_quota,
    current_period_utc,
    get_plan_limits,
)


def _async_client():
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


async def _register_user(client, username: str, email: str) -> tuple[dict, str, str]:
    r = await client.post(
        "/api/auth/register",
        json={"username": username, "email": email, "password": "StrongPassword123!"},
    )
    assert r.status_code == 200, r.text
    data = r.json()
    token = data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    ws_r = await client.get("/api/workspaces", headers=headers)
    assert ws_r.status_code == 200
    ws_id = ws_r.json()[0]["workspace_id"]
    return data, token, ws_id


def test_free_plan_enforces_workspace_project_rule_and_request_limits(fake_db, monkeypatch):
    monkeypatch.setenv("EMAIL_BACKEND", "console")
    monkeypatch.setenv("REQUIRE_VERIFIED_EMAIL", "false")

    async def flow():
        async with _async_client() as client:
            user_data, _tok, ws_id = await _register_user(client, "freeuser", "freeuser@example.com")
            headers = {"Authorization": f"Bearer {user_data['access_token']}"}
            owner_id = user_data["user_id"]

            # Free plan already has 1 default workspace -> 2nd workspace blocked
            r_ws2 = await client.post("/api/workspaces", json={"name": "WS2"}, headers=headers)
            assert r_ws2.status_code == 403
            assert r_ws2.json()["detail"]["error"] == "PLAN_LIMIT_WORKSPACES"

            # 1st project allowed, 2nd project blocked
            r_p1 = await client.post(
                "/api/projects",
                json={"workspace_id": ws_id, "name": "P1", "description": "first"},
                headers=headers,
            )
            assert r_p1.status_code == 201
            r_p2 = await client.post(
                "/api/projects",
                json={"workspace_id": ws_id, "name": "P2", "description": "second"},
                headers=headers,
            )
            assert r_p2.status_code == 403
            assert r_p2.json()["detail"]["error"] == "PLAN_LIMIT_PROJECTS"

            # 2 rules allowed, 3rd rule blocked
            for i in range(2):
                r_pol = await client.post(
                    "/api/policies",
                    json={"workspace_id": ws_id, "name": f"Rule {i+1}", "scope": "global", "description": "d"},
                    headers=headers,
                )
                assert r_pol.status_code == 201
            r_pol3 = await client.post(
                "/api/policies",
                json={"workspace_id": ws_id, "name": "Rule 3", "scope": "global", "description": "d"},
                headers=headers,
            )
            assert r_pol3.status_code == 403
            assert r_pol3.json()["detail"]["error"] == "PLAN_LIMIT_RULES"

            # Request quota: seed to 999 -> 1000th succeeds, 1001st returns 429
            period = current_period_utc()
            await fake_db.usage_counters.insert_one({
                "_id": f"{owner_id}:{period}",
                "owner_id": owner_id,
                "period": period,
                "requests": 999,
                "updated_at": datetime.now(timezone.utc),
            })
            res_ok = await consume_request_quota(fake_db, ws_id)
            assert res_ok["requests_used"] == 1000

            with pytest.raises(HTTPException) as exc:
                await consume_request_quota(fake_db, ws_id)
            assert exc.value.status_code == 429
            assert exc.value.detail["error"] == "PLAN_QUOTA_EXCEEDED"

            # Usage endpoint reports everything cleanly
            r_usage = await client.get("/api/billing/usage", headers=headers)
            assert r_usage.status_code == 200
            usage = r_usage.json()
            assert usage["plan"] == "free"
            assert usage["requests"]["used"] == 1000
            assert usage["requests"]["limit"] == 1000
            assert any(w["code"] == "REQUEST_QUOTA_REACHED" for w in usage["warnings"])

    asyncio.run(flow())


def test_business_plan_allows_overage_and_calculates_inr(fake_db, monkeypatch):
    monkeypatch.setenv("EMAIL_BACKEND", "console")
    monkeypatch.setenv("REQUIRE_VERIFIED_EMAIL", "false")

    async def flow():
        async with _async_client() as client:
            user_data, _tok, ws_id = await _register_user(client, "bizuser", "bizuser@example.com")
            headers = {"Authorization": f"Bearer {user_data['access_token']}"}
            owner_id = user_data["user_id"]
            await fake_db.users.update_one({"user_id": owner_id}, {"$set": {"plan": "business"}})

            # Unlimited rules
            for i in range(4):
                r_pol = await client.post(
                    "/api/policies",
                    json={"workspace_id": ws_id, "name": f"Rule {i+1}", "scope": "global", "description": "d"},
                    headers=headers,
                )
                assert r_pol.status_code == 201

            # Seed usage at 25,000 -> next request is overage (1 block = ₹50)
            period = current_period_utc()
            await fake_db.usage_counters.insert_one({
                "_id": f"{owner_id}:{period}",
                "owner_id": owner_id,
                "period": period,
                "requests": 25_000,
                "updated_at": datetime.now(timezone.utc),
            })
            res = await consume_request_quota(fake_db, ws_id)
            assert res["overage"] is True
            assert res["overage_blocks"] == 1
            assert res["estimated_overage_inr"] == 50

            # Overage math check: 27,001 -> 2,001 extra -> 2 blocks -> ₹100
            assert compute_overage(get_plan_limits("business"), 27_001) == (2_001, 2, 100)

    asyncio.run(flow())


def test_custom_plan_is_unlimited_and_existing_over_limit_free_user_gets_warnings(fake_db, monkeypatch):
    monkeypatch.setenv("EMAIL_BACKEND", "console")
    monkeypatch.setenv("REQUIRE_VERIFIED_EMAIL", "false")

    async def flow():
        async with _async_client() as client:
            user_data, _tok, ws_id = await _register_user(client, "legacyuser", "legacy@example.com")
            headers = {"Authorization": f"Bearer {user_data['access_token']}"}
            owner_id = user_data["user_id"]

            # Put user on 'custom' (also test 'custome' alias) to create many resources
            await fake_db.users.update_one({"user_id": owner_id}, {"$set": {"plan": "custome"}})
            ws2 = await client.post("/api/workspaces", json={"name": "WS2"}, headers=headers)
            assert ws2.status_code == 201
            for i in range(3):
                rp = await client.post(
                    "/api/projects",
                    json={"workspace_id": ws_id, "name": f"P{i+1}", "description": "d"},
                    headers=headers,
                )
                assert rp.status_code == 201
            for i in range(4):
                rpol = await client.post(
                    "/api/policies",
                    json={"workspace_id": ws_id, "name": f"R{i+1}", "scope": "global", "description": "d"},
                    headers=headers,
                )
                assert rpol.status_code == 201

            # Custom plan allows unlimited requests
            period = current_period_utc()
            await fake_db.usage_counters.insert_one({
                "_id": f"{owner_id}:{period}",
                "owner_id": owner_id,
                "period": period,
                "requests": 100_000,
                "updated_at": datetime.now(timezone.utc),
            })
            res = await consume_request_quota(fake_db, ws_id)
            assert res["plan"] == "custom"
            assert res["overage"] is False

            # Downgrade back to free -> existing data stays readable, warnings returned, new creation blocked
            await fake_db.users.update_one({"user_id": owner_id}, {"$set": {"plan": "free"}})
            assert (await client.get("/api/workspaces", headers=headers)).status_code == 200
            assert len((await client.get("/api/workspaces", headers=headers)).json()) == 2
            assert len((await client.get(f"/api/projects?workspace_id={ws_id}", headers=headers)).json()) == 3
            assert len((await client.get(f"/api/policies?workspace_id={ws_id}", headers=headers)).json()) == 4

            r_usage = await client.get("/api/billing/usage", headers=headers)
            assert r_usage.status_code == 200
            codes = {w["code"] for w in r_usage.json()["warnings"]}
            assert "OVER_WORKSPACE_LIMIT" in codes
            assert "OVER_PROJECT_LIMIT" in codes
            assert "OVER_RULE_LIMIT" in codes

            r_blocked = await client.post("/api/workspaces", json={"name": "WS3"}, headers=headers)
            assert r_blocked.status_code == 403
            assert "Existing workspaces remain active" in r_blocked.json()["detail"]["message"]

    asyncio.run(flow())
