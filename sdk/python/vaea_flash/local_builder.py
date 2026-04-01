"""
VAEA Flash — Local Instruction Builder (Python)

Constructs begin_flash and end_flash instructions 100% client-side.
Eliminates the HTTP call to /v1/build — saves ~80-100ms per TX.

Supports ALL 65+ tokens via dynamic registry synced from /v1/capacity.
Falls back to 12 core tokens if API is unavailable.

Zero RPC, zero HTTP at build time.
"""

import hashlib
import re
import struct
import threading
from dataclasses import dataclass, field
from typing import Dict, List, NamedTuple, Optional, Union

from solders.pubkey import Pubkey
from solders.instruction import Instruction, AccountMeta
from solders.system_program import ID as SYSTEM_PROGRAM_ID
from solders.sysvar import INSTRUCTIONS as SYSVAR_INSTRUCTIONS_ID

from .types import VAEA_PROGRAM_ID, VAEA_API_URL, FEE_BPS_SDK, FEE_BPS_UI, FEE_BPS_CPI

# ═══════════════════════════════════════════════════════════
#  Constants
# ═══════════════════════════════════════════════════════════

_PROGRAM_ID = Pubkey.from_string(VAEA_PROGRAM_ID)

# ═══════════════════════════════════════════════════════════
#  TokenEntry — stored in the registry
# ═══════════════════════════════════════════════════════════

@dataclass
class TokenEntry:
    """A token entry in the dynamic registry."""
    symbol: str
    mint: Pubkey
    name: str
    decimals: int
    max_amount: float = 0.0
    max_amount_usd: float = 0.0
    source_protocol: str = "unknown"
    route_type: str = "direct"
    status: str = "unknown"
    logo_uri: Optional[str] = None


# ═══════════════════════════════════════════════════════════
#  Fallback tokens — 12 core tokens, always available
# ═══════════════════════════════════════════════════════════

