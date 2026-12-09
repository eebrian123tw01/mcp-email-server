from __future__ import annotations

import poplib

import pytest

from mcp_email_server.config import EmailServer, EmailSettings
from mcp_email_server.emails.pop3 import Pop3Client, Pop3Error
from mcp_email_server.web_ui.models import EndpointInput


class FakePop3:
    def __init__(self) -> None:
        self.retrieved: list[int] = []
        self.quit_count = 0

    def user(self, _user: str) -> bytes:
        return b"+OK"

    def pass_(self, _password: str) -> bytes:
        return b"+OK"

    def uidl(self) -> tuple[bytes, list[bytes], int]:
        return b"+OK", [b"1 first", b"2 second"], 20

    def retr(self, number: int) -> tuple[bytes, list[bytes], int]:
        self.retrieved.append(number)
        return b"+OK", [f"Subject: {number}\r\n\r\nbody {number}".encode()], 20

    def quit(self) -> bytes:
        self.quit_count += 1
        return b"+OK"


def server(**kwargs: object) -> EmailServer:
    return EmailServer(user_name="u", password="p", host="pop.example", port=995, protocol="pop3", **kwargs)


@pytest.mark.asyncio
async def test_pop3_poll_deduplicates_uidls_and_never_deletes(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = FakePop3()
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    client = Pop3Client(server())

    first = await client.poll()
    second = await client.poll()

    assert [uidl for uidl, _raw in first] == ["second", "first"]
    assert second == []
    assert fake.retrieved == [2, 1]
    assert fake.quit_count == 2


@pytest.mark.asyncio
async def test_pop3_fetch_by_uidl_uses_uidl_inventory(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = FakePop3()
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    client = Pop3Client(server())

    raw = await client.fetch("first")

    assert raw is not None
    assert b"body 1" in raw
    assert fake.retrieved == [1]


def test_pop3_tls_modes_are_validated() -> None:
    with pytest.raises(ValueError, match="both"):
        server(use_ssl=True, start_ssl=True)


def test_pop3_can_be_configured_by_email_settings() -> None:
    settings = EmailSettings.init(
        account_name="pop",
        full_name="Pop User",
        email_address="pop@example.com",
        user_name="shared",
        password="secret",
        incoming_protocol="pop3",
        pop3_host="pop.example",
        pop3_port=995,
        pop3_ssl=True,
        smtp_host=None,
    )
    assert settings.incoming.protocol == "pop3"
    assert settings.incoming.host == "pop.example"
    assert settings.incoming.port == 995


def test_managed_ui_endpoint_accepts_pop3_and_preserves_tls_validation() -> None:
    endpoint = EndpointInput(
        protocol="pop3",
        host="pop.example",
        port=995,
        use_ssl=True,
        start_ssl=False,
        verify_ssl=True,
        user_name="u",
    )
    assert endpoint.summary().protocol == "pop3"
    with pytest.raises(ValueError, match="mutually exclusive"):
        EndpointInput(
            protocol="pop3", host="pop.example", port=110,
            use_ssl=True, start_ssl=True, verify_ssl=True, user_name="u",
        )


def test_pop3_authentication_error_is_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    def reject(_server: EmailServer) -> FakePop3:
        raise poplib.error_proto(b"-ERR authentication failed")

    monkeypatch.setattr("mcp_email_server.emails.pop3._open", reject)
    client = Pop3Client(server())

    with pytest.raises(Pop3Error, match="authentication"):
        # Exercise the async API without requiring a live server.
        import asyncio

        asyncio.run(client.poll())
