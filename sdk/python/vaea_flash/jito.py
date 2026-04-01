"""
VAEA Flash — Jito Bundle Integration (Python)

Send flash loan transactions via Jito Block Engine for:
- Bundle privacy (not in public mempool)
- Auto-calculated tips based on current tip floor
- Atomic execution guarantees

Pure httpx, zero external dependencies.
"""

import asyncio
import random
import time
from typing import Optional, Union

import httpx
from solders.pubkey import Pubkey
from solders.instruction import Instruction, AccountMeta
from solders.system_program import ID as SYSTEM_PROGRAM_ID
from solders.transaction import VersionedTransaction
import base64 as b64

# ═══════════════════════════════════════════════════════════
#  Constants
# ═══════════════════════════════════════════════════════════

JITO_BLOCK_ENGINE_URLS: dict[str, str] = {
    "mainnet": "https://mainnet.block-engine.jito.wtf",
    "amsterdam": "https://amsterdam.mainnet.block-engine.jito.wtf",
    "frankfurt": "https://frankfurt.mainnet.block-engine.jito.wtf",
    "ny": "https://ny.mainnet.block-engine.jito.wtf",
    "tokyo": "https://tokyo.mainnet.block-engine.jito.wtf",
    "slc": "https://slc.mainnet.block-engine.jito.wtf",
}

JITO_TIP_ACCOUNTS: list[str] = [
    "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5",
    "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe",
    "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY",
    "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49",
    "DfXygSm4jCyNCzbzYAKhb58Pi6BteBuKVjBJhZSLQndT",
    "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt",
    "DttWaMuVvTiduCN3AwnFnBbEG9HshVEy7BkH6V1RB2oz",
    "3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT",
]

# ═══════════════════════════════════════════════════════════
#  Types
# ═══════════════════════════════════════════════════════════

TipStrategy = Union[str, int]  # "min" | "competitive" | "aggressive" | int (lamports)


class JitoConfig:
    """Jito configuration."""

    def __init__(
        self,
        tip: TipStrategy = "competitive",
        region: str = "mainnet",
    ):
        self.tip = tip
        self.region = region


class JitoBundleResult:
    """Result of sending a Jito bundle."""

    def __init__(self, bundle_id: str, signature: Optional[str] = None):
        self.bundle_id = bundle_id
        self.signature = signature


# ═══════════════════════════════════════════════════════════
#  URL Resolution
# ═══════════════════════════════════════════════════════════

def resolve_block_engine_url(region: str = "mainnet") -> str:
    """Resolve a region name to a full Block Engine URL."""
    if region.startswith("http"):
        return region
    return JITO_BLOCK_ENGINE_URLS.get(region, JITO_BLOCK_ENGINE_URLS["mainnet"])


# ═══════════════════════════════════════════════════════════
#  Tip Calculation
# ═══════════════════════════════════════════════════════════

MIN_TIP_LAMPORTS = 1_000
COMPETITIVE_MULTIPLIER = 3
AGGRESSIVE_TIP_LAMPORTS = 100_000


def calculate_tip(strategy: TipStrategy, floor_lamports: int = 10_000) -> int:
    """Calculate tip amount in lamports based on strategy."""
    if isinstance(strategy, int):
        return max(strategy, MIN_TIP_LAMPORTS)
    if strategy == "min":
        return max(floor_lamports, MIN_TIP_LAMPORTS)
    elif strategy == "competitive":
        return max(floor_lamports * COMPETITIVE_MULTIPLIER, MIN_TIP_LAMPORTS * 10)
    elif strategy == "aggressive":
        return max(AGGRESSIVE_TIP_LAMPORTS, floor_lamports * 5)
    return max(floor_lamports, MIN_TIP_LAMPORTS)


def build_tip_instruction(payer: Pubkey, tip_lamports: int) -> Instruction:
    """Build a tip instruction — SystemProgram.transfer to a random Jito tip account."""
    tip_account = Pubkey.from_string(random.choice(JITO_TIP_ACCOUNTS))
    from solders.system_program import transfer, TransferParams
    return transfer(TransferParams(
        from_pubkey=payer,
        to_pubkey=tip_account,
        lamports=tip_lamports,
    ))


# ═══════════════════════════════════════════════════════════
#  Block Engine API — pure httpx
# ═══════════════════════════════════════════════════════════

async def fetch_tip_accounts(block_engine_url: str) -> list[Pubkey]:
    """Fetch current tip accounts from Jito Block Engine."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                f"{block_engine_url}/api/v1/bundles",
                json={
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "getTipAccounts",
                    "params": [],
                },
            )
            data = res.json()
            if "result" in data and isinstance(data["result"], list):
                return [Pubkey.from_string(addr) for addr in data["result"]]
    except Exception:
        pass
    # Fallback
    return [Pubkey.from_string(addr) for addr in JITO_TIP_ACCOUNTS]


async def send_jito_bundle(
    block_engine_url: str,
    transactions: list[VersionedTransaction],
) -> str:
    """Send a bundle of signed transactions to the Jito Block Engine."""
    encoded_txs = [b64.b64encode(bytes(tx)).decode() for tx in transactions]

    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            f"{block_engine_url}/api/v1/bundles",
            json={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "sendBundle",
                "params": [encoded_txs, {"encoding": "base64"}],
            },
        )

    data = res.json()
    if "error" in data:
        msg = data["error"].get("message", "unknown")
        raise RuntimeError(f"Jito sendBundle error: {msg}")

    return data.get("result", "")


async def poll_bundle_status(
    block_engine_url: str,
    bundle_id: str,
    timeout_ms: int = 30_000,
) -> str:
    """Poll Jito Block Engine for bundle landing status."""
    start = time.monotonic()
    poll_interval = 0.5  # 500ms

    async with httpx.AsyncClient(timeout=10.0) as client:
        while (time.monotonic() - start) * 1000 < timeout_ms:
            try:
                res = await client.post(
                    f"{block_engine_url}/api/v1/bundles",
                    json={
                        "jsonrpc": "2.0",
                        "id": 1,
                        "method": "getBundleStatuses",
                        "params": [[bundle_id]],
                    },
                )
                data = res.json()
                value = (data.get("result", {})
                         .get("value", []))
                if value:
                    status = value[0]
                    conf = status.get("confirmation_status", "")
                    if conf in ("confirmed", "finalized"):
                        txs = status.get("transactions", [])
                        return txs[0] if txs else bundle_id
                    if "err" in status and status["err"]:
                        raise RuntimeError(f"Jito bundle failed: {status['err']}")
            except RuntimeError:
                raise
            except Exception:
                pass

            await asyncio.sleep(poll_interval)

    raise TimeoutError(f"Jito bundle {bundle_id} did not land within {timeout_ms}ms")
