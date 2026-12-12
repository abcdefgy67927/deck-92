import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Deck92Engine } from './game/engine';
import { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  deckNum: 92,
  deckLabel: '92층 중앙 로비',
  wingLabel: '중앙 로비',
  batteryCharge: 68,
  batteryPicked: false,
  flashlightOn: true,
  stamina: 100,
  health: 100,
  monsterSpawned: false,
  monsterDistance: 24,
  exitABlocked: false,
  promptText: null,
  alertText: null,
  elapsedSec: 0,
  pointerLocked: false,
  muted: false,
  coopCount: 0,
  escapeWing: null,
  damageFlash: 0,
  shakeIntensity: 0,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Deck92Engine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new Deck92Engine(container, (snap) => {
        setHud(snap);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError('3D WebGL 렌더링을 초기화할 수 없습니다. 하드웨어 가속이 활성화된 브라우저에서 다시 열어 주세요.');
    }
  }, []);

  const handleStart = () => {
    engineRef.current?.startGame();
  };

  const handleRestart = () => {
    engineRef.current?.restartGame();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050608] text-zinc-100">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#07090d] p-8">
          <div className="max-w-md border border-zinc-800 bg-[#0b0e14] p-6">
            <h1 className="font-display text-2xl font-bold text-zinc-100">침강 — DECK 92</h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Damage & Proximity Tension Vignette */}
      {hud.phase === 'playing' && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-150"
          style={{
            background:
              hud.damageFlash > 0.05
                ? `radial-gradient(circle at center, transparent 42%, rgba(185, 28, 28, ${0.58 * hud.damageFlash}) 100%)`
                : hud.monsterSpawned && hud.monsterDistance < 14
                ? `radial-gradient(circle at center, transparent 52%, rgba(127, 29, 29, ${Math.max(0, (1 - hud.monsterDistance / 14) * 0.42)}) 100%)`
                : 'radial-gradient(circle at center, transparent 62%, rgba(0, 0, 0, 0.55) 100%)',
          }}
        />
      )}

      {/* Playing HUD */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-5">
          {/* Top Row: Location & Vitals */}
          <div className="flex items-start justify-between gap-6">
            {/* Top-Left: Deck Position & Elapsed Time */}
            <div className="bg-[#07090d]/85 border border-white/10 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="font-display text-lg font-bold tracking-wide text-amber-400">
                  DECK {hud.deckNum}
                </span>
                <span className="text-zinc-600" aria-hidden="true">·</span>
                <span className="text-sm font-semibold text-zinc-100">{hud.deckLabel}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3 text-xs text-zinc-400 font-mono-tech">
                <span>경과 {formatTime(hud.elapsedSec)}</span>
                <span className="text-zinc-600" aria-hidden="true">/</span>
                <span>{hud.exitABlocked ? 'A출구 봉쇄 · B구역 우회' : '87층 비상구 하강 중'}</span>
                {hud.coopCount > 0 && (
                  <>
                    <span className="text-zinc-600" aria-hidden="true">/</span>
                    <span className="text-sky-400">동일 브라우저 협동 {hud.coopCount}명</span>
                  </>
                )}
              </div>
            </div>

            {/* Top-Right: Survival Vitals + Mute Button */}
            <div className="flex items-start gap-3">
              <div className="bg-[#07090d]/85 border border-white/10 px-4 py-3 min-w-[230px]">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-zinc-400">체력</span>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 bg-zinc-800">
                        <div
                          className={`h-full transition-all duration-150 ${hud.health <= 50 ? 'bg-red-500' : 'bg-emerald-400'}`}
                          style={{ width: `${hud.health}%` }}
                        />
                      </div>
                      <span className="font-mono-tech w-9 text-right text-zinc-200">{hud.health}%</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-zinc-400">손전등</span>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 bg-zinc-800">
                        <div
                          className={`h-full transition-all duration-150 ${hud.batteryCharge < 20 ? 'bg-amber-500' : 'bg-sky-400'}`}
                          style={{ width: `${hud.batteryCharge}%` }}
                        />
                      </div>
                      <span className="font-mono-tech w-9 text-right text-zinc-200">
                        {hud.flashlightOn ? `${hud.batteryCharge}%` : '꺼짐'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-zinc-400">스태미나</span>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 bg-zinc-800">
                        <div
                          className="h-full bg-amber-400 transition-all duration-100"
                          style={{ width: `${hud.stamina}%` }}
                        />
                      </div>
                      <span className="font-mono-tech w-9 text-right text-zinc-200">{hud.stamina}%</span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={hud.muted ? '음소거 해제' : '음소거'}
                className="pointer-events-auto flex h-10 w-10 items-center justify-center border border-white/15 bg-[#07090d]/85 text-zinc-300 hover:border-amber-400/60 hover:text-white transition-colors"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Center Crosshair & Interaction Prompt */}
          <div className="flex flex-col items-center justify-center">
            {hud.alertText && (
              <div className="mb-8 max-w-xl border border-red-500/40 bg-[#140709]/90 px-5 py-2.5 text-center text-sm font-medium text-red-100">
                {hud.alertText}
              </div>
            )}

            <div className="h-1.5 w-1.5 bg-white/85 shadow-[0_0_6px_rgba(255,255,255,0.6)]" />

            {hud.promptText && (
              <div className="mt-4 border border-amber-400/50 bg-[#07090d]/90 px-4 py-1.5 text-sm font-semibold text-amber-300">
                {hud.promptText}
              </div>
            )}
          </div>

          {/* Bottom Controls Legend */}
          <div className="flex items-end justify-between gap-4">
            <div className="border border-white/10 bg-[#07090d]/85 px-4 py-2 text-xs text-zinc-300">
              <span>WASD 이동</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span>{hud.pointerLocked ? '마우스 시점 (ESC 해제)' : '클릭 드래그 / 방향키(←→↑↓) 시점'}</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span>Shift 달리기</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span>E 습득/탈출</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span>F 손전등</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span>R 재시작</span>
            </div>

            {hud.monsterSpawned && (
              <div className="border border-red-900/60 bg-[#120709]/90 px-3.5 py-2 text-xs font-mono-tech text-red-300">
                추격 거리 {hud.monsterDistance.toFixed(1)}m
              </div>
            )}
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && !webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-t from-[#040507]/95 via-[#05070b]/75 to-[#040507]/90 p-8">
          <div className="w-full max-w-2xl border border-white/12 bg-[#080b10]/92 p-8 sm:p-10">
            <p className="text-xs font-semibold tracking-widest text-amber-400">
              초대형 정전 유람선 생존 공포 · 92층 — 87층
            </p>
            <h1 className="font-display mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-zinc-50 text-balance">
              침강 — DECK 92
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-300">
              전력이 끊긴 유람선 92층 로비에서 깨어났다. 먼 상영관 천장에서 기괴한 거미 형체가 내려오기 전에 배터리를 챙겨 87층 비상 탈출구로 내려가야 한다. 89층 하부 붕괴로 한쪽 출구가 막히면 88층 횡단 연결로를 통해 반대편 구역으로 우회하라.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-b border-white/10 py-5 text-sm text-zinc-300">
              <div>
                <div className="font-semibold text-zinc-100">이동 및 시점</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  WASD 이동 · Shift 달리기 · 마우스 시점 (클릭 드래그 및 방향키 회전 지원)
                </p>
              </div>
              <div>
                <div className="font-semibold text-zinc-100">생존 및 상호작용</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  E 배터리 습득 및 비상구 탈출 · F 손전등 · M 음소거 · R 즉시 재시작
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleStart}
                className="px-7 py-3 text-sm font-bold text-zinc-950 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 transition-colors cursor-pointer"
              >
                시작하기
              </button>
              <span className="text-xs text-zinc-400">
                1인 전체 플레이 지원 · 동일 브라우저 두 탭 열기 시 자동 협동 동기화
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Escape / Game Over Screen */}
      {(hud.phase === 'escaped' || hud.phase === 'dead') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#040507]/88 p-8">
          <div className="w-full max-w-lg border border-white/15 bg-[#080b10]/95 p-8">
            <p
              className={`text-xs font-semibold tracking-wider ${
                hud.phase === 'escaped' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hud.phase === 'escaped' ? '87층 비상 탈출구 개방 완료' : 'DECK 92 — 추격자에게 포획됨'}
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold text-zinc-50">
              {hud.phase === 'escaped' ? '탈출 성공' : '생존 실패'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              {hud.phase === 'escaped'
                ? `${hud.escapeWing ?? 'B'}구역 87층 녹색 비상 탈출구를 통해 구명정 갑판으로 빠져나왔다.`
                : '8다리 사암빛 거미 괴수에게 따라잡혀 선체 어둠 속으로 침강했다.'}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-b border-white/10 py-4 text-xs">
              <div>
                <div className="text-zinc-400">생존 시간</div>
                <div className="mt-1 font-mono-tech text-base font-semibold text-zinc-100">
                  {formatTime(hud.elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-zinc-400">배터리 확보</div>
                <div className="mt-1 text-base font-semibold text-zinc-100">
                  {hud.batteryPicked ? '완료' : '미획득'}
                </div>
              </div>
              <div>
                <div className="text-zinc-400">최종 위치</div>
                <div className="mt-1 text-base font-semibold text-zinc-100">
                  DECK {hud.deckNum}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-4">
              <button
                type="button"
                onClick={handleRestart}
                className="px-6 py-2.5 text-sm font-bold text-zinc-950 bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                다시 시작 (R)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
