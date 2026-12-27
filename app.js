"use strict";
const $ = id => document.getElementById(id);
const fmt = (n, d=2) => Number.isFinite(n) ? n.toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:d}) : "—";
const money = n => Number.isFinite(n) ? (n<0?"-$":"$") + fmt(Math.abs(n), n>=1000?0:2) : "—";
const state = { analysis:null, calc:null, files:{}, currentFile:null, sim:null };

/* ---------- 1. Metagraph Analyzer ---------- */
function seededSample(){
  let seed = 42; const rnd = () => { seed = (seed*1103515245+12345)%2147483648; return seed/2147483648; };
  const rows = [];
  for(let uid=0; uid<32; uid++){
    const whale = uid<3 ? 9000/(uid+1) : 0;
    const stake = Math.round(whale + 40 + rnd()*900);
    const incentive = Math.max(0, Math.min(0.22, (uid<8?0.10:0.015) + rnd()*0.05 - uid*0.0012));
    rows.push({uid, stake, incentive:+incentive.toFixed(4),
      trust:+(0.55+rnd()*0.45).toFixed(3),
      emission:+(incentive*720).toFixed(2)});
  }
  return rows;
}
function parseMeta(text){
  text = text.trim(); if(!text) throw new Error("Paste data or load the sample first.");
  if(text.startsWith("[") || text.startsWith("{")){
    const j = JSON.parse(text); const arr = Array.isArray(j)?j:(j.neurons||j.rows||[]);
    if(!arr.length) throw new Error("JSON parsed but no neuron rows found.");
    return arr.map((r,i)=>({uid:+ (r.uid??i), stake:+ (r.stake??r.total_stake??0),
      incentive:+ (r.incentive??0), trust:+ (r.trust??r.validator_trust??0),
      emission:+ (r.emission??0)}));
  }
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = lines[0].toLowerCase().split(/[,\t]/).map(s=>s.trim());
  const idx = n => head.indexOf(n);
  if(idx("stake")<0) throw new Error("CSV needs a header row including stake (uid,stake,incentive,trust,emission).");
  return lines.slice(1).map((l,i)=>{ const c=l.split(/[,\t]/).map(s=>parseFloat(s));
    return {uid: idx("uid")>=0?c[idx("uid")]:i, stake:c[idx("stake")]||0,
      incentive: idx("incentive")>=0?c[idx("incentive")]||0:0,
      trust: idx("trust")>=0?c[idx("trust")]||0:0,
      emission: idx("emission")>=0?c[idx("emission")]||0:0}; });
}
function gini(values){
  const v=[...values].filter(x=>x>=0).sort((a,b)=>a-b); const n=v.length;
  const sum=v.reduce((a,b)=>a+b,0); if(!n||!sum) return 0;
  let cum=0; v.forEach((x,i)=>{ cum += (i+1)*x; });
  return (2*cum)/(n*sum) - (n+1)/n;
}
function drawBars(canvas, rows, key, color){
  const ctx=canvas.getContext("2d"), W=canvas.width, H=canvas.height;
  ctx.clearRect(0,0,W,H); ctx.fillStyle="#9aa3c0"; ctx.font="12px system-ui";
  const top=[...rows].sort((a,b)=>b[key]-a[key]).slice(0,15);
  const max=Math.max(...top.map(r=>r[key]), 0.0001);
  const bw=(W-50)/top.length;
  top.forEach((r,i)=>{ const h=(H-55)*(r[key]/max);
    ctx.fillStyle=color; ctx.fillRect(35+i*bw+3, H-32-h, bw-7, h);
    ctx.fillStyle="#9aa3c0"; ctx.fillText(String(r.uid), 35+i*bw+5, H-16); });
  ctx.fillText("UID →   bar = "+key, 35, 18);
}
function analyse(rows, label){
  const totalStake=rows.reduce((a,r)=>a+r.stake,0);
  const sorted=[...rows].sort((a,b)=>b.stake-a.stake);
  const top10=totalStake? sorted.slice(0,10).reduce((a,r)=>a+r.stake,0)/totalStake : 0;
  const g=gini(rows.map(r=>r.stake));
  const avgTrust=rows.reduce((a,r)=>a+r.trust,0)/rows.length;
  const totalEmission=rows.reduce((a,r)=>a+r.emission,0);
  const active=rows.filter(r=>r.incentive>0).length/rows.length;
  // Transparent health model: decentralisation 40, trust 30, participation 30.
  const health=Math.round(40*(1-g) + 30*Math.min(1,avgTrust) + 30*active);
  const grade=health>=75?"Healthy":health>=55?"Watch closely":health>=40?"Concentrated":"High risk";
  $("kHealth").textContent=health+"/100"; $("kGrade").textContent=grade;
  $("kNeurons").textContent=rows.length;
  $("kTop10").textContent=fmt(top10*100,1)+"%";
  $("kGini").textContent=fmt(g,3);
  $("kTrust").textContent=fmt(avgTrust,3);
  $("kEmission").textContent=fmt(totalEmission,1)+" τ";
  $("verdict").textContent=(label?label+" · ":"")+
    (top10>0.7?"⚠ Top-10 hold over 70% of stake — new miners face steep deregistration/competition risk. ":
     top10>0.5?"Top-10 hold over half the stake — enter with eyes open. ":
     "Stake is reasonably spread. ")+
    fmt(active*100,0)+"% of neurons earn incentive. Health = 40% decentralisation (1−Gini) + 30% avg trust + 30% participation.";
  const tb=$("topTable").querySelector("tbody"); tb.innerHTML="";
  [...rows].sort((a,b)=>b.incentive-a.incentive).slice(0,10).forEach(r=>{
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${r.uid}</td><td>${fmt(r.stake,0)}</td><td>${fmt(r.incentive,4)}</td><td>${fmt(r.trust,3)}</td><td>${fmt(r.emission,2)}</td><td>${totalStake?fmt(r.stake/totalStake*100,2):"0"}%</td>`;
    tb.appendChild(tr);
  });
  drawBars($("chart"), rows, "incentive", "#8b7cff");
  state.analysis={label:label||"user data",neurons:rows.length,health,grade,top10,gini:g,avgTrust,totalEmission};
}
$("sampleBtn").onclick=()=>{ const rows=seededSample();
  $("metaInput").value=JSON.stringify(rows,null,1);
  $("metaStatus").textContent="SAMPLE subnet loaded (deterministic demo data, not live chain state).";
  analyse(rows,"SAMPLE"); };
$("analyzeBtn").onclick=()=>{ try{ analyse(parseMeta($("metaInput").value),"Your data");
  $("metaStatus").textContent="Analysed locally in your browser."; }
  catch(e){ $("metaStatus").textContent="⚠ "+e.message; } };
$("metaFile").onchange=e=>{ const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ $("metaInput").value=t; $("analyzeBtn").click(); }); };

/* ---------- 2. Economics Calculator ---------- */
function calcAt(price){
  const stake=+$("stake").value||0, share=(+$("share").value||0)/100,
    daily=+$("dailyEmission").value||0, take=(+$("take").value||0)/100,
    cost=+$("cost").value||0, role=$("role").value;
  let grossTao=daily*share;
  if(role==="miner") grossTao*= (1-take);           // validator take comes off miner emission
  if(role==="staker") grossTao*= (1-take);          // delegation fee
  // validator keeps take on delegated emission: share already = its slice; no deduction
  const grossDay=grossTao*price, netDay=grossDay-cost;
  const capital=stake*price;
  return {grossTao,grossDay,netDay,netMonth:netDay*30,netYear:netDay*365,
    capital,breakEven: netDay>0? capital/netDay : Infinity,
    roi: capital>0? (netDay*365)/capital*100 : 0};
}
function calculate(){
  const price=+$("taoPrice").value||0, r=calcAt(price);
  $("cDay").textContent=money(r.grossDay);
  $("cDayTao").textContent=fmt(r.grossTao,4)+" τ/day after take/fee";
  $("cMonth").textContent=money(r.netMonth);
  $("cYear").textContent=money(r.netYear);
  $("cBreak").textContent=Number.isFinite(r.breakEven)? fmt(r.breakEven,0)+" days":"never";
  $("cRoi").textContent=fmt(r.roi,1)+"%";
  const v=r.netDay<=0?["Losing money","raise share or cut cost"]:
    r.breakEven>365?["Slow payback",">1 year to break even"]:
    r.breakEven>90?["Workable","payback under a year"]:["Strong","payback under 90 days — sanity-check share"];
  $("cVerdict").textContent=v[0]; $("cVerdictSub").textContent=v[1];
  const tb=$("sensTable").querySelector("tbody"); tb.innerHTML="";
  [0.5,0.75,1,1.5,2].forEach(m=>{ const s=calcAt(price*m);
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${money(price*m)} (${m}×)</td><td>${money(s.netMonth)}</td><td>${Number.isFinite(s.breakEven)?fmt(s.breakEven,0)+" days":"never"}</td>`;
    tb.appendChild(tr); });
  state.calc={role:$("role").value,price,...r};
}
$("calcBtn").onclick=calculate;
["role","taoPrice","stake","share","dailyEmission","take","cost"].forEach(id=>$(id).addEventListener("input",calculate));

