// Next, React
import { FC, useState, useEffect, useRef } from 'react';
import pkg from '../../../package.json';
import useSound from 'use-sound';

// Import sound files directly (Next.js bundles them)
// Use public URL paths to avoid TypeScript module errors for media files
const takeoffSound = '/assets/sounds/takeoff.mp3';     // whoosh / launch
const cashoutSound = '/assets/sounds/cashout.mp3';     // ka-ching / win
const crashSound = '/assets/sounds/crash.mp3';         // explosion / impact

// ❌ DO NOT EDIT ANYTHING ABOVE THIS LINE

export const HomeView: FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      <header className="flex items-center justify-center border-b border-white/10 py-3">
        <div className="flex items-center gap-2 rounded-full bg-white/5 px-2 py-1 text-[11px]">
          <button className="rounded-full bg-slate-900 px-3 py-1 font-semibold text-white text-xs">Feed</button>
          <button className="rounded-full px-3 py-1 text-slate-400 text-xs">Casino</button>
          <button className="rounded-full px-3 py-1 text-slate-400 text-xs">Kids</button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-3">
        <div className="relative aspect-[9/16] w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-slate-950 shadow-[0_0_40px_rgba(56,189,248,0.25)]">
          <div className="flex items-center justify-between px-3 py-2 text-[10px] text-slate-400">
            <span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase tracking-wide font-bold">Scrolly Game</span>
            <span className="text-[9px] opacity-70">#NoCodeJam</span>
          </div>
          <div className="flex h-[calc(100%-26px)] flex-col items-center justify-start px-3 pb-3 pt-1">
            <GameSandbox />
          </div>
        </div>
      </main>

      <footer className="flex h-5 items-center justify-center border-t border-white/10 px-2 text-[9px] text-slate-500">
        <span>Scrolly · v{pkg.version}</span>
      </footer>
    </div>
  );
};

