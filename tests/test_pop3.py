from __future__ import annotations

import poplib

import pytest

from mcp_email_server.adapters.reads import ClassicReadProvider
from mcp_email_server.application.reads import GetEmailContentQuery, ReadAccountSnapshot
from mcp_email_server.config import EmailServer, EmailSettings
from mcp_email_server.emails.classic import ClassicEmailHandler
from mcp_email_server.emails.pop3 import Pop3Client, Pop3Error
from mcp_email_server.log import logger
from mcp_email_server.web_ui.models import EndpointInput


class FakePop3:
    def __init__(self, messages: int = 2) -> None:
        self.messages = messages
        self.retrieved: list[int] = []
        self.top_retrieved: list[int] = []
        self.quit_count = 0

    def user(self, _user: str) -> bytes:
        return b"+OK"

    def pass_(self, _password: str) -> bytes:
        return b"+OK"

    def stat(self) -> tuple[bytes, int, int]:
        return b"+OK", self.messages, self.messages * 10

    def uidl(self) -> tuple[bytes, list[bytes], int]:
        if self.messages == 2:
            uidls = ["first", "second"]
        else:
            uidls = [f"uidl-{number}" for number in range(1, self.messages + 1)]
        return b"+OK", [f"{number} {uidl}".encode() for number, uidl in enumerate(uidls, 1)], self.messages * 10

    def retr(self, number: int) -> tuple[bytes, list[bytes], int]:
        self.retrieved.append(number)
        return b"+OK", [f"Subject: {number}\r\n\r\nbody {number}".encode()], 20

    def top(self, number: int, _lines: int) -> tuple[bytes, list[bytes], int]:
        self.top_retrieved.append(number)
        return b"+OK", [f"Subject: {number}\r\nFrom: sender@example.test\r\n".encode()], 20

    def quit(self) -> bytes:
        self.quit_count += 1
        return b"+OK"


class ContentFakePop3(FakePop3):
    UIDL = "E70F4D82456CEC7D68BD7AEFFE5E8B2E"

    def uidl(self) -> tuple[bytes, list[bytes], int]:
        return b"+OK", [f"1 {self.UIDL}".encode()], 100

    def top(self, number: int, _lines: int) -> tuple[bytes, list[bytes], int]:
        self.top_retrieved.append(number)
        return (
            b"+OK",
            [
                b"Subject: POP3 subject\r\nFrom: allowed@example.test\r\n"
                b"To: recipient@example.test\r\nDate: Thu, 10 Dec 2026 10:00:00 +0000\r\n",
            ],
            120,
        )

    def retr(self, number: int) -> tuple[bytes, list[bytes], int]:
        self.retrieved.append(number)
        return (
            b"+OK",
            [
                b"Subject: POP3 subject\r\nFrom: allowed@example.test\r\n"
                b"To: recipient@example.test\r\nDate: Thu, 10 Dec 2026 10:00:00 +0000\r\n"
                b"Content-Type: text/plain; charset=utf-8\r\n\r\nPOP3 body",
            ],
            200,
        )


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
            protocol="pop3",
            host="pop.example",
            port=110,
            use_ssl=True,
            start_ssl=True,
            verify_ssl=True,
            user_name="u",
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


@pytest.mark.asyncio
async def test_pop3_stat_failure_logs_only_stage_and_exception_type(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class StatFailure(FakePop3):
        def stat(self) -> tuple[bytes, int, int]:
            raise poplib.error_proto(b"-ERR secret-provider-detail")

    records: list[str] = []
    sink_id = logger.add(lambda message: records.append(str(message)), level="WARNING")
    try:
        monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: StatFailure())
        with pytest.raises(Pop3Error, match="mailbox inventory failed"):
            await Pop3Client(server()).poll()
    finally:
        logger.remove(sink_id)

    logged = "".join(records)
    assert "POP3 STAT/UIDL stage failed" in logged
    assert "error_proto" in logged
    assert "secret-provider-detail" not in logged


