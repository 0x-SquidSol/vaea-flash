// Core client
export { VaeaFlash, parseApiInstruction } from './client';

// Types
export {
  VaeaFlashConfig,
  VaeaError,
  VaeaErrorCode,
  CapacityResponse,
  TokenCapacity,
  FeeInfo,
  QuoteResponse,
  FeeBreakdown,
  RouteStep,
  BuildRequest,
  BuildResponse,
  BorrowParams,
  HealthResponse,
  ApiInstructionData,
  ApiAccountMeta,
  VAEA_API_URL,
  VAEA_PROGRAM_ID,
  VAEA_LOOKUP_TABLE,
  SUPPORTED_TOKENS,
  SupportedToken,
  // Extended types
  SimulateParams,
  SimulateResult,
  MultiBorrowRequest,
  BorrowMultiParams,
  ExecuteOptions,
  // v2: Zero-CPI types
  FlashTier,
  FlashStateInfo,
  SourceCapacity,
  AggregatedTokenCapacity,
  AggregatedCapacityResponse,
  // v2: Liquidity Matrix types (Phase 2)
  MatrixResponse,
  MatrixTokenEntry,
  DiscoverySummary,
  // v2: Smart Router types (Phase 3)
  ResolvedRoute,
  RouteCandidate,
  RouteStrategy,
} from './types';

// Extended modules
export { WarmCache } from './warm-cache';
export { sendWithRetry, DEFAULT_RETRY_CONFIG } from './retry';
export type { RetryConfig, RetryReason } from './retry';
export { calculateProfitability } from './profitability';
export type { ProfitabilityParams, ProfitabilityResult } from './profitability';
export { calculateSlippageBps } from './slippage';
export type { SlippageMode } from './slippage';
// Turbo: local instruction builder (zero HTTP) + dynamic token registry
export {
  localBuild, TOKEN_REGISTRY, FEE_BPS_SDK, FEE_BPS_UI, FEE_BPS_CPI,
  syncRegistry, updateRegistryFromCapacity, ensureRegistrySynced, isRegistrySynced,
  getToken, getAllTokens,
} from './local-builder';
export type { LocalBuildParams, LocalBuildResult, TokenEntry } from './local-builder';
// Jito: send flash loans via Jito Block Engine bundles
export {
  sendJitoBundle, buildTipInstruction, calculateTip, fetchTipAccounts,
  resolveBlockEngineUrl, JITO_BLOCK_ENGINE_URLS, JITO_TIP_ACCOUNTS,
} from './jito';
export type { JitoConfig, TipStrategy, JitoBundleResult } from './jito';
