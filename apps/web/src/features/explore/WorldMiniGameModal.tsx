import React, { useEffect, useRef, useState } from 'react';
import type { WorldInteractableSpec } from '../../lib/worldLandmarks.ts';
import { ClockIcon } from '../../shared/components/UiIcons.tsx';
import { VirtualJoystick } from '../../shared/components/VirtualJoystick.tsx';

export interface MiniGameReward {
  title: string;
  summary: string;
  emoji: string;
  coins: number;
}

interface WorldMiniGameModalProps {
  spec: WorldInteractableSpec;
  companionName: string;
  cooldownRemainingSec?: number;
  onClose: () => void;
  onComplete: (reward: MiniGameReward) => void;
}

export function isInteractiveActivity(spec: WorldInteractableSpec): boolean {
  const k = spec.iconKey ?? '';
  return (
    k === 'arcade_cabinet' ||
    k === 'claw_machine' ||
    k === 'fountain' ||
    k === 'slide' ||
    k === 'swing_set' ||
    k === 'sandcastle' ||
    k === 'mushroom' ||
    k === 'fruit_stall' ||
    k === 'flower_stall' ||
    k === 'bakery_stall' ||
    k === 'trinket_stall'
  );
}

/* ==================== ARCADE GAME 1: WORD SCRAMBLE PUZZLE ==================== */
const WORD_POOL: Array<{ word: string; hint: string }> = [
  { word: 'LANTERN', hint: 'Glowing warm light along the plaza' },
  { word: 'DRAGON', hint: 'Fluffy lava-born fantasy companion' },
  { word: 'CRYSTAL', hint: 'Sparkling gemstone found in caves' },
  { word: 'POPSICLE', hint: 'Frosty Starlight Arcade treat on a stick' },
  { word: 'MEADOW', hint: 'Sunlit grassy field for picnics' },
  { word: 'FOUNTAIN', hint: 'Running turquoise water centerpiece' },
  { word: 'COMPASS', hint: 'Brass explorer tool that points north' },
  { word: 'RAINBOW', hint: 'Colorful pastel arch in the sky' },
  { word: 'UNICORN', hint: 'Royal starry alicorn companion' },
  { word: 'BERRY', hint: 'Sweet woodland fruit treat' },
  { word: 'MARKET', hint: 'Bustling cobblestone stalls & vendors' },
  { word: 'BRIDGE', hint: 'Arched timber walkway over a stream' },
];

function scrambleLetters(word: string): Array<{ id: number; ch: string }> {
  const arr = word.split('').map((ch, idx) => ({ id: idx, ch }));
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.map((a) => a.ch).join('') !== word) break;
  }
  return arr;
}

const WordPuzzleGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const [deck] = useState(() => {
    const copy = WORD_POOL.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 3);
  });
  const [round, setRound] = useState(0);
  const [tiles, setTiles] = useState(() => scrambleLetters(deck[0].word));
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);
  const [done, setDone] = useState(false);

  const target = deck[round];
  const currentGuess = pickedIds.map((id) => tiles.find((t) => t.id === id)?.ch ?? '').join('');

  const pickTile = (id: number) => {
    if (done || pickedIds.includes(id)) return;
    const next = [...pickedIds, id];
    setPickedIds(next);
    const guess = next.map((pid) => tiles.find((t) => t.id === pid)?.ch ?? '').join('');
    if (guess.length === target.word.length) {
      if (guess === target.word) {
        const nextSolved = solvedCount + 1;
        setSolvedCount(nextSolved);
        window.setTimeout(() => {
          if (round + 1 >= deck.length) {
            setDone(true);
          } else {
            const nr = round + 1;
            setRound(nr);
            setTiles(scrambleLetters(deck[nr].word));
            setPickedIds([]);
            setShowHint(false);
          }
        }, 420);
      } else {
        setWrongShake(true);
        window.setTimeout(() => {
          setWrongShake(false);
          setPickedIds([]);
        }, 520);
      }
    }
  };

  const revealOneLetter = () => {
    setShowHint(true);
    const neededIdx = pickedIds.length;
    if (neededIdx < target.word.length) {
      const neededCh = target.word[neededIdx];
      const match = tiles.find((t) => t.ch === neededCh && !pickedIds.includes(t.id));
      if (match) pickTile(match.id);
    }
  };

  if (done) {
    return (
      <div className="minigame-inner">
        <div className="mg-big-emoji">🔤🏆</div>
        <h4 style={{ margin: 0 }}>Word Master! ({solvedCount}/{deck.length} Solved)</h4>
        <p className="mg-hint">Unscrambled every glowing fantasy word in {title}!</p>
        <button
          type="button"
          className="mg-primary-btn"
          onClick={() =>
            onFinish({
              title,
              summary: `Solved ${solvedCount}/${deck.length} Word Puzzles on ${title} (+35 Star Tokens)!`,
              emoji: '🔤',
              coins: 35,
            })
          }
        >
          Claim +35 Star Tokens ✨
        </button>
      </div>
    );
  }

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">🔤 Word {round + 1} / {deck.length}</span>
        <span className="mg-pill">✨ Solved: {solvedCount}</span>
      </div>
      <div className={`mg-word-slots ${wrongShake ? 'shake' : ''}`}>
        {target.word.split('').map((_, idx) => (
          <span key={idx} className={`mg-word-slot ${currentGuess[idx] ? 'filled' : ''}`}>
            {currentGuess[idx] ?? ''}
          </span>
        ))}
      </div>
      <p className="mg-hint">{showHint ? `💡 Hint: ${target.hint}` : 'Tap the letter tiles in order to spell the hidden word!'}</p>
      <div className="mg-letter-bank">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`mg-letter-tile ${pickedIds.includes(t.id) ? 'used' : ''}`}
            disabled={pickedIds.includes(t.id)}
            onClick={() => pickTile(t.id)}
          >
            {t.ch}
          </button>
        ))}
      </div>
      <div className="mg-claw-controls">
        <button type="button" className="mg-dir-btn" onClick={() => setPickedIds((p) => p.slice(0, -1))}>
          ⌫ Undo
        </button>
        <button type="button" className="mg-dir-btn" onClick={() => setTiles((prev) => scrambleLetters(prev.map((x) => x.ch).join('')))}>
          🔀 Shuffle
        </button>
        <button type="button" className="mg-dir-btn" onClick={revealOneLetter}>
          💡 Hint
        </button>
      </div>
    </div>
  );
};

/* ==================== ARCADE GAME 2: MEMORY CARD MATCH ==================== */
const MEMORY_ICONS = ['🐰', '🐉', '🦄', '🦊', '🍄', '💎'];

const MemoryMatchGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const [cards] = useState(() => {
    const pairs = [...MEMORY_ICONS, ...MEMORY_ICONS].map((emoji, idx) => ({ id: idx, emoji }));
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    return pairs;
  });
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<string>>(() => new Set());
  const [moves, setMoves] = useState(0);
  const lockRef = useRef(false);

  const flipCard = (id: number) => {
    if (lockRef.current || flipped.includes(id)) return;
    const card = cards.find((c) => c.id === id);
    if (!card || matched.has(card.emoji)) return;
    const next = [...flipped, id];
    setFlipped(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      const [c1, c2] = next.map((cid) => cards.find((x) => x.id === cid)!);
      if (c1.emoji === c2.emoji) {
        setMatched((prev) => new Set(prev).add(c1.emoji));
        setFlipped([]);
      } else {
        lockRef.current = true;
        window.setTimeout(() => {
          setFlipped([]);
          lockRef.current = false;
        }, 620);
      }
    }
  };

  const won = matched.size === MEMORY_ICONS.length;
  const rewardCoins = Math.max(20, 48 - moves * 2);

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">🧩 Pairs: {matched.size}/{MEMORY_ICONS.length}</span>
        <span className="mg-pill">👣 Moves: {moves}</span>
      </div>
      {!won ? (
        <div className="mg-memory-grid">
          {cards.map((c) => {
            const isOpen = flipped.includes(c.id) || matched.has(c.emoji);
            return (
              <button
                key={c.id}
                type="button"
                className={`mg-mem-card ${isOpen ? 'open' : ''} ${matched.has(c.emoji) ? 'matched' : ''}`}
                onClick={() => flipCard(c.id)}
              >
                {isOpen ? c.emoji : '✦'}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mg-finish-card compact">
          <div className="mg-big-emoji">🧩🏆</div>
          <h4>All Pairs Matched in {moves} Moves!</h4>
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title,
                summary: `Cleared ${title} in ${moves} moves (+${rewardCoins} Star Tokens)!`,
                emoji: '🧩',
                coins: rewardCoins,
              })
            }
          >
            Claim +{rewardCoins} Tokens ✨
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== ARCADE GAME 3: MOONLIGHT RHYTHM SIMON SAYS ==================== */
const SIMON_PADS = [
  { id: 0, label: 'Cyan', color: '#3AD8FF', emoji: '💎' },
  { id: 1, label: 'Pink', color: '#FF6CB8', emoji: '🌸' },
  { id: 2, label: 'Gold', color: '#FFD24A', emoji: '⭐' },
  { id: 3, label: 'Violet', color: '#A06BFF', emoji: '🔮' },
];

const SimonRhythmGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const [seq, setSeq] = useState<number[]>(() => [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)]);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [showing, setShowing] = useState(true);
  const [inputIdx, setInputIdx] = useState(0);
  const [won, setWon] = useState(false);
  const [status, setStatus] = useState('Watch the glowing neon sequence...');

  const playSequence = (targetSeq: number[]) => {
    setShowing(true);
    setStatus('Watch the glowing neon sequence...');
    targetSeq.forEach((pad, idx) => {
      window.setTimeout(() => setLitPad(pad), 420 + idx * 540);
      window.setTimeout(() => setLitPad(null), 780 + idx * 540);
    });
    window.setTimeout(() => {
      setShowing(false);
      setInputIdx(0);
      setStatus(`Your turn! Repeat ${targetSeq.length} beats`);
    }, 450 + targetSeq.length * 540);
  };

  useEffect(() => {
    playSequence(seq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pressPad = (padId: number) => {
    if (showing || won) return;
    setLitPad(padId);
    window.setTimeout(() => setLitPad(null), 200);
    if (padId !== seq[inputIdx]) {
      setStatus('Oops! Watch again carefully~');
      playSequence(seq);
      return;
    }
    const nextIdx = inputIdx + 1;
    if (nextIdx >= seq.length) {
      if (seq.length >= 5) {
        setWon(true);
      } else {
        const nextSeq = [...seq, Math.floor(Math.random() * 4)];
        setSeq(nextSeq);
        setStatus('Nice rhythm!! Next round...');
        window.setTimeout(() => playSequence(nextSeq), 520);
      }
    } else {
      setInputIdx(nextIdx);
    }
  };

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">🎵 Round: {seq.length - 1}/4</span>
        <span className="mg-pill">{status}</span>
      </div>
      {!won ? (
        <div className="mg-simon-grid">
          {SIMON_PADS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`mg-simon-pad ${litPad === p.id ? 'lit' : ''}`}
              style={{ background: p.color }}
              onClick={() => pressPad(p.id)}
              disabled={showing}
            >
              <span>{p.emoji}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mg-finish-card compact">
          <div className="mg-big-emoji">🎵🏆</div>
          <h4>Perfect Neon Rhythm!</h4>
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title,
                summary: `Mastered all 4 rhythm rounds on ${title} (+35 Star Tokens)!`,
                emoji: '🎵',
                coins: 35,
              })
            }
          >
            Claim +35 Tokens ✨
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== ARCADE GAME 4: RETRO NEON BRICK BREAKER (PLAYABLE CANVAS!) ==================== */
const BrickBreakerGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef(150);
  const stickXRef = useRef(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<'win' | 'over' | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || done) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 200;
    const paddleW = 72;
    let bx = W / 2;
    let by = H - 36;
    let vx = 2.4;
    let vy = -2.5;
    let localScore = 0;

    const colors = ['#FF6CB8', '#FFD24A', '#4CE2FF', '#A06BFF'];
    const bricks: Array<{ x: number; y: number; w: number; h: number; c: string; alive: boolean }> = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        bricks.push({ x: 14 + c * 49, y: 18 + r * 20, w: 43, h: 14, c: colors[(r + c) % colors.length], alive: true });
      }
    }

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (Math.abs(stickXRef.current) > 0.05) {
        paddleXRef.current = Math.max(38, Math.min(282, paddleXRef.current + stickXRef.current * 5.2));
      }
      bx += vx;
      by += vy;
      if (bx < 7 || bx > W - 7) vx = -vx;
      if (by < 7) vy = -vy;

      const px = paddleXRef.current;
      if (by >= H - 22 && by <= H - 10 && bx >= px - paddleW / 2 - 6 && bx <= px + paddleW / 2 + 6 && vy > 0) {
        vy = -Math.abs(vy);
        vx = ((bx - px) / (paddleW / 2)) * 3.1;
      }

      for (const b of bricks) {
        if (!b.alive) continue;
        if (bx >= b.x - 4 && bx <= b.x + b.w + 4 && by >= b.y - 4 && by <= b.y + b.h + 4) {
          b.alive = false;
          vy = -vy;
          localScore += 15;
          setScore(localScore);
          break;
        }
      }

      if (bricks.every((b) => !b.alive)) {
        cancelAnimationFrame(raf);
        setDone('win');
        return;
      }
      if (by > H + 12) {
        cancelAnimationFrame(raf);
        setDone('over');
        return;
      }

      ctx.fillStyle = '#141030';
      ctx.fillRect(0, 0, W, H);
      for (const b of bricks) {
        if (!b.alive) continue;
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 5);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(px - paddleW / 2, H - 18, paddleW, 9, 5);
      ctx.fill();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [done]);

  const moveToClientX = (clientX: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((clientX - rect.left) / rect.width) * 320;
    paddleXRef.current = Math.max(38, Math.min(282, x));
  };

  const coins = Math.max(15, Math.min(55, Math.round(score / 6) + 15));

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">🧱 Score: {score}</span>
        <span className="mg-pill">Drag or tap Left/Right to steer!</span>
      </div>
      {!done ? (
        <>
          <canvas
            ref={canvasRef}
            width={320}
            height={200}
            className="mg-canvas"
            onPointerMove={(e) => moveToClientX(e.clientX)}
            onPointerDown={(e) => moveToClientX(e.clientX)}
          />
          <div className="mg-claw-controls">
            <VirtualJoystick
              size={84}
              knobSize={36}
              className="mg-joystick"
              ariaLabel="Steer paddle"
              onChange={(v) => {
                stickXRef.current = v.x;
              }}
            />
          </div>
        </>
      ) : (
        <div className="mg-finish-card compact">
          <div className="mg-big-emoji">{done === 'win' ? '🧱🏆' : '⭐'}</div>
          <h4>{done === 'win' ? 'All Bricks Smashed!' : `Nice Run! Score: ${score}`}</h4>
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title,
                summary: `Scored ${score} pts in ${title} (+${coins} Star Tokens)!`,
                emoji: '🧱',
                coins,
              })
            }
          >
            Claim +{coins} Tokens ✨
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== ARCADE GAME 5: RETRO PIXEL NEON SNAKE ==================== */
const NeonSnakeGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const GRID = 11;
  const [snake, setSnake] = useState<Array<[number, number]>>([[5, 5], [4, 5], [3, 5]]);
  const [food, setFood] = useState<[number, number]>([8, 5]);
  const dirRef = useRef<[number, number]>([1, 0]);
  const [eaten, setEaten] = useState(0);
  const [over, setOver] = useState(false);

  const setDir = (dx: number, dy: number) => {
    if (dirRef.current[0] === -dx && dirRef.current[1] === -dy) return;
    dirRef.current = [dx, dy];
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') setDir(0, -1);
      else if (e.key === 'ArrowDown' || e.key === 's') setDir(0, 1);
      else if (e.key === 'ArrowLeft' || e.key === 'a') setDir(-1, 0);
      else if (e.key === 'ArrowRight' || e.key === 'd') setDir(1, 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (over) return;
    const iv = window.setInterval(() => {
      setSnake((prev) => {
        const [hx, hy] = prev[0];
        const nx = (hx + dirRef.current[0] + GRID) % GRID;
        const ny = (hy + dirRef.current[1] + GRID) % GRID;
        if (prev.some(([sx, sy]) => sx === nx && sy === ny)) {
          setOver(true);
          return prev;
        }
        const next: Array<[number, number]> = [[nx, ny], ...prev];
        if (nx === food[0] && ny === food[1]) {
          setEaten((c) => c + 1);
          setFood([Math.floor(Math.random() * GRID), Math.floor(Math.random() * GRID)]);
        } else {
          next.pop();
        }
        return next;
      });
    }, 220);
    return () => window.clearInterval(iv);
  }, [food, over]);

  const coins = Math.max(15, Math.min(55, 15 + eaten * 6));
  const snakeSet = new Set(snake.map(([x, y]) => `${x},${y}`));

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">🐍 Berries: {eaten}</span>
        <button type="button" className="mg-pill" style={{ cursor: 'pointer', border: 'none' }} onClick={() => setOver(true)}>
          Cash Out +{coins} ✨
        </button>
      </div>
      {!over ? (
        <>
          <div className="mg-snake-board">
            {Array.from({ length: GRID * GRID }).map((_, idx) => {
              const x = idx % GRID;
              const y = Math.floor(idx / GRID);
              const isHead = snake[0][0] === x && snake[0][1] === y;
              const isBody = !isHead && snakeSet.has(`${x},${y}`);
              const isFood = food[0] === x && food[1] === y;
              return (
                <div
                  key={idx}
                  className={`mg-snake-cell ${isHead ? 'head' : isBody ? 'body' : isFood ? 'food' : ''}`}
                />
              );
            })}
          </div>
          <div className="mg-claw-controls">
            <VirtualJoystick
              size={92}
              knobSize={38}
              className="mg-joystick"
              ariaLabel="Steer neon snake"
              onChange={(v) => {
                if (Math.hypot(v.x, v.y) < 0.25) return;
                if (Math.abs(v.x) > Math.abs(v.y)) {
                  setDir(v.x > 0 ? 1 : -1, 0);
                } else {
                  setDir(0, v.y > 0 ? 1 : -1);
                }
              }}
            />
          </div>
        </>
      ) : (
        <div className="mg-finish-card compact">
          <div className="mg-big-emoji">🐍🏆</div>
          <h4>Collected {eaten} Golden Berries!</h4>
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title,
                summary: `Ate ${eaten} berries in ${title} (+${coins} Star Tokens)!`,
                emoji: '🐍',
                coins,
              })
            }
          >
            Claim +{coins} Tokens ✨
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== ARCADE GAME 6: STAR HOPPER CATCHER ==================== */
const StarCatcherGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const [timeLeft, setTimeLeft] = useState(12);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [done, setDone] = useState(false);
  const [targets, setTargets] = useState<Array<{ id: number; x: number; y: number; good: boolean; emoji: string; pts: number }>>([]);
  const nextId = useRef(1);

  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setDone(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [done]);

  useEffect(() => {
    if (done) return;
    const spawn = () => {
      const r = Math.random();
      const good = r > 0.22;
      const emoji = !good ? '☄️' : r > 0.78 ? '💎' : '⭐';
      const pts = !good ? -10 : r > 0.78 ? 25 : 10;
      const id = nextId.current++;
      setTargets((prev) => [
        ...prev.slice(-6),
        { id, x: 12 + Math.random() * 74, y: 14 + Math.random() * 68, good, emoji, pts },
      ]);
    };
    spawn();
    const iv = window.setInterval(spawn, 620);
    return () => window.clearInterval(iv);
  }, [done]);

  const hit = (t: (typeof targets)[number]) => {
    if (done) return;
    setTargets((prev) => prev.filter((x) => x.id !== t.id));
    setScore((s) => Math.max(0, s + t.pts));
    setCombo((c) => (t.good ? c + 1 : 0));
  };

  const earnedCoins = Math.max(10, Math.min(60, Math.round(score / 4) + 10));

  return (
    <div className="minigame-inner">
      <div className="minigame-hud">
        <span className="mg-pill">⭐ Score: {score}</span>
        <span className="mg-pill">🔥 Combo: {combo}x</span>
        <span className="mg-pill">⏱️ {timeLeft}s</span>
      </div>
      <div className="mg-arcade-arena">
        {!done ? (
          targets.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`mg-star-target ${t.good ? 'good' : 'bad'}`}
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
              onClick={() => hit(t)}
            >
              {t.emoji}
            </button>
          ))
        ) : (
          <div className="mg-finish-card">
            <div className="mg-big-emoji">🏆</div>
            <h4>High Score: {score}!</h4>
            <p>You crushed {title} and earned +{earnedCoins} Star Tokens!</p>
            <button
              type="button"
              className="mg-primary-btn"
              onClick={() =>
                onFinish({
                  title,
                  summary: `Scored ${score} pts on ${title} (+${earnedCoins} Star Tokens)!`,
                  emoji: '⭐',
                  coins: earnedCoins,
                })
              }
            >
              Claim +{earnedCoins} Tokens ✨
            </button>
          </div>
        )}
      </div>
      {!done && <p className="mg-hint">Tap glowing ⭐ & 💎 fast! Avoid ☄️ meteors!</p>}
    </div>
  );
};

