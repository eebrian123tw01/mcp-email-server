"""Small, bounded POP3 adapter used by the classic email handler.

POP3 is deliberately kept separate from the IMAP client: it has one mailbox,
no flags, and no server-side search. Each operation opens and closes a session;
UIDLs are stable message identities and are never deleted by this adapter.
"""

from __future__ import annotations

import asyncio
import contextlib
import poplib
import ssl

from mcp_email_server.application.limits import APPLICATION_LIMITS
from mcp_email_server.config import EmailServer
from mcp_email_server.log import log_safe_failure, logger


class Pop3Error(ConnectionError):
    """A bounded POP3 transport or protocol failure.

    ``safe_detail`` is deliberately limited to a fixed stage and exception
    type so it can cross the MCP error boundary without provider-controlled
    response text, credentials, UIDLs, or message data.
    """

    def __init__(self, message: str, *, stage: str, exception_type: str) -> None:
        self.stage = stage
        self.exception_type = exception_type
        super().__init__(f"{message} ({self.safe_detail})")

    @property
    def safe_detail(self) -> str:
        return f"stage={self.stage}; exception={self.exception_type}"


class Pop3AuthenticationError(Pop3Error):
    """POP3 authentication was rejected."""


def _context(server: EmailServer) -> ssl.SSLContext:
    context = ssl.create_default_context()
    if not server.verify_ssl:
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
    return context


def _stage_failure(stage: str, exc: BaseException) -> None:
    """Record a POP3 stage without exposing provider-controlled values."""
    log_safe_failure(f"POP3 {stage} stage failed", exc)


def _pop3_error(message: str, stage: str, exc: BaseException) -> Pop3Error:
    _stage_failure(stage, exc)
    return Pop3Error(message, stage=stage, exception_type=type(exc).__name__)


def _open(server: EmailServer) -> poplib.POP3:
    timeout = APPLICATION_LIMITS.provider_timeout_seconds
    context = _context(server)
    client: poplib.POP3 | None = None
    stage = "connect/greeting"
    try:
        logger.debug("POP3 connect stage started")
        if server.use_ssl:
            client = poplib.POP3_SSL(server.host, server.port, timeout=timeout, context=context)
        else:
            client = poplib.POP3(server.host, server.port, timeout=timeout)
        logger.debug("POP3 greeting stage completed")
        if not server.use_ssl and server.start_ssl:
            stage = "STARTTLS"
            logger.debug("POP3 STARTTLS stage started")
            client.stls(context)
            logger.debug("POP3 STARTTLS stage completed")
        stage = "authentication"
        logger.debug("POP3 authentication stage started")
        client.user(server.user_name)
        client.pass_(server.password.get_secret_value())
        logger.debug("POP3 authentication stage completed")
        return client
    except (poplib.error_proto, OSError, ssl.SSLError, TimeoutError) as exc:
        if isinstance(exc, poplib.error_proto) and b"auth" in str(exc).lower().encode():
            _stage_failure(stage, exc)
            if client is not None:
                with contextlib.suppress(Exception):
                    client.quit()
            raise Pop3AuthenticationError(
                "POP3 authentication failed", stage=stage, exception_type=type(exc).__name__
            ) from None
        if client is not None:
            with contextlib.suppress(Exception):
                client.quit()
        raise _pop3_error("POP3 connection or authentication failed", stage, exc) from exc


def _uidls_and_messages(client: poplib.POP3) -> dict[str, int]:
    try:
        logger.debug("POP3 STAT stage started")
        client.stat()
        logger.debug("POP3 STAT stage completed")
        logger.debug("POP3 UIDL stage started")
        _response, lines, _octets = client.uidl()
        logger.debug("POP3 UIDL stage completed")
    except (poplib.error_proto, OSError, ssl.SSLError, TimeoutError) as exc:
        raise _pop3_error("POP3 mailbox inventory failed", "STAT/UIDL", exc) from exc
    result: dict[str, int] = {}
    for line in lines:
        fields = line.split()
        if len(fields) != 2:
            continue
        try:
            number = int(fields[0])
        except ValueError:
            continue
        try:
            uidl = fields[1].decode("ascii", errors="strict")
        except UnicodeDecodeError:
            continue
        if number > 0 and uidl and uidl not in result:
            result[uidl] = number
    return result


def _retrieve(client: poplib.POP3, number: int) -> bytes:
    try:
        _response, lines, _octets = client.retr(number)
    except (poplib.error_proto, OSError, ssl.SSLError, TimeoutError) as exc:
        raise _pop3_error("POP3 message retrieval failed", "RETR", exc) from exc
    return b"\r\n".join(lines) + b"\r\n"


def _retrieve_headers(client: poplib.POP3, number: int) -> bytes:
    try:
        _response, lines, _octets = client.top(number, 0)
    except (poplib.error_proto, OSError, ssl.SSLError, TimeoutError) as exc:
        raise _pop3_error("POP3 header metadata retrieval failed", "TOP", exc) from exc
    return b"\r\n".join(lines) + b"\r\n"