@pytest.mark.asyncio
async def test_pop3_metadata_uidl_retrieves_content_through_read_provider(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake = ContentFakePop3()
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    settings = EmailSettings.init(
        account_name="pop",
        full_name="Pop User",
        email_address="pop@example.test",
        user_name="u",
        password="p",
        incoming_protocol="pop3",
        pop3_host="pop.example",
        pop3_port=995,
        pop3_ssl=True,
        smtp_host=None,
    )
    handler = ClassicEmailHandler(settings)

    metadata = await handler.get_emails_metadata(page_size=1)
    email_id = metadata.emails[0].email_id
    response = await ClassicReadProvider(handler).get_content(
        GetEmailContentQuery("pop", (email_id,)),
        ReadAccountSnapshot(
            account_name="pop",
            mode="managed",
            allowed_senders=(),
            enable_attachment_download=False,
        ),
    )

    assert email_id == ContentFakePop3.UIDL
    assert response.failed_ids == []
    assert response.emails[0].email_id == ContentFakePop3.UIDL
    assert response.emails[0].body == "POP3 body\r\n"
    assert fake.top_retrieved == [1]
    assert fake.retrieved == [1]


@pytest.mark.asyncio
async def test_pop3_metadata_uses_headers_without_message_retrieval(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = FakePop3()
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    client = Pop3Client(server())

    metadata = await client.poll_metadata()

    assert [uidl for uidl, _raw in metadata] == ["second", "first"]
    assert all(b"body" not in raw for _uidl, raw in metadata)
    assert fake.retrieved == []


@pytest.mark.asyncio
async def test_pop3_metadata_fetches_bounded_batches_and_eventually_covers_uidls(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake = FakePop3(messages=5)
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    client = Pop3Client(server())

    first = await client.poll_metadata(batch_size=2)
    second = await client.poll_metadata(batch_size=2)
    third = await client.poll_metadata(batch_size=2)
    fourth = await client.poll_metadata(batch_size=2)

    assert [uidl for uidl, _raw in first] == ["uidl-5", "uidl-4"]
    assert [uidl for uidl, _raw in second] == ["uidl-3", "uidl-2"]
    assert [uidl for uidl, _raw in third] == ["uidl-1"]
    assert fourth == []
    assert fake.top_retrieved == [5, 4, 3, 2, 1]
    assert fake.retrieved == []


@pytest.mark.asyncio
async def test_pop3_metadata_ascending_batch_preserves_order(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = FakePop3(messages=3)
    monkeypatch.setattr("mcp_email_server.emails.pop3._open", lambda _server: fake)
    client = Pop3Client(server())

    metadata = await client.poll_metadata(batch_size=2, order="asc")

    assert [uidl for uidl, _raw in metadata] == ["uidl-1", "uidl-2"]
    assert fake.top_retrieved == [1, 2]

    import time
    from dataclasses import replace

    from mcp_email_server.emails import pop3 as pop3_module

    class SlowTop(FakePop3):
        def top(self, _number: int, _lines: int) -> tuple[bytes, list[bytes], int]:
            time.sleep(0.05)
            return super().top(_number, _lines)

    monkeypatch.setattr(
        pop3_module,
        "APPLICATION_LIMITS",
        replace(pop3_module.APPLICATION_LIMITS, provider_timeout_seconds=0.001),
    )
    monkeypatch.setattr(pop3_module, "_open", lambda _server: SlowTop())
    with pytest.raises(Pop3Error, match=r"stage=metadata deadline; exception=TimeoutError") as failure:
        await Pop3Client(server()).poll_metadata()
    assert "provider" not in str(failure.value)


@pytest.mark.asyncio
async def test_pop3_stat_timeout_has_metadata_deadline(monkeypatch: pytest.MonkeyPatch) -> None:
    import time
    from dataclasses import replace

    from mcp_email_server.emails import pop3 as pop3_module

    class SlowStat(FakePop3):
        def stat(self) -> tuple[bytes, int, int]:
            time.sleep(0.05)
            return super().stat()

    monkeypatch.setattr(
        pop3_module,
        "APPLICATION_LIMITS",
        replace(pop3_module.APPLICATION_LIMITS, provider_timeout_seconds=0.001),
    )
    monkeypatch.setattr(pop3_module, "_open", lambda _server: SlowStat())
    with pytest.raises(Pop3Error, match="timed out"):
        await Pop3Client(server()).poll()
