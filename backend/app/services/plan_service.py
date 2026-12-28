"""Plan definitions, quota enforcement, monthly request metering, and over-limit warnings."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import math
from typing import Any, Optional

from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError


@dataclass(frozen=True)
class PlanLimits:
    name: str
    price_inr_monthly: Optional[int]
    max_workspaces: Optional[int]
    max_projects: Optional[int]
    max_seats: Optional[int]
    monthly_requests: Optional[int]
    max_rules_per_workspace: Optional[int]
    retention_days: Optional[int]
    overage_unit: Optional[int] = None
    overage_price_inr: Optional[int] = None
    support_tier: str = "community"


PLANS: dict[str, PlanLimits] = {
    "free": PlanLimits(
        name="free",
        price_inr_monthly=0,
        max_workspaces=1,
        max_projects=1,
        max_seats=1,
        monthly_requests=1_000,
        max_rules_per_workspace=2,
        retention_days=7,
        support_tier="community",
    ),
    "business": PlanLimits(
        name="business",
        price_inr_monthly=999,
        max_workspaces=5,
        max_projects=10,
        max_seats=5,
        monthly_requests=25_000,
        max_rules_per_workspace=None,
        retention_days=30,
        overage_unit=2_000,
        overage_price_inr=50,
        support_tier="email",
    ),
    "custom": PlanLimits(
        name="custom",
        price_inr_monthly=None,
        max_workspaces=None,
        max_projects=None,
        max_seats=None,
        monthly_requests=None,
        max_rules_per_workspace=None,
        retention_days=None,
        support_tier="custom",
    ),
}


def normalize_plan_name(raw: Optional[str]) -> str:
    name = str(raw or "free").strip().lower()
    # Accept common spellings cleanly
    if name in ("custome", "custom", "enterprise", "unlimited"):
        return "custom"
    if name in ("business", "pro"):
        return "business"
    return "free"


def get_plan_limits(raw_plan: Optional[str]) -> PlanLimits:
    return PLANS[normalize_plan_name(raw_plan)]


def current_period_utc(now: Optional[datetime] = None) -> str:
    dt = now or datetime.now(timezone.utc)
    return dt.strftime("%Y-%m")


def next_period_reset_iso(now: Optional[datetime] = None) -> str:
    dt = now or datetime.now(timezone.utc)
    if dt.month == 12:
        reset = datetime(dt.year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        reset = datetime(dt.year, dt.month + 1, 1, tzinfo=timezone.utc)
    return reset.isoformat()


def compute_overage(limits: PlanLimits, requests_used: int) -> tuple[int, int, int]:
    """Return (overage_requests, overage_blocks, estimated_overage_inr)."""
    if (
        limits.monthly_requests is None
        or not limits.overage_unit
        or not limits.overage_price_inr
        or requests_used <= limits.monthly_requests
    ):
        return 0, 0, 0
    overage_requests = requests_used - limits.monthly_requests
    overage_blocks = math.ceil(overage_requests / limits.overage_unit)
    return overage_requests, overage_blocks, overage_blocks * limits.overage_price_inr


async def get_workspace_owner_plan(db: Any, workspace_id: str) -> tuple[Optional[str], PlanLimits]:
    """Resolve effective plan from the workspace owner's user document."""
    ws = await db.workspaces.find_one({"workspace_id": workspace_id})
    if not ws:
        return None, PLANS["free"]
    owner_id = ws.get("owner_id")
    owner = await db.users.find_one({"user_id": owner_id}) if owner_id else None
    raw_plan = (owner or {}).get("plan") or ws.get("plan") or "free"
    return owner_id, get_plan_limits(raw_plan)


async def _count_owner_workspaces(db: Any, owner_id: str) -> int:
    return int(await db.workspaces.count_documents({"owner_id": owner_id, "is_active": True}))


async def _count_owner_projects(db: Any, owner_id: str) -> int:
    ws_ids: list[str] = []
    cursor = db.workspaces.find({"owner_id": owner_id, "is_active": True})
    async for doc in cursor:
        if doc.get("workspace_id"):
            ws_ids.append(str(doc["workspace_id"]))
    if not ws_ids:
        return 0
    return int(await db.projects.count_documents({"workspace_id": {"$in": ws_ids}, "is_active": True}))


async def check_can_create_workspace(db: Any, user: dict[str, Any]) -> None:
    limits = get_plan_limits(user.get("plan"))
    if limits.max_workspaces is None:
        return
    used = await _count_owner_workspaces(db, user["user_id"])
    if used >= limits.max_workspaces:
        is_over = used > limits.max_workspaces
        msg = (
            f"Your {limits.name.title()} plan includes {limits.max_workspaces} workspace(s) "
            f"(you currently have {used}). Existing workspaces remain active, but upgrade to "
            "Business (₹999/mo) to create new ones."
            if is_over
            else f"Workspace limit reached for your {limits.name.title()} plan "
            f"({used}/{limits.max_workspaces}). Upgrade to Business (₹999/mo) for up to 5 workspaces."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "PLAN_LIMIT_WORKSPACES",
                "message": msg,
                "plan": limits.name,
                "used": used,
                "limit": limits.max_workspaces,
                "upgrade_required": True,
            },
        )