_FALLBACK_TOKENS: list[tuple[str, str, str, int]] = [
    ("SOL",      "So11111111111111111111111111111111111111112",   "Solana",          9),
    ("USDC",     "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "USD Coin",        6),
    ("USDT",     "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "Tether USD",      6),
    ("JitoSOL",  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", "Jito Staked SOL", 9),
    ("JupSOL",   "jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v",  "Jupiter SOL",     9),
    ("JUP",      "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",  "Jupiter",         6),
    ("JLP",      "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4", "Jupiter LP",      6),
    ("cbBTC",    "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",  "Coinbase BTC",    8),
    ("mSOL",     "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",  "Marinade SOL",    9),
    ("bSOL",     "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1",  "Blaze SOL",       9),
    ("INF",      "5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm", "Infinity",        9),
    ("laineSOL", "LAinEtNLgpmCP9Rvsf5Hn8W6EhNiKLZQti1xfWMLy6X",  "Laine SOL",       9),
]

_BLACKLIST = {"EURCV", "FBTC", "USDCV", "wstUSR"}
_FALLBACK_SYMBOLS = {s.lower() for s, _, _, _ in _FALLBACK_TOKENS}

# ═══════════════════════════════════════════════════════════
#  Token Registry — Dynamic, thread-safe
# ═══════════════════════════════════════════════════════════

# Key: lowercase symbol OR mint base58
TOKEN_REGISTRY: Dict[str, TokenEntry] = {}
_registry_lock = threading.Lock()
_registry_synced = False

# Populate with fallbacks on module load
for _sym, _mint_str, _name, _dec in _FALLBACK_TOKENS:
    _entry = TokenEntry(
        symbol=_sym,
        mint=Pubkey.from_string(_mint_str),
        name=_name,
        decimals=_dec,
    )
    TOKEN_REGISTRY[_sym.lower()] = _entry
    TOKEN_REGISTRY[_mint_str] = _entry


# ═══════════════════════════════════════════════════════════
#  Token filtering — same logic as frontend
# ═══════════════════════════════════════════════════════════

_KAMINO_LP_RE = re.compile(r"^k[A-Z]+-[A-Z]+")

def _is_valid_token(t: dict) -> bool:
    """Filter a token from API response. Returns True if valid."""
    sym = t.get("symbol", "")
    name = t.get("name", "")
    # Always keep known core tokens
    if sym.lower() in _FALLBACK_SYMBOLS:
        return True
    # Exclude blacklisted
    if sym in _BLACKLIST:
        return False
    # Exclude SPL Single Pool tokens
    if name.startswith("SPL Single Pool"):
        return False
    # Exclude Kamino LP tokens
    if _KAMINO_LP_RE.match(sym):
        return False
    # Must have a real name
    if not name or name == "Unknown Token":
        return False
    # Symbol must be human-readable
    if len(sym) >= 12 or "..." in sym:
        return False
    return True


# ═══════════════════════════════════════════════════════════
#  Registry sync
# ═══════════════════════════════════════════════════════════

def update_registry_from_capacity(tokens: list[dict]) -> None:
    """
    Update the registry from a list of token dicts (from /v1/capacity).
    Called by sync_registry() and by WarmCache on each refresh.
    """
    global _registry_synced
    with _registry_lock:
        for t in tokens:
            if not _is_valid_token(t):
                continue
            try:
                mint = Pubkey.from_string(t["mint"])
                entry = TokenEntry(
                    symbol=t["symbol"],
                    mint=mint,
                    name=t.get("name") or t["symbol"],
                    decimals=t["decimals"],
                    max_amount=t.get("max_amount", 0.0),
                    max_amount_usd=t.get("max_amount_usd", 0.0),
                    source_protocol=t.get("source_protocol", "unknown"),
                    route_type=t.get("route_type", "direct"),
                    status=t.get("status", "unknown"),
                    logo_uri=t.get("logo_uri"),
                )
                TOKEN_REGISTRY[t["symbol"].lower()] = entry
                TOKEN_REGISTRY[t["mint"]] = entry
            except Exception:
                pass  # Skip invalid mints
        _registry_synced = True


async def sync_registry(api_url: str = VAEA_API_URL) -> int:
    """
    Sync the token registry from the VAEA API.
    Returns the number of unique tokens after sync.
    """
    import httpx
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(f"{api_url}/v1/capacity")
            if res.status_code == 200:
                data = res.json()
                if data.get("tokens"):
                    update_registry_from_capacity(data["tokens"])
    except Exception:
        pass
    return len(get_all_tokens())


def is_registry_synced() -> bool:
    """Check if registry has been synced at least once."""
    return _registry_synced


def get_token(token: Union[str, Pubkey]) -> Optional[TokenEntry]:
    """Look up a token by symbol or mint Pubkey."""
    with _registry_lock:
        if isinstance(token, Pubkey):
            return TOKEN_REGISTRY.get(str(token))
        return TOKEN_REGISTRY.get(token.lower())


def get_all_tokens() -> List[TokenEntry]:
    """Get all unique tokens, sorted by USD liquidity descending."""
    with _registry_lock:
        seen = set()
        result = []
        for entry in TOKEN_REGISTRY.values():
            if entry.symbol not in seen:
                seen.add(entry.symbol)
                result.append(entry)
    result.sort(key=lambda e: e.max_amount_usd, reverse=True)
    return result


# ═══════════════════════════════════════════════════════════
#  Anchor discriminators & PDAs
# ═══════════════════════════════════════════════════════════

def _anchor_discriminator(name: str) -> bytes:
    return hashlib.sha256(f"global:{name}".encode()).digest()[:8]


_DISC_BEGIN_FLASH = _anchor_discriminator("begin_flash")
_DISC_END_FLASH = _anchor_discriminator("end_flash")


def _derive_pda(seeds: list[bytes]) -> Pubkey:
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
    Supports ALL 65+ tokens when registry is synced.

    Args:
        payer: Payer public key
        token: Token symbol (e.g. "SOL", "WIF") or mint Pubkey
        amount: Amount in human units (e.g. 1000.0 for 1000 SOL)
        source: Fee tier ("sdk", "ui", "protocol") — all 2 bps

    Returns:
        LocalBuildResult with begin_flash and end_flash instructions

    Example:
        >>> result = local_build(payer, "WIF", 50000)
        >>> tx.add(result.begin_flash, my_arb_ix, result.end_flash)
    """
    # 1. Resolve token from dynamic registry
    if isinstance(token, Pubkey):
        token_mint = token
        entry = get_token(token)
        decimals = entry.decimals if entry else 9
    else:
        entry = get_token(token)
        if not entry:
            available = ", ".join(t.symbol for t in get_all_tokens())
            raise ValueError(
                f"Unknown token: {token}. "
                f"Available: {available}. "
                f"Use Pubkey for unlisted tokens, or call sync_registry() first."
            )
        token_mint = entry.mint
        decimals = entry.decimals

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
    begin_data.extend(_DISC_BEGIN_FLASH)
    begin_data.extend(bytes(token_mint))
    begin_data.extend(struct.pack("<Q", amount_native))
    begin_data.extend(struct.pack("<Q", expected_fee_native))
    begin_data.append(source_tier)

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
    end_data.extend(_DISC_END_FLASH)
    end_data.extend(struct.pack("<Q", amount_native))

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
