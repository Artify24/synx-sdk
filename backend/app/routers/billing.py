"""Billing and plan usage inspection endpoints."""

from fastapi import APIRouter, Depends

from app.database import get_database
from app.services.auth_service import get_current_user
from app.services.plan_service import build_usage_summary

router = APIRouter(prefix="/api/billing", tags=["billing"])


@router.get("/usage")
async def get_usage(user: dict = Depends(get_current_user)):
    db = get_database()
    return await build_usage_summary(db, user)
