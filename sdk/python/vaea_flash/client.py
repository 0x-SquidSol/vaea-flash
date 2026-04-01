"""
VAEA Flash — Universal Flash Loan SDK for Solana (Python)

Example:
    >>> from vaea_flash import VaeaFlash, VaeaConfig
    >>> flash = VaeaFlash(VaeaConfig(api_url="https://api.vaea.fi"))
    >>> capacity = await flash.get_capacity()
    >>> quote = await flash.get_quote("mSOL", 1000)
    >>> print(f"Fee: {quote.fee_breakdown.total_fee_pct}%")
"""

import base64
from typing import List, Optional, Dict, Any

import httpx
from solders.instruction import Instruction, AccountMeta
from solders.pubkey import Pubkey
from solders.keypair import Keypair
from solders.transaction import VersionedTransaction
from solders.message import MessageV0

from .types import (
    VaeaConfig,
    VaeaError,
    VaeaErrorCode,
    CapacityResponse,
    QuoteResponse,
    BuildRequest,
    BuildResponse,
    HealthResponse,
    ApiInstructionData,
    TokenCapacity,
    MatrixResponse,
    DiscoverySummary,
    ResolvedRoute,
    SourcesResponse,
    AggregatedCapacityResponse,
    SUPPORTED_TOKENS,
)
from .local_builder import (
    TokenEntry,
    get_token as registry_get_token,
    get_all_tokens as registry_get_all_tokens,
    update_registry_from_capacity,
    is_registry_synced,
    sync_registry as registry_sync,
)


