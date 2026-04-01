"""
VAEA Flash — Local Instruction Builder (Python)

Constructs begin_flash and end_flash instructions 100% client-side.
Eliminates the HTTP call to /v1/build — saves ~80-100ms per TX.

Zero RPC, zero HTTP, zero external dependency.
"""

import hashlib
import struct
from typing import NamedTuple, Optional, Union

from solders.pubkey import Pubkey
from solders.instruction import Instruction, AccountMeta
from solders.system_program import ID as SYSTEM_PROGRAM_ID
from solders.sysvar import INSTRUCTIONS as SYSVAR_INSTRUCTIONS_ID

from .types import VAEA_PROGRAM_ID, FEE_BPS_SDK, FEE_BPS_UI, FEE_BPS_CPI

# ═══════════════════════════════════════════════════════════
#  Constants
# ═══════════════════════════════════════════════════════════

_PROGRAM_ID = Pubkey.from_string(VAEA_PROGRAM_ID)

TOKEN_REGISTRY: dict[str, dict] = {
    "SOL":      {"mint": "So11111111111111111111111111111111111111112",   "decimals": 9},
    "USDC":     {"mint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "decimals": 6},
    "USDT":     {"mint": "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "decimals": 6},
    "JitoSOL":  {"mint": "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", "decimals": 9},
    "JupSOL":   {"mint": "jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v", "decimals": 9},
    "JUP":      {"mint": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "decimals": 6},
    "JLP":      {"mint": "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4", "decimals": 6},
    "cbBTC":    {"mint": "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",  "decimals": 8},
    "mSOL":     {"mint": "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", "decimals": 9},
    "bSOL":     {"mint": "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", "decimals": 9},
    "INF":      {"mint": "5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm", "decimals": 9},
    "laineSOL": {"mint": "LAinEtNLgpmCP9Rvsf5Hn8W6EhNiKLZQti1xfWMLy6X", "decimals": 9},
}


def _anchor_discriminator(name: str) -> bytes:
    """Compute the Anchor discriminator for a method."""
    return hashlib.sha256(f"global:{name}".encode()).digest()[:8]


_DISC_BEGIN_FLASH = _anchor_discriminator("begin_flash")
_DISC_END_FLASH = _anchor_discriminator("end_flash")


def _derive_pda(seeds: list[bytes]) -> Pubkey:
    """Derive a Program Derived Address."""
    return Pubkey.find_program_address(seeds, _PROGRAM_ID)[0]


_CONFIG_PDA = _derive_pda([b"config"])
_FEE_VAULT_PDA = _derive_pda([b"fee_vault"])


# ═══════════════════════════════════════════════════════════
#  Public API
# ═══════════════════════════════════════════════════════════

class LocalBuildResult(NamedTuple):
    """Result of local instruction building."""
    begin_flash: Instruction
    end_flash: Instruction
    token_mint: Pubkey
    decimals: int
    expected_fee_native: int


def local_build(
    payer: Pubkey,
    token: Union[str, Pubkey],
    amount: float,
    source: str = "sdk",
) -> LocalBuildResult:
    """
    Build begin_flash and end_flash instructions 100% locally.

    **Zero network calls.** ~0.1ms execution time.

    Args:
        payer: Payer public key
        token: Token symbol (e.g. "SOL") or mint Pubkey
        amount: Amount in human units (e.g. 1000.0 for 1000 SOL)
        source: Fee tier ("sdk", "ui", "protocol") — all 2 bps

    Returns:
        LocalBuildResult with begin_flash and end_flash instructions

    Example:
        >>> from vaea_flash.local_builder import local_build
        >>> result = local_build(payer, "SOL", 1000.0)
        >>> tx.add(result.begin_flash, my_arb_ix, result.end_flash)
    """
    # 1. Resolve token
    if isinstance(token, Pubkey):
        token_mint = token
        entry = next((v for v in TOKEN_REGISTRY.values()
                       if Pubkey.from_string(v["mint"]) == token), None)
        decimals = entry["decimals"] if entry else 9
    else:
        entry = TOKEN_REGISTRY.get(token)
        if not entry:
            raise ValueError(f"Unknown token: {token}. Use Pubkey for custom tokens.")
        token_mint = Pubkey.from_string(entry["mint"])
        decimals = entry["decimals"]

    # 2. Calculate fee — flat 2 bps for all tiers
    fee_bps = {"sdk": FEE_BPS_SDK, "ui": FEE_BPS_UI, "protocol": FEE_BPS_CPI}.get(source, FEE_BPS_SDK)
    decimals_factor = 10 ** decimals
    amount_native = int(amount * decimals_factor)
    expected_fee_native = amount_native * fee_bps // 10_000

    # 3. Source tier byte
    source_tier = {"sdk": 0, "ui": 1, "protocol": 2}.get(source, 0)

    # 4. Derive flash_state PDA
    flash_state = _derive_pda([b"flash", bytes(payer), bytes(token_mint)])

    # 5. Build begin_flash instruction data
    begin_data = bytearray()
    begin_data.extend(_DISC_BEGIN_FLASH)                      # 8 bytes
    begin_data.extend(bytes(token_mint))                       # 32 bytes
    begin_data.extend(struct.pack("<Q", amount_native))        # 8 bytes
    begin_data.extend(struct.pack("<Q", expected_fee_native))  # 8 bytes
    begin_data.append(source_tier)                             # 1 byte

    begin_flash = Instruction(
        program_id=_PROGRAM_ID,
        accounts=[
            AccountMeta(pubkey=payer, is_signer=True, is_writable=True),
            AccountMeta(pubkey=flash_state, is_signer=False, is_writable=True),
            AccountMeta(pubkey=_CONFIG_PDA, is_signer=False, is_writable=False),
            AccountMeta(pubkey=SYSVAR_INSTRUCTIONS_ID, is_signer=False, is_writable=False),
            AccountMeta(pubkey=SYSTEM_PROGRAM_ID, is_signer=False, is_writable=False),
        ],
        data=bytes(begin_data),
    )

    # 6. Build end_flash instruction data
    end_data = bytearray()
    end_data.extend(_DISC_END_FLASH)                            # 8 bytes
    end_data.extend(struct.pack("<Q", amount_native))           # 8 bytes

    end_flash = Instruction(
        program_id=_PROGRAM_ID,
        accounts=[
            AccountMeta(pubkey=payer, is_signer=True, is_writable=True),
            AccountMeta(pubkey=flash_state, is_signer=False, is_writable=True),
            AccountMeta(pubkey=_FEE_VAULT_PDA, is_signer=False, is_writable=True),
            AccountMeta(pubkey=SYSVAR_INSTRUCTIONS_ID, is_signer=False, is_writable=False),
            AccountMeta(pubkey=SYSTEM_PROGRAM_ID, is_signer=False, is_writable=False),
        ],
        data=bytes(end_data),
    )

    return LocalBuildResult(
        begin_flash=begin_flash,
        end_flash=end_flash,
        token_mint=token_mint,
        decimals=decimals,
        expected_fee_native=expected_fee_native,
    )