class Pop3Client:
    """Fetch POP3 messages by UIDL without issuing DELE or RSET."""

    def __init__(self, server: EmailServer) -> None:
        if server.protocol != "pop3":
            raise ValueError("Pop3Client requires a POP3 endpoint")
        self.server = server
        self._seen_uidls: set[str] = set()
        self._uidl_numbers: dict[str, int] = {}
        self._raw_messages: dict[str, bytes] = {}

    async def poll(self, *, include_seen: bool = False) -> list[tuple[str, bytes]]:
        """Return newly observed messages, keyed by server UIDL.

        UIDLs are retained for this account client for the process lifetime. A
        repeated poll therefore returns no duplicate messages; POP3 messages are
        never deleted as part of polling.
        """

        def operation() -> list[tuple[str, bytes]]:
            client = _open(self.server)
            try:
                inventory = _uidls_and_messages(client)
                self._uidl_numbers = inventory
                candidates = [uidl for uidl in inventory if include_seen or uidl not in self._seen_uidls]
                # Newest message numbers are highest on normal POP3 servers.
                candidates.sort(key=lambda uidl: inventory[uidl], reverse=True)
                fetched: list[tuple[str, bytes]] = []
                for uidl in candidates:
                    raw = _retrieve(client, inventory[uidl])
                    if len(raw) > APPLICATION_LIMITS.total_attachment_bytes:
                        continue
                    fetched.append((uidl, raw))
                    self._raw_messages[uidl] = raw
                    self._seen_uidls.add(uidl)
                return fetched
            finally:
                with contextlib.suppress(Exception):
                    client.quit()

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(operation), timeout=APPLICATION_LIMITS.provider_timeout_seconds
            )
        except asyncio.CancelledError:
            raise
        except TimeoutError as exc:
            raise _pop3_error("POP3 metadata retrieval timed out", "metadata deadline", exc) from None
        except Pop3Error:
            raise
        except (OSError, poplib.error_proto, ssl.SSLError) as exc:
            if isinstance(exc, poplib.error_proto) and "auth" in str(exc).casefold():
                raise Pop3AuthenticationError(
                    "POP3 authentication failed", stage="metadata", exception_type=type(exc).__name__
                ) from None
            raise _pop3_error("POP3 retrieval failed", "metadata", exc) from exc

    async def poll_metadata(
        self,
        *,
        batch_size: int | None = None,
        order: str = "desc",
        include_seen: bool = False,
    ) -> list[tuple[str, bytes]]:
        """Return one bounded batch of newly observed headers using POP3 TOP.

        A successful call observes at most ``batch_size`` UIDLs.  The caller can
        poll again to cover the remaining UIDLs; the client marks UIDLs only
        after the complete batch succeeds, so a failed request is retryable.
        """
        if batch_size is None:
            batch_size = 100
        if not 1 <= batch_size <= 100:
            raise ValueError("batch_size must be between 1 and 100")
        if order not in ("asc", "desc"):
            raise ValueError("order must be 'asc' or 'desc'")

        def operation() -> list[tuple[str, bytes]]:
            client = _open(self.server)
            try:
                inventory = _uidls_and_messages(client)
                self._uidl_numbers = inventory
                candidates = [uidl for uidl in inventory if include_seen or uidl not in self._seen_uidls]
                candidates.sort(key=lambda uidl: inventory[uidl], reverse=order == "desc")
                candidates = candidates[:batch_size]
                fetched: list[tuple[str, bytes]] = []
                for uidl in candidates:
                    fetched.append((uidl, _retrieve_headers(client, inventory[uidl])))
                # Do not advance the cursor until every TOP in this request succeeds.
                self._seen_uidls.update(uidl for uidl, _raw in fetched)
                return fetched
            finally:
                with contextlib.suppress(Exception):
                    client.quit()

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(operation), timeout=APPLICATION_LIMITS.provider_timeout_seconds
            )
        except asyncio.CancelledError:
            raise
        except TimeoutError as exc:
            raise _pop3_error("POP3 metadata retrieval timed out", "metadata deadline", exc) from None
        except Pop3Error:
            raise
        except (OSError, poplib.error_proto, ssl.SSLError) as exc:
            raise _pop3_error("POP3 metadata retrieval failed", "metadata", exc) from exc

    async def fetch(self, uidl: str) -> bytes | None:
        """Fetch one UIDL without deleting it, using the cached number when possible."""
        if uidl in self._raw_messages:
            return self._raw_messages[uidl]

        def operation() -> bytes | None:
            client = _open(self.server)
            try:
                inventory = _uidls_and_messages(client)
                self._uidl_numbers = inventory
                number = inventory.get(uidl)
                if number is None:
                    return None
                raw = _retrieve(client, number)
                if len(raw) > APPLICATION_LIMITS.total_attachment_bytes:
                    return None
                self._raw_messages[uidl] = raw
                self._seen_uidls.add(uidl)
                return raw
            finally:
                with contextlib.suppress(Exception):
                    client.quit()

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(operation), timeout=APPLICATION_LIMITS.provider_timeout_seconds
            )
        except asyncio.CancelledError:
            raise
        except TimeoutError as exc:
            raise _pop3_error("POP3 fetch timed out", "fetch deadline", exc) from None
        except Pop3Error:
            raise
        except (OSError, poplib.error_proto, ssl.SSLError) as exc:
            if isinstance(exc, poplib.error_proto) and "auth" in str(exc).casefold():
                raise Pop3AuthenticationError(
                    "POP3 authentication failed", stage="fetch", exception_type=type(exc).__name__
                ) from None
            raise _pop3_error("POP3 retrieval failed", "fetch", exc) from exc

    @property
    def known_uidls(self) -> frozenset[str]:
        return frozenset(self._seen_uidls)