async def check_can_create_project(db: Any, workspace_id: str) -> None:
    owner_id, limits = await get_workspace_owner_plan(db, workspace_id)
    if not owner_id or limits.max_projects is None:
        return
    used = await _count_owner_projects(db, owner_id)
    if used >= limits.max_projects:
        is_over = used > limits.max_projects
        msg = (
            f"Your {limits.name.title()} plan includes {limits.max_projects} project(s) "
            f"(you currently have {used}). Existing projects remain active, but upgrade to "
            "Business (₹999/mo) to create new ones."
            if is_over
            else f"Project limit reached for your {limits.name.title()} plan "
            f"({used}/{limits.max_projects}). Upgrade to Business (₹999/mo) for up to 10 projects."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "PLAN_LIMIT_PROJECTS",
                "message": msg,
                "plan": limits.name,
                "used": used,
                "limit": limits.max_projects,
                "upgrade_required": True,
            },
        )


async def check_can_create_policy(db: Any, workspace_id: str) -> None:
    _owner_id, limits = await get_workspace_owner_plan(db, workspace_id)
    if limits.max_rules_per_workspace is None:
        return
    used = int(await db.policies.count_documents({"workspace_id": workspace_id}))
    if used >= limits.max_rules_per_workspace:
        is_over = used > limits.max_rules_per_workspace
        msg = (
            f"Your {limits.name.title()} plan includes {limits.max_rules_per_workspace} rules per project "
            f"(you currently have {used}). Existing rules remain active, but upgrade to "
            "Business (₹999/mo) for unlimited rules."
            if is_over
            else f"Rule limit reached for your {limits.name.title()} plan "
            f"({used}/{limits.max_rules_per_workspace} rules per project). "
            "Upgrade to Business (₹999/mo) for unlimited rules."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "PLAN_LIMIT_RULES",
                "message": msg,
                "plan": limits.name,
                "used": used,
                "limit": limits.max_rules_per_workspace,
                "upgrade_required": True,
            },
        )


