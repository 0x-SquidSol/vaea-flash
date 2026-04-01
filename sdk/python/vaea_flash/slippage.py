"""
VAEA Flash — Auto Slippage Calculator (Python)

Calculates optimal slippage for direct flash loan routes.
Uses data from our own QuoteResponse — zero external API calls.
"""

from typing import Union


SlippageMode = Union[str, int]  # 'auto', 'aggressive', 'safe', or exact bps (int)


def calculate_slippage_bps(mode: SlippageMode) -> int:
    """
    Calculate optimal slippage in bps for a flash loan.

    Args:
        mode: 'auto' (balanced), 'aggressive' (minimal), 'safe' (wide), or int (exact bps)

    Returns:
        Slippage in basis points
    """
    if isinstance(mode, int):
        return mode

    # Direct routes: no swap involved, minimal slippage
    direct_bps = {"auto": 10, "aggressive": 5, "safe": 50}
    return direct_bps.get(mode, 10)
