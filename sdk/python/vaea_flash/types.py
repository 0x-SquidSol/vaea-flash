"""VAEA Flash — Universal Flash Loan SDK for Solana (Python)"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel


# ═══════════════════════════════════════════════════════════
#  Constants
# ═══════════════════════════════════════════════════════════

VAEA_API_URL = "https://api.vaea.fi"
VAEA_PROGRAM_ID = "HoYiwkNB7a3gmZXEkTqLkborNDc976vKEUAzBm8YpK5E"

SUPPORTED_TOKENS = [
    # Direct routes
    "SOL", "USDC", "USDT", "JitoSOL", "JupSOL", "JUP", "JLP", "cbBTC",
    # Synthetic — LSTs
    "mSOL", "bSOL", "INF", "laineSOL",
    # Synthetic — Majors
    "TRUMP", "PENGU",
    # Synthetic — Mid-caps
    "BONK", "WIF", "RAY", "HNT", "RNDR", "JITO", "KMNO",
    # Synthetic — Stablecoins
    "PYUSD", "USDS", "USD1", "USDG", "EURC",
    # Synthetic — Infrastructure
    "wETH", "PYTH", "W", "ORCA",
]

# Fee constants — v2 Zero-CPI Standard
FEE_BPS_SDK = 2
FEE_BPS_UI = 3
FEE_BPS_CPI = 5


# ═══════════════════════════════════════════════════════════
#  Error types
# ═══════════════════════════════════════════════════════════

class VaeaErrorCode(str, Enum):
    INSUFFICIENT_LIQUIDITY = "INSUFFICIENT_LIQUIDITY"
    TOKEN_NOT_SUPPORTED = "TOKEN_NOT_SUPPORTED"
    SLIPPAGE_EXCEEDED = "SLIPPAGE_EXCEEDED"
    FEE_TOO_HIGH = "FEE_TOO_HIGH"
    REPAY_FAILED = "REPAY_FAILED"
    TX_EXPIRED = "TX_EXPIRED"
    SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
    PROGRAM_PAUSED = "PROGRAM_PAUSED"
    INVALID_AMOUNT = "INVALID_AMOUNT"
    INSUFFICIENT_SOL_FOR_FEE = "INSUFFICIENT_SOL_FOR_FEE"
    API_ERROR = "API_ERROR"
    NETWORK_ERROR = "NETWORK_ERROR"


class VaeaError(Exception):
    """Typed error from the VAEA Flash SDK."""
    def __init__(self, code: VaeaErrorCode, message: str, meta: Optional[Dict[str, Any]] = None):
        super().__init__(f"[{code.value}] {message}")
        self.code = code
        self.message = message
        self.meta = meta or {}


# ═══════════════════════════════════════════════════════════
#  Config
# ═══════════════════════════════════════════════════════════

class VaeaConfig(BaseModel):
    api_url: str = VAEA_API_URL
    source: str = "sdk"  # "sdk" (2 bps), "ui" (3 bps), or "protocol" (5 bps)


# ═══════════════════════════════════════════════════════════
#  API types
# ═══════════════════════════════════════════════════════════

class ApiAccountMeta(BaseModel):
    pubkey: str
    is_signer: bool
    is_writable: bool


class ApiInstructionData(BaseModel):
    program_id: str
    data: str  # base64
    accounts: List[ApiAccountMeta]


class FeeInfo(BaseModel):
    bps: int
    pct: float
    swap_bps: Optional[int] = None
    total_pct: float


class RouteStep(BaseModel):
    action: str
    protocol: str
    token: str
    amount: float
    expected_output: Optional[float] = None
    price_impact: Optional[float] = None


class FeeBreakdown(BaseModel):
    source_fee: float
    swap_in_fee: float
    swap_out_fee: float
    vaea_fee: float
    total_fee_sol: float
    total_fee_usd: float
    total_fee_pct: float


class TokenCapacity(BaseModel):
    symbol: str
    mint: str
    name: str
    decimals: int
    route_type: str
    source_protocol: str
    swap_protocol: Optional[str] = None
    max_amount: float
    max_amount_usd: float
    fee_sdk: FeeInfo
    fee_ui: FeeInfo
    status: str
    updated_at: int


class CapacityResponse(BaseModel):
    updated_at: int
    tokens: List[TokenCapacity]


class RouteQuote(BaseModel):
    type: str
    steps: List[RouteStep]


class QuoteResponse(BaseModel):
    token: str
    mint: str
    amount_requested: float
    source: str
    route: RouteQuote
    fee_breakdown: FeeBreakdown
    price_impact: float
    valid_until: int
    valid_for_slots: int


class BuildRequest(BaseModel):
    token: str
    amount: float
    user_pubkey: str
    source: Optional[str] = None
    slippage_bps: Optional[int] = None
    max_fee_bps: Optional[int] = None


class BuildResponse(BaseModel):
    prefix_instructions: List[ApiInstructionData]
    suffix_instructions: List[ApiInstructionData]
    lookup_tables: List[str]
    estimated_fee_lamports: int
    valid_for_slots: int


class HealthResponse(BaseModel):
    status: str
    timestamp: int
    components: Dict[str, Any]
    sources: Dict[str, Any]


# ═══════════════════════════════════════════════════════════
#  v2: Zero-CPI Types
# ═══════════════════════════════════════════════════════════

class FlashTier(str, Enum):
    """Source tier for fee routing."""
    SDK = "sdk"          # 2 bps
    UI = "ui"            # 3 bps
    PROTOCOL = "protocol" # 5 bps

    def fee_bps(self) -> int:
        return {"sdk": FEE_BPS_SDK, "ui": FEE_BPS_UI, "protocol": FEE_BPS_CPI}[self.value]


class FlashStateInfo(BaseModel):
    """On-chain FlashState v2 (98 bytes) — deserialized."""
    payer: str
    token_mint: str
    amount: int
    fee: int
    source_tier: int  # 0=SDK, 1=UI, 2=Protocol
    tier: FlashTier
    slot_created: int
    bump: int
    is_active: bool


class SourceCapacity(BaseModel):
    """Per-source capacity detail."""
    protocol: str
    pool: str
    available: float
    available_usd: float
    utilization_pct: float
    status: str


class AggregatedTokenCapacity(TokenCapacity):
    """Aggregated capacity for a token across all sources."""
    sources: List[SourceCapacity]
    total_available: float
    total_available_usd: float


# ═══════════════════════════════════════════════════════════
#  Liquidity Matrix types (Phase 2)
# ═══════════════════════════════════════════════════════════

class MatrixTokenEntry(BaseModel):
    """Per-token liquidity breakdown across all lending protocols."""
    mint: str
    symbol: str
    name: str
    decimals: int
    is_direct: bool
    liquidity: Dict[str, float]  # protocol → available amount
    total_liquidity: float
    total_liquidity_usd: float
    cheapest_source_fee_bps: int
    best_protocol: Optional[str] = None


class MatrixResponse(BaseModel):
    """Response from GET /v1/matrix."""
    updated_at: int
    total_tokens: int
    total_direct: int
    protocols: List[str]
    tokens: List[MatrixTokenEntry]


# ═══════════════════════════════════════════════════════════
#  Discovery types (Phase 1)
# ═══════════════════════════════════════════════════════════

class DiscoverySummary(BaseModel):
    """Response from GET /v1/discovery."""
    direct_count: Optional[int] = None
    total_count: Optional[int] = None
    scan_duration_ms: Optional[int] = None
    protocols: List[str] = []
    updated_at: Optional[int] = None


# ═══════════════════════════════════════════════════════════
#  Smart Router types (Phase 3)
# ═══════════════════════════════════════════════════════════

class RouteCandidate(BaseModel):
    """A single route candidate evaluated by the Smart Router."""
    strategy_type: str  # "direct" or "synthetic"
    protocol: str
    bridge_token: Optional[str] = None
    available_liquidity: float
    protocol_fee_bps: int
    swap_fee_bps: int
    vaea_fee_bps: int
    total_cost_bps: int
    total_cost_usd: float
    sufficient_liquidity: bool
    feasible: bool


class ResolvedRoute(BaseModel):
    """Response from GET /v1/route — the optimal flash loan route."""
    token_mint: str
    token_symbol: str
    amount: float
    amount_usd: float
    strategy: Dict[str, Any]  # {"direct": {...}} or {"synthetic": {...}}
    candidates: List[RouteCandidate]
    reasoning: str


# ═══════════════════════════════════════════════════════════
#  Sources types
# ═══════════════════════════════════════════════════════════

class ProtocolInfo(BaseModel):
    """A lending protocol in the sources response."""
    id: str
    name: str
    program_id: str
    token_count: int
    tokens: List[str]


class FeeTierInfo(BaseModel):
    """Fee tier detail."""
    bps: int


class SourcesResponse(BaseModel):
    """Response from GET /v1/sources."""
    discovery: str
    protocols: List[ProtocolInfo]
    fee_tiers: Dict[str, FeeTierInfo]


# ═══════════════════════════════════════════════════════════
#  Aggregated Capacity Response
# ═══════════════════════════════════════════════════════════

class AggregatedCapacityResponse(BaseModel):
    """Response from GET /v1/capacity/aggregated."""
    updated_at: int
    tokens: List[Any]  # Can be AggregatedTokenCapacity or raw dicts

