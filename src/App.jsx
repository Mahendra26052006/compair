import React,{useState,useRef,useEffect,useCallback}from"react";
import"./styles/game.css";

const COLS_LABELS=["A","B","C","D","E","F","G","H"];
const MOVE_TIME=15;
const BID_TIME=30;

const DIFFICULTY={
  easy:  {depth:1,variance:2,label:"Easy",  color:"#34d399"},
  medium:{depth:2,variance:1,label:"Medium",color:"#facc15"},
  hard:  {depth:3,variance:0,label:"Hard",  color:"#f87171"},
};

// ─── LEVELS ───────────────────────────────────────────────────────────────────
const LEVELS=[
  {id:1, name:"Tiny Start",     cols:2,rows:3,targetGiven:true, hasPower:false,hasTrump:false,powerCount:0,
   desc:"AI sets your target. 2×3 grid. Learn how rounds work."},
  {id:2, name:"Small Grid",     cols:3,rows:4,targetGiven:true, hasPower:false,hasTrump:false,powerCount:0,
   desc:"AI sets target. 3×4 grid. More columns to read."},
  {id:3, name:"Full Grid",      cols:4,rows:6,targetGiven:true, hasPower:false,hasTrump:false,powerCount:0,
   desc:"AI sets target. Full 4×6 board. Master the basics."},
  {id:4, name:"Trump: Tiny",    cols:2,rows:3,targetGiven:true, hasPower:false,hasTrump:true, powerCount:0,
   desc:"🃏 TRUMP on tiny 2×3! AI sets target. Learn cross-column wins."},
  {id:5, name:"Trump: Small",   cols:3,rows:4,targetGiven:true, hasPower:false,hasTrump:true, powerCount:0,
   desc:"🃏 Trump on 3×4. Target given — master the trump rule."},
  {id:6, name:"Trump: Full",    cols:4,rows:5,targetGiven:false,hasPower:false,hasTrump:true, powerCount:0,
   desc:"🃏 Trump on 4×5. You choose your bid now."},
  {id:7, name:"Choose: Tiny",   cols:2,rows:3,targetGiven:false,hasPower:false,hasTrump:false,powerCount:0,
   desc:"You set your bid. 2×3. First real bidding decision."},
  {id:8, name:"Choose: Small",  cols:3,rows:4,targetGiven:false,hasPower:false,hasTrump:false,powerCount:0,
   desc:"You set your bid. 3×4. Read the board carefully."},
  {id:9, name:"Choose: Full",   cols:4,rows:6,targetGiven:false,hasPower:false,hasTrump:false,powerCount:0,
   desc:"You set your bid. Full 4×6. Pure bidding strategy."},
  {id:10,name:"Power Intro",    cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:false,powerCount:1,
   desc:"⚡ Power unlocked! Move one red piece per game, strategically."},
  {id:11,name:"Power + Trump",  cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:true, powerCount:1,
   desc:"⚡🃏 Power AND trump on full 4×6. Everything in play."},
  {id:12,name:"Full Power",     cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:false,powerCount:1,
   desc:"⚡⚡ 4×6 board. 2 powers each. Use them wisely."},
  {id:13,name:"Full Trump",     cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:true, powerCount:1,
   desc:"⚡⚡🃏 4×6 + trump + 2 powers each. High complexity."},
  {id:14,name:"Expert Mode",    cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:true, powerCount:1,
   desc:"⚡⚡🃏 Expert — AI plays hardest, tight bids required."},
  {id:15,name:"Master Mode",    cols:4,rows:6,targetGiven:false,hasPower:true, hasTrump:true, powerCount:1,
   desc:"⚡⚡🃏 The ultimate challenge. Only true masters win."},
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function generateBoard(cols,rows){
  const total=cols*rows,half=Math.floor(total/2);
  const MAX_CONSEC=2,MAX_TRIES=80;
  function consec(board,r,c,color,axis){
    let n=0;
    if(axis==="row"){for(let cc=c-1;cc>=0;cc--){if(board[r][cc]===color)n++;else break;}}
    else{for(let rr=r-1;rr>=0;rr--){if(board[rr][c]===color)n++;else break;}}
    return n;
  }
  function tryBuild(){
    const board=Array.from({length:rows},()=>Array(cols).fill(null));
    let bl=half,rl=total-half;
    for(let r=0;r<rows;r++){
      for(let c=0;c<cols;c++){
        const rem=total-(r*cols+c+1);
        const cB=bl>0&&consec(board,r,c,"blue","row")<MAX_CONSEC&&consec(board,r,c,"blue","col")<MAX_CONSEC;
        const cR=rl>0&&consec(board,r,c,"red","row")<MAX_CONSEC&&consec(board,r,c,"red","col")<MAX_CONSEC;
        const mB=cB&&(bl-1>rem),mR=cR&&(rl-1>rem);
        let color;
        if(mB&&!mR)color="blue";
        else if(mR&&!mB)color="red";
        else if(cB&&cR)color=Math.random()<0.5?"blue":"red";
        else if(cB)color="blue";
        else if(cR)color="red";
        else return null;
        board[r][c]=color;
        if(color==="blue")bl--;else rl--;
      }
    }
    return board;
  }
  for(let i=0;i<MAX_TRIES;i++){const b=tryBuild();if(b)return b;}
  const cells=Array(half).fill("blue").concat(Array(total-half).fill("red"));
  for(let i=cells.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cells[i],cells[j]]=[cells[j],cells[i]];}
  return Array.from({length:rows},(_,r)=>cells.slice(r*cols,(r+1)*cols));
}

function calcPenalty(bid,wins){const d=Math.abs(bid-wins);return(d*(d+1))/2;}
function calcAwards(pBid,pWins,aBid,aWins){
  const px=Math.abs(pBid-pWins),ax=Math.abs(aBid-aWins);
  const pH=px===0,aH=ax===0;
  if(pH&&aH)return{playerAward:"crown",aiAward:"crown"};
  if(pH)return{playerAward:"crown",aiAward:"none"};
  if(aH)return{playerAward:"none",aiAward:"crown"};
  if(px<ax)return{playerAward:"star",aiAward:"none"};
  if(ax<px)return{playerAward:"none",aiAward:"star"};
  return{playerAward:"half",aiAward:"half"};
}

