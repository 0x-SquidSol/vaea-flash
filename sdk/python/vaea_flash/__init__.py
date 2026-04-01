"""VAEA Flash — Universal Flash Loan SDK for Solana"""

from .types import (
    VaeaConfig,
    VaeaError,
    VaeaErrorCode,
    CapacityResponse,
    TokenCapacity,
    FeeInfo,
    QuoteResponse,
    FeeBreakdown,
    RouteStep,
    RouteQuote,
    BuildRequest,
    BuildResponse,
    HealthResponse,
    ApiInstructionData,
    ApiAccountMeta,
    VAEA_API_URL,
    VAEA_PROGRAM_ID,
    SUPPORTED_TOKENS,
    # v2: Zero-CPI types
    FEE_BPS_SDK,
    FEE_BPS_UI,
    FEE_BPS_CPI,
    FlashTier,
    FlashStateInfo,
    SourceCapacity,
    AggregatedTokenCapacity,
    # Phase 1-3: Full API parity
    MatrixTokenEntry,
    MatrixResponse,
    DiscoverySummary,
    RouteCandidate,
    ResolvedRoute,
    ProtocolInfo,
    FeeTierInfo,
    SourcesResponse,
    AggregatedCapacityResponse,
)

from .client import VaeaFlash
from .slippage import calculate_slippage_bps, SlippageMode
from .profitability import (
    calculate_profitability,
    ProfitabilityParams,
    ProfitabilityResult,
    ProfitabilityBreakdown,
)

# Turbo: local instruction builder (zero HTTP) + dynamic token registry
from .local_builder import (
    local_build, LocalBuildResult, TOKEN_REGISTRY, TokenEntry,
    sync_registry, update_registry_from_capacity, is_registry_synced,
    get_token, get_all_tokens,
)

# Jito: send flash loans via Jito Block Engine bundles
from .jito import (
    JitoConfig,
    JitoBundleResult,
    resolve_block_engine_url,
    calculate_tip,
    build_tip_instruction,
    fetch_tip_accounts,
    send_jito_bundle,
    poll_bundle_status,
    JITO_BLOCK_ENGINE_URLS,
    JITO_TIP_ACCOUNTS,
)

# Smart Retry: blockhash refresh + fee escalation
from .retry import (
    send_with_retry,
    RetryConfig,
    RetryStrategy,
    RetryReason,
)

# Warm Cache: background capacity polling
from .warm_cache import WarmCache

__all__ = [
    # Core
    "VaeaFlash",
    "VaeaConfig",
    "VaeaError",
    "VaeaErrorCode",
    "CapacityResponse",
    "TokenCapacity",
    "FeeInfo",
    "QuoteResponse",
    "FeeBreakdown",
    "RouteStep",
    "RouteQuote",
    "BuildRequest",
    "BuildResponse",
    "HealthResponse",
    "ApiInstructionData",
    "ApiAccountMeta",
    "VAEA_API_URL",
    "VAEA_PROGRAM_ID",
    "SUPPORTED_TOKENS",
    # Utilities
    "calculate_slippage_bps",
    "SlippageMode",
    "calculate_profitability",
    "ProfitabilityParams",
    "ProfitabilityResult",
    "ProfitabilityBreakdown",
    # v2: Zero-CPI
    "FEE_BPS_SDK",
    "FEE_BPS_UI",
    "FEE_BPS_CPI",
    "FlashTier",
    "FlashStateInfo",
    "SourceCapacity",
    "AggregatedTokenCapacity",
    # Phase 1-3: Full API parity
    "MatrixTokenEntry",
    "MatrixResponse",
    "DiscoverySummary",
    "RouteCandidate",
    "ResolvedRoute",
    "ProtocolInfo",
    "FeeTierInfo",
    "SourcesResponse",
    "AggregatedCapacityResponse",
    # Turbo: Local Builder + Dynamic Registry
    "local_build",
    "LocalBuildResult",
    "TOKEN_REGISTRY",
    "TokenEntry",
    "sync_registry",
    "update_registry_from_capacity",
    "is_registry_synced",
    "get_token",
    "get_all_tokens",
    # Jito
    "JitoConfig",
    "JitoBundleResult",
    "resolve_block_engine_url",
    "calculate_tip",
    "build_tip_instruction",
    "fetch_tip_accounts",
    "send_jito_bundle",
    "poll_bundle_status",
    "JITO_BLOCK_ENGINE_URLS",
    "JITO_TIP_ACCOUNTS",
    # Smart Retry
    "send_with_retry",
    "RetryConfig",
    "RetryStrategy",
    "RetryReason",
    # Warm Cache
    "WarmCache",
]