async def consume_request_quota(db: Any, workspace_id: str) -> dict[str, Any]:
    """Atomically increment monthly request usage for the workspace owner.

    - `free`: hard cap at 1,000 requests/month (HTTP 429 on exceed).
    - `business`: allows requests past 25,000 and tracks overage at ₹50 per 2,000.
    - `custom`: unlimited (still increments counter for visibility, never blocks).
    """
    owner_id, limits = await get_workspace_owner_plan(db, workspace_id)
    if not owner_id:
        return {"plan": "free", "unlimited": False, "overage": False}

    now = datetime.now(timezone.utc)
    period = current_period_utc(now)
    counter_id = f"{owner_id}:{period}"

    if limits.name == "free" and limits.monthly_requests is not None:
        try:
            doc = await db.usage_counters.find_one_and_update(
                {"_id": counter_id, "requests": {"$lt": limits.monthly_requests}},
                {
                    "$inc": {"requests": 1},
                    "$set": {"owner_id": owner_id, "period": period, "updated_at": now},
                },
                upsert=True,
                return_document=ReturnDocument.AFTER,
            )
        except DuplicateKeyError:
            doc = None

        if doc is None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error": "PLAN_QUOTA_EXCEEDED",
                    "message": (
                        f"Monthly request limit reached ({limits.monthly_requests:,} requests) on the "
                        "Free plan. Upgrade to Business (₹999/mo) for 25,000 requests/month "
                        "plus ₹50 per 2,000 extra requests."
                    ),
                    "plan": limits.name,
                    "limit": limits.monthly_requests,
                    "period": period,
                    "resets_at": next_period_reset_iso(now),
                    "upgrade_required": True,
                },
            )
        return {
            "plan": limits.name,
            "requests_used": int(doc.get("requests", 0)),
            "limit": limits.monthly_requests,
            "overage": False,
        }

    # Business & Custom: always increment atomically, never block.
    doc = await db.usage_counters.find_one_and_update(
        {"_id": counter_id},
        {
            "$inc": {"requests": 1},
            "$set": {"owner_id": owner_id, "period": period, "updated_at": now},
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    used = int((doc or {}).get("requests", 1))
    overage_requests, overage_blocks, overage_inr = compute_overage(limits, used)
    return {
        "plan": limits.name,
        "requests_used": used,
        "limit": limits.monthly_requests,
        "overage": overage_requests > 0,
        "overage_requests": overage_requests,
        "overage_blocks": overage_blocks,
        "estimated_overage_inr": overage_inr,
    }


async def build_usage_summary(db: Any, user: dict[str, Any]) -> dict[str, Any]:
    """Return current plan usage, limits, overage estimate, and graceful warnings."""
    owner_id = user["user_id"]
    limits = get_plan_limits(user.get("plan"))
    now = datetime.now(timezone.utc)
    period = current_period_utc(now)
    counter_id = f"{owner_id}:{period}"

    ws_used = await _count_owner_workspaces(db, owner_id)
    proj_used = await _count_owner_projects(db, owner_id)

    counter_doc = await db.usage_counters.find_one({"_id": counter_id})
    req_used = int((counter_doc or {}).get("requests", 0))
    overage_requests, overage_blocks, overage_inr = compute_overage(limits, req_used)

    # Check max rule count across any owned workspace for warning display
    ws_ids: list[str] = []
    cursor = db.workspaces.find({"owner_id": owner_id, "is_active": True})
    ws_names: dict[str, str] = {}
    async for doc in cursor:
        wid = str(doc.get("workspace_id") or "")
        if wid:
            ws_ids.append(wid)
            ws_names[wid] = str(doc.get("name") or wid)

    rules_over_workspaces: list[dict[str, Any]] = []
    max_rules_used = 0
    for wid in ws_ids:
        cnt = int(await db.policies.count_documents({"workspace_id": wid}))
        if cnt > max_rules_used:
            max_rules_used = cnt
        if limits.max_rules_per_workspace is not None and cnt > limits.max_rules_per_workspace:
            rules_over_workspaces.append({
                "workspace_id": wid,
                "workspace_name": ws_names[wid],
                "used": cnt,
                "limit": limits.max_rules_per_workspace,
            })

    warnings: list[dict[str, Any]] = []
    if limits.max_workspaces is not None and ws_used > limits.max_workspaces:
        warnings.append({
            "code": "OVER_WORKSPACE_LIMIT",
            "message": (
                f"You are using {ws_used} workspaces, which exceeds your {limits.name.title()} plan "
                f"limit of {limits.max_workspaces}. Existing workspaces remain active; "
                "creating new workspaces is paused until you upgrade or reduce usage."
            ),
            "used": ws_used,
            "limit": limits.max_workspaces,
        })
    if limits.max_projects is not None and proj_used > limits.max_projects:
        warnings.append({
            "code": "OVER_PROJECT_LIMIT",
            "message": (
                f"You are using {proj_used} projects, which exceeds your {limits.name.title()} plan "
                f"limit of {limits.max_projects}. Existing projects remain active; "
                "creating new projects is paused until you upgrade or reduce usage."
            ),
            "used": proj_used,
            "limit": limits.max_projects,
        })
    for item in rules_over_workspaces:
        warnings.append({
            "code": "OVER_RULE_LIMIT",
            "workspace_id": item["workspace_id"],
            "message": (
                f"Workspace '{item['workspace_name']}' has {item['used']} rules, exceeding your "
                f"{limits.name.title()} plan limit of {item['limit']} per project. "
                "Existing rules remain active; adding new rules is paused until you upgrade or trim rules."
            ),
            "used": item["used"],
            "limit": item["limit"],
        })
    if limits.monthly_requests is not None and req_used >= limits.monthly_requests:
        if limits.name == "free":
            warnings.append({
                "code": "REQUEST_QUOTA_REACHED",
                "message": (
                    f"You have reached your monthly limit of {limits.monthly_requests:,} requests "
                    "on the Free plan. Upgrade to Business (₹999/mo) to keep ingesting requests."
                ),
                "used": req_used,
                "limit": limits.monthly_requests,
            })
        elif overage_requests > 0:
            warnings.append({
                "code": "REQUEST_OVERAGE_ACTIVE",
                "message": (
                    f"You have used {overage_requests:,} extra requests beyond your "
                    f"{limits.monthly_requests:,} included quota "
                    f"(estimated overage: ₹{overage_inr})."
                ),
                "used": req_used,
                "limit": limits.monthly_requests,
                "estimated_overage_inr": overage_inr,
            })

    return {
        "plan": limits.name,
        "price_inr_monthly": limits.price_inr_monthly,
        "support_tier": limits.support_tier,
        "retention_days": limits.retention_days,
        "period": period,
        "resets_at": next_period_reset_iso(now),
        "workspaces": {"used": ws_used, "limit": limits.max_workspaces},
        "projects": {"used": proj_used, "limit": limits.max_projects},
        "seats": {"used": 1, "limit": limits.max_seats},
        "rules_per_project": {"max_used": max_rules_used, "limit": limits.max_rules_per_workspace},
        "requests": {
            "used": req_used,
            "limit": limits.monthly_requests,
            "overage_requests": overage_requests,
            "overage_blocks": overage_blocks,
            "overage_unit": limits.overage_unit,
            "overage_price_inr": limits.overage_price_inr,
            "estimated_overage_inr": overage_inr,
        },
        "warnings": warnings,
    }