// ─── MINI BOARD for tutorials ─────────────────────────────────────────────────
function MiniBoard({board,cols,rows,highlights=[],trumpCol=null,animStep=-1}){
  return(
    <div className="tut-board" style={{gridTemplateColumns:`20px repeat(${cols},1fr)`}}>
      {Array.from({length:rows},(_,i)=>{
        const r=(rows-1)-i;
        return(
          <React.Fragment key={r}>
            <div className="tut-row-num">{r+1}</div>
            {board[r].map((cell,c)=>{
              const hl=highlights.find(h=>h.r===r&&h.c===c);
              const isTrump=trumpCol!==null&&c===trumpCol;
              const cls=["tut-cell",cell,hl?"tut-"+hl.type:""].filter(Boolean).join(" ");
              return(
                <div key={c} className={`tut-cell-wrap${isTrump?" tut-trump-col":""}`}>
                  <div className={cls}>{hl?.label||""}</div>
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
      <div/>
      {"ABCDEF".slice(0,cols).split("").map((l,i)=>(
        <div key={l} className={`tut-col-lbl${i===trumpCol?" trump-label":""}`}>{l}</div>
      ))}
    </div>
  );
}

// ─── TUTORIAL SLIDES ─────────────────────────────────────────────────────────
const TUT_SLIDES=[
  {
    title:"The Board",
    text:"You are BLUE. AI is RED. Each cell has a row number. Higher row = stronger position.",
    board:[["red","blue"],["blue","red"],["red","blue"]],
    cols:2,rows:3,
    highlights:[{r:2,c:1,type:"glow-blue",label:"3"},{r:0,c:0,type:"glow-red",label:"1"}]
  },
  {
    title:"Attacking & Responding",
    text:"You pick a BLUE. AI must respond with a RED in the SAME column. Can't switch columns!",
    board:[["red","blue"],["blue","red"],["blue","red"],["red","blue"]],
    cols:2,rows:4,
    highlights:[{r:3,c:0,type:"glow-blue",label:"↑"},{r:1,c:0,type:"glow-red",label:"↓"}]
  },
  {
    title:"Higher Row Wins",
    text:"Blue row 4 vs Red row 2 — BLUE WINS! Both removed. Winner picks next attack.",
    board:[["red","blue"],["empty","red"],["red","blue"],["blue","red"]],
    cols:2,rows:4,
    highlights:[{r:3,c:0,type:"glow-blue",label:"4✓"},{r:1,c:0,type:"glow-red",label:"2✗"}]
  },
  {
    title:"Bidding",
    text:"Before playing, BID how many rounds you think you will win. Accuracy is rewarded!",
    board:[["blue","red","blue"],["red","blue","red"],["blue","red","blue"],["red","blue","red"]],
    cols:3,rows:4,highlights:[]
  },
  {
    title:"Scoring",
    text:"Hit bid exactly → 👑 Crown. Closer miss than AI → ⭐ Star. Equal miss → ✨ Half each. 3 Stars = 1 Crown!",
    board:[["blue","red","blue"],["red","blue","red"],["blue","red","blue"],["red","blue","red"]],
    cols:3,rows:4,highlights:[]
  },
  {
    title:"Trump Column",
    text:"Gold column is TRUMP. Respond from trump cross-column → you ALWAYS WIN regardless of row!",
    board:[["blue","blue","red"],["red","blue","red"],["blue","red","blue"],["red","blue","red"]],
    cols:3,rows:4,trumpCol:2,
    highlights:[{r:2,c:2,type:"glow-blue",label:"🏆"}]
  },
  {
    title:"Trump in Action",
    text:"AI attacks col A. No blue in A. But trump col C has your blue → play it and WIN cross-column!",
    board:[["red","blue","blue"],["empty","red","blue"],["red","blue","red"],["blue","empty","red"]],
    cols:3,rows:4,trumpCol:2,
    highlights:[{r:0,c:0,type:"glow-red",label:"AI"},{r:2,c:2,type:"glow-blue",label:"YOU"}]
  },
  {
    title:"⚡ Power Move",
    text:"Use POWER to move one of your blues to any empty square before attacking. Reposition strategically!",
    board:[["blue","red","blue"],["red","empty","red"],["blue","red","empty"],["red","blue","red"]],
    cols:3,rows:4,
    highlights:[{r:0,c:0,type:"power-from",label:"→"},{r:1,c:1,type:"power-to",label:"✓"}]
  },
  {
    title:"Intentional Loss",
    text:"Already hit your bid? Deliberately LOSE remaining rounds to stay exactly at bid → 👑 Crown!",
    board:[["blue","red","blue"],["red","blue","red"],["empty","empty","empty"],["empty","empty","empty"]],
    cols:3,rows:4,highlights:[]
  },
  {
    title:"No Red? You Win!",
    text:"Attack a column where AI has NO red — AI must sacrifice any red from elsewhere. YOU WIN the round!",
    board:[["blue","red","empty"],["blue","red","empty"],["blue","empty","red"],["empty","red","empty"]],
    cols:3,rows:4,
    highlights:[{r:0,c:0,type:"glow-blue",label:"↑"},{r:2,c:2,type:"glow-red",label:"sac"}]
  },
];

// Practice grids: player must perform an action to advance
const PRACTICE_GRIDS=[
  // After slide 2 (attacking): pick the higher blue
  {afterSlide:2,
   instruction:"PRACTICE: Click the HIGHER blue (row 3) to attack. It will beat the red at row 1!",
   board:[["red","blue"],["blue","red"],["empty","red"]],
   cols:2,rows:3,
   targetAction:{type:"attack",r:2,c:0}, // player should click blue at row 2 (display row 3)
  },
  // After slide 5 (trump): respond from trump column
  {afterSlide:6,
   instruction:"PRACTICE: AI attacked col A. Respond from TRUMP col C (gold) to guarantee a win!",
   board:[["empty","blue","blue"],["red","blue","red"],["empty","blue","red"],["empty","empty","red"]],
   cols:3,rows:4,trumpCol:2,
   aiAttackedCol:0,aiAttackedRow:1,
   targetAction:{type:"trump-respond",col:2},
  },
];

function TutorialScreen({onComplete,onSkip}){
  const [step,setStep]=useState(0);
  const [practiceMode,setPracticeMode]=useState(false);
  const [practiceBoard,setPracticeBoard]=useState(null);
  const [practiceFeedback,setPracticeFeedback]=useState(null);
  const [animKey,setAnimKey]=useState(0);
  const [quizMode,setQuizMode]=useState(false);
  const [quizAnswer,setQuizAnswer]=useState(null);

  const slide=TUT_SLIDES[step];
  const isLast=step===TUT_SLIDES.length-1;

  const QUIZZES=[
    {afterSlide:2,q:"Blue row 4 vs Red row 6 in same col. Who wins?",
     opts:["Blue wins","Red wins","Tie"],ans:1,exp:"Higher row wins! Row 6 > Row 4, AI wins."},
    {afterSlide:4,q:"You bid 3, won 3. AI bid 5, won 2. What do YOU get?",
     opts:["👑 Crown","⭐ Star","✨ Half"],ans:0,exp:"You hit bid exactly → Crown! AI missed by 3."},
    {afterSlide:6,q:"Trump is col C. AI attacks col A. Best response to guarantee win?",
     opts:["Blue in col A","Blue in col C (trump)","Either same"],ans:1,exp:"Trump cross-col ALWAYS wins!"},
  ];
  const activeQuiz=QUIZZES.find(q=>q.afterSlide===step);

  function advance(){
    if(activeQuiz&&!quizMode){setQuizMode(true);setQuizAnswer(null);return;}
    setQuizMode(false);setQuizAnswer(null);
    const pg=PRACTICE_GRIDS.find(p=>p.afterSlide===step);
    if(pg&&!practiceMode){
      setPracticeMode(true);
      setPracticeBoard(pg.board.map(r=>[...r]));
      setPracticeFeedback(null);
      return;
    }
    setPracticeMode(false);setPracticeBoard(null);setPracticeFeedback(null);
    if(isLast){onComplete();return;}
    setStep(s=>s+1);setAnimKey(k=>k+1);
  }

  function handlePracticeClick(r,c,pg){
    if(practiceFeedback)return;
    const ta=pg.targetAction;
    let correct=false;
    if(ta.type==="attack"&&r===ta.r&&c===ta.c)correct=true;
    if(ta.type==="trump-respond"&&c===ta.col)correct=true;
    setPracticeFeedback(correct?"correct":"wrong");
    if(correct)setTimeout(()=>{setPracticeMode(false);setPracticeBoard(null);setPracticeFeedback(null);if(isLast){onComplete();}else{setStep(s=>s+1);setAnimKey(k=>k+1);}},900);
    else setTimeout(()=>setPracticeFeedback(null),1200);
  }

  const pg=PRACTICE_GRIDS.find(p=>p.afterSlide===step);

  return(
    <div className="tut-fullpage">
      <div className="tut-container">
        {/* Header */}
        <div className="tut-topbar">
          <div className="tut-progress-bar"><div className="tut-progress-fill" style={{width:`${((step+1)/TUT_SLIDES.length)*100}%`}}/></div>
          <div className="tut-step-label">STEP {step+1} / {TUT_SLIDES.length}</div>
        </div>

        {!quizMode&&!practiceMode&&(
          <>
            <h2 className="tut-title">{slide.title}</h2>
            <div className="tut-board-wrap" key={animKey}>
              <MiniBoard board={slide.board} cols={slide.cols} rows={slide.rows}
                highlights={slide.highlights||[]} trumpCol={slide.trumpCol??null}/>
            </div>
            <div className="tut-text">{slide.text}</div>
            <div className="tut-actions">
              {step>0&&<button className="normal-button" onClick={()=>{setStep(s=>s-1);setAnimKey(k=>k+1);}}>◀ BACK</button>}
              <button className="start-button" onClick={advance}>
                {activeQuiz?"QUICK CHECK ▶":pg?"PRACTICE ▶":isLast?"🎮 PLAY!":"NEXT ▶"}
              </button>
              <button className="normal-button tut-skip" onClick={onSkip}>SKIP</button>
            </div>
          </>
        )}

        {quizMode&&(()=>{
          const aq=activeQuiz;
          return(
            <>
              <h2 className="tut-title">📝 Quick Check</h2>
              <div className="quiz-question">{aq.q}</div>
              <div className="quiz-options">
                {aq.opts.map((o,i)=>(
                  <button key={i}
                    className={`quiz-option${quizAnswer===i?i===aq.ans?" quiz-correct":" quiz-wrong":quizAnswer!==null?" quiz-dim":""}`}
                    onClick={()=>{
                      if(quizAnswer!==null)return;
                      setQuizAnswer(i);
                      if(i===aq.ans)setTimeout(()=>advance(),1000);
                      else setTimeout(()=>{setQuizMode(false);setQuizAnswer(null);},1200);
                    }}>
                    {o}
                  </button>
                ))}
              </div>
              {quizAnswer!==null&&(
                <div className={`quiz-explain ${quizAnswer===aq.ans?"quiz-explain-ok":"quiz-explain-fail"}`}>
                  {quizAnswer===aq.ans?"✅ ":"❌ "}{aq.exp}
                  {quizAnswer!==aq.ans&&<div style={{fontSize:11,color:"#94a3b8",marginTop:4}}>Replaying…</div>}
                </div>
              )}
            </>
          );
        })()}

        {practiceMode&&pg&&(
          <>
            <h2 className="tut-title">🎯 Practice</h2>
            <div className="tut-practice-instruction">{pg.instruction}</div>
            {practiceFeedback&&(
              <div className={`practice-feedback ${practiceFeedback==="correct"?"practice-ok":"practice-fail"}`}>
                {practiceFeedback==="correct"?"✅ Correct!":"❌ Not quite — try again!"}
              </div>
            )}
            <div className="tut-board-wrap">
              <div className="tut-board" style={{gridTemplateColumns:`20px repeat(${pg.cols},1fr)`}}>
                {Array.from({length:pg.rows},(_,i)=>{
                  const r=(pg.rows-1)-i;
                  return(
                    <React.Fragment key={r}>
                      <div className="tut-row-num">{r+1}</div>
                      {(practiceBoard||pg.board)[r].map((cell,c)=>{
                        const isTrump=pg.trumpCol!==null&&c===pg.trumpCol;
                        const isAiSel=pg.aiAttackedRow===r&&pg.aiAttackedCol===c;
                        const clickable=cell==="blue";
                        const cls=["tut-cell",cell,isAiSel?"tut-glow-red":"",
                          clickable?"tut-practice-clickable":""].filter(Boolean).join(" ");
                        return(
                          <div key={c} className={`tut-cell-wrap${isTrump?" tut-trump-col":""}`}>
                            <div className={cls} onClick={()=>clickable&&handlePracticeClick(r,c,pg)}>
                              {isAiSel?"AI":""}
                            </div>
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
                <div/>
                {"ABCDEF".slice(0,pg.cols).split("").map((l,i)=>(
                  <div key={l} className={`tut-col-lbl${i===pg.trumpCol?" trump-label":""}`}>{l}</div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── useTimer ─────────────────────────────────────────────────────────────────
function useTimer(initial,active,onExpire){
  const [t,setT]=useState(initial);
  const ref=useRef(null);
  useEffect(()=>{
    setT(initial);
    if(!active){clearInterval(ref.current);return;}
    ref.current=setInterval(()=>setT(p=>{if(p<=1){clearInterval(ref.current);onExpire();return initial;}return p-1;}),1000);
    return()=>clearInterval(ref.current);
  },[active]);
  return t;
}

// ─── LevelSelect ─────────────────────────────────────────────────────────────
function LevelSelect({onSelect,completedLevels,playerStars,playerCrowns,onTutorial,onAiVsAi}){
  return(
    <div className="game-container"><div className="main-wrapper">
      <div className="panel" style={{textAlign:"center"}}>
        <h1 className="title" style={{fontSize:28,marginBottom:4}}>COMPAIR AI</h1>
        <div style={{color:"#475569",letterSpacing:3,fontSize:12,marginBottom:12}}>SELECT LEVEL</div>
        <div className="score-tally" style={{marginBottom:16}}>
          <span className="tally-label">SCORE</span>
          <span className="tally-icons">
            {Array.from({length:Math.floor(playerCrowns)}).map((_,i)=><span key={i}>👑</span>)}
            {Array.from({length:Math.floor(playerStars)}).map((_,i)=><span key={i}>⭐</span>)}
            {(playerStars%1===0.5)&&<span>✨</span>}
          </span>
          <span className="tally-note">(3⭐=1👑)</span>
        </div>
        <div className="button-row" style={{marginBottom:20,gap:8}}>
          <button className="normal-button" onClick={onTutorial}>📖 TUTORIAL</button>
          <button className="normal-button" onClick={onAiVsAi}>🤖 AI VS AI</button>
        </div>
        <div className="levels-grid">
          {LEVELS.map(lv=>{
            const done=completedLevels.includes(lv.id);
            return(
              <button key={lv.id} className={`level-card ${done?"level-done":""}`} onClick={()=>onSelect(lv.id)}>
                <div className="level-number">{lv.id}</div>
                <div className="level-name">{lv.name}</div>
                <div className="level-desc">{lv.desc}</div>
                <div className="level-badges">
                  {lv.hasPower&&<span className="badge badge-power">⚡{lv.powerCount>1?`×${lv.powerCount}`:""}</span>}
                  {lv.hasTrump&&<span className="badge badge-trump">🃏</span>}
                  {lv.targetGiven&&<span className="badge badge-target">🎯</span>}
                  {done&&<span className="badge badge-done">✓</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div></div>
  );
}

// ─── AI VS AI ANALYSIS MODE ───────────────────────────────────────────────────
function AiVsAiScreen({onBack}){
  const [cols]=useState(4),[rows]=useState(6);
  const [board,setBoard]=useState(()=>generateBoard(4,6));
  const boardRef=useRef(board);
  useEffect(()=>{boardRef.current=board;},[board]);
  const [phase,setPhase]=useState("setup");
  const [diff1,setDiff1]=useState("medium");
  const [diff2,setDiff2]=useState("hard");
  const [moveLog,setMoveLog]=useState([]);
  const [turn,setTurn]=useState("blue");
  const [blueWins,setBlueWins]=useState(0);
  const [redWins,setRedWins]=useState(0);
  const blueRef=useRef(0),redRef=useRef(0);
  const [blueSel,setBlueSel]=useState(null);
  const [redSel,setRedSel]=useState(null);
  const [blueBid]=useState(()=>Math.floor(Math.random()*5)+2);
  const [redBid]=useState(()=>Math.floor(Math.random()*5)+2);
  const [moveTimes,setMoveTimes]=useState([]);
  const activeRef=useRef(true);
  const [speed,setSpeed]=useState(900);

  function logLine(text,winner){
    setMoveLog(h=>[...h,{text,winner,t:new Date().toLocaleTimeString()}]);
  }

  function isOver(b){return!b.some(r=>r.includes("blue"))||!b.some(r=>r.includes("red"));}

  function simRemove(b,r1,c1,r2,c2){const nb=b.map(r=>[...r]);nb[r1][c1]="empty";nb[r2][c2]="empty";return nb;}

  // Simple greedy AI for analysis
  function pickBestRed(b,bidder,wins){
    let reds=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(b[r][c]==="red")reds.push({r,c});
    if(!reds.length)return null;
    const needed=bidder-wins;
    let best=null,bestScore=-Infinity;
    for(const{r:rr,c:rc}of reds){
      const blues=[];for(let r=0;r<rows;r++)if(b[r][rc]==="blue")blues.push(r);
      let score=0;
      if(!blues.length){score=needed>0?50:-50;}
      else{
        const maxB=Math.max(...blues);
        const wins_=blues.filter(br=>rr>br).length;
        if(needed<=0)score=wins_===0?80:-30;
        else score=wins_>0?60+rr*3:-10;
      }
      if(score>bestScore){bestScore=score;best={r:rr,c:rc};}
    }
    return best;
  }

  function pickBestBlue(b,aiMove,bidder,wins){
    const blues=[];for(let r=0;r<rows;r++)if(b[r][aiMove.c]==="blue")blues.push(r);
    if(!blues.length){
      const allB=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(b[r][c]==="blue")allB.push({r,c});
      return allB.length?allB[0]:null;
    }
    const needed=bidder-wins;
    const winB=blues.filter(br=>br>aiMove.r);
    const loseB=blues.filter(br=>br<=aiMove.r);
    if(needed<=0)return loseB.length?{r:Math.max(...loseB),c:aiMove.c}:{r:Math.min(...blues),c:aiMove.c};
    return winB.length?{r:Math.max(...winB),c:aiMove.c}:{r:Math.max(...blues),c:aiMove.c};
  }

  // RED attacks, BLUE responds
  function doRound(b,curBlue,curRed){
    if(!activeRef.current)return;
    if(isOver(b)){setPhase("done");return;}
    const t0=Date.now();
    const redMove=pickBestRed(b,redBid,curRed);
    if(!redMove){setPhase("done");return;}
    const t1=Date.now();
    setRedSel(redMove);
    setTurn("blue");
    logLine(`🔴 RED attacks ${COLS_LABELS[redMove.c]}${redMove.r+1}`,"red");

    setTimeout(()=>{
      if(!activeRef.current)return;
      const blueMove=pickBestBlue(boardRef.current,redMove,blueBid,curBlue);
      if(!blueMove){setPhase("done");return;}
      const t2=Date.now();
      setBlueSel(blueMove);
      logLine(`🔵 BLUE responds ${COLS_LABELS[blueMove.c]}${blueMove.r+1}`,"blue");
      const blueWon=blueMove.r>redMove.r;

      setTimeout(()=>{
        if(!activeRef.current)return;
        const nb=simRemove(boardRef.current,redMove.r,redMove.c,blueMove.r,blueMove.c);
        setBoard(nb);boardRef.current=nb;
        setBlueSel(null);setRedSel(null);
        setMoveTimes(mt=>[...mt,{round:curBlue+curRed+1,blueMs:t2-t1,redMs:t1-t0,winner:blueWon?"BLUE":"RED"}]);

        if(blueWon){
          const nb_=curBlue+1;blueRef.current=nb_;setBlueWins(nb_);
          logLine(`BLUE wins round! (blue:${nb_} red:${curRed})`,"blue");
          if(isOver(nb)){setPhase("done");return;}
          // BLUE won → BLUE attacks next
          setTurn("blue");
          setTimeout(()=>doRoundBlueAttacks(nb,nb_,curRed),speed);
        } else {
          const na=curRed+1;redRef.current=na;setRedWins(na);
          logLine(`RED wins round! (blue:${curBlue} red:${na})`,"red");
          if(isOver(nb)){setPhase("done");return;}
          // RED won → RED attacks next (current doRound = red attacks)
          setTurn("red");
          setTimeout(()=>doRound(nb,curBlue,na),speed);
        }
      },speed*0.6);
    },speed*0.8);
  }

  // BLUE attacks, RED responds
  function doRoundBlueAttacks(b,curBlue,curRed){
    if(!activeRef.current)return;
    if(isOver(b)){setPhase("done");return;}
    const t0=Date.now();
    // Blue picks its best blue to attack with
    const allBlues=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(b[r][c]==="blue")allBlues.push({r,c});
    if(!allBlues.length){setPhase("done");return;}
    // Blue strategy: pick highest blue (greedy attacker)
    const wn=blueBid-curBlue;
    const blueMove=allBlues.sort((a,x)=>x.r-a.r)[0]; // highest blue = best attack
    const t1=Date.now();
    setBlueSel(blueMove);
    setTurn("red");
    logLine(`🔵 BLUE attacks ${COLS_LABELS[blueMove.c]}${blueMove.r+1}`,"blue");

    setTimeout(()=>{
      if(!activeRef.current)return;
      // Red responds in same column
      const colReds=[];
      for(let r=0;r<rows;r++)if(boardRef.current[r][blueMove.c]==="red")colReds.push(r);
      let redResponse=null;
      if(colReds.length===0){
        // No red in col — red sacrifices from anywhere, blue wins
        const anyR=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(boardRef.current[r][c]==="red")anyR.push({r,c});
        if(anyR.length){redResponse={r:anyR[0].r,c:anyR[0].c,sacrificed:true};}
      } else {
        // Red picks best response
        const rWn=redBid-curRed;
        const winReds=colReds.filter(r=>r>blueMove.r);
        const loseReds=colReds.filter(r=>r<=blueMove.r);
        let row;
        if(rWn<=0) row=loseReds.length>0?Math.max(...loseReds):Math.min(...colReds);
        else       row=winReds.length>0?Math.min(...winReds):Math.max(...colReds);
        redResponse={r:row,c:blueMove.c};
      }
      if(!redResponse){setPhase("done");return;}
      const t2=Date.now();
      setRedSel(redResponse);
      logLine(`🔴 RED responds ${COLS_LABELS[redResponse.c]}${redResponse.r+1}`,"red");
      const blueWon=redResponse.sacrificed||blueMove.r>redResponse.r;

      setTimeout(()=>{
        if(!activeRef.current)return;
        const nb=simRemove(boardRef.current,blueMove.r,blueMove.c,redResponse.r,redResponse.c);
        setBoard(nb);boardRef.current=nb;
        setBlueSel(null);setRedSel(null);
        setMoveTimes(mt=>[...mt,{round:curBlue+curRed+1,blueMs:t1-t0,redMs:t2-t1,winner:blueWon?"BLUE":"RED"}]);

        if(blueWon){
          const nb_=curBlue+1;blueRef.current=nb_;setBlueWins(nb_);
          logLine(`🔵 BLUE wins round! (blue:${nb_} red:${curRed})`,"blue");
          if(isOver(nb)){setPhase("done");return;}
          setTurn("blue");
          setTimeout(()=>doRoundBlueAttacks(nb,nb_,curRed),speed);
        } else {
          const na=curRed+1;redRef.current=na;setRedWins(na);
          logLine(`🔴 RED wins round! (blue:${curBlue} red:${na})`,"red");
          if(isOver(nb)){setPhase("done");return;}
          setTurn("red");
          setTimeout(()=>doRound(nb,curBlue,na),speed);
        }
      },speed*0.6);
    },speed*0.8);
  }

  function startMatch(){
    const nb=generateBoard(4,6);
    setBoard(nb);boardRef.current=nb;
    setBlueWins(0);setRedWins(0);blueRef.current=0;redRef.current=0;
    setMoveLog([]);setMoveTimes([]);
    setBlueSel(null);setRedSel(null);
    activeRef.current=true;
    setPhase("playing");
    setTurn("red");
    setTimeout(()=>doRound(nb,0,0),600);
  }

  useEffect(()=>{return()=>{activeRef.current=false;};},[]);

  const avgBlueMs=moveTimes.length?Math.round(moveTimes.reduce((a,m)=>a+m.blueMs,0)/moveTimes.length):0;
  const avgRedMs =moveTimes.length?Math.round(moveTimes.reduce((a,m)=>a+m.redMs, 0)/moveTimes.length):0;

  return(
    <div className="game-container"><div className="main-wrapper">
      <div className="panel">
        <div className="level-tag">🤖 AI VS AI ANALYSIS</div>
        <h1 className="title" style={{fontSize:22,marginBottom:12}}>WATCH THE AI PLAY</h1>

        {phase==="setup"&&(
          <div style={{textAlign:"center"}}>
            <div className="button-row" style={{marginBottom:16,gap:12}}>
              <div>
                <div style={{fontSize:11,color:"#60a5fa",letterSpacing:2,marginBottom:6}}>BLUE AI</div>
                {["easy","medium","hard"].map(d=>(
                  <button key={d} onClick={()=>setDiff1(d)}
                    className={diff1===d?"active-button":"normal-button"}
                    style={{margin:"0 4px",fontSize:13,padding:"8px 14px"}}>
                    {DIFFICULTY[d].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="button-row" style={{marginBottom:16,gap:12}}>
              <div>
                <div style={{fontSize:11,color:"#f87171",letterSpacing:2,marginBottom:6}}>RED AI</div>
                {["easy","medium","hard"].map(d=>(
                  <button key={d} onClick={()=>setDiff2(d)}
                    className={diff2===d?"active-button":"normal-button"}
                    style={{margin:"0 4px",fontSize:13,padding:"8px 14px"}}>
                    {DIFFICULTY[d].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="button-row" style={{marginBottom:12,gap:8}}>
              <span style={{fontSize:12,color:"#475569",letterSpacing:2}}>SPEED:</span>
              {[[1400,"Slow"],[900,"Normal"],[400,"Fast"],[100,"Turbo"]].map(([ms,label])=>(
                <button key={ms} onClick={()=>setSpeed(ms)}
                  className={speed===ms?"active-button":"normal-button"}
                  style={{fontSize:13,padding:"8px 14px"}}>
                  {label}
                </button>
              ))}
            </div>
            <button className="start-button" onClick={startMatch}>▶ START MATCH</button>
          </div>
        )}

        {(phase==="playing"||phase==="done")&&(
          <>
            {/* Score bar */}
            <div className="score-panel" style={{marginBottom:12}}>
              <div className="score-side">
                <div className="blue-text score-label">BLUE AI ({DIFFICULTY[diff1].label})</div>
                <div className="score blue-text">{blueWins}<span className="score-bid">/ {blueBid}</span></div>
                {avgBlueMs>0&&<div style={{fontSize:10,color:"#60a5fa",letterSpacing:1}}>avg {avgBlueMs}ms/move</div>}
              </div>
              <div className="center-col">
                <div className={`turn-indicator ${turn==="blue"?"turn-blue":"turn-red"}`}>
                  {phase==="done"?"DONE":turn==="blue"?"🔵 BLUE":"🔴 RED"}
                </div>
                <div className="vs-text">VS</div>
              </div>
              <div className="score-side right">
                <div className="red-text score-label">RED AI ({DIFFICULTY[diff2].label})</div>
                <div className="score red-text">{redWins}<span className="score-bid">/ {redBid}</span></div>
                {avgRedMs>0&&<div style={{fontSize:10,color:"#f87171",letterSpacing:1}}>avg {avgRedMs}ms/move</div>}
              </div>
            </div>

            {/* Live board */}
            <div className="board" style={{gridTemplateColumns:`36px repeat(${cols},1fr)`,marginBottom:16}}>
              {Array.from({length:rows},(_,i)=>{
                const r=(rows-1)-i;
                return(
                  <React.Fragment key={r}>
                    <div className="row-number">{r+1}</div>
                    {board[r].map((cell,c)=>{
                      const isBS=blueSel&&blueSel.r===r&&blueSel.c===c;
                      const isRS=redSel&&redSel.r===r&&redSel.c===c;
                      const cls=["cell",cell,isBS?"sel-player":"",isRS?"sel-ai":""].filter(Boolean).join(" ");
                      return(<div key={c} className="col-slot"><div className={cls}/></div>);
                    })}
                  </React.Fragment>
                );
              })}
              <div/>
              {"ABCD".split("").map(l=><div key={l} className="col-slot"><span className="col-letter">{l}</span></div>)}
            </div>

            {/* Move log */}
            <div style={{fontSize:11,color:"#475569",letterSpacing:2,marginBottom:6}}>MOVE LOG</div>
            <div className="move-log" style={{maxHeight:140}}>
              {moveLog.slice(-20).map((m,i)=>(
                <div key={i} className={`move-entry ${m.winner==="blue"?"move-player":"move-ai"}`}>
                  <span style={{color:"#334155",marginRight:6}}>{m.t}</span>{m.text}
                </div>
              ))}
            </div>

            {phase==="done"&&(()=>{
              const{playerAward:bA,aiAward:rA}=calcAwards(blueBid,blueWins,redBid,redWins);
              return(
                <div style={{textAlign:"center",marginTop:16}}>
                  <div className="results-verdict">
                    {bA==="crown"&&rA==="crown"&&"👑 BOTH HIT TARGET!"}
                    {bA==="crown"&&rA!=="crown"&&"🔵 BLUE AI WINS — CROWN!"}
                    {rA==="crown"&&bA!=="crown"&&"🔴 RED AI WINS — CROWN!"}
                    {bA==="star"&&"🔵 BLUE CLOSER — STAR!"}
                    {rA==="star"&&"🔴 RED CLOSER — STAR!"}
                    {bA==="half"&&rA==="half"&&"✨ EQUAL — HALF STAR EACH!"}
                  </div>
                  <div style={{fontSize:12,color:"#475569",margin:"8px 0"}}>
                    Avg decision: 🔵 {avgBlueMs}ms | 🔴 {avgRedMs}ms
                  </div>
                  <div className="button-row" style={{marginTop:12,gap:10}}>
                    <button className="start-button" onClick={startMatch}>▶ NEW MATCH</button>
                    <button className="normal-button" onClick={onBack}>☰ MENU</button>
                  </div>
                </div>
              );
            })()}

            {phase==="playing"&&(
              <div className="button-row" style={{marginTop:12,gap:8}}>
                <button className="reset-button" onClick={()=>{activeRef.current=false;setPhase("setup");}}>⏹ STOP</button>
                <button className="normal-button" onClick={onBack}>☰ MENU</button>
              </div>
            )}
          </>
        )}
      </div>
    </div></div>
  );
}

// ─── GAME COMPONENT ───────────────────────────────────────────────────────────
function Game({levelId,onBack,onRetry,onComplete,onAward,playerStars,playerCrowns,difficulty}){
  const lv=LEVELS.find(l=>l.id===levelId);
  const{cols,rows,targetGiven,hasPower,hasTrump,powerCount}=lv;
  const diff=DIFFICULTY[difficulty]||DIFFICULTY.medium;
  const effectiveDepth=cols>4?Math.min(2,diff.depth):diff.depth;
  const diffWithDepth={...diff,depth:effectiveDepth};
  const aiVsAi=false; // AI vs AI has its own screen now

  const [board,setBoard]=useState(()=>generateBoard(cols,rows));
  const [phase,setPhase]=useState(hasTrump?"trump":"bid");
  const [trumpEnabled,setTrumpEnabled]=useState(hasTrump?null:false);
  const [trumpCol,setTrumpCol]=useState(null);

  const computeBids=(b)=>{
    const total=Math.floor((rows*cols)/2);
    let aiW=0;
    for(let c=0;c<cols;c++){
      const reds=[],blues=[];
      for(let r=0;r<rows;r++){if(b[r][c]==="red")reds.push(r);if(b[r][c]==="blue")blues.push(r);}
      if(!blues.length&&reds.length){aiW+=reds.length;continue;}
      if(!reds.length)continue;
      const sr=[...reds].sort((a,x)=>x-a),ab=[...blues].sort((a,x)=>x-a);
      for(const red of sr){const idx=ab.findIndex(bl=>bl<red);if(idx!==-1){aiW++;ab.splice(idx,1);}}
    }
    aiW=Math.max(0,Math.min(total,aiW));
    const roll=Math.random(),v=roll<0.2?-1:roll<0.8?0:1;
    const aiBid=Math.max(1,Math.min(total-1,aiW+v));
    const weights=Array.from({length:total},(_,i)=>(i+1)*(total-i));
    const tw=weights.reduce((a,b2)=>a+b2,0);
    let pick=Math.random()*tw,pt=1;
    for(let i=0;i<weights.length;i++){pick-=weights[i];if(pick<=0){pt=i+1;break;}}
    if(pt===aiBid)pt=pt<total?pt+1:pt-1;
    return{aiBid,playerTarget:Math.max(1,Math.min(total,pt))};
  };

  const [bidData]=useState(()=>computeBids(generateBoard(cols,rows)));
  const aiBidVal=bidData.aiBid;
  const givenTarget=targetGiven?bidData.playerTarget:null;
  const [playerBid,setPlayerBid]=useState(0);
  const [aiBidDisplay,setAiBidDisplay]=useState(null);

  const [playerWins,setPlayerWins]=useState(0);
  const [aiWins,setAiWins]=useState(0);
  const playerWinsRef=useRef(0),aiWinsRef=useRef(0);
  const roundId=useRef(0);
  const gameActive=useRef(true);

  const [turn,setTurn]=useState("player");
  const [playerSel,setPlayerSel]=useState(null);
  const [aiSel,setAiSel]=useState(null);
  const [lockedCol,setLockedCol]=useState(null);
  const [sacrificeMode,setSacrificeMode]=useState(false);

  // Power: each player has their own independent counter
  const [playerPowerLeft,setPlayerPowerLeft]=useState(powerCount);
  const [aiPowerLeft,setAiPowerLeft]=useState(powerCount);
  const [powerPhase,setPowerPhase]=useState("idle"); // "idle"|"selectPiece"|"selectDest"
  const [powerPiece,setPowerPiece]=useState(null);
  const [aiPowerAnim,setAiPowerAnim]=useState(null);

  const [moveHistory,setMoveHistory]=useState([]);
  const [boardHistory,setBoardHistory]=useState(null); // init after board
  const [historyStep,setHistoryStep]=useState(0);
  const [message,setMessage]=useState(
    targetGiven?`YOUR TARGET IS ${givenTarget} — PRESS START`:
    hasTrump?"CHOOSE TRUMP OR NO TRUMP":"PLACE YOUR BID"
  );

  const busy=useRef(false);
  const boardRef=useRef(board);
  useEffect(()=>{boardRef.current=board;},[board]);

  // Init boardHistory once
  useEffect(()=>{setBoardHistory([board.map(r=>[...r])]);},[]);

  const effectiveBid=targetGiven?givenTarget:playerBid;

  const bidTimerActive=phase==="bid"&&!targetGiven;
  const moveTimerActive=phase==="game"&&turn==="player"&&!busy.current&&powerPhase==="idle";
  const bidTimeLeft =useTimer(BID_TIME, bidTimerActive, ()=>{if(phase==="bid")confirmBid(true);});
  const moveTimeLeft=useTimer(MOVE_TIME,moveTimerActive,()=>autoMove());

  function autoMove(){
    if(phase!=="game"||turn!=="player"||busy.current||powerPhase!=="idle")return;
    const valid=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(getCellState(r,c)==="valid"||getCellState(r,c)==="sacrifice")valid.push({r,c});
    if(valid.length>0){const p=valid[Math.floor(Math.random()*valid.length)];handleClick(p.r,p.c);}
  }

  function countRemaining(b){return Math.min(b.flat().filter(x=>x==="blue").length,b.flat().filter(x=>x==="red").length);}
  function isOver(b){return!b.some(r=>r.includes("blue"))||!b.some(r=>r.includes("red"));}
  function simRemove(b,r1,c1,r2,c2){const nb=b.map(row=>[...row]);nb[r1][c1]="empty";nb[r2][c2]="empty";return nb;}

  function logMove(entry,snap){
    setMoveHistory(h=>[...h,entry]);
    if(snap&&setBoardHistory)setBoardHistory(h=>[...(h||[]),snap.map(r=>[...r])]);
  }

  // ── afterBoard: award win FIRST, then check isOver ──────────────────────────
  function afterBoard(nb,winnerIsPlayer,curAiW,curPlW){
    if(!gameActive.current)return;
    setPlayerSel(null);setAiSel(null);setLockedCol(null);setSacrificeMode(false);
    const prevPlW=curPlW??playerWinsRef.current;
    const prevAiW=curAiW??aiWinsRef.current;
    const myRound=++roundId.current;

    if(winnerIsPlayer){
      const np=prevPlW+1;
      playerWinsRef.current=np;
      setPlayerWins(np);
      logMove({round:np+prevAiW,winner:"player",winsAfter:np},nb);
      if(isOver(nb)){gameActive.current=false;setTimeout(()=>endGame(np,prevAiW),400);return;}
      setTurn("player");
      setMessage("YOU WIN — SELECT NEXT BLUE");
    } else {
      const na=prevAiW+1;
      aiWinsRef.current=na;
      setAiWins(na);
      logMove({round:prevPlW+na,winner:"ai",winsAfter:na},nb);
      if(isOver(nb)){gameActive.current=false;setTimeout(()=>endGame(prevPlW,na),400);return;}
      setTurn("ai");
      setMessage("AI WINS — AI ATTACKS NEXT");
      setTimeout(()=>{
        if(gameActive.current&&roundId.current===myRound)aiAttack(nb,na);
      },900);
    }
  }

  function chooseTrump(enabled){
    if(phase!=="trump")return;
    setTrumpEnabled(enabled);
    setTrumpCol(enabled?Math.floor(Math.random()*cols):null);
    setPhase("bid");
    setMessage(targetGiven?`YOUR TARGET IS ${givenTarget} — PRESS START`:"PLACE YOUR BID, THEN PRESS START");
  }

  function confirmBid(auto=false){
    if(phase!=="bid")return;
    if(auto&&!targetGiven){setPlayerBid(Math.floor(Math.random()*Math.floor(rows*cols/4))+1);}
    setPhase("game");busy.current=false;
    setMessage("YOUR TURN — SELECT A BLUE CELL");
  }

  function getCellState(r,c){
    const cell=board[r][c];
    if(historyStep>0)return"";
    if(powerPhase==="selectPiece"){return cell==="blue"?"power-pick":"power-dim";}
    if(powerPhase==="selectDest"){
      if(powerPiece&&powerPiece.r===r&&powerPiece.c===c)return"power-selected";
      if(cell==="empty")return"power-dest";
      if(cell==="blue")return"power-pick";
      return"power-dim";
    }
    if(phase!=="game"||cell!=="blue")return"";
    if(sacrificeMode){
      const isTR=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol;
      return isTR?"valid":"sacrifice";
    }
    if(turn==="ai"){
      const inL=lockedCol!==null&&c===lockedCol;
      const inTC=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol&&lockedCol!==trumpCol;
      return(inL||inTC)?"valid":"";
    }
    return"valid";
  }

  function isClickable(r,c){
    if(historyStep>0)return false;
    if(powerPhase==="selectDest"){const cell=board[r][c];return cell==="empty"||cell==="blue";}
    return["valid","sacrifice","power-pick","power-dest","power-selected"].includes(getCellState(r,c));
  }

  // ── Evaluation & minimax ────────────────────────────────────────────────────
  function evalBoard(b,aiW,plW){
    const remaining=countRemaining(b),wn=aiBidVal-aiW;
    let aiAdv=0;
    for(let c=0;c<cols;c++){
      const reds=[],blues=[];
      for(let r=0;r<rows;r++){if(b[r][c]==="red")reds.push(r);if(b[r][c]==="blue")blues.push(r);}
      if(!blues.length&&reds.length){aiAdv+=reds.length;continue;}
      if(!reds.length)continue;
      const mB=Math.max(...blues);
      for(const rr of reds)if(rr>mB)aiAdv++;
    }
    if(hasTrump&&trumpCol!==null){const tr=[];for(let r=0;r<rows;r++)if(b[r][trumpCol]==="red")tr.push(r);aiAdv+=tr.length*0.5;}
    const estAiW=aiW+Math.min(remaining,Math.round(aiAdv));
    const estPlW=plW+(remaining-Math.min(remaining,Math.round(aiAdv)));
    let score=calcPenalty(effectiveBid,estPlW)*8-calcPenalty(aiBidVal,estAiW)*15;
    for(let c=0;c<cols;c++){
      const reds=[],blues=[];
      for(let r=0;r<rows;r++){if(b[r][c]==="red")reds.push(r);if(b[r][c]==="blue")blues.push(r);}
      const mB=blues.length?Math.max(...blues):-1,miB=blues.length?Math.min(...blues):99;
      for(const rr of reds){if(rr>mB)score+=4;else if(rr>miB)score+=2;else score-=1;}
    }
    if(wn<0)score-=(-wn)*20;if(wn>remaining)score-=(wn-remaining)*20;
    return score;
  }

  const mmCache={};
  function minimax(b,aiW,plW,depth,aiTurn){
    if(depth===0||isOver(b))return evalBoard(b,aiW,plW);
    const key=b.map(r=>r.join('')).join('|')+'|'+aiW+'|'+plW+'|'+aiTurn;
    if(mmCache[key]!==undefined)return mmCache[key];
    let result;
    if(aiTurn){
      let best=-Infinity;
      for(let rr=0;rr<rows;rr++)for(let rc=0;rc<cols;rc++){
        if(b[rr][rc]!=="red")continue;
        const blues=[];for(let r=0;r<rows;r++)if(b[r][rc]==="blue")blues.push(r);
        if(!blues.length){
          const allB=[];for(let r2=0;r2<rows;r2++)for(let c2=0;c2<cols;c2++)if(b[r2][c2]==="blue")allB.push({r:r2,c:c2});
          if(!allB.length){best=Math.max(best,evalBoard(b,aiW,plW));continue;}
          const sac=allB.sort((a,x)=>a.r-x.r)[0];
          best=Math.max(best,minimax(simRemove(b,rr,rc,sac.r,sac.c),aiW+1,plW,depth-1,false));
        } else {
          const wB=blues.filter(br=>br>rr);const pP=wB.length>0?Math.max(...wB):Math.min(...blues);const pW=pP>rr;
          best=Math.max(best,minimax(simRemove(b,rr,rc,pP,rc),pW?aiW:aiW+1,pW?plW+1:plW,depth-1,pW));
        }
      }
      result=best===-Infinity?evalBoard(b,aiW,plW):best;
    } else {
      let worst=Infinity;
      for(let br=0;br<rows;br++)for(let bc=0;bc<cols;bc++){
        if(b[br][bc]!=="blue")continue;
        const reds=[];for(let r=0;r<rows;r++)if(b[r][bc]==="red")reds.push(r);
        if(!reds.length){
          const anyR=[];for(let r2=0;r2<rows;r2++)for(let c2=0;c2<cols;c2++)if(b[r2][c2]==="red")anyR.push({r:r2,c:c2});
          if(!anyR.length){worst=Math.min(worst,evalBoard(b,aiW,plW));continue;}
          const sac=anyR.sort((a,x)=>a.r-x.r)[0];
          worst=Math.min(worst,minimax(simRemove(b,br,bc,sac.r,sac.c),aiW,plW+1,depth-1,false));
        } else {
          const wn2=aiBidVal-aiW,rl=countRemaining(b)-1;
          const winR=reds.filter(r=>r>br),loseR=reds.filter(r=>r<=br);
          let aiPick,aiWon2;
          if(wn2<=0){aiPick=loseR.length>0?Math.max(...loseR):Math.min(...reds);aiWon2=aiPick>br;}
          else if(wn2>rl){aiPick=winR.length>0?Math.min(...winR):Math.min(...reds);aiWon2=aiPick>br;}
          else{
            const pw=winR.length>0?Math.min(...winR):null,pl2=loseR.length>0?Math.max(...loseR):null;
            if(pw!==null&&pl2!==null){
              const svW=minimax(simRemove(b,br,bc,pw,bc),aiW+1,plW,depth-1,true);
              const svL=minimax(simRemove(b,br,bc,pl2,bc),aiW,plW+1,depth-1,false);
              if(svW>=svL){aiPick=pw;aiWon2=true;}else{aiPick=pl2;aiWon2=false;}
            } else if(pw!==null){aiPick=pw;aiWon2=true;}
            else{aiPick=pl2??Math.min(...reds);aiWon2=aiPick>br;}
          }
          worst=Math.min(worst,minimax(simRemove(b,br,bc,aiPick,bc),aiWon2?aiW+1:aiW,aiWon2?plW:plW+1,depth-1,aiWon2));
        }
      }
      result=worst===Infinity?evalBoard(b,aiW,plW):worst;
    }
    mmCache[key]=result;return result;
  }

  function smartAiRespond(playerRow,playerCol,b,cAiW,cPlW){
    Object.keys(mmCache).forEach(k=>delete mmCache[k]);
    const wn=aiBidVal-cAiW,rl=countRemaining(b)-1;
    const mustWin=wn>rl,mustLose=wn<=0;
    const sameColReds=[];for(let r=0;r<rows;r++)if(b[r][playerCol]==="red")sameColReds.push(r);
    const trumpReds=[];
    if(hasTrump&&trumpCol!==null&&trumpCol!==playerCol)for(let r=0;r<rows;r++)if(b[r][trumpCol]==="red")trumpReds.push(r);
    const winReds=sameColReds.filter(r=>r>playerRow);
    const loseReds=sameColReds.filter(r=>r<=playerRow);
    const cands=[];
    for(const rr of sameColReds){
      const aiWon=rr>playerRow;
      const nb=simRemove(b,playerRow,playerCol,rr,playerCol);
      cands.push({row:rr,col:playerCol,score:minimax(nb,aiWon?cAiW+1:cAiW,aiWon?cPlW:cPlW+1,aiWon,diffWithDepth.depth)});
    }
    for(const tr of trumpReds){
      const nb=simRemove(b,playerRow,playerCol,tr,trumpCol);
      cands.push({row:tr,col:trumpCol,score:minimax(nb,cAiW+1,cPlW,true,diffWithDepth.depth)});
    }
    if(!cands.length)return null;
    if(mustLose){
      const losers=cands.filter(c=>c.col===playerCol&&!(c.row>playerRow));
      if(losers.length>0)return losers.sort((a,b2)=>b2.score-a.score)[0];
      return cands.filter(c=>c.col===playerCol).sort((a,b2)=>b2.score-a.score)[0]||cands[0];
    }
    if(mustWin){
      const winners=cands.filter(c=>c.col===trumpCol||(c.row>playerRow));
      if(winners.length>0)return winners.sort((a,b2)=>b2.score-a.score)[0];
    }
    return cands.sort((a,b2)=>b2.score-a.score)[0];
  }

  // ── AI Power — moves own RED pieces ────────────────────────────────────────
  function aiUsePower(b,curAiW){
    if(!hasPower||aiPowerLeft<=0)return null;
    const wn=aiBidVal-curAiW,remaining=countRemaining(b);
    let bestMove=null,bestGain=0;
    for(let c=0;c<cols;c++){
      const reds=[];for(let r=0;r<rows;r++)if(b[r][c]==="red")reds.push(r);
      if(!reds.length)continue;
      for(const rr of reds){
        for(let dc=0;dc<cols;dc++){
          if(dc===c)continue;
          for(let dr=0;dr<rows;dr++){
            if(b[dr][dc]!=="empty")continue;
            const nbT=b.map(row=>[...row]);
            nbT[rr][c]="empty";nbT[dr][dc]="red";
            const gain=evalBoard(nbT,curAiW,playerWinsRef.current)-evalBoard(b,curAiW,playerWinsRef.current);
            if(gain>bestGain){bestGain=gain;bestMove={fromR:rr,fromC:c,toR:dr,toC:dc};}
          }
        }
      }
    }
    if(!bestMove||bestGain<=3||(wn<=0&&remaining>2))return null;
    const nb=b.map(row=>[...row]);
    nb[bestMove.toR][bestMove.toC]="red";
    nb[bestMove.fromR][bestMove.fromC]="empty";
    setAiPowerLeft(p=>Math.max(0,p-1));
    setBoard(nb);boardRef.current=nb;
    const pmsg=`⚡ AI POWER: RED ${COLS_LABELS[bestMove.fromC]}${bestMove.fromR+1}→${COLS_LABELS[bestMove.toC]}${bestMove.toR+1}`;
    setMessage(pmsg);
    setAiPowerAnim({from:{r:bestMove.fromR,c:bestMove.fromC},to:{r:bestMove.toR,c:bestMove.toC}});
    setTimeout(()=>setAiPowerAnim(null),1800);
    logMove({round:playerWinsRef.current+aiWinsRef.current+0.5,winner:"power",
      detail:`AI ⚡: red ${COLS_LABELS[bestMove.fromC]}${bestMove.fromR+1}→${COLS_LABELS[bestMove.toC]}${bestMove.toR+1}`},nb);
    return nb;
  }

  function aiAttack(b,curAiW){
    if(!gameActive.current)return;
    if(isOver(b)){gameActive.current=false;endGame(playerWinsRef.current,aiWinsRef.current);return;}
    Object.keys(mmCache).forEach(k=>delete mmCache[k]);
    // Try AI power BEFORE attacking
    const active=(hasPower&&aiPowerLeft>0?aiUsePower(b,curAiW):null)||b;
    let redMoves=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(active[r][c]==="red")redMoves.push({r,c});
    if(!redMoves.length){gameActive.current=false;endGame(playerWinsRef.current,aiWinsRef.current);return;}
    const myRound=roundId.current; // capture before setTimeout
    setTimeout(()=>{
      if(!gameActive.current||roundId.current!==myRound)return;
      let best=null,bestScore=-Infinity;
      for(const{r:rr,c:rc}of redMoves){
        const blues=[];for(let r=0;r<rows;r++)if(active[r][rc]==="blue")blues.push(r);
        if(!blues.length){
          const allB=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(active[r][c]==="blue")allB.push({r,c});
          if(!allB.length)continue;
          const sac=allB.sort((a,x)=>a.r-x.r)[0];
          const s=minimax(simRemove(active,rr,rc,sac.r,sac.c),curAiW+1,playerWinsRef.current,true,diffWithDepth.depth);
          if(s>bestScore){bestScore=s;best={r:rr,c:rc};}
        } else {
          const wB=blues.filter(br=>br>rr);const plPick=wB.length>0?Math.max(...wB):Math.min(...blues);const plWon=plPick>rr;
          const s=minimax(simRemove(active,rr,rc,plPick,rc),plWon?curAiW:curAiW+1,plWon?playerWinsRef.current+1:playerWinsRef.current,!plWon,diffWithDepth.depth);
          if(s>bestScore){bestScore=s;best={r:rr,c:rc};}
        }
      }
      if(!best)best=redMoves[0];
      const bluesInCol=active.filter(row=>row[best.c]==="blue").length;
      setAiSel(best);setLockedCol(best.c);busy.current=false;
      if(bluesInCol===0){
        setSacrificeMode(true);
        setMessage(`AI ATTACKS ${COLS_LABELS[best.c]}${best.r+1} — PICK ANY BLUE`);
      } else {
        setMessage(`AI ATTACKS ${COLS_LABELS[best.c]}${best.r+1} — RESPOND IN COL ${COLS_LABELS[best.c]}`);
      }
    },50);
  }

  // ── Power button handlers ───────────────────────────────────────────────────
  function activatePower(){
    if(playerPowerLeft<=0)return;
    if(phase!=="game")return;
    if(busy.current)return;        // can't use during AI animation
    if(sacrificeMode)return;       // can't use in sacrifice mode
    if(powerPhase!=="idle")return; // already in power mode
    setPowerPhase("selectPiece");
    setMessage("⚡ SELECT A BLUE PIECE TO MOVE");
  }
  function cancelPower(){
    setPowerPhase("idle");
    setPowerPiece(null);
    setMessage(turn==="player"?"YOUR TURN — SELECT A BLUE":"RESPOND TO AI ATTACK");
  }

  // ── Main click handler ──────────────────────────────────────────────────────
  function handleClick(r,c){
    if(!isClickable(r,c))return;

    // ── Power: select piece ───────────────────────────────────────────────────
    if(powerPhase==="selectPiece"){
      if(board[r][c]==="blue"){
        setPowerPiece({r,c});
        setPowerPhase("selectDest");
        setMessage(`⚡ MOVING ${COLS_LABELS[c]}${r+1} — TAP AN EMPTY SQUARE`);
      }
      return;
    }

    // ── Power: select destination ─────────────────────────────────────────────
    if(powerPhase==="selectDest"){
      if(board[r][c]==="blue"){
        // Re-pick a different piece
        setPowerPiece({r,c});
        setMessage(`⚡ MOVING ${COLS_LABELS[c]}${r+1} — TAP AN EMPTY SQUARE`);
        return;
      }
      if(board[r][c]==="empty"&&powerPiece){
        const sp={r:powerPiece.r,c:powerPiece.c}; // snapshot before clear
        const nb=boardRef.current.map(row=>[...row]);
        nb[r][c]="blue";
        nb[sp.r][sp.c]="empty";
        // Update all state atomically
        setPowerPhase("idle");
        setPowerPiece(null);
        setPlayerPowerLeft(p=>Math.max(0,p-1));
        setBoard(nb);
        boardRef.current=nb;
        busy.current=false;
        setTurn("player"); // stay on player's turn after power
        logMove({round:playerWinsRef.current+aiWinsRef.current+0.5,winner:"power",
          detail:`YOU ⚡: ${COLS_LABELS[sp.c]}${sp.r+1}→${COLS_LABELS[c]}${r+1}`},nb);
        setMessage(`⚡ MOVED TO ${COLS_LABELS[c]}${r+1} — NOW SELECT A BLUE TO ATTACK`);
      }
      return;
    }

    if(busy.current)return;
    busy.current=true;
    const curPlW=playerWinsRef.current,curAiW=aiWinsRef.current;

    // ── Sacrifice ─────────────────────────────────────────────────────────────
    if(sacrificeMode){
      const pt=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol;
      setPlayerSel({r,c});
      setMessage(pt?`YOU TRUMP ${COLS_LABELS[c]}${r+1} — YOU WIN!`:`YOU SACRIFICE ${COLS_LABELS[c]}${r+1} — AI WINS`);
      setTimeout(()=>{
        const b=boardRef.current,nb=b.map(row=>[...row]);
        nb[aiSel.r][aiSel.c]="empty";nb[r][c]="empty";
        setBoard(nb);boardRef.current=nb;
        busy.current=false;
        afterBoard(nb,pt,curAiW,curPlW);
      },800);
      return;
    }

    // ── Player attacks ────────────────────────────────────────────────────────
    if(turn==="player"){
      setPlayerSel({r,c});
      setMessage(`YOU PLAYED ${COLS_LABELS[c]}${r+1} — AI RESPONDING…`);
      setTimeout(()=>{
        const b=boardRef.current;
        const sR=[];for(let row=0;row<rows;row++)if(b[row][c]==="red")sR.push(row);
        if(sR.length===0){
          // No red in column — AI sacrifices from anywhere, player wins
          let anyR=null;
          for(let r2=0;r2<rows;r2++)for(let c2=0;c2<cols;c2++){
            if(b[r2][c2]==="red"&&(!anyR||r2<anyR.r))anyR={r:r2,c:c2};
          }
          if(!anyR){
            const nb=b.map(row=>[...row]);nb[r][c]="empty";
            setBoard(nb);boardRef.current=nb;busy.current=false;
            afterBoard(nb,true,curAiW,curPlW);return;
          }
          setAiSel(anyR);
          setMessage(`NO RED IN COL ${COLS_LABELS[c]} — AI USES ${COLS_LABELS[anyR.c]}${anyR.r+1}, YOU WIN!`);
          setTimeout(()=>{
            const b2=boardRef.current,nb=b2.map(row=>[...row]);
            nb[r][c]="empty";nb[anyR.r][anyR.c]="empty";
            setBoard(nb);boardRef.current=nb;busy.current=false;
            afterBoard(nb,true,curAiW,curPlW);
          },900);
          return;
        }
        // AI responds with minimax
        setTimeout(()=>{
          Object.keys(mmCache).forEach(k=>delete mmCache[k]);
          const resp=smartAiRespond(r,c,boardRef.current,curAiW,curPlW);
          if(!resp){
            const aiRow=sR.sort((a,b2)=>a-b2)[0];
            setAiSel({r:aiRow,c});
            setMessage(`AI RESPONDS ${COLS_LABELS[c]}${aiRow+1}`);
            setTimeout(()=>{
              const b2=boardRef.current,nb=b2.map(row=>[...row]);
              nb[r][c]="empty";nb[aiRow][c]="empty";
              setBoard(nb);boardRef.current=nb;busy.current=false;
              afterBoard(nb,r>aiRow,curAiW,curPlW);
            },700);
            return;
          }
          if(resp.col!==c){
            // Trump cross-column — AI wins
            setAiSel({r:resp.row,c:resp.col});
            setMessage(`AI TRUMP ${COLS_LABELS[resp.col]}${resp.row+1} — AI WINS!`);
            setTimeout(()=>{
              const b2=boardRef.current,nb=b2.map(row=>[...row]);
              nb[r][c]="empty";nb[resp.row][resp.col]="empty";
              setBoard(nb);boardRef.current=nb;busy.current=false;
              afterBoard(nb,false,curAiW,curPlW);
            },700);
            return;
          }
          setAiSel({r:resp.row,c});
          setMessage(`AI RESPONDS ${COLS_LABELS[c]}${resp.row+1}`);
          setTimeout(()=>{
            const b2=boardRef.current,nb=b2.map(row=>[...row]);
            nb[r][c]="empty";nb[resp.row][c]="empty";
            setBoard(nb);boardRef.current=nb;busy.current=false;
            afterBoard(nb,r>resp.row,curAiW,curPlW);
          },700);
        },50);
      },700);

    // ── Player responds to AI attack ──────────────────────────────────────────
    } else {
      setPlayerSel({r,c});
      const pt=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol&&aiSel&&aiSel.c!==trumpCol;
      setMessage(pt?`YOU TRUMP ${COLS_LABELS[c]}${r+1} — YOU WIN!`:`YOU RESPOND ${COLS_LABELS[c]}${r+1}`);
      setTimeout(()=>{
        const b=boardRef.current,nb=b.map(row=>[...row]);
        nb[aiSel.r][aiSel.c]="empty";nb[r][c]="empty";
        setBoard(nb);boardRef.current=nb;busy.current=false;
        afterBoard(nb,pt||r>aiSel.r,curAiW,curPlW);
      },900);
    }
  }

  function endGame(finalPlW,finalAiW){
    const pw=finalPlW??playerWinsRef.current,aw=finalAiW??aiWinsRef.current;
    gameActive.current=false;
    setPlayerWins(pw);setAiWins(aw);setPhase("end");setAiBidDisplay(aiBidVal);
    busy.current=false;setSacrificeMode(false);setPowerPhase("idle");setLockedCol(null);
    const{playerAward}=calcAwards(effectiveBid,pw,aiBidVal,aw);
    if(onAward)onAward(playerAward);
  }

  function restartLevel(){
    const nb=generateBoard(cols,rows);
    setBoard(nb);boardRef.current=nb;
    setPhase(hasTrump?"trump":"bid");
    setTrumpEnabled(hasTrump?null:false);setTrumpCol(null);
    setPlayerBid(0);setAiBidDisplay(null);
    setPlayerWins(0);setAiWins(0);playerWinsRef.current=0;aiWinsRef.current=0;
    setTurn("player");setPlayerSel(null);setAiSel(null);setLockedCol(null);setSacrificeMode(false);
    setPlayerPowerLeft(powerCount);setAiPowerLeft(powerCount);
    setPowerPhase("idle");setPowerPiece(null);setAiPowerAnim(null);
    setMoveHistory([]);setBoardHistory([nb.map(r=>[...r])]);setHistoryStep(0);
    roundId.current=0;gameActive.current=true;busy.current=false;
    setMessage(targetGiven?`YOUR TARGET IS ${givenTarget} — PRESS START`:hasTrump?"CHOOSE TRUMP OR NO TRUMP":"PLACE YOUR BID");
  }

  const displayBoard=historyStep>0&&boardHistory?boardHistory[Math.min(historyStep,boardHistory.length-1)]:board;

  // ── Results screen ──────────────────────────────────────────────────────────
  if(phase==="end"){
    const pw=playerWins,aw=aiWins;
    const{playerAward,aiAward}=calcAwards(effectiveBid,pw,aiBidVal,aw);
    const pDiff=Math.abs(effectiveBid-pw),aDiff=Math.abs(aiBidVal-aw);
    const AL=(a)=>a==="crown"?<span className="award-crown">👑</span>:a==="star"?<span className="award-star">⭐</span>:a==="half"?<span className="award-half">✨</span>:<span className="award-none">—</span>;
    return(
      <><div className="game-container"><div className="main-wrapper">
        <div className="panel results-panel">
          <div className="level-tag">LVL {levelId} — {lv.name} [{diff.label}]</div>
          <h1 className="title">RESULTS</h1>
          <div className="score-tally">
            <span className="tally-label">SCORE</span>
            <span className="tally-icons">{Array.from({length:Math.floor(playerCrowns)}).map((_,i)=><span key={i}>👑</span>)}{Array.from({length:Math.floor(playerStars)}).map((_,i)=><span key={i}>⭐</span>)}{(playerStars%1===0.5)&&<span>✨</span>}</span>
            <span className="tally-note">(3⭐=1👑)</span>
          </div>
          <div className="results-grid">
            <div className={`results-col ${playerAward==="crown"||playerAward==="star"?"winner-col":""}`}>
              <div className="results-name blue-text">YOU</div>
              <div className="award-display">{AL(playerAward)}</div>
              <div className="results-row"><span className="res-label">BID</span><span className="res-val blue-text">{effectiveBid}</span></div>
              <div className="results-row"><span className="res-label">WON</span><span className="res-val blue-text">{pw}</span></div>
              <div className="results-row penalty-row"><span className="res-label">DIFF</span><span className={`res-val ${pDiff===0?"good-score":""}`}>{pDiff}</span></div>
            </div>
            <div className="results-vs">VS</div>
            <div className={`results-col ${aiAward==="crown"||aiAward==="star"?"winner-col red-winner-col":""}`}>
              <div className="results-name red-text">AI BOT</div>
              <div className="award-display">{AL(aiAward)}</div>
              <div className="results-row"><span className="res-label">BID</span><span className="res-val red-text">{aiBidVal}</span></div>
              <div className="results-row"><span className="res-label">WON</span><span className="res-val red-text">{aw}</span></div>
              <div className="results-row penalty-row"><span className="res-label">DIFF</span><span className={`res-val ${aDiff===0?"good-score":""}`}>{aDiff}</span></div>
            </div>
          </div>
          <div className="results-verdict">
            {playerAward==="crown"&&aiAward==="crown"&&"👑 BOTH HIT TARGET!"}
            {playerAward==="crown"&&aiAward!=="crown"&&"👑 YOU HIT YOUR TARGET — CROWN!"}
            {aiAward==="crown"&&playerAward!=="crown"&&"🤖 AI HIT TARGET — CROWN!"}
            {playerAward==="star"&&"⭐ YOU WERE CLOSER — STAR!"}
            {aiAward==="star"&&"🤖 AI CLOSER — STAR!"}
            {playerAward==="half"&&aiAward==="half"&&"✨ EQUAL MISS — HALF STAR EACH!"}
          </div>
          <div className="button-row" style={{marginTop:20,gap:10,flexWrap:"wrap"}}>
            <button className="reset-button" onClick={onRetry}>↺ RETRY</button>
            {levelId<15&&<button className="start-button" onClick={()=>onComplete(levelId)}>NEXT ▶</button>}
            <button className="normal-button" onClick={onBack}>☰ MENU</button>
          </div>
        </div>
      </div></div></>
    );
  }

  // ── Main game UI ────────────────────────────────────────────────────────────
  const colLabels=COLS_LABELS.slice(0,cols);
  return(
    <div className="game-container"><div className="main-wrapper">
      {/* Header */}
      <div className="panel">
        <div className="level-tag">LVL {levelId} — {lv.name}</div>
        <h1 className="title" style={{marginBottom:14}}>COMPAIR AI</h1>
        {hasTrump&&(
          <div className="setup-section">
            <div className="setup-label">TRUMP</div>
            <div className="button-row">
              <button disabled={phase!=="trump"} onClick={()=>chooseTrump(false)}
                className={trumpEnabled===false?"active-button":"normal-button"}>NO TRUMP</button>
              <button disabled={phase!=="trump"} onClick={()=>chooseTrump(true)}
                className={trumpEnabled===true?"active-button":"normal-button"}>🃏 TRUMP</button>
            </div>
          </div>
        )}
        <div className="setup-section">
          <div className="setup-label">{hasTrump?"BID":"BID"}</div>
          {targetGiven?(
            <div className="target-display">
              🎯 YOUR TARGET: <span className="target-number">{givenTarget}</span>
              <button disabled={phase!=="bid"} onClick={()=>confirmBid()}
                className={phase==="bid"?"start-button":"normal-button"} style={{marginLeft:14}}>▶ START</button>
            </div>
          ):(
            <div className="button-row">
              <select disabled={phase!=="bid"} value={playerBid}
                onChange={e=>setPlayerBid(Number(e.target.value))} className="bid-select">
                {Array.from({length:Math.floor(rows*cols/2)+1},(_,n)=><option key={n} value={n}>{n}</option>)}
              </select>
              {!targetGiven&&phase==="bid"&&<span style={{fontSize:11,color:"#facc15",letterSpacing:2}}>{bidTimeLeft}s</span>}
              <button disabled={phase!=="bid"} onClick={()=>confirmBid()}
                className={phase==="bid"?"start-button":"normal-button"}>▶ START</button>
            </div>
          )}
        </div>
      </div>

      {/* Score */}
      <div className="panel score-panel">
        <div className="score-side">
          <div className="blue-text score-label">PLAYER (BLUE)</div>
          <div className="score blue-text">{playerWins}<span className="score-bid">/ {effectiveBid}</span></div>
          {playerWins>effectiveBid&&<div className="overshot-label blue-text">OVERSHOT!</div>}
          <div className="tally-mini left-tally">
            {Array.from({length:Math.floor(playerCrowns)}).map((_,i)=><span key={i}>👑</span>)}
            {Array.from({length:Math.floor(playerStars)}).map((_,i)=><span key={i}>⭐</span>)}
            {(playerStars%1===0.5)&&<span>✨</span>}
          </div>
          {hasPower&&(
            <div className="power-btn-under">
              {powerPhase!=="idle"
                ?<button className="cancel-power-button" onClick={cancelPower}>✕ CANCEL</button>
                :<button
                  disabled={playerPowerLeft<=0||phase!=="game"||busy.current||sacrificeMode}
                  className={playerPowerLeft>0&&phase==="game"&&!busy.current&&!sacrificeMode?"power-button":"disabled-button"}
                  onClick={activatePower}>⚡ ×{playerPowerLeft}</button>
              }
            </div>
          )}
        </div>
        <div className="center-col">
          <div className="vs-text">VS</div>
          {phase==="game"&&turn==="player"&&!busy.current&&powerPhase==="idle"&&(
            <div style={{fontSize:10,color:"#facc15",letterSpacing:1}}>{moveTimeLeft}s</div>
          )}
        </div>
        <div className="score-side right">
          <div className="red-text score-label">AI BOT (RED)</div>
          <div className="score red-text">{aiWins}
            <span className="score-bid">/ {(aiWins>aiBidVal||playerWins>effectiveBid)?aiBidVal:"?"}</span></div>
          {aiWins>aiBidVal&&<div className="overshot-label red-text">OVERSHOT!</div>}
          {hasPower&&(
            <div className="power-status-right">
              <span className={aiPowerLeft>0?"power-avail-label":"power-used-label red-used"}>
                ⚡ AI ×{aiPowerLeft}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Message */}
      <div className={`message ${powerPhase!=="idle"?"message-power":""}`}>{message}</div>

      {/* Trump label */}
      {hasTrump&&(
        <div className="trump-text">
          {phase==="trump"?<span className="dim">— choose trump above —</span>
            :trumpEnabled?<>TRUMP: <span className="trump-badge">{COLS_LABELS[trumpCol]}</span></>
            :<span className="no-trump">NO TRUMP</span>}
        </div>
      )}

      {/* History banner */}
      {historyStep>0&&(
        <div className="history-banner">
          📼 MOVE {historyStep}/{(boardHistory?.length||1)-1}
          <button className="history-live-btn" onClick={()=>setHistoryStep(0)}>⏭ LIVE</button>
        </div>
      )}

      {/* Board */}
      <div className="board" style={{gridTemplateColumns:`36px repeat(${cols},1fr)`,opacity:historyStep>0?0.75:1}}>
        {Array.from({length:rows},(_,i)=>{
          const r=(rows-1)-i;
          return(
            <React.Fragment key={r}>
              <div className="row-number">{r+1}</div>
              {displayBoard[r].map((cell,c)=>{
                const s=getCellState(r,c);
                const isPS=playerSel&&playerSel.r===r&&playerSel.c===c;
                const isAS=aiSel&&aiSel.r===r&&aiSel.c===c;
                const isPP=powerPiece&&powerPiece.r===r&&powerPiece.c===c;
                const isAPF=aiPowerAnim?.from?.r===r&&aiPowerAnim?.from?.c===c;
                const isAPT=aiPowerAnim?.to?.r===r&&aiPowerAnim?.to?.c===c;
                const isTrumpC=hasTrump&&trumpEnabled&&trumpCol!==null&&c===trumpCol;
                const cls=["cell",cell,s,
                  isPS?"sel-player":"",isAS?"sel-ai":"",isPP?"power-selected":"",
                  isAPF?"power-from":"",isAPT?"power-to":"",
                  isTrumpC&&cell!=="empty"?"trump-cell":"",
                ].filter(Boolean).join(" ");
                return(
                  <div key={c} className={isTrumpC?"col-slot trump-col-slot":"col-slot"}>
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

      {/* Nav bar */}
      <div className="ingame-nav">
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <button className="nav-btn" onClick={()=>setHistoryStep(1)} disabled={historyStep===1||!boardHistory||boardHistory.length<=1} title="First">⏮</button>
          <button className="nav-btn" onClick={()=>{if(historyStep===0)setHistoryStep(Math.max(1,(boardHistory?.length||1)-1));else setHistoryStep(s=>Math.max(1,s-1));}} disabled={!boardHistory||boardHistory.length<=1} title="Back">◀◀</button>
          <span className="nav-count">{historyStep===0?`LIVE`:`${historyStep}/${(boardHistory?.length||1)-1}`}</span>
          <button className="nav-btn" onClick={()=>setHistoryStep(s=>s>=(boardHistory?.length||1)-1?0:s+1)} disabled={historyStep===0} title="Fwd">▶▶</button>
          <button className="nav-btn" onClick={()=>setHistoryStep(0)} disabled={historyStep===0} title="Live">⏭</button>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button className="reset-button" onClick={onRetry}>↺ RETRY</button>
          <button className="normal-button" onClick={onBack}>☰ MENU</button>
        </div>
      </div>
    </div></div>
  );
}

// ─── ROOT APP ─────────────────────────────────────────────────────────────────
export default function App(){
  const [screen,setScreen]=useState("levels");
  const [currentLevel,setCurrentLevel]=useState(1);
  const [completed,setCompleted]=useState([]);
  const [restartKey,setRestartKey]=useState(0);
  const [difficulty,setDifficulty]=useState("medium");
  const [playerStars,setPlayerStars]=useState(0);
  const [playerCrowns,setPlayerCrowns]=useState(0);
  const [crownAnim,setCrownAnim]=useState(false);

  function selectLevel(id){setCurrentLevel(id);setRestartKey(k=>k+1);setScreen("game");}
  function goBack(){setScreen("levels");}
  function retryLevel(){setRestartKey(k=>k+1);}
  function completeLevel(id){
    setCompleted(p=>p.includes(id)?p:[...p,id]);
    if(id<15){setCurrentLevel(id+1);setRestartKey(k=>k+1);}
    else setScreen("levels");
  }
  function handleAward(award){
    if(award==="crown"){setPlayerCrowns(c=>c+1);}
    else if(award==="star"){
      setPlayerStars(s=>{const n=s+1;if(n>=3){setCrownAnim(true);setTimeout(()=>setCrownAnim(false),2000);setPlayerCrowns(c=>c+1);return n-3;}return n;});
    } else if(award==="half"){
      setPlayerStars(s=>{const n=s+0.5;if(n>=3){setCrownAnim(true);setTimeout(()=>setCrownAnim(false),2000);setPlayerCrowns(c=>c+1);return n-3;}return n;});
    }
  }

  return(
    <>
      {screen==="levels"&&(
        <LevelSelect onSelect={selectLevel} completedLevels={completed}
          playerStars={playerStars} playerCrowns={playerCrowns}
          onTutorial={()=>setScreen("tutorial")}
          onAiVsAi={()=>setScreen("aivsai")}/>
      )}
      {screen==="tutorial"&&<TutorialScreen onComplete={()=>setScreen("levels")} onSkip={()=>setScreen("levels")}/>}
      {screen==="aivsai"&&<AiVsAiScreen onBack={()=>setScreen("levels")}/>}
      {screen==="game"&&(
        <Game key={`${currentLevel}-${restartKey}`}
          levelId={currentLevel} difficulty={difficulty}
          onBack={goBack} onRetry={retryLevel} onComplete={completeLevel}
          onAward={handleAward} playerStars={playerStars} playerCrowns={playerCrowns}/>
      )}
      {crownAnim&&(
        <div className="crown-anim-overlay">
          <div className="crown-anim-text">⭐⭐⭐ → 👑</div>
          <div className="crown-anim-sub">3 STARS = 1 CROWN!</div>
        </div>
      )}
    </>
  );
}