/* ==================== CLAW MACHINE ==================== */
const ClawMachineGame: React.FC<{
  title: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ title, onFinish }) => {
  const plushies = [
    { x: 16, emoji: '🐰', name: 'Spring Bunny Plush' },
    { x: 34, emoji: '🐉', name: 'Lava Dragon Plush' },
    { x: 52, emoji: '🦊', name: 'Diamond Fox Plush' },
    { x: 70, emoji: '🦄', name: 'Starlight Alicorn Plush' },
    { x: 86, emoji: '🐼', name: 'Honey Red-Panda Plush' },
  ];
  const [clawX, setClawX] = useState(50);
  const clawStickXRef = useRef(0);
  const [dropping, setDropping] = useState(false);
  const [grabbed, setGrabbed] = useState<(typeof plushies)[number] | null>(null);

  useEffect(() => {
    if (dropping || grabbed) return;
    let raf = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      if (Math.abs(clawStickXRef.current) > 0.05) {
        setClawX((x) => Math.max(12, Math.min(88, x + clawStickXRef.current * 1.15)));
      }
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [dropping, grabbed]);

  const dropClaw = () => {
    if (dropping || grabbed) return;
    setDropping(true);
    window.setTimeout(() => {
      let closest = plushies[0];
      let bestD = Infinity;
      for (const p of plushies) {
        const d = Math.abs(p.x - clawX);
        if (d < bestD) {
          bestD = d;
          closest = p;
        }
      }
      setGrabbed(closest);
      setDropping(false);
    }, 680);
  };

  return (
    <div className="minigame-inner">
      <div className="mg-claw-stage">
        <div className={`mg-claw-cable ${dropping ? 'down' : ''}`} style={{ left: `${clawX}%` }}>
          <div className="mg-claw-head">🪝</div>
        </div>
        <div className="mg-plush-row">
          {plushies.map((p) => (
            <div
              key={p.name}
              className={`mg-plush-item ${grabbed?.name === p.name ? 'caught' : ''}`}
              style={{ left: `${p.x}%` }}
            >
              {p.emoji}
            </div>
          ))}
        </div>
      </div>

      {!grabbed ? (
        <div className="mg-claw-controls">
          <VirtualJoystick
            size={84}
            knobSize={36}
            className="mg-joystick"
            ariaLabel="Move plushie claw"
            onChange={(v) => {
              clawStickXRef.current = v.x;
            }}
          />
          <button type="button" className="mg-primary-btn" onClick={dropClaw} disabled={dropping}>
            {dropping ? 'Lowering Claw...' : '🪝 DROP CLAW!'}
          </button>
        </div>
      ) : (
        <div className="mg-finish-card compact">
          <h4>
            {grabbed.emoji} You won {grabbed.name}!
          </h4>
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title,
                summary: `Won a ${grabbed.emoji} ${grabbed.name} from ${title} (+25 Coins)!`,
                emoji: grabbed.emoji,
                coins: 25,
              })
            }
          >
            Keep Plushie +25 Coins 🎉
          </button>
        </div>
      )}
    </div>
  );
};

