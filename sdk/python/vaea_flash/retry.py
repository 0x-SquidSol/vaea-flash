"""
VAEA Flash — Smart Retry (Python)

Automatic transaction retry with:
- Blockhash refresh on expiry
- Priority fee escalation on congestion
- Never retries program errors (Custom(...), InstructionError)

Uses standard Solana RPC + optional Jito bundles.
"""

import asyncio
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, List, Optional, Union

from solders.keypair import Keypair
from solders.pubkey import Pubkey
from solders.instruction import Instruction
from solders.transaction import VersionedTransaction
from solders.message import MessageV0
from solders.compute_budget import set_compute_unit_price
from solana.rpc.async_api import AsyncClient
from solana.rpc.commitment import Confirmed

from .jito import JitoConfig, resolve_block_engine_url, calculate_tip, build_tip_instruction, send_jito_bundle, poll_bundle_status


# ═══════════════════════════════════════════════════════════
#  Types
# ═══════════════════════════════════════════════════════════

class RetryReason(Enum):
    EXPIRED = "expired"
    CONGESTION = "congestion"
    PROGRAM_ERROR = "program_error"


class RetryStrategy(Enum):
    NONE = "none"
    ADAPTIVE = "adaptive"


@dataclass
class RetryConfig:
    """Retry configuration."""
    max_attempts: int = 3
    strategy: RetryStrategy = RetryStrategy.ADAPTIVE
    on_retry: Optional[Callable[[int, RetryReason], None]] = None


SendMode = Union[str, JitoConfig]  # "rpc" or JitoConfig


# ═══════════════════════════════════════════════════════════
#  Smart Retry
# ═══════════════════════════════════════════════════════════

async def send_with_retry(
    rpc: AsyncClient,
    wallet: Keypair,
    instructions: List[Instruction],
    config: RetryConfig = RetryConfig(),
    initial_priority_micro_lamports: Optional[int] = None,
    send_mode: SendMode = "rpc",
) -> str:
    """
    Send a transaction with smart retry logic.

    - Refreshes blockhash on expiry
    - Escalates priority fee on congestion (×1.5 per attempt)
    - Never retries program errors

    Args:
        rpc: Solana RPC async client
        wallet: Signer keypair
        instructions: Transaction instructions
        config: Retry configuration
        initial_priority_micro_lamports: Starting priority fee
        send_mode: "rpc" or JitoConfig for Jito bundles

    Returns:
        Transaction signature

    Example:
        >>> from vaea_flash.retry import send_with_retry, RetryConfig
        >>> sig = await send_with_retry(rpc, wallet, instructions)
    """
    if config.strategy == RetryStrategy.NONE:
        return await _send_once(rpc, wallet, instructions,
                                 initial_priority_micro_lamports or 0)

    last_error = ""
    priority = initial_priority_micro_lamports or 1_000

    for attempt in range(1, config.max_attempts + 1):
        try:
            if isinstance(send_mode, JitoConfig):
                sig = await _send_once_via_jito(rpc, wallet, instructions, priority, send_mode)
            else:
                sig = await _send_once(rpc, wallet, instructions, priority)
            return sig
        except Exception as err:
            last_error = str(err)
            reason = _classify_error(last_error)

            # Never retry program errors
            if reason == RetryReason.PROGRAM_ERROR:
                raise
            if attempt >= config.max_attempts:
                raise

            if config.on_retry:
                config.on_retry(attempt, reason)

            # Escalate on congestion
            if reason == RetryReason.CONGESTION:
                priority = int(priority * 1.5)
                backoff = 0.4 * (2 ** (attempt - 1))
                await asyncio.sleep(backoff)
            # Expired: just rebuild with new blockhash (next iteration)

    raise RuntimeError(last_error)


async def _send_once(
    rpc: AsyncClient,
    wallet: Keypair,
    instructions: List[Instruction],
    priority_micro_lamports: int,
) -> str:
    """Send once via standard RPC."""
    blockhash_resp = await rpc.get_latest_blockhash(commitment=Confirmed)
    blockhash = blockhash_resp.value.blockhash

    all_ixs = []
    if priority_micro_lamports > 0:
        all_ixs.append(set_compute_unit_price(priority_micro_lamports))
    all_ixs.extend(instructions)

    msg = MessageV0.try_compile(
        payer=wallet.pubkey(),
        instructions=all_ixs,
        address_lookup_table_accounts=[],
        recent_blockhash=blockhash,
    )

    tx = VersionedTransaction(msg, [wallet])

    result = await rpc.send_transaction(tx)
    if result.value:
        sig = str(result.value)
        # Confirm
        await rpc.confirm_transaction(sig, commitment=Confirmed)
        return sig
    raise RuntimeError(f"send_transaction failed: {result}")


async def _send_once_via_jito(
    rpc: AsyncClient,
    wallet: Keypair,
    instructions: List[Instruction],
    priority_micro_lamports: int,
    jito_config: JitoConfig,
) -> str:
    """Send once via Jito Bundle."""
    block_engine_url = resolve_block_engine_url(jito_config.region)
    tip_lamports = calculate_tip(jito_config.tip)

    blockhash_resp = await rpc.get_latest_blockhash(commitment=Confirmed)
    blockhash = blockhash_resp.value.blockhash

    all_ixs = []
    if priority_micro_lamports > 0:
        all_ixs.append(set_compute_unit_price(priority_micro_lamports))
    all_ixs.extend(instructions)
    all_ixs.append(build_tip_instruction(wallet.pubkey(), tip_lamports))

    msg = MessageV0.try_compile(
        payer=wallet.pubkey(),
        instructions=all_ixs,
        address_lookup_table_accounts=[],
        recent_blockhash=blockhash,
    )

    tx = VersionedTransaction(msg, [wallet])
    bundle_id = await send_jito_bundle(block_engine_url, [tx])
    return await poll_bundle_status(block_engine_url, bundle_id, 30_000)


def _classify_error(err: str) -> RetryReason:
    """Classify error type to determine retry behavior."""
    if any(keyword in err for keyword in ("Blockhash", "expired", "block height exceeded")):
        return RetryReason.EXPIRED
    if any(keyword in err for keyword in ("InstructionError", "Custom(", "custom program error")):
        return RetryReason.PROGRAM_ERROR
    return RetryReason.CONGESTION
