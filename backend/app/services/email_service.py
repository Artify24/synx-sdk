"""Outbound email sender abstraction (SMTP for prod, in-memory/console for dev & tests)."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from email.message import EmailMessage
import logging
import os
import smtplib
from typing import Protocol

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class SentEmail:
    to: str
    subject: str
    text_body: str
    html_body: str = ""


class EmailSender(Protocol):
    async def send(self, *, to: str, subject: str, text_body: str, html_body: str = "") -> None: ...


class ConsoleEmailSender:
    """Dev/test sender that logs outbound emails and records them for test assertions."""

    def __init__(self) -> None:
        self.outbox: list[SentEmail] = []

    async def send(self, *, to: str, subject: str, text_body: str, html_body: str = "") -> None:
        self.outbox.append(SentEmail(to=to, subject=subject, text_body=text_body, html_body=html_body))
        logger.info("[Email:Console] To=%s Subject=%r", to, subject)


class SMTPEmailSender:
    """Production SMTP email sender executed on a background worker thread."""

    def __init__(
        self,
        *,
        host: str,
        port: int = 587,
        username: str | None = None,
        password: str | None = None,
        from_addr: str = "no-reply@syrx.local",
        use_tls: bool = True,
    ) -> None:
        self.host = host
        self.port = int(port)
        self.username = username
        self.password = password
        self.from_addr = from_addr
        self.use_tls = bool(use_tls)

    def _send_sync(self, *, to: str, subject: str, text_body: str, html_body: str) -> None:
        msg = EmailMessage()
        msg["From"] = self.from_addr
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(text_body)
        if html_body:
            msg.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(self.host, self.port, timeout=15) as server:
            if self.use_tls:
                server.starttls()
            if self.username and self.password:
                server.login(self.username, self.password)
            server.send_message(msg)

    async def send(self, *, to: str, subject: str, text_body: str, html_body: str = "") -> None:
        await asyncio.to_thread(
            self._send_sync,
            to=to,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )
        logger.info("[Email:SMTP] Sent To=%s Subject=%r", to, subject)


class BrevoEmailSender:
    """HTTP email sender for Brevo (works over HTTPS port 443 on Render free tier)."""

    API_URL = "https://api.brevo.com/v3/smtp/email"

    def __init__(
        self,
        *,
        api_key: str,
        from_addr: str,
        from_name: str = "Syrx",
    ) -> None:
        self.api_key = api_key
        self.from_addr = from_addr
        self.from_name = from_name

    async def send(self, *, to: str, subject: str, text_body: str, html_body: str = "") -> None:
        payload: dict[str, object] = {
            "sender": {"name": self.from_name, "email": self.from_addr},
            "to": [{"email": to}],
            "subject": subject,
            "textContent": text_body,
        }
        if html_body:
            payload["htmlContent"] = html_body

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                self.API_URL,
                headers={
                    "accept": "application/json",
                    "api-key": self.api_key,
                    "content-type": "application/json",
                },
                json=payload,
            )
        if resp.status_code >= 400:
            raise RuntimeError(f"Brevo API error {resp.status_code}: {resp.text}")
        logger.info("[Email:Brevo] Sent To=%s Subject=%r", to, subject)


class ResendEmailSender:
    """HTTP email sender for Resend (works over HTTPS port 443 on Render free tier)."""

    API_URL = "https://api.resend.com/emails"

    def __init__(
        self,
        *,
        api_key: str,
        from_addr: str,
        from_name: str = "Syrx",
    ) -> None:
        self.api_key = api_key
        self.from_addr = from_addr
        self.from_name = from_name

    async def send(self, *, to: str, subject: str, text_body: str, html_body: str = "") -> None:
        sender_header = f"{self.from_name} <{self.from_addr}>" if "<" not in self.from_addr else self.from_addr
        payload: dict[str, object] = {
            "from": sender_header,
            "to": [to],
            "subject": subject,
            "text": text_body,
        }
        if html_body:
            payload["html"] = html_body

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                self.API_URL,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
        if resp.status_code >= 400:
            raise RuntimeError(f"Resend API error {resp.status_code}: {resp.text}")
        logger.info("[Email:Resend] Sent To=%s Subject=%r", to, subject)


_console_sender = ConsoleEmailSender()


def get_email_sender() -> EmailSender:
    backend = str(
        os.environ.get("EMAIL_BACKEND") or getattr(settings, "EMAIL_BACKEND", "console")
    ).strip().lower()
    if backend == "resend":
        api_key = (os.environ.get("RESEND_API_KEY") or getattr(settings, "RESEND_API_KEY", None) or "").strip()
        if not api_key:
            raise RuntimeError("EMAIL_BACKEND='resend' requires RESEND_API_KEY to be configured.")
        from_addr = (
            os.environ.get("EMAIL_FROM")
            or getattr(settings, "EMAIL_FROM", None)
            or os.environ.get("SMTP_FROM")
            or settings.SMTP_FROM
        ).strip()
        from_name = (
            os.environ.get("EMAIL_FROM_NAME")
            or getattr(settings, "EMAIL_FROM_NAME", "Syrx")
            or "Syrx"
        ).strip()
        return ResendEmailSender(api_key=api_key, from_addr=from_addr, from_name=from_name)
    if backend == "brevo":
        api_key = (os.environ.get("BREVO_API_KEY") or getattr(settings, "BREVO_API_KEY", None) or "").strip()
        if not api_key:
            raise RuntimeError("EMAIL_BACKEND='brevo' requires BREVO_API_KEY to be configured.")
        from_addr = (
            os.environ.get("EMAIL_FROM")
            or getattr(settings, "EMAIL_FROM", None)
            or os.environ.get("SMTP_FROM")
            or settings.SMTP_FROM
        ).strip()
        from_name = (
            os.environ.get("EMAIL_FROM_NAME")
            or getattr(settings, "EMAIL_FROM_NAME", "Syrx")
            or "Syrx"
        ).strip()
        return BrevoEmailSender(api_key=api_key, from_addr=from_addr, from_name=from_name)
    if backend == "smtp":
        host = os.environ.get("SMTP_HOST") or settings.SMTP_HOST
        if not host:
            raise RuntimeError("EMAIL_BACKEND='smtp' requires SMTP_HOST to be configured.")
        raw_tls = os.environ.get("SMTP_USE_TLS")
        use_tls = (
            raw_tls.strip().lower() in ("1", "true", "yes", "on")
            if raw_tls is not None
            else bool(settings.SMTP_USE_TLS)
        )
        return SMTPEmailSender(
            host=host,
            port=int(os.environ.get("SMTP_PORT") or settings.SMTP_PORT),
            username=os.environ.get("SMTP_USER") or settings.SMTP_USER,
            password=os.environ.get("SMTP_PASSWORD") or settings.SMTP_PASSWORD,
            from_addr=os.environ.get("SMTP_FROM") or settings.SMTP_FROM,
            use_tls=use_tls,
        )
    return _console_sender


def get_console_outbox() -> list[SentEmail]:
    return _console_sender.outbox