class VaeaFlash:
    """
    VAEA Flash — Universal Flash Loan SDK for Solana.

    Supports natively borrowable SPL tokens including SOL, USDC, LSTs (mSOL, JitoSOL, bSOL, INF),
    and majors (cbBTC, JUP, JLP) across Marginfi, Kamino, and Jupiter Lend.

    Example:
        ```python
        flash = VaeaFlash(VaeaConfig(api_url="https://api.vaea.fi"))

        # Check capacity
        capacity = await flash.get_capacity()
        for token in capacity.tokens:
            print(f"{token.symbol}: {token.max_amount} available")

        # Get quote
        quote = await flash.get_quote("SOL", 1000)
        print(f"Fee: {quote.fee_breakdown.total_fee_pct}%")

        # Build flash loan
        ixs = await flash.borrow("mSOL", 1000, user_instructions=[my_ix])
        ```
    """

    def __init__(self, config: Optional[VaeaConfig] = None):
        self.config = config or VaeaConfig()
        self.api_url = self.config.api_url
        self.source = self.config.source
        self._client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        """Close the HTTP client."""
        await self._client.aclose()

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        await self.close()

    # ═══════════════════════════════════════════════════════════
    #  Token Registry — Dynamic, auto-synced
    # ═══════════════════════════════════════════════════════════

    def get_token(self, token: str) -> "TokenEntry | None":
        """
        Get a token entry from the registry by symbol or mint.
        Registry auto-syncs on first API call.

        Example:
            >>> wif = flash.get_token("WIF")
            >>> print(f"{wif.symbol}: {wif.max_amount} on {wif.source_protocol}")
        """
        return registry_get_token(token)

    def get_all_tokens(self) -> list:
        """Get all tokens in the registry (65+ when synced), sorted by USD liquidity."""
        return registry_get_all_tokens()

    async def sync_registry(self) -> int:
        """Force-sync the token registry. Usually not needed — auto-syncs on first API call."""
        return await registry_sync(self.api_url)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/capacity
    # ═══════════════════════════════════════════════════════════

    async def get_capacity(self) -> CapacityResponse:
        """
        Get real-time flash loan capacity for all supported tokens.
        Data refreshes every 2 seconds from on-chain liquidity scanning.
        """
        data = await self._get("/v1/capacity")
        # Auto-sync registry from capacity data
        if data.get("tokens") and not is_registry_synced():
            update_registry_from_capacity(data["tokens"])
        return CapacityResponse(**data)

    async def get_token_capacity(self, token: str) -> TokenCapacity:
        """
        Get capacity for a single token.

        Args:
            token: Token symbol (e.g. "mSOL") or mint address

        Raises:
            VaeaError: TOKEN_NOT_SUPPORTED if token is not found
        """
        capacity = await self.get_capacity()
        for t in capacity.tokens:
            if t.symbol.lower() == token.lower() or t.mint == token:
                return t
        raise VaeaError(
            VaeaErrorCode.TOKEN_NOT_SUPPORTED,
            f"Token '{token}' is not supported",
            {"supported": SUPPORTED_TOKENS},
        )

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/quote
    # ═══════════════════════════════════════════════════════════

    async def get_quote(self, token: str, amount: float) -> QuoteResponse:
        """
        Get a real-time quote with exact fee breakdown.

        Args:
            token: Token symbol ("mSOL") or mint address
            amount: Amount in human-readable units (e.g. 1000 for 1000 mSOL)

        Returns:
            Detailed quote with fee breakdown, route info, and validity window

        Raises:
            VaeaError: INVALID_AMOUNT if amount <= 0
        """
        if amount <= 0:
            raise VaeaError(
                VaeaErrorCode.INVALID_AMOUNT,
                "Amount must be greater than 0",
                {"amount": amount},
            )
        data = await self._get(
            "/v1/quote",
            params={"token": token, "amount": amount, "source": self.source},
        )
        return QuoteResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  POST /v1/build
    # ═══════════════════════════════════════════════════════════

    async def build(self, request: BuildRequest) -> BuildResponse:
        """
        Build the prefix (begin_flash + borrow) and suffix (repay + end_flash) instructions.
        """
        payload = request.model_dump(exclude_none=True)
        if "source" not in payload:
            payload["source"] = self.source
        data = await self._post("/v1/build", json=payload)
        return BuildResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/health
    # ═══════════════════════════════════════════════════════════

    async def get_health(self) -> HealthResponse:
        """Check the health of all VAEA Flash components."""
        data = await self._get("/v1/health")
        return HealthResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/matrix — Liquidity Matrix
    # ═══════════════════════════════════════════════════════════

    async def get_matrix(self) -> MatrixResponse:
        """
        Get the full liquidity matrix — per-protocol per-token available liquidity.

        Returns:
            MatrixResponse with per-token liquidity breakdown across all protocols.

        Example:
            ```python
            matrix = await flash.get_matrix()
            for token in matrix.tokens:
                print(f"{token.symbol}: {token.liquidity}")
            ```
        """
        data = await self._get("/v1/matrix")
        return MatrixResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/discovery — Dynamic Token Discovery
    # ═══════════════════════════════════════════════════════════

    async def get_discovery(self) -> DiscoverySummary:
        """
        Get discovery summary — how many tokens were found during boot-time scanning.
        Useful for monitoring and debugging.
        """
        data = await self._get("/v1/discovery")
        return DiscoverySummary(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/route — Smart Route Resolution
    # ═══════════════════════════════════════════════════════════

    async def get_route(
        self,
        token: str,
        amount: float,
        tier: Optional[str] = None,
        max_fee_bps: int = 0,
    ) -> ResolvedRoute:
        """
        Resolve the optimal flash loan route for any token.

        The Smart Router evaluates all direct routes across Marginfi, Kamino,
        and Jupiter Lend, then returns the cheapest feasible path.

        Args:
            token: Token symbol ("mSOL") or mint address
            amount: Amount in human-readable units
            tier: Fee tier ("sdk"/"ui"/"protocol"), defaults to config source
            max_fee_bps: Maximum acceptable total fee (0 = no limit)

        Returns:
            ResolvedRoute with strategy, all candidates, and reasoning

        Example:
            ```python
            route = await flash.get_route("mSOL", 1_000)
            print(route.strategy)   # {"direct": ...}
            print(route.reasoning)  # "Direct borrow from marginfi..."
            ```
        """
        if amount <= 0:
            raise VaeaError(
                VaeaErrorCode.INVALID_AMOUNT,
                "Amount must be greater than 0",
                {"amount": amount},
            )
        data = await self._get(
            "/v1/route",
            params={
                "token": token,
                "amount": amount,
                "tier": tier or self.source,
                "max_fee_bps": max_fee_bps,
            },
        )
        return ResolvedRoute(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/sources — Lending Protocol Info
    # ═══════════════════════════════════════════════════════════

    async def get_sources(self) -> SourcesResponse:
        """
        Get information about all supported lending protocols.

        Returns:
            SourcesResponse with protocol details, fee tiers, and token lists.
        """
        data = await self._get("/v1/sources")
        return SourcesResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  GET /v1/capacity/aggregated — Per-source capacity breakdown
    # ═══════════════════════════════════════════════════════════

    async def get_aggregated_capacity(self) -> AggregatedCapacityResponse:
        """
        Get capacity breakdown per source (Marginfi, Kamino, Save) for each token.

        Unlike get_capacity() which returns a single number, this shows exactly
        how much each lending protocol can provide.
        """
        data = await self._get("/v1/capacity/aggregated")
        return AggregatedCapacityResponse(**data)

    # ═══════════════════════════════════════════════════════════
    #  High-level: borrow()
    # ═══════════════════════════════════════════════════════════

    async def borrow(
        self,
        token: str,
        amount: float,
        user_pubkey: str,
        user_instructions: List[Instruction],
        slippage_bps: int = 50,
        max_fee_bps: Optional[int] = None,
    ) -> List[Instruction]:
        """
        Build a complete flash loan instruction list with your logic sandwiched
        between begin_flash and end_flash.

        Args:
            token: Token symbol ("mSOL") or mint address
            amount: Amount in human-readable units
            user_pubkey: Your wallet public key (base58)
            user_instructions: Your instructions to insert between borrow and repay
            slippage_bps: Max slippage in bps (default: 50 = 0.5%)
            max_fee_bps: Revert if total fee exceeds this (in bps)

        Returns:
            List of all instructions: prefix + user + suffix

        Raises:
            VaeaError: FEE_TOO_HIGH if fee exceeds max_fee_bps
        """
        # Fee guard
        if max_fee_bps is not None:
            quote = await self.get_quote(token, amount)
            actual_bps = int(quote.fee_breakdown.total_fee_pct * 100)
            if actual_bps > max_fee_bps:
                raise VaeaError(
                    VaeaErrorCode.FEE_TOO_HIGH,
                    f"Fee {actual_bps} bps exceeds max {max_fee_bps} bps",
                    {"actual_fee_bps": actual_bps, "max_fee_bps": max_fee_bps},
                )

        build_response = await self.build(BuildRequest(
            token=token,
            amount=amount,
            user_pubkey=user_pubkey,
            source=self.source,
            slippage_bps=slippage_bps,
            max_fee_bps=max_fee_bps,
        ))

        prefix = [self._parse_instruction(ix) for ix in build_response.prefix_instructions]
        suffix = [self._parse_instruction(ix) for ix in build_response.suffix_instructions]

        return prefix + list(user_instructions) + suffix

    # ═══════════════════════════════════════════════════════════
    #  borrow_multi() — Multi-Token Atomic Flash Loans
    # ═══════════════════════════════════════════════════════════

    async def borrow_multi(
        self,
        loans: List[Dict[str, Any]],
        user_pubkey: str,
        user_instructions: List[Instruction],
        slippage_bps: int = 50,
        max_fee_bps: Optional[int] = None,
    ) -> List[Instruction]:
        """
        Build a multi-token atomic flash loan with nested sandwich pattern:
          prefix_A → prefix_B → [user IXs] → suffix_B → suffix_A

        Args:
            loans: List of dicts with 'token' and 'amount' keys
            user_pubkey: Your wallet public key (base58)
            user_instructions: Your instructions to insert
            slippage_bps: Max slippage in bps (default: 50)
            max_fee_bps: Revert if total fee exceeds this

        Returns:
            List of all instructions: all prefixes + user + reversed suffixes
        """
        builds = []
        for loan in loans:
            build_response = await self.build(BuildRequest(
                token=loan["token"],
                amount=loan["amount"],
                user_pubkey=user_pubkey,
                source=self.source,
                slippage_bps=slippage_bps,
                max_fee_bps=max_fee_bps,
            ))
            builds.append(build_response)

        all_ixs = []

        # All prefixes in order
        for b in builds:
            all_ixs.extend(self._parse_instruction(ix) for ix in b.prefix_instructions)

        # User instructions
        all_ixs.extend(user_instructions)

        # All suffixes in reverse order (nested sandwich)
        for b in reversed(builds):
            all_ixs.extend(self._parse_instruction(ix) for ix in b.suffix_instructions)

        return all_ixs

    # ═══════════════════════════════════════════════════════════
    #  is_profitable() — Profitability Check
    # ═══════════════════════════════════════════════════════════

    async def is_profitable(
        self,
        token: str,
        amount: float,
        expected_revenue: float,
        jito_tip: float = 0.0,
        priority_fee: float = 0.0,
    ) -> "ProfitabilityResult":
        """
        Check if a flash loan strategy is profitable after all fees.

        Args:
            token: Token symbol or mint
            amount: Borrow amount in human units
            expected_revenue: Expected gross profit from strategy in SOL
            jito_tip: Optional Jito tip in SOL
            priority_fee: Optional priority fee in SOL

        Returns:
            ProfitabilityResult with net_profit, breakdown, and recommendation
        """
        from .profitability import calculate_profitability, ProfitabilityParams

        quote = await self.get_quote(token, amount)
        params = ProfitabilityParams(
            token=token,
            amount=amount,
            expected_revenue=expected_revenue,
            jito_tip=jito_tip,
            priority_fee=priority_fee,
        )
        return calculate_profitability(quote, params)

    # ═══════════════════════════════════════════════════════════
    #  execute() — Build, Sign, and Send
    # ═══════════════════════════════════════════════════════════

    async def execute(
        self,
        token: str,
        amount: float,
        wallet: "Keypair",
        user_instructions: List[Instruction],
        rpc_url: str = "https://api.mainnet-beta.solana.com",
        slippage_bps: int = 50,
        max_fee_bps: Optional[int] = None,
    ) -> str:
        """
        Build, sign, and send a flash loan transaction.

        Args:
            token: Token symbol or mint
            amount: Amount in human-readable units
            wallet: Signer keypair
            user_instructions: Your instructions to insert
            rpc_url: Solana RPC URL
            slippage_bps: Max slippage in bps (default: 50)
            max_fee_bps: Revert if total fee exceeds this

        Returns:
            Transaction signature string

        Example:
            ```python
            sig = await flash.execute("SOL", 1000, wallet, [my_arb_ix])
            print(f"TX: https://solscan.io/tx/{sig}")
            ```
        """
        from solana.rpc.async_api import AsyncClient
        from solana.rpc.commitment import Confirmed
        from solders.message import MessageV0

        ixs = await self.borrow(
            token=token,
            amount=amount,
            user_pubkey=str(wallet.pubkey()),
            user_instructions=user_instructions,
            slippage_bps=slippage_bps,
            max_fee_bps=max_fee_bps,
        )

        async with AsyncClient(rpc_url) as rpc:
            blockhash_resp = await rpc.get_latest_blockhash(commitment=Confirmed)
            blockhash = blockhash_resp.value.blockhash

            msg = MessageV0.try_compile(
                payer=wallet.pubkey(),
                instructions=ixs,
                address_lookup_table_accounts=[],
                recent_blockhash=blockhash,
            )

            tx = VersionedTransaction(msg, [wallet])
            result = await rpc.send_transaction(tx)
            sig = str(result.value)
            await rpc.confirm_transaction(sig, commitment=Confirmed)
            return sig

    # ═══════════════════════════════════════════════════════════
    #  simulate() — Dry Run
    # ═══════════════════════════════════════════════════════════

    async def simulate(
        self,
        token: str,
        amount: float,
        wallet: "Keypair",
        user_instructions: List[Instruction],
        rpc_url: str = "https://api.mainnet-beta.solana.com",
        slippage_bps: int = 50,
        max_fee_bps: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Simulate a flash loan transaction without sending it.

        Args:
            token: Token symbol or mint
            amount: Amount in human-readable units
            wallet: Signer keypair
            user_instructions: Your instructions to insert
            rpc_url: Solana RPC URL

        Returns:
            Dict with success, error, compute_units, and logs

        Example:
            ```python
            sim = await flash.simulate("SOL", 500, wallet, [my_ix])
            if sim["success"]:
                print(f"CU: {sim['compute_units']}")
            ```
        """
        from solana.rpc.async_api import AsyncClient
        from solana.rpc.commitment import Confirmed
        from solders.message import MessageV0

        ixs = await self.borrow(
            token=token,
            amount=amount,
            user_pubkey=str(wallet.pubkey()),
            user_instructions=user_instructions,
            slippage_bps=slippage_bps,
            max_fee_bps=max_fee_bps,
        )

        async with AsyncClient(rpc_url) as rpc:
            blockhash_resp = await rpc.get_latest_blockhash(commitment=Confirmed)
            blockhash = blockhash_resp.value.blockhash

            msg = MessageV0.try_compile(
                payer=wallet.pubkey(),
                instructions=ixs,
                address_lookup_table_accounts=[],
                recent_blockhash=blockhash,
            )

            tx = VersionedTransaction(msg, [wallet])
            result = await rpc.simulate_transaction(tx)

            sim_value = result.value
            return {
                "success": sim_value.err is None,
                "error": str(sim_value.err) if sim_value.err else None,
                "compute_units": sim_value.units_consumed or 0,
                "logs": sim_value.logs or [],
            }

    # ═══════════════════════════════════════════════════════════
    #  Helpers
    # ═══════════════════════════════════════════════════════════

    @staticmethod
    def _parse_instruction(ix: ApiInstructionData) -> Instruction:
        """Convert API instruction data to a Solders Instruction."""
        accounts = [
            AccountMeta(
                pubkey=Pubkey.from_string(acc.pubkey),
                is_signer=acc.is_signer,
                is_writable=acc.is_writable,
            )
            for acc in ix.accounts
        ]
        return Instruction(
            program_id=Pubkey.from_string(ix.program_id),
            data=base64.b64decode(ix.data),
            accounts=accounts,
        )

    async def _get(self, path: str, params: Optional[Dict] = None) -> Dict[str, Any]:
        """Make an authenticated GET request to the VAEA API."""
        try:
            response = await self._client.get(
                f"{self.api_url}{path}",
                params=params,
            )
            if response.status_code >= 400:
                self._handle_error(response)
            return response.json()
        except httpx.HTTPError as e:
            raise VaeaError(VaeaErrorCode.NETWORK_ERROR, f"Failed to reach VAEA API: {e}")

    async def _post(self, path: str, json: Dict[str, Any]) -> Dict[str, Any]:
        """Make an authenticated POST request to the VAEA API."""
        try:
            response = await self._client.post(
                f"{self.api_url}{path}",
                json=json,
            )
            if response.status_code >= 400:
                self._handle_error(response)
            return response.json()
        except httpx.HTTPError as e:
            raise VaeaError(VaeaErrorCode.NETWORK_ERROR, f"Failed to reach VAEA API: {e}")

    @staticmethod
    def _handle_error(response: httpx.Response) -> None:
        """Parse API error response and raise VaeaError."""
        try:
            body = response.json()
            error_code = body.get("error", "API_ERROR")
            message = body.get("message", f"API returned {response.status_code}")
            code = VaeaErrorCode(error_code) if error_code in VaeaErrorCode.__members__ else VaeaErrorCode.API_ERROR
            raise VaeaError(code, message, body)
        except (ValueError, KeyError):
            raise VaeaError(
                VaeaErrorCode.API_ERROR,
                f"API returned {response.status_code}: {response.text}",
            )
