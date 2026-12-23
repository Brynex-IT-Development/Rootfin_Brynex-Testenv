import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// ── Christmas theme for the dashboard ────────────────────────────────────────
// Shows during the Christmas window and switches to a New Year theme on January 1.
// Each user can hide it for the day with the "Hide" button on the banner.

const pad = (n) => String(n).padStart(2, "0");
const todayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hiddenKey = (d) => `rootfin-xmas-hidden-${todayKey(d)}`;

const isChristmasThemeDay = (d) =>
  d.getMonth() === 11 &&
  ((d.getFullYear() === 2026 && d.getDate() >= 23) || d.getDate() === 25 || d.getDate() === 26);
const isNewYearsDay = (d) => d.getMonth() === 0 && d.getDate() === 1;
const isNewYearPreview = () =>
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("holidayPreview") === "newyear";

const isHiddenToday = (d) => {
  try {
    return localStorage.getItem(hiddenKey(d)) === "1";
  } catch {
    return false;
  }
};

// ── Falling snow (one canvas over the page; never blocks clicks) ────────────
const makeSprite = (crystal) => {
  const size = 32;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const c = sprite.getContext("2d");
  c.translate(size / 2, size / 2);
  // White flakes with a pale-blue edge and a soft shadow, so they show on the
  // dark banner and on the light dashboard alike
  c.shadowColor = "rgba(51, 65, 85, 0.5)";
  c.shadowBlur = 4;
  if (crystal) {
    const arms = (color, lineWidth) => {
      c.strokeStyle = color;
      c.lineWidth = lineWidth;
      c.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -12);
        c.moveTo(0, -6.5);
        c.lineTo(-3.5, -10);
        c.moveTo(0, -6.5);
        c.lineTo(3.5, -10);
        c.stroke();
      }
    };
    arms("#93c5fd", 3.2);
    c.shadowBlur = 0;
    arms("#ffffff", 1.6);
  } else {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 9);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.6, "#f0f9ff");
    g.addColorStop(1, "#bfdbfe");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = "rgba(148, 163, 184, 0.7)";
    c.lineWidth = 1;
    c.stroke();
  }
  return sprite;
};

const Snowfall = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    const dot = makeSprite(false);
    const crystal = makeSprite(true);

    let width = 0;
    let height = 0;
    let flakes = [];

    const newFlake = (startAnywhere) => ({
      x: Math.random() * width,
      y: startAnywhere ? Math.random() * height : -20 - Math.random() * 40,
      size: 9 + Math.random() * 13,          // px on screen
      speed: 28 + Math.random() * 52,        // px per second
      sway: 10 + Math.random() * 25,         // side-to-side drift
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.2,     // radians per second
      angle: Math.random() * Math.PI,
      alpha: 0.75 + Math.random() * 0.25,
      crystal: Math.random() < 0.28,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(120, Math.max(40, (width * height) / 16000)));
      while (flakes.length < count) flakes.push(newFlake(true));
      flakes.length = count;
    };
    resize();
    window.addEventListener("resize", resize);

    let frame = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); // no jumps after a hidden tab
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt;
        f.angle += f.spin * dt;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y - f.size > height) {
          flakes[i] = newFlake(false);
          continue;
        }
        ctx.globalAlpha = f.alpha;
        ctx.save();
        ctx.translate(x, f.y);
        ctx.rotate(f.angle);
        ctx.drawImage(f.crystal ? crystal : dot, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print print:hidden pointer-events-none fixed inset-0 z-[40]"
    />,
    document.body
  );
};

// ── Banner at the top of the dashboard ───────────────────────────────────────
const BULB_COLORS = ["#ef4444", "#22c55e", "#facc15", "#60a5fa"];

const StringLights = () => (
  <svg className="absolute inset-x-0 top-0 w-full h-[30px]" viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 6 Q 50 22 100 6 T 200 6 T 300 6 T 400 6 T 500 6 T 600 6 T 700 6 T 800 6 T 900 6 T 1000 6" stroke="#334155" strokeWidth="1.5" fill="none" />
    {Array.from({ length: 20 }, (_, i) => {
      const x = 25 + i * 50;
      const y = i % 2 === 0 ? 15 : 9;
      const color = BULB_COLORS[i % BULB_COLORS.length];
      return (
        <ellipse
          key={i}
          cx={x}
          cy={y + 5}
          rx="4"
          ry="6"
          fill={color}
          style={{
            filter: `drop-shadow(0 0 4px ${color})`,
            animation: `xmas-twinkle 1.6s ease-in-out ${(i % 4) * 0.4}s infinite`,
          }}
        />
      );
    })}
  </svg>
);

