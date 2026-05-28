import React, { useState, useRef, useEffect } from "react";
import "./styles/game.css";

// ─── LEVEL DEFINITIONS ────────────────────────────────────────────────────────
// cols: how many columns, rows: how many rows, targetGiven: AI gives target,
// hasPower: power button available, hasTrump: trump mechanic active
const LEVELS = [
  { id:1, name:"Tiny Grid",        cols:2, rows:3, targetGiven:true,  hasPower:false, hasTrump:false,
    desc:"AI sets your target. 2 columns, 3 rows. Learn the basics." },
  { id:2, name:"Small Grid",       cols:3, rows:4, targetGiven:true,  hasPower:false, hasTrump:false,
    desc:"AI sets your target. 3 columns, 4 rows. More choices." },
  { id:3, name:"Full Grid",        cols:4, rows:6, targetGiven:true,  hasPower:false, hasTrump:false,
    desc:"AI sets your target. Full 4×6 board. Master the flow." },
  { id:4, name:"Choose — Tiny",    cols:2, rows:3, targetGiven:false, hasPower:false, hasTrump:false,
    desc:"You set your own bid. Small grid. First real decision." },
  { id:5, name:"Choose — Medium",  cols:3, rows:4, targetGiven:false, hasPower:false, hasTrump:false,
    desc:"You set your own bid. Medium grid. Read the board." },
  { id:6, name:"Choose — Full",    cols:4, rows:6, targetGiven:false, hasPower:false, hasTrump:false,
    desc:"You set your own bid. Full board. Pure strategy." },
  { id:7, name:"Power Unlocked",   cols:4, rows:6, targetGiven:false, hasPower:true,  hasTrump:false,
    desc:"Power move available! Relocate one blue piece per game." },
  { id:8, name:"Trump Unlocked",   cols:4, rows:6, targetGiven:false, hasPower:false, hasTrump:true,
    desc:"Trump column active! Trump reds beat any blue cross-column." },
  { id:9, name:"Master Mode",      cols:4, rows:6, targetGiven:false, hasPower:true,  hasTrump:true,
    desc:"Full game — Power + Trump. Everything unlocked." },
];

const COLS_LABELS = ["A","B","C","D"];

// ─── BOARD GENERATION ─────────────────────────────────────────────────────────
function generateBoard(cols, rows) {
  const total = cols * rows;
  const half  = Math.floor(total / 2);
  const cells = Array(half).fill("blue").concat(Array(total - half).fill("red"));
  // Fisher-Yates shuffle
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return Array.from({ length: rows }, (_, r) => cells.slice(r * cols, (r + 1) * cols));
}

function calcPenalty(bid, wins) {
  const d = Math.abs(bid - wins);
  return (d * (d + 1)) / 2;
}

