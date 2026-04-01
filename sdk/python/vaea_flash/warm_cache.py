"""
VAEA Flash — Warm Cache (Python)

Background capacity pre-warming via asyncio polling.
Matches the scanner's 2-second refresh interval.
Uses our own /v1/capacity API — zero external dependencies.
"""

import asyncio
from typing import Callable, List, Optional

import httpx

from .types import CapacityResponse, TokenCapacity, VAEA_API_URL
from .local_builder import update_registry_from_capacity


CacheUpdateHandler = Callable[[CapacityResponse], None]


class WarmCache:
    """
    Background capacity cache with automatic polling.

    Example:
        >>> from vaea_flash.warm_cache import WarmCache
        >>> cache = WarmCache()
        >>> await cache.start()
        >>>
        >>> # Later, in your hot loop:
        >>> sol = cache.get_token_capacity("SOL")
        >>> if sol:
        ...     print(f"SOL available: {sol.max_amount}")
        >>>
        >>> cache.stop()
    """

    def __init__(
        self,
        api_url: str = VAEA_API_URL,
        refresh_ms: int = 2000,
    ):
        self._api_url = api_url
        self._refresh_ms = refresh_ms
        self._capacity: Optional[CapacityResponse] = None
        self._listeners: List[CacheUpdateHandler] = []
        self._task: Optional[asyncio.Task] = None

    async def start(self) -> None:
        """Start background polling. First refresh is synchronous."""
        await self._refresh()
        self._task = asyncio.create_task(self._poll_loop())

    def stop(self) -> None:
        """Stop background polling."""
        if self._task and not self._task.done():
            self._task.cancel()
            self._task = None

    def on_update(self, handler: CacheUpdateHandler) -> None:
        """Register a listener for capacity updates."""
        self._listeners.append(handler)

    def get_capacity(self) -> Optional[CapacityResponse]:
        """Get cached capacity (None if not yet loaded)."""
        return self._capacity

    def get_token_capacity(self, symbol: str) -> Optional[TokenCapacity]:
        """Get cached capacity for a single token."""
        if not self._capacity:
            return None
        for token in self._capacity.tokens:
            if token.symbol.lower() == symbol.lower():
                return token
        return None

    def is_warm(self) -> bool:
        """Check if cache is warm (has data)."""
        return self._capacity is not None

    async def _poll_loop(self) -> None:
        """Background polling loop."""
        interval = self._refresh_ms / 1000.0
        while True:
            await asyncio.sleep(interval)
            try:
                await self._refresh()
            except Exception:
                pass  # Silent failure — next refresh will retry

    async def _refresh(self) -> None:
        """Fetch latest capacity from API."""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(f"{self._api_url}/v1/capacity")
                if res.status_code == 200:
                    data = res.json()
                    self._capacity = CapacityResponse(**data)
                    # Auto-sync the TokenRegistry
                    if data.get("tokens"):
                        update_registry_from_capacity(data["tokens"])
                    for listener in self._listeners:
                        try:
                            listener(self._capacity)
                        except Exception:
                            pass  # Ignore listener errors
        except Exception:
            pass  # Silent failure