/* ---------- 3. Scaffold Generator ---------- */
const ARCH={
 text:{task:"answer a prompt with a helpful completion",field:"prompt",out:"completion",
   score:"reward relevance, penalise empty/too-short answers; plug an LLM judge or embedding similarity here"},
 image:{task:"generate an image from a text prompt",field:"prompt",out:"image_b64",
   score:"reward prompt alignment (CLIP-style scorer) and penalise blank/corrupt images"},
 data:{task:"return fresh, structured data for a query",field:"query",out:"records",
   score:"reward freshness + schema validity; spot-check records against source"},
 prediction:{task:"return a probability forecast for an event",field:"event",out:"probability",
   score:"score with Brier/log loss once outcomes resolve; keep a rolling window"},
 compute:{task:"execute a job and return a verifiable result",field:"job",out:"result",
   score:"re-run a sample of jobs / verify proofs; reward speed only after correctness"}};
function scaffoldFiles(){
  const name=($("projName").value||"my-subnet").trim().replace(/\s+/g,"-").toLowerCase();
  const a=ARCH[$("archetype").value], netuid=+$("netuid").value||1,
    port=+$("port").value||8091, network=$("network").value;
  const protocol=`"""${name} protocol — the contract between miners and validators.
Task: ${a.task}.
Verify Synapse field syntax against your pinned bittensor SDK version.
"""
import bittensor as bt
from typing import Optional

class Task(bt.Synapse):
    ${a.field}: str
    ${a.out}: Optional[str] = None

    def deserialize(self) -> str:
        return self.${a.out} or ""
`;
  const miner=`"""${name} miner — serves Task synapses on netuid ${netuid} (${network}).
Run:  python miner.py --wallet.name <cold> --wallet.hotkey <hot>
Keys stay in your btcli wallet; never hard-code mnemonics.
"""
import argparse, time
import bittensor as bt
from protocol import Task

def forward(synapse: Task) -> Task:
    # TODO(your edge): replace this stub with your model/service.
    # Task: ${a.task}
    synapse.${a.out} = f"TODO: real answer for: {synapse.${a.field}}"
    return synapse

def blacklist(synapse: Task):
    # TODO: only serve registered validators (check metagraph stake/validator permit).
    return False, "ok"

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--wallet.name", dest="wallet_name", required=True)
    p.add_argument("--wallet.hotkey", dest="wallet_hotkey", required=True)
    p.add_argument("--axon.port", dest="port", type=int, default=${port})
    args = p.parse_args()

    wallet = bt.wallet(name=args.wallet_name, hotkey=args.wallet_hotkey)
    subtensor = bt.subtensor(network="${network}")
    metagraph = subtensor.metagraph(netuid=${netuid})
    if wallet.hotkey.ss58_address not in metagraph.hotkeys:
        raise SystemExit("Hotkey not registered on netuid ${netuid}. Register on testnet first.")
    axon = bt.axon(wallet=wallet, port=args.port)
    axon.attach(forward_fn=forward, blacklist_fn=blacklist)
    axon.serve(netuid=${netuid}, subtensor=subtensor)
    axon.start()
    print(f"Miner serving on port {args.port} (netuid ${netuid}, ${network})")
    while True:
        metagraph.sync(subtensor=subtensor)
        time.sleep(60)

if __name__ == "__main__":
    main()
`;
  const validator=`"""${name} validator — queries miners, scores them, sets weights.
Scoring idea: ${a.score}.
Run:  python validator.py --wallet.name <cold> --wallet.hotkey <hot>
"""
import argparse, time
import bittensor as bt
from protocol import Task

def score(response: str) -> float:
    """Return 0..1. TODO(your mechanism): ${a.score}."""
    if not response or response.startswith("TODO"):
        return 0.0
    return min(1.0, len(response) / 500)  # placeholder — replace me

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--wallet.name", dest="wallet_name", required=True)
    p.add_argument("--wallet.hotkey", dest="wallet_hotkey", required=True)
    args = p.parse_args()

    wallet = bt.wallet(name=args.wallet_name, hotkey=args.wallet_hotkey)
    subtensor = bt.subtensor(network="${network}")
    metagraph = subtensor.metagraph(netuid=${netuid})
    dendrite = bt.dendrite(wallet=wallet)

    while True:
        axons = [axon for axon in metagraph.axons if axon.is_serving]
        if axons:
            responses = dendrite.query(
                axons=axons,
                synapse=Task(${a.field}="validator probe — replace with real tasks"),
                deserialize=True,
            )
            weights = [score(r) for r in responses]
            # TODO: map axons -> uids, normalise, then:
            # subtensor.set_weights(wallet=wallet, netuid=${netuid}, uids=uids, weights=weights)
            print("scores:", [round(w, 3) for w in weights])
        metagraph.sync(subtensor=subtensor)
        time.sleep(120)  # one tempo-ish pause; tune to subnet tempo

if __name__ == "__main__":
    main()
`;
  const req=`# Pin the exact version you test against — Bittensor SDK APIs move fast.
bittensor
# add your model/service deps here
`;
  const readme=`# ${name}

Bittensor subnet starter (netuid ${netuid}, network: ${network}) generated by SubnetForge.
Task: miners ${a.task}; validators score responses and set weights.

## Quickstart (testnet first)
1. Create wallets with btcli (coldkey + hotkey). Never commit mnemonics.
2. \`pip install -r requirements.txt\` and pin the bittensor version you verified.
3. Register the hotkey on testnet netuid ${netuid}.
4. Miner: \`python miner.py --wallet.name <cold> --wallet.hotkey <hot>\`
5. Validator: \`python validator.py --wallet.name <cold> --wallet.hotkey <hot>\`

## Where your idea lives
- \`miner.py: forward()\` — your model/service.
- \`validator.py: score()\` — ${a.score}.
- \`protocol.py\` — the Synapse contract; version it carefully.

## Contact
sshivaprajapat@gmail.com
`;
  return {"protocol.py":protocol,"miner.py":miner,"validator.py":validator,
          "requirements.txt":req,"README.md":readme};
}
function download(name, text){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type:"text/plain"}));
  a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function generate(){
  state.files=scaffoldFiles();
  const tabs=$("fileTabs"), dl=$("dlRow"); tabs.innerHTML=""; dl.innerHTML="";
  Object.keys(state.files).forEach((f,i)=>{
    const b=document.createElement("button"); b.className="tab"+(i===0?" active":""); b.textContent=f;
    b.onclick=()=>{ document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
      b.classList.add("active"); state.currentFile=f; $("codePreview").textContent=state.files[f]; };
    tabs.appendChild(b);
    const d=document.createElement("button"); d.className="btn"; d.textContent="⬇ "+f;
    d.onclick=()=>download(f,state.files[f]); dl.appendChild(d);
    if(i===0){ state.currentFile=f; $("codePreview").textContent=state.files[f]; }
  });
}
$("genBtn").onclick=generate;
$("copyCode").onclick=async()=>{ if(!state.currentFile){$("copyStatus").textContent="Generate first.";return;}
  try{ await navigator.clipboard.writeText(state.files[state.currentFile]);
    $("copyStatus").textContent="Copied "+state.currentFile; }
  catch(e){ $("copyStatus").textContent="Copy blocked by browser — select the code manually."; } };