/* ==================== LIVE STAFFED MARKET STALL ==================== */
const MarketStallActivity: React.FC<{
  spec: WorldInteractableSpec;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ spec, onFinish }) => {
  const k = spec.iconKey ?? 'fruit_stall';
  const catalog: Record<string, Array<{ emoji: string; name: string; desc: string }>> = {
    fruit_stall: [
      { emoji: '🍎', name: 'Honeycrisp Orchard Apple', desc: 'Crunchy, sweet & freshly picked' },
      { emoji: '🍓', name: 'Woodland Berry Basket', desc: 'Juicy sun-ripened berries' },
      { emoji: '🍑', name: 'Golden Meadow Peach', desc: 'Fragrant & soft summer treat' },
    ],
    flower_stall: [
      { emoji: '💐', name: 'Valley Wildflower Bouquet', desc: 'Tied with satin pastel ribbon' },
      { emoji: '🌸', name: 'Sakura Petal Bundle', desc: 'Smells like spring breezes' },
      { emoji: '🌿', name: 'Starlight Lavender Sprig', desc: 'Calming scent for nap time' },
    ],
    bakery_stall: [
      { emoji: '🥐', name: 'Flaky Honey Croissant', desc: 'Still warm from the stone oven' },
      { emoji: '🥧', name: 'Spiced Berry Mini-Tart', desc: 'Sweet golden pastry crust' },
      { emoji: '🥨', name: 'Cinnamon Sugar Pretzel', desc: 'Soft & cozy artisan bake' },
    ],
    trinket_stall: [
      { emoji: '🧪', name: 'Sparkle Starlight Vial', desc: 'Shimmers softly in the dark' },
      { emoji: '🧭', name: 'Pocket Brass Charm', desc: 'Brings luck on adventures' },
      { emoji: '💎', name: 'Polished River Quartz', desc: 'Hand-tumbled market keepsake' },
    ],
  };
  const items = catalog[k] ?? catalog.fruit_stall;

  return (
    <div className="minigame-inner">
      <div className="mg-vendor-banner">
        <img src={`/inspect-icons/${k}.png`} alt={spec.label} className="mg-vendor-icon" />
        <div>
          <div className="mg-vendor-name">{spec.baristaName ? `${spec.baristaName}'s Stall` : spec.label}</div>
          <p className="mg-vendor-quote">{spec.text}</p>
        </div>
      </div>
      <div className="mg-stall-grid">
        {items.map((it) => (
          <button
            key={it.name}
            type="button"
            className="mg-stall-card"
            onClick={() =>
              onFinish({
                title: it.name,
                summary: `${spec.baristaName ? `${spec.baristaName} wrapped up` : 'Picked up'} a ${it.emoji} ${it.name} (+15 Coins)!`,
                emoji: it.emoji,
                coins: 15,
              })
            }
          >
            <span className="mg-stall-emoji">{it.emoji}</span>
            <strong>{it.name}</strong>
            <small>{it.desc}</small>
          </button>
        ))}
      </div>
    </div>
  );
};

