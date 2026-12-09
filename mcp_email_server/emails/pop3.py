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


class Pop3Error(ConnectionError):
    """A bounded POP3 transport or protocol failure."""


class Pop3AuthenticationError(Pop3Error):
    """POP3 authentication was rejected."""


def _context(server: EmailServer) -> ssl.SSLContext:
    context = ssl.create_default_context()
    if not server.verify_ssl:
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
    return context


def _open(server: EmailServer) -> poplib.POP3:
    timeout = APPLICATION_LIMITS.provider_timeout_seconds
    context = _context(server)
    try:
        if server.use_ssl:
            client: poplib.POP3 = poplib.POP3_SSL(
                server.host, server.port, timeout=timeout, context=context
            )
        else:
            client = poplib.POP3(server.host, server.port, timeout=timeout)
            if server.start_ssl:
                client.stls(context)
        client.user(server.user_name)
        client.pass_(server.password.get_secret_value())
        return client
    except (poplib.error_proto, OSError, ssl.SSLError, TimeoutError) as exc:
        with contextlib.suppress(Exception):
            client.quit()  # type: ignore[possibly-undefined]
        if isinstance(exc, poplib.error_proto) and b"auth" in str(exc).lower().encode():
            raise Pop3AuthenticationError("POP3 authentication failed") from None
        raise Pop3Error("POP3 connection or authentication failed") from exc


def _uidls_and_messages(client: poplib.POP3) -> dict[str, int]:
    _response, lines, _octets = client.uidl()
    result: dict[str, int] = {}
    for line in lines:
        fields = line.split()
        if len(fields) != 2:
            continue
        try:
            number = int(fields[0])
        except ValueError:
            continue
        uidl = fields[1].decode("ascii", errors="strict")
        if number > 0 and uidl and uidl not in result:
            result[uidl] = number
    return result


def _retrieve(client: poplib.POP3, number: int) -> bytes:
    _response, lines, _octets = client.retr(number)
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
                candidates = [
                    uidl for uidl in inventory
                    if include_seen or uidl not in self._seen_uidls
                ]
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
            return await asyncio.to_thread(operation)
        except Pop3Error:
            raise
        except (OSError, poplib.error_proto, ssl.SSLError, TimeoutError) as exc:
            if isinstance(exc, poplib.error_proto) and "auth" in str(exc).casefold():
                raise Pop3AuthenticationError("POP3 authentication failed") from None
            raise Pop3Error("POP3 retrieval failed") from exc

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
            return await asyncio.to_thread(operation)
        except Pop3Error:
            raise
        except (OSError, poplib.error_proto, ssl.SSLError, TimeoutError) as exc:
            if isinstance(exc, poplib.error_proto) and "auth" in str(exc).casefold():
                raise Pop3AuthenticationError("POP3 authentication failed") from None
            raise Pop3Error("POP3 retrieval failed") from exc

    @property
    def known_uidls(self) -> frozenset[str]:
        return frozenset(self._seen_uidls)
