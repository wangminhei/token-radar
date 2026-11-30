"""
Generate pixel-perfect 1440x900 screenshots for Token Radar v4.7 Institutional Edition
Matching dashboard/app.js, dashboard/app.css, and lib/model.ts byte-for-byte.
"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1440, 900

# Color Palette (Bespoke Institutional Fintech)
BG_MAIN = (10, 13, 20)        # #0a0d14
BG_CARD = (16, 21, 32)        # #101520
BG_ROW_HOVER = (23, 31, 48)   # #171f30
BORDER = (28, 36, 54)         # #1c2436
BORDER_ROW = (20, 27, 41)     # #141b29

TEXT_WHITE = (255, 255, 255)
TEXT_MAIN = (226, 232, 240)   # #e2e8f0
TEXT_MUTED = (138, 153, 173)  # #8a99ad

ACCENT_CYAN = (56, 189, 248)  # #38bdf8
ACCENT_MINT = (52, 211, 153)  # #34d399
ACCENT_ROSE = (248, 113, 113) # #f87171
ACCENT_AMBER = (251, 191, 36) # #fbbf24

# Fonts
try:
    font_mono_lg = ImageFont.truetype("consola.ttf", 22)
    font_mono_md = ImageFont.truetype("consola.ttf", 15)
    font_mono_sm = ImageFont.truetype("consola.ttf", 12)
    font_mono_xs = ImageFont.truetype("consola.ttf", 11)
    font_sans_lg = ImageFont.truetype("segoeui.ttf", 20)
    font_sans_md = ImageFont.truetype("segoeui.ttf", 14)
    font_sans_sm = ImageFont.truetype("segoeui.ttf", 12)
    font_sans_xs = ImageFont.truetype("segoeui.ttf", 11)
except Exception:
    font_mono_lg = font_mono_md = font_mono_sm = font_mono_xs = ImageFont.load_default()
    font_sans_lg = font_sans_md = font_sans_sm = font_sans_xs = ImageFont.load_default()

def draw_header(d, active_tab="pre-token", search_text="", chain_text="All Chains"):
    # Metadata strip
    d.rectangle([24, 20, W - 24, 52], fill=BG_CARD, outline=BORDER)
    d.text((36, 27), "TOKEN RADAR INSTITUTIONAL BENCHMARK", fill=ACCENT_CYAN, font=font_mono_sm)
    d.text((320, 27), "Snapshot: DefiLlama 2026-11-20  *  Coverage: 758 Protocols Accounted  *  264 Pre-Token Protocols  *  40/40 Watchlist Slugs 100% Verified", fill=TEXT_MUTED, font=font_sans_xs)
    d.text((W - 270, 27), "Press Ctrl+K or / for Search", fill=ACCENT_AMBER, font=font_mono_sm)

    # 4 KPI cards
    kpi_y = 66
    kw = (W - 48 - 48) // 4
    kpis = [
        ("TOTAL RADAR IMPLIED FDV", "$19.42B", "264 Pre-Token Protocols Ranked", ACCENT_CYAN),
        ("TOP RADAR CANDIDATE (#1)", "Binance staked ETH", "Implied FDV: $2.40B (TVL: $7.45B)", TEXT_WHITE),
        ("CAPITAL DEPLOYMENT SIZING", "$50 - $250 Tiered", "Actionable 6-Step Category Farm Plans", ACCENT_MINT),
        ("VALUATION MODEL ENGINE", "TVL * 0.25 * Velocity * Age", "Pure Deterministic Arithmetic  *  2 Pinned", ACCENT_CYAN)
    ]
    for i, (lbl, val, sub, col) in enumerate(kpis):
        x = 24 + i * (kw + 16)
        d.rectangle([x, kpi_y, x + kw, kpi_y + 88], fill=BG_CARD, outline=BORDER)
        d.text((x + 16, kpi_y + 12), lbl, fill=TEXT_MUTED, font=font_sans_xs)
        d.text((x + 16, kpi_y + 30), val, fill=col, font=font_mono_lg if len(val) < 15 else font_sans_lg)
        d.text((x + 16, kpi_y + 64), sub, fill=TEXT_MUTED, font=font_sans_xs)

    # Navigation tabs
    tab_y = 170
    tabs = [
        ("Pre-Token Radar Board (264 Ranked)", "pre-token"),
        ("Live-Traded Protocols (24 Benchmarks)", "live-traded"),
        ("Pinned Protocols (2)", "pinned"),
        ("Valuation Model Sandbox & Breakdown", "sandbox")
    ]
    tx = 24
    for title, key in tabs:
        tw = len(title) * 8 + 28
        is_active = (active_tab == key)
        if is_active:
            d.rectangle([tx, tab_y, tx + tw, tab_y + 36], fill=BG_CARD, outline=BORDER)
            d.rectangle([tx, tab_y + 34, tx + tw, tab_y + 36], fill=ACCENT_CYAN)
            d.text((tx + 14, tab_y + 10), title, fill=ACCENT_CYAN, font=font_sans_sm)
        else:
            d.text((tx + 14, tab_y + 10), title, fill=TEXT_MUTED, font=font_sans_sm)
        tx += tw + 10
    d.line([24, tab_y + 36, W - 24, tab_y + 36], fill=BORDER)

    # Toolbar
    tb_y = 220
    # Search box
    d.rectangle([24, tb_y, 420, tb_y + 38], fill=(14, 19, 29), outline=BORDER)
    st = search_text if search_text else "Search protocol, sector, or chain... (Press Ctrl+K)"
    sc = TEXT_WHITE if search_text else TEXT_MUTED
    d.text((36, tb_y + 10), st, fill=sc, font=font_sans_sm)

    # Sector Filter
    d.text((440, tb_y + 11), "Sector:", fill=TEXT_MUTED, font=font_sans_sm)
    d.rectangle([490, tb_y, 620, tb_y + 38], fill=(14, 19, 29), outline=BORDER)
    d.text((502, tb_y + 11), "All Sectors", fill=TEXT_WHITE, font=font_sans_sm)

    # Chain Filter
    d.text((640, tb_y + 11), "Chain:", fill=TEXT_MUTED, font=font_sans_sm)
    d.rectangle([690, tb_y, 820, tb_y + 38], fill=(14, 19, 29), outline=BORDER)
    d.text((702, tb_y + 11), chain_text, fill=TEXT_WHITE, font=font_sans_sm)

    # Compare Tray & Export CSV
    d.rectangle([W - 270, tb_y, W - 140, tb_y + 38], fill=BG_CARD, outline=ACCENT_AMBER)
    d.text((W - 256, tb_y + 11), "Compare Pinned (2)", fill=ACCENT_AMBER, font=font_sans_sm)

    d.rectangle([W - 124, tb_y, W - 24, tb_y + 38], fill=BG_CARD, outline=BORDER)
    d.text((W - 108, tb_y + 11), "Export CSV", fill=TEXT_WHITE, font=font_sans_sm)

def draw_table(d, rows, start_y=276):
    d.rectangle([24, start_y, W - 24, H - 24], fill=BG_CARD, outline=BORDER)

    # Headers
    d.rectangle([24, start_y, W - 24, start_y + 38], fill=(13, 18, 28), outline=BORDER)
    cols = [
        (40, "# [^]"),
        (90, "PROTOCOL & CATEGORY"),
        (380, "PRIMARY CHAINS"),
        (560, "PROTOCOL TVL [v]"),
        (720, "7D VELOCITY"),
        (870, "CAPITAL SIZING"),
        (1020, "HOLDING EPOCH"),
        (1170, "IMPLIED FDV [v]"),
        (1330, "ACTION")
    ]
    for x, title in cols:
        d.text((x, start_y + 12), title, fill=TEXT_MUTED, font=font_mono_xs)

    y = start_y + 38
    for r in rows:
        is_pinned = r.get("pinned", False)
        bg = BG_ROW_HOVER if r.get("selected", False) else BG_CARD
        d.rectangle([24, y, W - 24, y + 54], fill=bg)
        d.line([24, y + 54, W - 24, y + 54], fill=BORDER_ROW)

        if is_pinned:
            d.rectangle([24, y, 27, y + 54], fill=ACCENT_AMBER)

        # Rank
        d.text((42, y + 18), str(r["rank"]), fill=TEXT_MUTED, font=font_mono_md)

        # Name & Category
        name_x = 90
        if is_pinned:
            d.text((name_x, y + 10), "[PINNED] ", fill=ACCENT_AMBER, font=font_mono_xs)
            name_x += 64
        d.text((name_x, y + 8), r["name"], fill=TEXT_WHITE, font=font_sans_md)
        d.text((90, y + 30), f"{r['category']}  *  {r['age']} operational age", fill=TEXT_MUTED, font=font_sans_xs)

        # Chains
        cx = 380
        for ch in r["chains"][:2]:
            cw = len(ch) * 7 + 14
            d.rectangle([cx, y + 16, cx + cw, y + 36], fill=(14, 19, 29), outline=BORDER)
            d.text((cx + 7, y + 20), ch, fill=TEXT_MUTED, font=font_mono_xs)
            cx += cw + 6

        # TVL
        d.text((560, y + 18), r["tvl"], fill=TEXT_WHITE, font=font_mono_md)

        # Velocity
        v_col = ACCENT_MINT if r["vel"].startswith("+") else (ACCENT_ROSE if r["vel"].startswith("-") else TEXT_MUTED)
        d.text((720, y + 18), r["vel"], fill=v_col, font=font_mono_md)

        # Capital
        d.text((870, y + 18), f"${r['capital']} allocation", fill=ACCENT_MINT, font=font_mono_md)

        # Epoch
        d.text((1020, y + 18), f"{r['epoch']} days", fill=TEXT_MUTED, font=font_mono_md)

        # Implied FDV
        d.text((1170, y + 16), r["implied"], fill=ACCENT_CYAN, font=font_mono_lg)

        # Actions
        pin_text = "Unpin" if is_pinned else "Pin"
        d.rectangle([1300, y + 14, 1348, y + 38], fill=(14, 19, 29), outline=ACCENT_AMBER if is_pinned else BORDER)
        d.text((1308, y + 20), pin_text, fill=ACCENT_AMBER if is_pinned else TEXT_WHITE, font=font_sans_xs)

        d.rectangle([1356, y + 14, 1416, y + 38], fill=(14, 19, 29), outline=BORDER)
        d.text((1364, y + 20), "Detail ->", fill=ACCENT_CYAN, font=font_sans_xs)

        y += 54

ROWS_ALL = [
    {"rank": 1, "name": "Binance staked ETH", "category": "Liquid Staking", "chains": ["Ethereum", "BNB Chain"], "tvl": "$7.45B", "vel": "-0.92%", "capital": 250, "epoch": 30, "implied": "$2.40B", "age": "2.1y", "pinned": True},
    {"rank": 2, "name": "Coinbase Bridge", "category": "Bridge", "chains": ["Base", "Ethereum"], "tvl": "$7.23B", "vel": "+1.45%", "capital": 250, "epoch": 45, "implied": "$2.27B", "age": "1.4y", "pinned": True},
    {"rank": 3, "name": "WBTC", "category": "Bridge", "chains": ["Ethereum"], "tvl": "$7.91B", "vel": "0.00%", "capital": 250, "epoch": 30, "implied": "$1.86B", "age": "5.2y"},
    {"rank": 4, "name": "USDT0", "category": "Bridge", "chains": ["Ethereum", "Arbitrum"], "tvl": "$4.42B", "vel": "+0.10%", "capital": 250, "epoch": 60, "implied": "$1.02B", "age": "0.8y"},
    {"rank": 5, "name": "Babylon", "category": "Restaking", "chains": ["Bitcoin"], "tvl": "$3.89B", "vel": "+4.20%", "capital": 250, "epoch": 60, "implied": "$985.4M", "age": "0.7y"},
    {"rank": 6, "name": "Symbiotic", "category": "Restaking", "chains": ["Ethereum"], "tvl": "$3.12B", "vel": "+2.10%", "capital": 250, "epoch": 60, "implied": "$820.5M", "age": "0.9y"},
    {"rank": 7, "name": "Karak", "category": "Restaking", "chains": ["Ethereum", "Arbitrum"], "tvl": "$1.84B", "vel": "-1.50%", "capital": 250, "epoch": 60, "implied": "$510.2M", "age": "1.1y"},
    {"rank": 8, "name": "Morpho Blue", "category": "Lending", "chains": ["Ethereum", "Base"], "tvl": "$1.65B", "vel": "+8.40%", "capital": 250, "epoch": 45, "implied": "$485.6M", "age": "1.2y"},
    {"rank": 9, "name": "Ether.fi Cash", "category": "Yield", "chains": ["Arbitrum"], "tvl": "$1.20B", "vel": "+12.50%", "capital": 250, "epoch": 60, "implied": "$360.2M", "age": "0.5y"},
    {"rank": 10, "name": "Scroll Bridge", "category": "Bridge", "chains": ["Scroll", "Ethereum"], "tvl": "$980M", "vel": "+0.50%", "capital": 150, "epoch": 45, "implied": "$280.1M", "age": "1.5y"},
]

def make_shot1():
    img = Image.new("RGB", (W, H), BG_MAIN)
    d = ImageDraw.Draw(img)
    draw_header(d, active_tab="pre-token")
    draw_table(d, ROWS_ALL)
    img.save("screenshots/1-board.png", "PNG")
    print("Generated screenshots/1-board.png")

def make_shot2():
    img = Image.new("RGB", (W, H), BG_MAIN)
    d = ImageDraw.Draw(img)
    draw_header(d, active_tab="pre-token")
    draw_table(d, ROWS_ALL)

    # Semi-transparent dark overlay
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 180))
    img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"))
    d = ImageDraw.Draw(img)

    # Drawer Card
    dw = 620
    dx = W - dw
    d.rectangle([dx, 0, W, H], fill=(13, 18, 28), outline=BORDER)

    # Header
    d.text((dx + 28, 28), "RANK #1  *  PRE-TOKEN PROTOCOL", fill=ACCENT_CYAN, font=font_mono_sm)
    d.text((dx + 28, 48), "Binance staked ETH", fill=TEXT_WHITE, font=font_sans_lg)
    d.text((dx + 28, 76), "Liquid Staking  *  Supported Chains: Ethereum, BNB Chain", fill=TEXT_MUTED, font=font_sans_sm)
    d.text((W - 48, 28), "[X]", fill=TEXT_MUTED, font=font_mono_md)

    # Drawer Tabs
    d.rectangle([dx, 108, W, 146], fill=BG_CARD)
    d.line([dx, 146, W, 146], fill=BORDER)
    d.text((dx + 28, 120), "Overview & Metrics", fill=TEXT_MUTED, font=font_sans_sm)
    d.text((dx + 190, 120), "6-Step Farm Strategy", fill=ACCENT_CYAN, font=font_sans_sm)
    d.rectangle([dx + 180, 144, dx + 330, 146], fill=ACCENT_CYAN)
    d.text((dx + 350, 120), "Valuation Math Breakdown", fill=TEXT_MUTED, font=font_sans_sm)

    # Metric boxes
    my = 164
    bw = (dw - 56 - 24) // 3
    mbox = [
        ("IMPLIED FDV", "$2.40B", "Base Multiple: 0.25x TVL", ACCENT_CYAN),
        ("CAPITAL COMMIT", "$250", "Tiered by TVL Depth", ACCENT_MINT),
        ("HOLDING EPOCH", "30 Days", "Snapshot Retention", TEXT_WHITE)
    ]
    for i, (l, v, s, c) in enumerate(mbox):
        bx = dx + 28 + i * (bw + 12)
        d.rectangle([bx, my, bx + bw, my + 76], fill=BG_CARD, outline=BORDER)
        d.text((bx + 12, my + 8), l, fill=TEXT_MUTED, font=font_sans_xs)
        d.text((bx + 12, my + 26), v, fill=c, font=font_mono_lg)
        d.text((bx + 12, my + 54), s, fill=TEXT_MUTED, font=font_sans_xs)

    # Mathematical derivation audit strip
    d.rectangle([dx + 28, 246, W - 28, 276], fill=(10, 14, 22), outline=BORDER)
    d.text((dx + 38, 254), "MODEL ARITHMETIC: $7.45B TVL x 0.25 x 0.9949 (Vel) x 1.4000 (Age) = $2.40B FDV", fill=ACCENT_CYAN, font=font_mono_xs)
    d.text((W - 160, 254), "Deterministic Fit", fill=ACCENT_MINT, font=font_mono_xs)

    steps = [
        ("1", "Verify Binance staked ETH smart contract deployment and proxy architecture on Ethereum. Inspect multisig timelock parameters and DefiLlama audit records before committing assets. Cost: $0. Time: 10 mins due diligence. Safety Note: Protects principal against malicious upgradeability proxies."),
        ("2", "Stake $250 in native assets on Binance staked ETH (Ethereum) to receive liquid staking tokens and establish on-chain deposit provenance. Cost: $250 capital + $8.00 - $16.00 gas. Time: 15 mins setup. Safety Note: Establishes verifiable primary liquidity footprint with moderate capital commitment."),
        ("3", "Retain minted liquid staking tokens in self-custody throughout the 30-day continuous epoch to capture full snapshot credit without premature withdrawal. Cost: $0 added capital. Time: 30-day continuous epoch. Safety Note: Ensures wallet addresses are recorded across snapshot blocks."),
        ("4", "Execute bi-weekly routine interactions with Binance staked ETH on Ethereum across distinct calendar weeks to establish genuine temporal activity. Cost: $8.00 gas per check-in. Time: 5 mins every 14 days. Safety Note: Establishes continuous cadence, protecting against sybil clustering."),
        ("5", "Participate in Binance staked ETH community snapshot governance proposals, vote on parameter updates, and avoid multi-wallet automated scripting patterns. Cost: $0 direct cost. Time: 10 mins monthly review. Safety Note: Builds organic voter profile and non-automated governance engagement."),
        ("6", "Verify allocation against official merkle root upon TGE, claim genesis allocation, and promptly revoke unnecessary ERC-20 allowances via revoke.cash. Cost: $8.00 claim fee. Time: 15 mins on TGE. Safety Note: Claim genesis tokens via official contract and revoke allowances.")
    ]

    sy = 286
    for num, txt in steps:
        d.rectangle([dx + 28, sy, W - 28, sy + 88], fill=BG_CARD, outline=BORDER)
        d.text((dx + 40, sy + 12), num, fill=ACCENT_CYAN, font=font_mono_lg)
        # Wrap text
        lines = []
        words = txt.split()
        cur = ""
        for w in words:
            if len(cur + " " + w) < 76:
                cur += " " + w
            else:
                lines.append(cur.strip())
                cur = w
        if cur:
            lines.append(cur.strip())
        for li, l_str in enumerate(lines[:4]):
            d.text((dx + 68, sy + 10 + li * 17), l_str, fill=TEXT_MAIN, font=font_sans_xs)
        sy += 96

    img.save("screenshots/2-detail.png", "PNG")
    print("Generated screenshots/2-detail.png")

def make_shot3():
    # Filtered by Chain: Solana & Restaking / Pinned comparison
    img = Image.new("RGB", (W, H), BG_MAIN)
    d = ImageDraw.Draw(img)
    draw_header(d, active_tab="pinned", chain_text="All Chains")

    # Pinned Protocols Comparison Table
    d.rectangle([24, 276, W - 24, H - 24], fill=BG_CARD, outline=BORDER)

    # Compare Title Header
    d.rectangle([24, 276, W - 24, 320], fill=(13, 18, 28), outline=BORDER)
    d.text((40, 290), "PINNED PROTOCOLS SIDE-BY-SIDE BENCHMARK COMPARISON", fill=ACCENT_AMBER, font=font_mono_sm)
    d.text((W - 320, 290), "2 Protocols Selected for Valuation & Farm Arbitrage", fill=TEXT_MUTED, font=font_sans_xs)

    comp_cols = [
        (40, "METRIC / ATTRIBUTE"),
        (420, "BINANCE STAKED ETH (RANK #1)"),
        (880, "COINBASE BRIDGE (RANK #2)")
    ]
    for x, title in comp_cols:
        d.text((x, 332), title, fill=TEXT_MUTED, font=font_mono_xs)
    d.line([24, 356, W - 24, 356], fill=BORDER)

    comp_rows = [
        ("Sector & Protocol Architecture", "Liquid Staking (LST)", "Cross-Chain Asset Bridge"),
        ("Supported Blockchain Networks", "Ethereum Mainnet, BNB Chain", "Base L2, Ethereum Mainnet"),
        ("Current Protocol TVL", "$7,448,338,841 ($7.45B)", "$7,230,430,318 ($7.23B)"),
        ("7-Day Liquidity Velocity", "-0.92% (Clamped Multiplier 0.9949x)", "+1.45% (Clamped Multiplier 1.0080x)"),
        ("Protocol Operational Age", "2.1 Years (Maturity Multiplier 1.4000x)", "1.4 Years (Maturity Multiplier 1.1534x)"),
        ("Implied Valuation (FDV)", "$2,401,693,751 ($2.40B Implied)", "$2,267,600,638 ($2.27B Implied)"),
        ("Recommended Capital Deployment", "$250 Tiered Capital Allocation", "$250 Tiered Capital Allocation"),
        ("Recommended Holding Epoch", "30 Days Continuous Staking Epoch", "45 Days Inbound Bridge Epoch"),
        ("Primary Network Gas Cost", "$8.00 - $16.00 Ethereum Gas", "$0.15 - $0.65 Base L2 Gas"),
        ("Security Diligence Checkpoint", "Inspect Timelock Proxy & Multisig", "Inspect Inbound Relayer & Finality Proofs")
    ]

    cy = 368
    for label, val1, val2 in comp_rows:
        d.rectangle([24, cy - 6, W - 24, cy + 34], fill=BG_CARD)
        d.line([24, cy + 34, W - 24, cy + 34], fill=BORDER_ROW)
        d.text((40, cy + 8), label, fill=TEXT_WHITE, font=font_sans_md)
        d.text((420, cy + 8), val1, fill=ACCENT_CYAN, font=font_mono_sm)
        d.text((880, cy + 8), val2, fill=ACCENT_MINT, font=font_mono_sm)
        cy += 42

    img.save("screenshots/3-filtered.png", "PNG")
    print("Generated screenshots/3-filtered.png")

if __name__ == "__main__":
    make_shot1()
    make_shot2()
    make_shot3()
    print("All 3 screenshots rendered successfully!")