// ─── LEVEL SELECT SCREEN ──────────────────────────────────────────────────────
function LevelSelect({ onSelect, completedLevels }) {
  return (
    <div className="game-container">
      <div className="main-wrapper">
        <div className="panel" style={{ textAlign: "center" }}>
          <h1 className="title" style={{ fontSize: 28, marginBottom: 4 }}>COMPAIR AI</h1>
          <div style={{ color: "#475569", letterSpacing: 3, fontSize: 12, marginBottom: 24 }}>SELECT LEVEL</div>

          <div className="levels-grid">
            {LEVELS.map(lv => {
              const done = completedLevels.includes(lv.id);
              return (
                <button
                  key={lv.id}
                  className={`level-card ${done ? "level-done" : ""}`}
                  onClick={() => onSelect(lv.id)}
                >
                  <div className="level-number">{lv.id}</div>
                  <div className="level-name">{lv.name}</div>
                  <div className="level-desc">{lv.desc}</div>
                  <div className="level-badges">
                    {lv.hasPower && <span className="badge badge-power">⚡ POWER</span>}
                    {lv.hasTrump && <span className="badge badge-trump">🃏 TRUMP</span>}
                    {lv.targetGiven && <span className="badge badge-target">🎯 TARGET</span>}
                    {done && <span className="badge badge-done">✓ DONE</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── REVIEW OVERLAY COMPONENT ────────────────────────────────────────────────
function ReviewOverlay({ moveHistory, board, rows, cols, playerWins, aiWins, effectiveBid, aiBidVal, hasPower, onClose }) {
  const [step, setStep] = React.useState(moveHistory.length); // start at end
  const total = moveHistory.length;

  // Current move entry
  const entry = step > 0 ? moveHistory[step - 1] : null;

  return (
    <div className="review-overlay">
      <div className="review-panel">
        {/* Header */}
        <div className="review-header">
          <span className="review-title">📋 BOARD REVIEW</span>
          <button className="review-close" onClick={onClose}>✕ CLOSE</button>
        </div>

        {/* Move info */}
        <div className="review-step-info">
          {step === 0 ? (
            <span className="dim">START OF GAME</span>
          ) : entry?.winner === "power" ? (
            <span className="move-power-text">⚡ {entry.detail}</span>
          ) : (
            <span className={entry?.winner === "player" ? "blue-text" : "red-text"}>
              MOVE {step} / {total} —&nbsp;
              <strong>{entry?.winner === "player" ? "🔵 YOU" : "🔴 AI"} WON</strong>
            </span>
          )}
        </div>

        {/* Navigation controls — styled like screenshot */}
        <div className="review-nav">
          <button className="nav-btn" onClick={()=>setStep(0)} disabled={step===0} title="First">⏮</button>
          <button className="nav-btn" onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0} title="Back">◀◀</button>
          <span className="nav-count">{step} / {total}</span>
          <button className="nav-btn" onClick={()=>setStep(s=>Math.min(total,s+1))} disabled={step===total} title="Next">▶▶</button>
          <button className="nav-btn" onClick={()=>setStep(total)} disabled={step===total} title="Last">⏭</button>
        </div>

        {/* Move log list */}
        <div className="review-section-title" style={{marginTop:16}}>ALL MOVES</div>
        <div className="move-log">
          {moveHistory.length === 0 && <div className="move-entry dim">No moves recorded.</div>}
          {moveHistory.map((m, i) => (
            <div
              key={i}
              className={`move-entry ${m.winner==="player"?"move-player":m.winner==="ai"?"move-ai":"move-power"} ${i===step-1?"move-current":""}`}
              onClick={()=>setStep(i+1)}
              style={{cursor:"pointer"}}
            >
              {m.winner === "power" ? (
                <span>⚡ {m.detail}</span>
              ) : (
                <span>
                  Move {i+1} — <strong>{m.winner==="player"?"🔵 YOU":"🔴 AI"} won</strong>
                  &nbsp;({m.winner==="player"?"your":"AI"} wins: {m.winsAfter})
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="review-summary">
          <span className="blue-text">You: {playerWins} wins / bid {effectiveBid}</span>
          <span style={{color:"#475569",margin:"0 8px"}}>|</span>
          <span className="red-text">AI: {aiWins} wins / bid {aiBidVal}</span>
          {hasPower && (
            <span style={{color:"#a78bfa",marginLeft:12}}>
              {moveHistory.some(m=>m.winner==="power") ? "⚡ Power was used" : "⚡ Power not used"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── MAIN GAME COMPONENT ──────────────────────────────────────────────────────
function Game({ levelId, onBack, onRetry, onComplete }) {
  const lv = LEVELS.find(l => l.id === levelId);
  const { cols, rows, targetGiven, hasPower, hasTrump } = lv;

  // Board state
  const initBoard = () => generateBoard(cols, rows);
  const [board, setBoard]                 = useState(initBoard);
  const [phase, setPhase]                 = useState(hasTrump ? "trump" : "bid");
  const [trumpEnabled, setTrumpEnabled]   = useState(hasTrump ? null : false);
  const [trumpCol, setTrumpCol]           = useState(null);

  // ── BID CALCULATION ────────────────────────────────────────────────────────────
  //
  // AI BID — column greedy matching algorithm:
  //   For each column: sort AI reds descending, player blues descending.
  //   For each red R (highest first): find highest blue B < R not yet matched.
  //   If found → AI wins this pairing (+1). Sum across all columns = aiBid.
  //   Small ±1 variance keeps the bid unpredictable game to game.
  //
  // PLAYER TARGET (targetGiven levels only) — independently generated:
  //   NOT tied to AI's bid (that caused always-same-value bug).
  //   Instead: random value from [1..totalRounds] weighted toward middle.
  //   This gives genuinely varied targets every game regardless of board layout.
  //
  // Both computed in ONE call so they are always available together.
  const computeBids = (b) => {
    const totalRounds = Math.floor((rows * cols) / 2);

    // ── AI bid: greedy column matching ────────────────────────────────────────
    let aiWins = 0;
    for (let c = 0; c < cols; c++) {
      const reds = [], blues = [];
      for (let r = 0; r < rows; r++) {
        if (b[r][c] === "red")  reds.push(r);
        if (b[r][c] === "blue") blues.push(r);
      }
      if (!blues.length && reds.length) { aiWins += reds.length; continue; }
      if (!reds.length) continue;
      const sortedReds = [...reds].sort((a, x) => x - a);
      const availBlues = [...blues].sort((a, x) => x - a);
      for (const red of sortedReds) {
        const idx = availBlues.findIndex(bl => bl < red);
        if (idx !== -1) { aiWins++; availBlues.splice(idx, 1); }
      }
    }
    aiWins = Math.max(0, Math.min(totalRounds, aiWins));
    const roll = Math.random();
    const v    = roll < 0.2 ? -1 : roll < 0.8 ? 0 : 1;
    const aiBid = Math.max(1, Math.min(totalRounds - 1, aiWins + v));

    // ── Player target: weighted random, independent of AI bid ────────────────
    // Weight toward middle values so targets are neither trivially easy nor impossible.
    // e.g. on a 12-round board: weights peak at 5,6,7 and taper at 1,2,11,12.
    const weights = Array.from({ length: totalRounds }, (_, i) => {
      const x = i + 1; // 1..totalRounds
      return x * (totalRounds + 1 - x); // parabola: low at edges, high at centre
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let pick = Math.random() * totalWeight, playerTarget = 1;
    for (let i = 0; i < weights.length; i++) {
      pick -= weights[i];
      if (pick <= 0) { playerTarget = i + 1; break; }
    }
    // Ensure player target ≠ AI bid (no structural tie)
    if (playerTarget === aiBid) playerTarget = playerTarget < totalRounds ? playerTarget + 1 : playerTarget - 1;
    playerTarget = Math.max(1, Math.min(totalRounds, playerTarget));

    return { aiBid, playerTarget };
  };

  const [bidData]    = useState(() => computeBids(board));
  const aiBidVal     = bidData.aiBid;
  const givenTarget  = targetGiven ? bidData.playerTarget : null;
  const [playerBid, setPlayerBid]         = useState(0);
  const [aiBidDisplay, setAiBidDisplay]   = useState(null);
  const [playerWins, setPlayerWins]       = useState(0);
  const [aiWins, setAiWins]               = useState(0);
  const aiWinsRef                         = useRef(0);
  const [turn, setTurn]                   = useState("player");
  const [playerSel, setPlayerSel]         = useState(null);
  const [aiSel, setAiSel]                 = useState(null);
  const [lockedCol, setLockedCol]         = useState(null);
  const [sacrificeMode, setSacrificeMode] = useState(false);
  const [powerUsed, setPowerUsed]         = useState(false);
  const [powerPhase, setPowerPhase]       = useState("idle");
  const [powerPiece, setPowerPiece]       = useState(null);
  const [moveHistory, setMoveHistory]     = useState([]); // log of every round
  const [reviewing, setReviewing]         = useState(false); // show review overlay
  const [message, setMessage]             = useState(
    targetGiven
      ? `YOUR TARGET IS ${givenTarget} — PLACE YOUR BID TO START`
      : hasTrump ? "CHOOSE TRUMP OR NO TRUMP" : "PLACE YOUR BID"
  );

  const busy     = useRef(false);
  const boardRef = useRef(board);
  useEffect(() => { boardRef.current = board; }, [board]);

  // Effective bid for player (given target overrides choice)
  const effectiveBid = targetGiven ? givenTarget : playerBid;

  // ── helpers ────────────────────────────────────────────────────────────────
  function countRemaining(b) {
    return Math.min(
      b.flat().filter(x => x === "blue").length,
      b.flat().filter(x => x === "red").length
    );
  }
  function isOver(b) {
    return !b.some(r => r.includes("blue")) || !b.some(r => r.includes("red"));
  }
  function simRemove(b, r1, c1, r2, c2) {
    const nb = b.map(row => [...row]);
    nb[r1][c1] = "empty"; nb[r2][c2] = "empty";
    return nb;
  }

  function logMove(entry) {
    setMoveHistory(h => [...h, entry]);
  }

  function afterBoard(nb, winnerIsPlayer, curAiW) {
    setPlayerSel(null); setAiSel(null); setLockedCol(null); setSacrificeMode(false);
    if (isOver(nb)) { setTimeout(() => endGame(), 400); return; }
    if (winnerIsPlayer) {
      setPlayerWins(p => {
        logMove({ round: p + curAiW + 1, winner: "player", winsAfter: p + 1 });
        return p + 1;
      });
      setTurn("player");
      setMessage("YOU WIN THIS ROUND — SELECT YOUR NEXT BLUE CELL");
    } else {
      const nw = curAiW + 1;
      aiWinsRef.current = nw;
      setAiWins(nw);
      logMove({ round: playerWins + nw, winner: "ai", winsAfter: nw });
      setTurn("ai");
      setMessage("AI WINS — AI ATTACKS NEXT");
      setTimeout(() => aiAttack(nb, nw), 900);
    }
  }

  // ── TRUMP / BID ────────────────────────────────────────────────────────────
  function chooseTrump(enabled) {
    if (phase !== "trump") return;
    setTrumpEnabled(enabled);
    setTrumpCol(enabled ? Math.floor(Math.random() * cols) : null);
    setPhase("bid");
    setMessage("PLACE YOUR BID, THEN PRESS START");
  }

  function confirmBid() {
    if (phase !== "bid") return;
    setPhase("game");
    busy.current = false;
    setMessage("YOUR TURN — SELECT A BLUE CELL");
  }

  // ── CELL STATE ─────────────────────────────────────────────────────────────
  function getCellState(r, c) {
    const cell = board[r][c];
    if (powerPhase === "selectPiece") return cell === "blue" ? "power-pick" : "power-dim";
    if (powerPhase === "selectDest") {
      if (powerPiece?.r === r && powerPiece?.c === c) return "power-selected";
      if (cell === "empty") return "power-dest";
      if (cell === "blue")  return "power-pick";
      return "power-dim";
    }
    if (phase !== "game" || cell !== "blue") return "";
    if (sacrificeMode) return "sacrifice";
    if (turn === "ai") return (lockedCol !== null && c === lockedCol) ? "valid" : "";
    return "valid";
  }
  function isClickable(r, c) {
    return ["valid","sacrifice","power-pick","power-dest","power-selected"].includes(getCellState(r,c));
  }

  // ── EVALUATION ─────────────────────────────────────────────────────────────
  function evalBoard(b, aiW, plW) {
    const remaining  = countRemaining(b);
    const winsNeeded = aiBidVal - aiW;
    let aiAdvantage  = 0;
    for (let c = 0; c < cols; c++) {
      const reds = [], blues = [];
      for (let r = 0; r < rows; r++) {
        if (b[r][c] === "red")  reds.push(r);
        if (b[r][c] === "blue") blues.push(r);
      }
      if (!blues.length && reds.length) { aiAdvantage += reds.length; continue; }
      if (!reds.length) continue;
      const maxBlue = Math.max(...blues);
      for (const rr of reds) if (rr > maxBlue) aiAdvantage++;
    }
    if (hasTrump && trumpCol !== null) {
      const tr = [];
      for (let r = 0; r < rows; r++) if (b[r][trumpCol] === "red") tr.push(r);
      aiAdvantage += tr.length * 0.5;
    }
    const estAiW = aiW + Math.min(remaining, Math.round(aiAdvantage));
    const estPlW = plW + (remaining - Math.min(remaining, Math.round(aiAdvantage)));
    const aiPen  = calcPenalty(aiBidVal, estAiW);
    const plPen  = calcPenalty(effectiveBid, estPlW);
    let score    = plPen * 8 - aiPen * 15;
    for (let c = 0; c < cols; c++) {
      const reds = [], blues = [];
      for (let r = 0; r < rows; r++) {
        if (b[r][c] === "red")  reds.push(r);
        if (b[r][c] === "blue") blues.push(r);
      }
      const maxBlue = blues.length ? Math.max(...blues) : -1;
      const minBlue = blues.length ? Math.min(...blues) : 99;
      for (const rr of reds) {
        if (rr > maxBlue)  score += 4;
        else if (rr > minBlue) score += 2;
        else score -= 1;
      }
    }
    if (winsNeeded < 0)         score -= (-winsNeeded) * 20;
    if (winsNeeded > remaining) score -= (winsNeeded - remaining) * 20;
    return score;
  }

  const mmCache = {};

  function minimax(b, aiW, plW, depth, aiTurn) {
    if (depth === 0 || isOver(b)) return evalBoard(b, aiW, plW);
    const key = b.map(r=>r.join('')).join('|')+'|'+aiW+'|'+plW+'|'+aiTurn;
    if (mmCache[key] !== undefined) return mmCache[key];
    let result;

    if (aiTurn) {
      let best = -Infinity;
      for (let rr = 0; rr < rows; rr++) for (let rc = 0; rc < cols; rc++) {
        if (b[rr][rc] !== "red") continue;
        const blues = [];
        for (let r = 0; r < rows; r++) if (b[r][rc] === "blue") blues.push(r);
        if (!blues.length) {
          const allB = [];
          for (let r2=0;r2<rows;r2++) for (let c2=0;c2<cols;c2++) if (b[r2][c2]==="blue") allB.push({r:r2,c:c2});
          if (!allB.length) { best = Math.max(best, evalBoard(b,aiW,plW)); continue; }
          const sac = allB.sort((a,x)=>a.r-x.r)[0];
          best = Math.max(best, minimax(simRemove(b,rr,rc,sac.r,sac.c), aiW+1, plW, depth-1, false));
        } else {
          const winB = blues.filter(br=>br>rr);
          const pPick = winB.length>0 ? Math.max(...winB) : Math.min(...blues);
          const pWins = pPick > rr;
          best = Math.max(best, minimax(simRemove(b,rr,rc,pPick,rc), pWins?aiW:aiW+1, pWins?plW+1:plW, depth-1, pWins));
        }
      }
      result = best === -Infinity ? evalBoard(b,aiW,plW) : best;
    } else {
      let worst = Infinity;
      for (let br=0;br<rows;br++) for (let bc=0;bc<cols;bc++) {
        if (b[br][bc] !== "blue") continue;
        const reds = [];
        for (let r=0;r<rows;r++) if (b[r][bc]==="red") reds.push(r);
        if (!reds.length) {
          const anyR = [];
          for (let r2=0;r2<rows;r2++) for (let c2=0;c2<cols;c2++) if (b[r2][c2]==="red") anyR.push({r:r2,c:c2});
          if (!anyR.length) { worst = Math.min(worst, evalBoard(b,aiW,plW)); continue; }
          const sac = anyR.sort((a,x)=>a.r-x.r)[0];
          worst = Math.min(worst, minimax(simRemove(b,br,bc,sac.r,sac.c), aiW, plW+1, depth-1, false));
        } else {
          const wn   = aiBidVal - aiW;
          const rl   = countRemaining(b) - 1;
          const winR = reds.filter(r=>r>br), loseR = reds.filter(r=>r<=br);
          let aiPick, aiWon;
          if (wn<=0) {
            aiPick = loseR.length>0?Math.max(...loseR):Math.min(...reds); aiWon=aiPick>br;
          } else if (wn>rl) {
            aiPick = winR.length>0?Math.min(...winR):Math.min(...reds); aiWon=aiPick>br;
          } else {
            const pw=winR.length>0?Math.min(...winR):null, pl=loseR.length>0?Math.max(...loseR):null;
            if (pw!==null && pl!==null) {
              const svW=minimax(simRemove(b,br,bc,pw,bc),aiW+1,plW,depth-1,true);
              const svL=minimax(simRemove(b,br,bc,pl,bc),aiW,plW+1,depth-1,false);
              if(svW>=svL){aiPick=pw;aiWon=true;}else{aiPick=pl;aiWon=false;}
            } else if (pw!==null){aiPick=pw;aiWon=true;} else {aiPick=pl??Math.min(...reds);aiWon=aiPick>br;}
          }
          worst = Math.min(worst, minimax(simRemove(b,br,bc,aiPick,bc), aiWon?aiW+1:aiW, aiWon?plW:plW+1, depth-1, aiWon));
        }
      }
      result = worst === Infinity ? evalBoard(b,aiW,plW) : worst;
    }
    mmCache[key]=result; return result;
  }

  // ── SMART AI RESPOND ────────────────────────────────────────────────────────
  function smartAiRespond(playerRow, playerCol, b, curAiW) {
    Object.keys(mmCache).forEach(k=>delete mmCache[k]);
    const winsNeeded = aiBidVal - curAiW;
    const roundsLeft = countRemaining(b) - 1;
    const mustWin    = winsNeeded > roundsLeft;
    const mustLose   = winsNeeded <= 0;
    const curPlW     = playerWins;

    const sameColReds=[];
    for(let r=0;r<rows;r++) if(b[r][playerCol]==="red") sameColReds.push(r);
    const trumpReds=[];
    if(hasTrump&&trumpCol!==null&&trumpCol!==playerCol)
      for(let r=0;r<rows;r++) if(b[r][trumpCol]==="red") trumpReds.push(r);

    const winReds  = sameColReds.filter(r=>r>playerRow);
    const loseReds = sameColReds.filter(r=>r<=playerRow);

    const candidates=[];
    for(const rr of sameColReds){
      const aiWon=rr>playerRow;
      const nb=simRemove(b,playerRow,playerCol,rr,playerCol);
      candidates.push({row:rr,col:playerCol,score:minimax(nb,aiWon?curAiW+1:curAiW,aiWon?curPlW:curPlW+1,aiWon,2)});
    }
    for(const tr of trumpReds){
      const nb=simRemove(b,playerRow,playerCol,tr,trumpCol);
      candidates.push({row:tr,col:trumpCol,score:minimax(nb,curAiW+1,curPlW,true,2)});
    }
    if(!candidates.length) return null;

    if(mustLose){
      const losers=candidates.filter(c=>c.col===playerCol&&!(c.row>playerRow));
      if(losers.length>0) return losers.sort((a,b)=>b.score-a.score)[0];
      return candidates.filter(c=>c.col===playerCol).sort((a,b)=>b.score-a.score)[0]||candidates[0];
    }
    if(mustWin){
      const winners=candidates.filter(c=>c.col===trumpCol||(c.row>playerRow));
      if(winners.length>0) return winners.sort((a,b)=>b.score-a.score)[0];
    }
    return candidates.sort((a,b)=>b.score-a.score)[0];
  }

  // ── AI POWER USE ────────────────────────────────────────────────────────────
  function aiUsePower(b, curAiW) {
    if (!hasPower || powerUsed) return null;
    const remaining  = countRemaining(b);
    const winsNeeded = aiBidVal - curAiW;
    let bestMove=null, bestGain=0;
    for(let c=0;c<cols;c++){
      const reds=[],blues=[];
      for(let r=0;r<rows;r++){
        if(b[r][c]==="red") reds.push(r);
        if(b[r][c]==="blue") blues.push(r);
      }
      if(!reds.length||!blues.length) continue;
      const maxRed=Math.max(...reds);
      for(const br of blues){
        if(br<maxRed) continue;
        for(let dc=0;dc<cols;dc++){
          if(dc===c) continue;
          for(let dr=0;dr<rows;dr++){
            if(b[dr][dc]!=="empty") continue;
            const nbT=b.map(row=>[...row]);
            nbT[br][c]="empty"; nbT[dr][dc]="blue";
            const gain=evalBoard(nbT,curAiW,playerWins)-evalBoard(b,curAiW,playerWins);
            if(gain>bestGain){bestGain=gain;bestMove={fromR:br,fromC:c,toR:dr,toC:dc};}
          }
        }
      }
    }
    if(!bestMove||bestGain<=5||winsNeeded<=0||winsNeeded<remaining-1) return null;
    const nb=b.map(row=>[...row]);
    nb[bestMove.toR][bestMove.toC]="blue"; nb[bestMove.fromR][bestMove.fromC]="empty";
    setPowerUsed(true); setBoard(nb); boardRef.current=nb;
    const pmsg = `⚡ AI USES POWER — MOVED BLUE ${COLS_LABELS[bestMove.fromC]}${bestMove.fromR+1} → ${COLS_LABELS[bestMove.toC]}${bestMove.toR+1}`;
    setMessage(pmsg);
    logMove({ round: playerWins + aiWinsRef.current + 0.5, winner: "power", detail: `AI used ⚡ POWER: moved blue from ${COLS_LABELS[bestMove.fromC]}${bestMove.fromR+1} to ${COLS_LABELS[bestMove.toC]}${bestMove.toR+1}` });
    return nb;
  }

  // ── AI ATTACK ───────────────────────────────────────────────────────────────
  function aiAttack(b, curAiW) {
    if(isOver(b)){endGame();return;}
    Object.keys(mmCache).forEach(k=>delete mmCache[k]);
    const boardAfterPower = hasPower ? aiUsePower(b, curAiW) : null;
    const activeBoard = boardAfterPower || b;

    let redMoves=[];
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) if(activeBoard[r][c]==="red") redMoves.push({r,c});
    if(!redMoves.length){endGame();return;}

    setTimeout(()=>{
      let best=null,bestScore=-Infinity;
      for(const{r:rr,c:rc}of redMoves){
        const blues=[];
        for(let r=0;r<rows;r++) if(activeBoard[r][rc]==="blue") blues.push(r);
        if(!blues.length){
          const allB=[];
          for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) if(activeBoard[r][c]==="blue") allB.push({r,c});
          if(!allB.length) continue;
          const sac=allB.sort((a,x)=>a.r-x.r)[0];
          const s=minimax(simRemove(activeBoard,rr,rc,sac.r,sac.c),curAiW+1,playerWins,true,2);
          if(s>bestScore){bestScore=s;best={r:rr,c:rc};}
        } else {
          const winB=blues.filter(br=>br>rr);
          const plPick=winB.length>0?Math.max(...winB):Math.min(...blues);
          const plWon=plPick>rr;
          const s=minimax(simRemove(activeBoard,rr,rc,plPick,rc),plWon?curAiW:curAiW+1,plWon?playerWins+1:playerWins,!plWon,2);
          if(s>bestScore){bestScore=s;best={r:rr,c:rc};}
        }
      }
      if(!best) best=redMoves[0];
      const bluesInCol=activeBoard.filter(row=>row[best.c]==="blue").length;
      setAiSel(best); setLockedCol(best.c); busy.current=false;
      if(bluesInCol===0){
        setSacrificeMode(true);
        setMessage(`AI ATTACKS ${COLS_LABELS[best.c]}${best.r+1} — NO BLUE IN COL ${COLS_LABELS[best.c]}! PICK ANY BLUE`);
      } else {
        setMessage(`AI ATTACKS ${COLS_LABELS[best.c]}${best.r+1} — RESPOND IN COLUMN ${COLS_LABELS[best.c]}`);
      }
    }, 50);
  }

  // ── POWER ───────────────────────────────────────────────────────────────────
  function activatePower(){if(!powerUsed&&phase==="game"&&!busy.current){setPowerPhase("selectPiece");setMessage("⚡ SELECT A BLUE PIECE TO MOVE");}}
  function cancelPower(){setPowerPhase("idle");setPowerPiece(null);setMessage(turn==="player"?"YOUR TURN — SELECT A BLUE CELL":"RESPOND TO AI ATTACK");}

  // ── CLICK HANDLER ────────────────────────────────────────────────────────────
  function handleClick(r,c){
    if(!isClickable(r,c)) return;
    if(powerPhase==="selectPiece"){
      if(board[r][c]==="blue"){setPowerPiece({r,c});setPowerPhase("selectDest");setMessage(`⚡ MOVE ${COLS_LABELS[c]}${r+1} — SELECT EMPTY SQUARE`);}
      return;
    }
    if(powerPhase==="selectDest"){
      if(board[r][c]==="blue"){setPowerPiece({r,c});return;}
      if(board[r][c]==="empty"&&powerPiece){
        const nb=boardRef.current.map(row=>[...row]);
        nb[r][c]="blue"; nb[powerPiece.r][powerPiece.c]="empty";
        setBoard(nb); boardRef.current=nb;
        setPowerUsed(true); setPowerPhase("idle");
        const savedPiece = powerPiece;
        setPowerPiece(null);
        busy.current=false;
        logMove({ round: playerWins + aiWinsRef.current + 0.5, winner: "power", detail: `YOU used ⚡ POWER: moved blue from ${COLS_LABELS[savedPiece.c]}${savedPiece.r+1} to ${COLS_LABELS[c]}${r+1}` });
        setMessage("⚡ PIECE MOVED — NOW SELECT IT OR ANY BLUE CELL");
      }
      return;
    }
    if(busy.current) return;
    busy.current=true;

    // SACRIFICE
    if(sacrificeMode){
      setPlayerSel({r,c});
      setMessage(`YOU SACRIFICE ${COLS_LABELS[c]}${r+1} — AI WINS`);
      setTimeout(()=>{
        const b=boardRef.current,nb=b.map(row=>[...row]);
        nb[aiSel.r][aiSel.c]="empty"; nb[r][c]="empty";
        setBoard(nb); boardRef.current=nb; busy.current=false;
        afterBoard(nb,false,aiWinsRef.current);
      },800); return;
    }

    // PLAYER ATTACKS
    if(turn==="player"){
      setPlayerSel({r,c});
      setMessage(`YOU PLAYED ${COLS_LABELS[c]}${r+1} — AI RESPONDING…`);
      setTimeout(()=>{
        const b=boardRef.current;
        const sameReds=[];
        for(let row=0;row<rows;row++) if(b[row][c]==="red") sameReds.push(row);

        if(sameReds.length===0){
          // No red in col — AI picks from anywhere, player wins
          let anyRed=null;
          outer: for(let row2=0;row2<rows;row2++) for(let col2=0;col2<cols;col2++)
            if(b[row2][col2]==="red"){anyRed={r:row2,c:col2};break outer;}
          // prefer lowest
          for(let row2=0;row2<rows;row2++) for(let col2=0;col2<cols;col2++)
            if(b[row2][col2]==="red"&&row2<(anyRed?.r??99)) anyRed={r:row2,c:col2};
          if(!anyRed){
            const nb=b.map(row=>[...row]); nb[r][c]="empty";
            setBoard(nb); boardRef.current=nb; busy.current=false;
            afterBoard(nb,true,aiWinsRef.current); return;
          }
          setAiSel(anyRed);
          setMessage(`NO RED IN COL ${COLS_LABELS[c]} — AI USES ${COLS_LABELS[anyRed.c]}${anyRed.r+1}, YOU WIN!`);
          setTimeout(()=>{
            const b2=boardRef.current,nb=b2.map(row=>[...row]);
            nb[r][c]="empty"; nb[anyRed.r][anyRed.c]="empty";
            setBoard(nb); boardRef.current=nb; busy.current=false;
            afterBoard(nb,true,aiWinsRef.current);
          },900); return;
        }

        setTimeout(()=>{
          const resp=smartAiRespond(r,c,boardRef.current,aiWinsRef.current);
          if(!resp){
            const aiRow=sameReds.sort((a,b2)=>a-b2)[0];
            setAiSel({r:aiRow,c});
            setMessage(`AI RESPONDS ${COLS_LABELS[c]}${aiRow+1}`);
            setTimeout(()=>{
              const b2=boardRef.current,nb=b2.map(row=>[...row]);
              nb[r][c]="empty"; nb[aiRow][c]="empty";
              setBoard(nb); boardRef.current=nb; busy.current=false;
              afterBoard(nb,r>aiRow,aiWinsRef.current);
            },700); return;
          }
          if(resp.col!==c){
            setAiSel({r:resp.row,c:resp.col});
            setMessage(`AI PLAYS TRUMP ${COLS_LABELS[resp.col]}${resp.row+1} — AI WINS!`);
            setTimeout(()=>{
              const b2=boardRef.current,nb=b2.map(row=>[...row]);
              nb[r][c]="empty"; nb[resp.row][resp.col]="empty";
              setBoard(nb); boardRef.current=nb; busy.current=false;
              afterBoard(nb,false,aiWinsRef.current);
            },700); return;
          }
          setAiSel({r:resp.row,c});
          setMessage(`AI RESPONDS ${COLS_LABELS[c]}${resp.row+1}`);
          setTimeout(()=>{
            const b2=boardRef.current,nb=b2.map(row=>[...row]);
            nb[r][c]="empty"; nb[resp.row][c]="empty";
            setBoard(nb); boardRef.current=nb; busy.current=false;
            afterBoard(nb,r>resp.row,aiWinsRef.current);
          },700);
        },50);
      },700);

    // PLAYER RESPONDS
    } else {
      setPlayerSel({r,c});
      setMessage(`YOU RESPOND ${COLS_LABELS[c]}${r+1}`);
      setTimeout(()=>{
        const b=boardRef.current,nb=b.map(row=>[...row]);
        nb[aiSel.r][aiSel.c]="empty"; nb[r][c]="empty";
        setBoard(nb); boardRef.current=nb; busy.current=false;
        afterBoard(nb,r>aiSel.r,aiWinsRef.current);
      },900);
    }
  }

  function endGame(){
    setPhase("end"); setAiBidDisplay(aiBidVal);
    busy.current=false; setSacrificeMode(false); setPowerPhase("idle");
  }

  function restartLevel(){
    const nb=generateBoard(cols,rows); setBoard(nb); boardRef.current=nb;
    setPhase(targetGiven?"bid":hasTrump?"trump":"bid");
    setTrumpEnabled(hasTrump?null:false); setTrumpCol(null);
    setPlayerBid(0); setAiBidDisplay(null);
    setPlayerWins(0); setAiWins(0); aiWinsRef.current=0;
    setTurn("player"); setPlayerSel(null); setAiSel(null);
    setLockedCol(null); setSacrificeMode(false);
    setPowerUsed(false); setPowerPhase("idle"); setPowerPiece(null);
    setMoveHistory([]); setReviewing(false);
    busy.current=false;
    setMessage(targetGiven?`YOUR TARGET IS ${givenTarget} — PLACE YOUR BID TO START`:hasTrump?"CHOOSE TRUMP OR NO TRUMP":"PLACE YOUR BID");
  }

  // ── RESULTS ─────────────────────────────────────────────────────────────────
  if(phase==="end"){
    const pp=calcPenalty(effectiveBid,playerWins), ap=calcPenalty(aiBidVal,aiWins);
    const winner=pp<ap?"player":ap<pp?"ai":"tie";
    const pDiff=Math.abs(effectiveBid-playerWins), aDiff=Math.abs(aiBidVal-aiWins);
    const playerWon = winner === "player";
    return (
      <>
      <div className="game-container"><div className="main-wrapper">
        <div className="panel results-panel">
          <div className="level-tag">LEVEL {levelId} — {lv.name}</div>
          <h1 className="title">GAME RESULTS</h1>
          <div className="results-grid">
            <div className={`results-col ${winner==="player"?"winner-col":""}`}>
              <div className="results-name blue-text">PLAYER</div>
              {winner==="player"&&<div className="winner-badge">🏆 WINNER</div>}
              <div className="results-row"><span className="res-label">BID</span><span className="res-val blue-text">{effectiveBid}</span></div>
              <div className="results-row"><span className="res-label">ROUNDS WON</span><span className="res-val blue-text">{playerWins}</span></div>
              <div className="results-row"><span className="res-label">DIFFERENCE</span><span className="res-val">{pDiff}</span></div>
              <div className="results-row penalty-row"><span className="res-label">PENALTY</span><span className={`res-val ${pp>ap?"bad-score":"good-score"}`}>{pp}</span></div>
              <div className="penalty-formula">|{effectiveBid}−{playerWins}|={pDiff} → {Array.from({length:pDiff},(_,i)=>i+1).join("+")||"0"} = {pp}</div>
            </div>
            <div className="results-vs">{winner==="tie"?"🤝":"VS"}</div>
            <div className={`results-col ${winner==="ai"?"winner-col":""}`}>
              <div className="results-name red-text">AI BOT</div>
              {winner==="ai"&&<div className="winner-badge">🏆 WINNER</div>}
              <div className="results-row"><span className="res-label">BID</span><span className="res-val red-text">{aiBidVal}</span></div>
              <div className="results-row"><span className="res-label">ROUNDS WON</span><span className="res-val red-text">{aiWins}</span></div>
              <div className="results-row"><span className="res-label">DIFFERENCE</span><span className="res-val">{aDiff}</span></div>
              <div className="results-row penalty-row"><span className="res-label">PENALTY</span><span className={`res-val ${ap>pp?"bad-score":"good-score"}`}>{ap}</span></div>
              <div className="penalty-formula">|{aiBidVal}−{aiWins}|={aDiff} → {Array.from({length:aDiff},(_,i)=>i+1).join("+")||"0"} = {ap}</div>
            </div>
          </div>
          <div className="results-verdict">
            {winner==="player"&&"🎉 YOU WIN — LOWER PENALTY!"}
            {winner==="ai"&&"🤖 AI WINS — LOWER PENALTY!"}
            {winner==="tie"&&"🤝 IT'S A TIE!"}
          </div>
          <div className="button-row" style={{marginTop:24,gap:12,flexWrap:"wrap"}}>
            <button className="reset-button" onClick={onRetry}>↺ RETRY</button>
            <button className="review-button" onClick={()=>setReviewing(true)}>🔍 REVIEW BOARD</button>
            {levelId < 9 &&
              <button className="start-button" onClick={()=>onComplete(levelId)}>NEXT LEVEL ▶</button>}
            {levelId === 9 &&
              <button className="start-button" onClick={()=>onComplete(levelId)}>🏆 AGAIN!</button>}
            <button className="normal-button" onClick={onBack}>☰ LEVELS</button>
          </div>
        </div>
      </div></div>

      {/* ── REVIEW OVERLAY ── */}
      {reviewing && (() => {
        // reviewStep: which move we are viewing (0 = before game, moveHistory.length = end)
        // We use a local state trick via a sub-component rendered inline
        return <ReviewOverlay
          moveHistory={moveHistory}
          board={board}
          rows={rows} cols={cols}
          playerWins={playerWins} aiWins={aiWins}
          effectiveBid={effectiveBid} aiBidVal={aiBidVal}
          hasPower={hasPower}
          onClose={()=>setReviewing(false)}
        />;
      })()}
      </>
    );
  }

  // ── GAME UI ──────────────────────────────────────────────────────────────────
  const colLabels = COLS_LABELS.slice(0, cols);

  return (
    <div className="game-container"><div className="main-wrapper">

      {/* Header */}
      <div className="panel">
        <div className="level-tag">LEVEL {levelId} — {lv.name}</div>
        <h1 className="title" style={{marginBottom:16}}>COMPAIR AI</h1>

        {/* Trump step — only if hasTrump */}
        {hasTrump && (
          <div className="setup-section">
            <div className="setup-label">STEP 1 — TRUMP</div>
            <div className="button-row">
              <button disabled={phase!=="trump"} onClick={()=>chooseTrump(false)}
                className={trumpEnabled===false?"active-button":"normal-button"}>NO TRUMP</button>
              <button disabled={phase!=="trump"} onClick={()=>chooseTrump(true)}
                className={trumpEnabled===true?"active-button":"normal-button"}>🃏 TRUMP</button>
            </div>
          </div>
        )}

        {/* Bid step */}
        <div className="setup-section">
          <div className="setup-label">{hasTrump ? "STEP 2 — BID" : "BID"}</div>
          {targetGiven ? (
            <div className="target-display">
              🎯 YOUR TARGET: <span className="target-number">{givenTarget}</span>
              <button
                disabled={phase !== "bid"}
                onClick={confirmBid}
                className={phase === "bid" ? "start-button" : "normal-button"}
                style={{marginLeft:16}}>▶ START</button>
            </div>
          ) : (
            <div className="button-row">
              <select
                disabled={phase !== "bid"}
                value={playerBid}
                onChange={e => setPlayerBid(Number(e.target.value))}
                className="bid-select">
                {Array.from({length: Math.floor(rows * cols / 2) + 1}, (_, n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <button
                disabled={phase !== "bid"}
                onClick={confirmBid}
                className={phase === "bid" ? "start-button" : "normal-button"}>▶ START</button>
            </div>
          )}
        </div>
      </div>

      {/* Score */}
      <div className="panel score-panel">
        <div className="score-side">
          <div className="blue-text score-label">PLAYER (BLUE)</div>
          <div className="score blue-text">{playerWins}<span className="score-bid">/ {effectiveBid}</span></div>
          {playerWins>effectiveBid&&<div style={{fontSize:11,color:"#60a5fa",letterSpacing:2}}>OVERSHOT!</div>}
        </div>
        <div className="center-col">
          {hasPower && (
            powerPhase!=="idle"
              ? <button className="cancel-power-button" onClick={cancelPower}>✕ CANCEL</button>
              : <button disabled={powerUsed||phase!=="game"}
                  className={!powerUsed&&phase==="game"?"power-button":"disabled-button"}
                  onClick={activatePower}>⚡ POWER</button>
          )}
          <div className="vs-text">VS</div>
          {hasPower && powerUsed && (
            <div className="power-used-badge">⚡ USED</div>
          )}
        </div>
        <div className="score-side right">
          <div className="red-text score-label">AI BOT (RED)</div>
          <div className="score red-text">{aiWins}
            <span className="score-bid">/ {(aiWins>aiBidVal||playerWins>effectiveBid)?aiBidVal:"?"}</span></div>
          {aiWins>aiBidVal&&<div style={{fontSize:11,color:"#f87171",letterSpacing:2}}>OVERSHOT!</div>}
        </div>
      </div>

      {/* Message */}
      <div className={`message ${powerPhase!=="idle"?"message-power":""}`}>{message}</div>

      {/* Trump display */}
      {hasTrump && (
        <div className="trump-text">
          {phase==="trump"?<span className="dim">— select trump above —</span>
            :trumpEnabled?<>TRUMP COLUMN: <span className="trump-badge">{COLS_LABELS[trumpCol]}</span></>
            :<span className="no-trump">NO TRUMP</span>}
        </div>
      )}

      {/* Board */}
      <div className="board" style={{gridTemplateColumns:`36px repeat(${cols},1fr)`}}>
        {Array.from({length:rows},(_, i)=>{
          const r=(rows-1)-i;
          return (
            <React.Fragment key={r}>
              <div className="row-number">{r+1}</div>
              {board[r].map((cell,c)=>{
                const s=getCellState(r,c);
                const isPS=playerSel?.r===r&&playerSel?.c===c;
                const isAS=aiSel?.r===r&&aiSel?.c===c;
                const isPP=powerPiece?.r===r&&powerPiece?.c===c;
                const isTrumpC=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol;
                const cls=["cell",cell,s,isPS?"sel-player":"",isAS?"sel-ai":"",isPP?"power-selected":"",isTrumpC?"trump-cell":""].filter(Boolean).join(" ");
                return (
                  <div key={`${r}-${c}`} className={isTrumpC?"col-slot trump-col-slot":"col-slot"}>
                    <button className={cls} onClick={()=>handleClick(r,c)}/>
                  </div>
                );
              })}
            </React.Fragment>
          );
        })}
        <div/>
        {colLabels.map((col,i)=>{
          const isTL=hasTrump&&trumpEnabled&&trumpCol!==null&&i===trumpCol;
          return(
            <div key={col} className={isTL?"col-slot trump-col-slot":"col-slot"}>
              <span className={isTL?"col-letter trump-label":"col-letter"}>{col}</span>
            </div>
          );
        })}
      </div>

      <div className="reset-row">
        <button className="reset-button" style={{marginRight:10}} onClick={onRetry}>↺ RETRY</button>
        <button className="normal-button" onClick={onBack}>☰ LEVELS</button>
      </div>
    </div></div>
  );
}

// ─── ROOT APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen]             = useState("levels");
  const [currentLevel, setCurrentLevel] = useState(1);
  const [completed, setCompleted]       = useState([]);
  const [restartKey, setRestartKey]     = useState(0); // increment to force full remount

  function selectLevel(id) { setCurrentLevel(id); setRestartKey(k => k+1); setScreen("game"); }
  function goBack()        { setScreen("levels"); }
  function retryLevel()    { setRestartKey(k => k+1); }  // new board + new bids
  function completeLevel(id) {
    setCompleted(prev => prev.includes(id) ? prev : [...prev, id]);
    if (id < 9) { setCurrentLevel(id+1); setRestartKey(k => k+1); setScreen("game"); }
    else setScreen("levels");
  }

  if (screen === "levels")
    return <LevelSelect onSelect={selectLevel} completedLevels={completed}/>;
  return <Game
    key={`${currentLevel}-${restartKey}`}
    levelId={currentLevel}
    onBack={goBack}
    onRetry={retryLevel}
    onComplete={completeLevel}
  />;
}