/* ==================== UNIVERSAL WORLD INTERACTIVE ACTIVITIES ==================== */
const WorldInteractiveActivity: React.FC<{
  spec: WorldInteractableSpec;
  companionName: string;
  onFinish: (reward: MiniGameReward) => void;
}> = ({ spec, companionName, onFinish }) => {
  const k = spec.iconKey ?? 'fountain';
  const [step, setStep] = useState(0);

  if (k === 'fountain') {
    const wishes = [
      { emoji: '✨', label: 'Wish for Lucky Treasure Finds', res: 'A golden ripple shimmers across the running fountain - luck sparkles around you!' },
      { emoji: '💛', label: 'Wish for Endless Cozy Joy', res: `${companionName} beams with warm golden happiness!` },
      { emoji: '🐾', label: 'Wish to Meet New Friends', res: 'Water chimes softly like bells across the square!' },
    ];
    return (
      <div className="minigame-inner">
        <p className="mg-hint">Toss a shiny coin into the running turquoise fountain and pick your wish:</p>
        <div className="mg-choice-stack">
          {wishes.map((w) => (
            <button
              key={w.label}
              type="button"
              className="mg-choice-btn"
              onClick={() => onFinish({ title: 'Fountain Wish', summary: w.res, emoji: w.emoji, coins: 20 })}
            >
              <span>{w.emoji}</span>
              <span>{w.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (k === 'sandcastle') {
    const stages = ['🏰 Shape Central Keep', '🗼 Stack Four Turrets', '🐚 Press Pearl Shells', '🚩 Plant Red Flag!'];
    return (
      <div className="minigame-inner">
        <div className="mg-progress-bar">
          <div className="mg-progress-fill" style={{ width: `${(step / stages.length) * 100}%` }} />
        </div>
        <div className="mg-big-emoji">{step === 0 ? '🏖️' : step === 1 ? '🧱' : step === 2 ? '🐚' : '🏰'}</div>
        {step < stages.length ? (
          <button type="button" className="mg-primary-btn" onClick={() => setStep((s) => s + 1)}>
            {stages[step]} ({step + 1}/{stages.length})
          </button>
        ) : (
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title: 'Sandcastle Masterpiece',
                summary: `${companionName} built a royal 4-turret Tideglass Sandcastle (+20 Coins)!`,
                emoji: '🏰',
                coins: 20,
              })
            }
          >
            Admire Masterpiece +20 Coins 🎉
          </button>
        )}
      </div>
    );
  }

  if (k === 'mushroom') {
    const caps = ['🍄 Red Cap', '✨ Dew Spot', '🌿 Mossy Stem', '🌟 Glowing Ring'];
    return (
      <div className="minigame-inner">
        <p className="mg-hint">Tap the glowing forest toadstools to bounce and gather magical woodland spores!</p>
        <div className="mg-progress-bar">
          <div className="mg-progress-fill" style={{ width: `${(step / caps.length) * 100}%` }} />
        </div>
        {step < caps.length ? (
          <button type="button" className="mg-primary-btn" onClick={() => setStep((s) => s + 1)}>
            Boing! Tap {caps[step]} ({step + 1}/{caps.length})
          </button>
        ) : (
          <button
            type="button"
            className="mg-primary-btn"
            onClick={() =>
              onFinish({
                title: 'Woodland Spores',
                summary: `${companionName} bounced on the giant toadstools and gathered glowing spores (+20 Coins)!`,
                emoji: '🍄',
                coins: 20,
              })
            }
          >
            Collect Glow Spores +20 Coins ✨
          </button>
        )}
      </div>
    );
  }

  const actionWord = k === 'slide' ? 'Zoom Down Slide' : 'Pump Swings Higher';
  return (
    <div className="minigame-inner">
      <div className="mg-big-emoji">{k === 'slide' ? '🛝' : '🎠'}</div>
      <div className="mg-progress-bar">
        <div className="mg-progress-fill" style={{ width: `${Math.min(100, step * 34)}%` }} />
      </div>
      {step < 3 ? (
        <button type="button" className="mg-primary-btn" onClick={() => setStep((s) => s + 1)}>
          {actionWord}! ({step + 1}/3)
        </button>
      ) : (
        <button
          type="button"
          className="mg-primary-btn"
          onClick={() =>
            onFinish({
              title: spec.label,
              summary: `Wheee!! ${companionName} had a blast at Sunbeam Playground (+20 Coins)!`,
              emoji: k === 'slide' ? '🛝' : '🎠',
              coins: 20,
            })
          }
        >
          Finish Play +20 Coins 🎉
        </button>
      )}
    </div>
  );
};

export const WorldMiniGameModal: React.FC<WorldMiniGameModalProps> = ({
  spec,
  companionName,
  cooldownRemainingSec = 0,
  onClose,
  onComplete,
}) => {
  const k = spec.iconKey ?? '';
  const isMarket = k === 'fruit_stall' || k === 'flower_stall' || k === 'bakery_stall' || k === 'trinket_stall';
  const onCooldown = cooldownRemainingSec > 0;
  const cooldownMin = Math.max(1, Math.ceil(cooldownRemainingSec / 60));

  const renderArcadeGame = () => {
    const gt = spec.gameType ?? 'word_puzzle';
    if (gt === 'word_puzzle') return <WordPuzzleGame title={spec.label} onFinish={onComplete} />;
    if (gt === 'memory_match') return <MemoryMatchGame title={spec.label} onFinish={onComplete} />;
    if (gt === 'simon_rhythm') return <SimonRhythmGame title={spec.label} onFinish={onComplete} />;
    if (gt === 'brick_breaker') return <BrickBreakerGame title={spec.label} onFinish={onComplete} />;
    if (gt === 'neon_snake') return <NeonSnakeGame title={spec.label} onFinish={onComplete} />;
    return <StarCatcherGame title={spec.label} onFinish={onComplete} />;
  };

  return (
    <div className="minigame-backdrop" onClick={onClose}>
      <div className="minigame-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="minigame-head">
          <div className="minigame-title-row">
            <span className="minigame-emoji">{spec.emoji}</span>
            <h3>{spec.label}</h3>
          </div>
          <button type="button" className="icon-circle" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {onCooldown && (
          <div
            style={{
              margin: '0 0 12px',
              padding: '8px 12px',
              borderRadius: 12,
              background: '#f3f4f6',
              color: '#374151',
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <ClockIcon size={14} />
            <span>
              Fun replay mode: Star Coin reward for this spot recharges in {cooldownMin}m.
            </span>
          </div>
        )}

        {k === 'arcade_cabinet' ? (
          renderArcadeGame()
        ) : k === 'claw_machine' ? (
          <ClawMachineGame title={spec.label} onFinish={onComplete} />
        ) : isMarket ? (
          <MarketStallActivity spec={spec} onFinish={onComplete} />
        ) : (
          <WorldInteractiveActivity spec={spec} companionName={companionName} onFinish={onComplete} />
        )}
      </div>
    </div>
  );
};