const Tree = () => (
  <svg width="92" height="112" viewBox="0 0 92 112" aria-hidden="true" className="shrink-0">
    <polygon points="46,6 50,16 61,16 52,22 56,33 46,26 36,33 40,22 31,16 42,16" fill="#facc15" style={{ filter: "drop-shadow(0 0 6px #facc15)" }} />
    <polygon points="46,24 70,56 22,56" fill="#16a34a" />
    <polygon points="46,40 78,78 14,78" fill="#15803d" />
    <polygon points="46,58 86,98 6,98" fill="#166534" />
    <rect x="39" y="98" width="14" height="12" fill="#78350f" />
    {[[38, 50, "#ef4444"], [55, 52, "#facc15"], [30, 72, "#60a5fa"], [50, 68, "#ef4444"], [64, 74, "#facc15"], [22, 92, "#ef4444"], [42, 88, "#60a5fa"], [62, 92, "#22c55e"], [74, 94, "#ef4444"]].map(([cx, cy, fill], i) => (
      <circle key={i} cx={cx} cy={cy} r="3.4" fill={fill} style={{ animation: `xmas-twinkle 2s ease-in-out ${i * 0.25}s infinite` }} />
    ))}
  </svg>
);

const NewYearMark = () => {
  const date = new Date();
  const year = date.getMonth() === 11 ? date.getFullYear() + 1 : date.getFullYear();
  return (
    <div className="relative flex h-[112px] w-[120px] shrink-0 flex-col items-center justify-center">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 120 112" aria-hidden="true">
        <g fill="none" stroke="#facc15" strokeLinecap="round" strokeWidth="2">
          <path d="M30 10v12m0 16v12M10 30h12m16 0h12M16 16l9 9m10 10 9 9m0-28-9 9m-10 10-9 9" />
          <path d="M88 22v10m0 14v10M70 40h10m16 0h10M75 27l7 7m12 12 7 7m0-26-7 7M82 46l-7 7" />
        </g>
        <circle cx="30" cy="30" r="3" fill="#fff" />
        <circle cx="88" cy="40" r="3" fill="#fff" />
      </svg>
      <span className="relative mt-8 text-[25px] font-black tracking-wider text-amber-200">{year}</span>
    </div>
  );
};

const ChristmasTheme = () => {
  const [now, setNow] = useState(() => new Date());
  const [hiddenDate, setHiddenDate] = useState(() => {
    const initialDate = new Date();
    return isHiddenToday(initialDate) ? todayKey(initialDate) : null;
  });
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const [reduceMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const updateDate = () => setNow(new Date());
    const interval = window.setInterval(updateDate, 60_000);
    window.addEventListener("focus", updateDate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", updateDate);
    };
  }, []);

  const dateKey = todayKey(now);
  const hidden = hiddenDate === dateKey;
  const previewNewYear = isNewYearPreview();
  const isNewYear = isNewYearsDay(now) || previewNewYear;
  if ((hidden && !previewNewYear) || (previewNewYear && previewDismissed) || (!isChristmasThemeDay(now) && !isNewYear)) return null;

  const isBoxingDay = now.getMonth() === 11 && now.getDate() === 26;
  const newYearNumber = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

  const hide = () => {
    if (previewNewYear) {
      setPreviewDismissed(true);
      return;
    }
    setHiddenDate(dateKey);
    try {
      localStorage.setItem(hiddenKey(now), "1");
    } catch {
      /* storage blocked: hide for this visit only */
    }
  };

  return (
    <>
      <style>{`@keyframes xmas-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) { [style*="xmas-twinkle"] { animation: none !important; } }`}</style>

      {!reduceMotion && !isNewYear && <Snowfall />}

      <div className={`no-print print:hidden relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-r ${isNewYear ? "from-[#0f172a] via-[#134e4a] to-[#78350f]" : "from-[#0f172a] via-[#312e81] to-[#581c87]"} px-6 pt-9 pb-5 text-white shadow-sm`}>
        {!isNewYear && <StringLights />}
        <div className="relative flex items-center justify-between gap-6">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[#facc15]">
              {isNewYear ? "A Fresh Start" : "Season's Greetings"}
            </p>
            <h2 className="mt-1 text-[24px] font-bold leading-tight">
              {isNewYear
                ? `Happy New Year ${newYearNumber}! ✨`
                : isBoxingDay
                  ? "Christmas cheer continues! ❄️"
                  : "Merry Christmas! 🎄"}
            </h2>
            <p className="mt-1.5 text-[14px] text-white/80">
              {isNewYear
                ? "Wishing you and the whole team a bright and successful year ahead."
                : "Wishing you and the whole team joy, peace and a wonderful year ahead."}
            </p>
          </div>
          <div className="hidden sm:block">
            {isNewYear ? <NewYearMark /> : <Tree />}
          </div>
        </div>
        <button
          type="button"
          onClick={hide}
          title="Hide the holiday theme for today"
          className="absolute! top-3 right-3 inline-flex! items-center gap-1 rounded-full border! border-white/25! bg-white/10 px-3 py-1 text-[12px]! font-medium text-white/85 hover:bg-white/20 transition-colors"
        >
          Hide ✕
        </button>
      </div>
    </>
  );
};

export default ChristmasTheme;