/* ---------- 4. Emission Simulator ---------- */
const SIM=[["LLM / text",35,"#8b7cff"],["Image / media",20,"#3ee6c4"],
           ["Data",18,"#f5c451"],["Prediction",12,"#ff8fb2"],["Compute",15,"#5b8cff"]];
function buildSliders(){
  const box=$("sliders"); box.innerHTML="";
  SIM.forEach(([name,val],i)=>{
    const row=document.createElement("div"); row.className="slider-row";
    row.innerHTML=`<span>${name}</span><input type="range" min="0" max="100" value="${val}" id="sim${i}"><output id="simOut${i}"></output>`;
    box.appendChild(row);
    row.querySelector("input").addEventListener("input",simulate);
  });
}
function simulate(){
  const total=+$("simTotal").value||0;
  const raw=SIM.map((_,i)=>+$("sim"+i).value||0);
  const sum=raw.reduce((a,b)=>a+b,0)||1;
  const rows=SIM.map(([name,,color],i)=>{ const share=raw[i]/sum;
    $("simOut"+i).textContent=fmt(share*100,0)+"%";
    return {name,color,share,perDay:total*share}; });
  const tb=$("simTable").querySelector("tbody"); tb.innerHTML="";
  rows.forEach(r=>{ const tr=document.createElement("tr");
    tr.innerHTML=`<td>${r.name}</td><td>${fmt(r.share*100,1)}%</td><td>${fmt(r.perDay,1)}</td><td>${fmt(r.perDay*0.01,2)}</td>`;
    tb.appendChild(tr); });
  const canvas=$("simChart"), ctx=canvas.getContext("2d"), W=canvas.width,H=canvas.height;
  ctx.clearRect(0,0,W,H); const max=Math.max(...rows.map(r=>r.perDay),0.001);
  rows.forEach((r,i)=>{ const y=24+i*42, w=(W-190)*(r.perDay/max);
    ctx.fillStyle="#9aa3c0"; ctx.font="13px system-ui"; ctx.fillText(r.name,10,y+16);
    ctx.fillStyle=r.color; ctx.fillRect(140,y,Math.max(w,2),22);
    ctx.fillStyle="#eef0ff"; ctx.fillText(fmt(r.perDay,0)+" τ/day",148+Math.max(w,2),y+16); });
  state.sim={total,rows:rows.map(r=>({name:r.name,share:r.share,perDay:r.perDay}))};
}
$("simTotal").addEventListener("input",simulate);

/* ---------- Export ---------- */
$("exportBtn").onclick=()=>{
  const lines=["# SubnetForge report","Generated: "+new Date().toISOString(),
    "Contact: sshivaprajapat@gmail.com","","## Metagraph analysis",
    state.analysis?JSON.stringify(state.analysis,null,2):"Not run yet.",
    "","## Economics", state.calc?JSON.stringify(state.calc,null,2):"Not run yet.",
    "","## Emission simulation", state.sim?JSON.stringify(state.sim,null,2):"Not run yet.",
    "","Note: sample/assumption data is labelled in the app. Verify live chain state before spending TAO."];
  download("subnetforge-report.md", lines.join("\n"));
};

/* init */
buildSliders(); simulate(); calculate(); generate();
$("sampleBtn").click();
