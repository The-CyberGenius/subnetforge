# SubnetForge — Bittensor Dev Studio

**Build on Bittensor. Without the guesswork.**

A premium, zero-dependency dev-tools studio for Bittensor subnet builders — four tools in one static page, 100% in-browser, no API keys, no uploads.

**Contact:** sshivaprajapat@gmail.com · **GitHub:** The-CyberGenius
**Track:** Bittensor Global Hackathon — Dev Tools ($1,500 / $1,000 + community prizes, per HackQuest listing checked 27 Dec 2026; deadline 19 Jan 2027 11:59 PM UTC+8)

## The four tools

### 01 · Metagraph Analyzer
Paste a metagraph export (JSON array or CSV: `uid, stake, incentive, trust, emission`), import a file, or load the labelled SAMPLE subnet (32 neurons, deterministic). Get:
- **Health score /100** with a transparent formula: 40% decentralisation (1 − stake Gini) + 30% average trust + 30% incentive participation
- Top-10 stake concentration, stake Gini coefficient, average trust, total emission
- Incentive bar chart (canvas, no chart library) + top-10 table with stake share
- Plain-English verdict on concentration / deregistration risk

### 02 · Miner / Validator Economics Calculator
Role-aware (miner / validator / dTAO staker — validator take & delegation fee applied correctly per role). Inputs: TAO price, capital, expected emission share, subnet daily emission, take %, running cost. Outputs: gross/day (USD + τ), net month/year, break-even days, ROI, verdict, and a **price-sensitivity table** (0.5×–2×).

### 03 · Scaffold Generator
Pick an archetype (text/LLM, image, data, prediction, compute), netuid, port, network → generates downloadable, copyable:
`protocol.py` (Synapse contract) · `miner.py` (axon + forward/blacklist) · `validator.py` (dendrite query + scoring stub + set_weights TODO) · `requirements.txt` · `README.md`
Each archetype gets its own task fields and scoring guidance (e.g. Brier score for prediction, CLIP-style alignment for image). Generated code tells you exactly which SDK calls to verify against your pinned `bittensor` version.

### 04 · Emission Allocation Simulator
Drag allocation sliders across five subnet archetypes; shares auto-normalise, chart + table show τ/day per archetype and what a 1% earner makes. Total daily emission is an editable assumption, not a claimed live figure.

Plus: one-click **Markdown report export** combining all four tools, and a pre-launch checklist.

## Run it
No build step, no dependencies, works offline:
```bash
cd bittensor
python3 -m http.server 8000
# open http://localhost:8000
```
Or deploy the folder as-is to GitHub Pages / Vercel / Netlify (static).

## Judge path (2 minutes)
1. Page loads with SAMPLE metagraph already analysed → health score, Gini, concentration, chart.
2. Economics: change emission share to 0.3% → watch verdict flip; check sensitivity table.
3. Scaffold: switch archetype to *Prediction* → generate → download `validator.py` (Brier-score guidance inside).
4. Simulator: drag LLM slider up → allocation, chart and 1%-earner column update live.
5. Export report → Markdown file with all results.

## Honesty notes
- SAMPLE data is labelled SAMPLE everywhere; it is deterministic demo data, **not** live chain state.
- No live prices or emissions are claimed — every economic input is editable and labelled an assumption.
- Generated Python is a starter scaffold: `forward()` and `score()` are marked TODO where the builder's edge lives, and SDK calls must be verified against the pinned `bittensor` version (APIs move fast).
- Not affiliated with the OpenTensor Foundation. Verify live state with `btcli` / a block explorer before spending TAO.

## Roadmap
- Live metagraph fetch via a public subtensor endpoint / Taostats-style API (opt-in, with source + timestamp shown)
- dTAO alpha-price & slippage modelling in the calculator
- One-click zip of the scaffold + GitHub repo creation
- Saved subnet watchlist with health-score history (localStorage)

## Files
`index.html` · `styles.css` · `app.js` (vanilla JS, canvas charts, Blob downloads) · `SUBMISSION.md`
