import threading
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import Any, Dict, Optional


DEFAULT_TTL_SECONDS = 24 * 60 * 60
MAX_SESSIONS = 2000


@dataclass
class SessionData:
    llm_session_id: Optional[str] = None
    cart: Dict[str, Any] = field(default_factory=dict)
    last_used: float = field(default_factory=time.time)
    expires_at: float = field(default_factory=lambda: time.time() + DEFAULT_TTL_SECONDS)


class SessionStore:
    def __init__(
        self,
        max_sessions: int = MAX_SESSIONS,
        ttl_seconds: int = DEFAULT_TTL_SECONDS,
    ) -> None:
        self._sessions: "OrderedDict[str, SessionData]" = OrderedDict()
        self._lock = threading.Lock()
        self._max_sessions = max_sessions
        self._ttl_seconds = ttl_seconds

    def get(self, session_id: str) -> Optional[SessionData]:
        now = time.time()
        with self._lock:
            data = self._sessions.get(session_id)
            if not data:
                return None
            if data.expires_at <= now:
                self._sessions.pop(session_id, None)
                return None
            self._touch_locked(session_id, data, now)
            return data

    def get_or_create(self, session_id: str) -> SessionData:
        now = time.time()
        with self._lock:
            data = self._sessions.get(session_id)
            if data and data.expires_at > now:
                self._touch_locked(session_id, data, now)
                return data
            data = SessionData(
                last_used=now,
                expires_at=now + self._ttl_seconds,
            )
            self._sessions[session_id] = data
            self._prune_locked(now)
            return data

    def set_cart(self, session_id: str, cart: Dict[str, Any]) -> SessionData:
        data = self.get_or_create(session_id)
        with self._lock:
            data.cart = cart
            data.last_used = time.time()
            data.expires_at = data.last_used + self._ttl_seconds
            self._sessions.move_to_end(session_id)
            return data

    def set_llm_session_id(self, session_id: str, llm_session_id: str) -> SessionData:
        data = self.get_or_create(session_id)
        with self._lock:
            data.llm_session_id = llm_session_id
            data.last_used = time.time()
            data.expires_at = data.last_used + self._ttl_seconds
            self._sessions.move_to_end(session_id)
            return data

    def delete(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)

    def size(self) -> int:
        with self._lock:
            return len(self._sessions)

    def _touch_locked(self, session_id: str, data: SessionData, now: float) -> None:
        data.last_used = now
        data.expires_at = now + self._ttl_seconds
        self._sessions.move_to_end(session_id)
        self._prune_locked(now)

    def _prune_locked(self, now: float) -> None:
        expired_keys = [key for key, val in self._sessions.items() if val.expires_at <= now]
        for key in expired_keys:
            self._sessions.pop(key, None)
        while len(self._sessions) > self._max_sessions:
            self._sessions.popitem(last=False)


session_store = SessionStore()