// 👉 THIS IS THE ONLY PART YOU EDIT FOR THE JAM 👈
const GameSandbox: FC = () => {
  const [balance, setBalance] = useState(1000.00);
  const [bet, setBet] = useState(10);
  const [multiplier, setMultiplier] = useState(1.00);
  const [gameState, setGameState] = useState<'IDLE' | 'RUNNING' | 'CRASHED'>('IDLE');
  const [hasCashedOut, setHasCashedOut] = useState(false);
  const [winAmount, setWinAmount] = useState(0);
  const [history, setHistory] = useState<number[]>([]); // Start empty – fill on crashes
  const [pathPoints, setPathPoints] = useState<{ x: number; y: number }[]>([]);
  const [balanceFlash, setBalanceFlash] = useState<'none' | 'win' | 'loss'>('none');
  const [volume] = useState(0.7); // Fixed for production – can be made configurable later

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const crashPointRef = useRef<number>(1.00);
  const svgRef = useRef<SVGSVGElement>(null);

  const [playTakeoff] = useSound(takeoffSound, { volume });
  const [playCashout] = useSound(cashoutSound, { volume });
  const [playCrash] = useSound(crashSound, { volume });

  const generateCrashPoint = (): number => {
    const rand = Math.random();
    return Math.max(1.00, parseFloat((-Math.log(1 - rand) / 0.045).toFixed(2))); // Slightly higher edge
  };

  const startGame = () => {
    if (balance < bet || gameState !== 'IDLE') return;

    setBalance((prev) => prev - bet);
    setBalanceFlash('loss');
    setMultiplier(1.00);
    setHasCashedOut(false);
    setWinAmount(0);
    setGameState('RUNNING');
    setPathPoints([]);

    playTakeoff();

    crashPointRef.current = generateCrashPoint();

    let currentMult = 1.00;
    let lastUpdate = Date.now();

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const delta = Math.min((now - lastUpdate) / 1000, 0.1);
      lastUpdate = now;

      currentMult *= Math.exp(0.11 * delta);

      setMultiplier((prev) => {
        const newMult = parseFloat(currentMult.toFixed(2));

        const bottomPercent = 12 + Math.log(newMult + 1) * 24;
        const leftPercent = 5 + Math.log(newMult + 1) * 18;

        const x = (leftPercent / 100) * 300;
        const y = (1 - bottomPercent / 100) * 400;

        setPathPoints((prev) => [...prev, { x, y }].slice(-80));

        if (newMult >= crashPointRef.current) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setGameState('CRASHED');
          playCrash();

          // Only add if not already the last one (prevents duplicates)
          setHistory((prev) => {
            if (prev.length > 0 && prev[0] === newMult) return prev;
            return [newMult, ...prev].slice(0, 12);
          });

          setTimeout(() => {
            setGameState('IDLE');
            setPathPoints([]);
          }, 3200);
          return newMult;
        }
        return newMult;
      });
    }, 50);
  };

  const cashOut = () => {
    if (gameState !== 'RUNNING' || hasCashedOut) return;

    const win = parseFloat((bet * multiplier).toFixed(2));
    setWinAmount(win);
    setBalance((prev) => prev + win);
    setBalanceFlash('win');
    setHasCashedOut(true);

    playCashout();
  };

  useEffect(() => {
    if (balanceFlash !== 'none') {
      const timer = setTimeout(() => setBalanceFlash('none'), 600);
      return () => clearTimeout(timer);
    }
  }, [balanceFlash]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const pointsToString = pathPoints.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="flex h-full w-full flex-col font-sans text-white select-none">
      {/* History – show latest on left */}
      <div className="flex gap-1.5 px-2 py-2 overflow-x-auto mb-1 scrollbar-thin scrollbar-thumb-slate-700/40">
        {history.map((val, i) => (
          <span
            key={i}
            className={`text-xs font-bold px-2.5 py-1 rounded-full border border-white/20 whitespace-nowrap flex-shrink-0 shadow-sm ${
              i === 0 ? 'ring-2 ring-indigo-500/50' : ''
            } ${
              val >= 10 ? 'text-yellow-300 bg-yellow-950/40' :
              val >= 3  ? 'text-purple-300 bg-purple-950/40' :
              val >= 2  ? 'text-indigo-300 bg-indigo-950/40' :
                          'text-cyan-300 bg-cyan-950/40'
            }`}
          >
            {val.toFixed(2)}×
          </span>
        ))}
      </div>

      {/* Graph Area */}
      <div className="relative flex-1 bg-gradient-to-b from-black/50 to-black/80 rounded-2xl border border-white/10 overflow-hidden">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'linear-gradient(to right, #aaa 1px, transparent 1px), linear-gradient(to bottom, #aaa 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />

        <div className="absolute left-3 top-4 bottom-4 flex flex-col justify-between text-xs text-slate-400 font-bold pointer-events-none">
          <span>10×</span><span>5×</span><span>3×</span><span>2×</span><span>1×</span>
        </div>

        {gameState === 'RUNNING' && pathPoints.length > 1 && (
          <svg ref={svgRef} className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 300 400" preserveAspectRatio="none">
            <polyline points={pointsToString} fill="none" stroke="rgba(59, 130, 246, 0.65)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={pointsToString} fill="none" stroke="rgba(59, 130, 246, 0.25)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" filter="url(#glow)" />
            <defs>
              <filter id="glow">
                <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          </svg>
        )}

        <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
          <h2
            className={`text-7xl font-black tracking-tighter transition-all duration-150 drop-shadow-lg ${
              gameState === 'CRASHED' ? 'text-red-500 animate-pulse scale-110' :
              hasCashedOut ? 'text-emerald-400 scale-105' :
              'text-white'
            }`}
          >
            {multiplier.toFixed(2)}×
          </h2>

          {hasCashedOut && gameState === 'RUNNING' && (
            <p className="text-emerald-400 font-bold text-lg mt-4 animate-pulse tracking-wide">
              ✓ Secured ◎{winAmount.toFixed(1)}
            </p>
          )}

          {gameState === 'CRASHED' && (
            <div className="flex flex-col items-center gap-1">
              <p className="text-red-500 font-black text-2xl uppercase mt-4 animate-bounce tracking-widest">
                ✕ CRASHED
              </p>
              {hasCashedOut && (
                <p className="text-emerald-300 text-base">
                  Win saved!
                </p>
              )}
            </div>
          )}
        </div>

        {gameState === 'RUNNING' && (
          <div
            className="absolute text-6xl transition-all duration-100 ease-out z-30 drop-shadow-2xl"
            style={{
              bottom: `${12 + Math.log(multiplier + 1) * 24}%`,
              left: `${5 + Math.log(multiplier + 1) * 18}%`,
              transform: `rotate(${Math.min((multiplier - 1) * 1.8, 40)}deg)`,
            }}
          >
            ✈️
            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-28 h-28 bg-gradient-to-t from-orange-600/70 via-red-700/50 to-transparent rounded-full blur-3xl opacity-80 animate-ping" style={{ animationDuration: '1.3s' }} />
            <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-20 h-48 bg-gradient-to-t from-orange-500/60 to-transparent blur-2xl opacity-70 animate-pulse" />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="py-4 px-4 space-y-4">
        <div className="flex justify-between items-center">
          <span className="text-sm text-slate-400 uppercase tracking-wider font-semibold">Credits</span>
          <span
            className={`text-3xl font-black font-mono transition-colors duration-600 ${
              balanceFlash === 'win' ? 'text-emerald-300 animate-flash-win' :
              balanceFlash === 'loss' ? 'text-red-400 animate-flash-loss' :
              'text-emerald-400'
            }`}
          >
            ◎ {balance.toFixed(1)}
          </span>
        </div>

        {/* Bet selector with presets */}
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-black/60 rounded-2xl px-4 py-3">
            <button onClick={() => setBet((b) => Math.max(1, b - 10))} className="text-3xl font-bold text-slate-300 px-5 active:scale-95">−</button>
            <span className="font-mono text-3xl font-black bg-black/50 px-10 py-2 rounded-xl">{bet}</span>
            <button onClick={() => setBet((b) => Math.min(balance, b + 10))} className="text-3xl font-bold text-slate-300 px-5 active:scale-95">+</button>
          </div>

          <div className="flex gap-2 justify-center flex-wrap">
            {[10, 50, 100, 500].map((val) => (
              <button
                key={val}
                onClick={() => setBet(val)}
                className={`px-4 py-1.5 text-sm font-medium rounded-full border transition-all ${
                  bet === val
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-black/40 border-slate-600 text-slate-300 hover:bg-slate-800'
                }`}
              >
                ◎{val}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Button */}
      <div className="px-4 pb-6">
        {gameState === 'IDLE' ? (
          <button
            onClick={startGame}
            disabled={balance < bet}
            className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 py-6 rounded-2xl text-2xl font-black uppercase shadow-2xl active:scale-[0.97] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            <span>🚀 BET ◎{bet} – LAUNCH</span>
          </button>
        ) : gameState === 'RUNNING' && !hasCashedOut ? (
          <button
            onClick={cashOut}
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-black py-6 rounded-2xl text-2xl font-black uppercase shadow-2xl active:scale-[0.97] transition-all flex items-center justify-center gap-2"
          >
            <span>💰 CASH OUT ◎{(bet * multiplier).toFixed(1)}</span>
          </button>
        ) : gameState === 'RUNNING' ? (
          <div className="w-full bg-emerald-900/50 text-emerald-300 py-6 rounded-2xl text-2xl font-black uppercase text-center cursor-wait">
            ✓ CASHED ◎{winAmount.toFixed(1)} – Watching...
          </div>
        ) : (
          <div className="w-full bg-red-900/50 text-red-300 py-6 rounded-2xl text-2xl font-black uppercase text-center cursor-wait animate-pulse">
            ✕ CRASHED – Resetting...
          </div>
        )}
      </div>

      <p className="text-center text-[9px] text-slate-600 mt-1 uppercase tracking-widest">
        Aviator-Style • Solana Jam
      </p>
    </div>
  );
};

export default HomeView;