import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

// ── Christmas theme for the dashboard ────────────────────────────────────────
// Shows during the Christmas window and switches to New Year on January 1.
// The top-right close button hides the decoration for the local day.

const isChristmasThemeDay = (d) =>
  d.getMonth() === 11 &&
  ((d.getFullYear() === 2026 && d.getDate() >= 23) || d.getDate() === 25 || d.getDate() === 26);
const isNewYearThemeDay = (d) => d.getMonth() === 0 && d.getDate() === 1;
const isNewYearPreview = () =>
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("holidayPreview") === "newyear";

// ── Falling snow (one canvas over the page; never blocks clicks) ────────────
const makeSprite = (crystal) => {
  const size = 32;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const c = sprite.getContext("2d");
  c.translate(size / 2, size / 2);
  // White flakes with a pale-blue edge and a soft shadow show over the dashboard.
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

const SnowWave = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1440 90"
    preserveAspectRatio="none"
    className="no-print print:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[42] h-[72px] w-full"
  >
    <path
      d="M0 48C130 30 180 58 300 48S475 24 610 44s205 24 325 5 205-26 310-7 145 15 195 2v46H0Z"
      fill="#bfdbfe"
      opacity=".58"
    />
    <path
      d="M0 62c125-24 220 9 345-3s202-32 335-10 207 18 332-1 214-19 428 7v35H0Z"
      fill="#f8fafc"
      opacity=".88"
    />
    <path
      d="M0 63c125-24 220 9 345-3s202-32 335-10 207 18 332-1 214-19 428 7"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      opacity=".9"
    />
  </svg>
);

const SantaImage = () => (
  <div
    role="img"
    aria-label="Santa riding in a sleigh pulled by reindeer"
    className="no-print print:hidden pointer-events-none fixed bottom-[32px] left-0 z-[45] w-[220px] max-w-[85vw] sm:w-[300px]"
    style={{ animation: "sleigh-cross 22s linear infinite" }}
  >
    <img
      src="/santa-sleigh.png"
      alt=""
      className="h-auto w-full"
      style={{ animation: "sleigh-bob 1.6s ease-in-out infinite" }}
    />
  </div>
);

const ChristmasTheme = () => {
  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState(false);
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

  const previewNewYear = isNewYearPreview();
  const isNewYear = isNewYearThemeDay(now) || previewNewYear;
  if (dismissed || (!isChristmasThemeDay(now) && !isNewYear)) return null;

  return (
    <>
      <style>{`@keyframes sleigh-cross { from { transform: translateX(-100%); } to { transform: translateX(100vw); } }
@keyframes sleigh-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
@media (prefers-reduced-motion: reduce) { [style*="sleigh-cross"], [style*="sleigh-bob"] { animation: none !important; } }`}</style>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Hide holiday decoration for today"
        title="Hide for today"
        className="no-print print:hidden fixed right-3 top-3 z-[60] grid h-8 w-8 place-items-center rounded-full border border-gray-300 bg-white/90 text-gray-700 shadow-sm transition-colors hover:bg-white"
      >
        <X size={16} aria-hidden="true" />
      </button>
      {!isNewYear && !reduceMotion && <Snowfall />}
      <SnowWave />
      <SantaImage />
    </>
  );
};

export default ChristmasTheme;
