"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Pause,
  Play,
  Square,
  Circle,
  Redo2,
  Check,
  Globe2,
  Moon,
  MousePointer2,
  Pencil,
  Sun,
  Triangle,
  Undo2,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import { Link } from "@/src/i18n/navigation";
import { generateId } from "../v1/lib/id";
import { ElementRenderer } from "../v1/components/element-renderer";
import type { Element, Point } from "../v1/types/element.types";
import { TrailMotion } from "./trail-motion";
import { drawPiece, drawTrail, INKS } from "./trail";
import { INITIAL_SCENE, makeStroke, type DemoTool, type Piece, type Position, type Scene } from "./demo-scene";

import "@fontsource/nunito/latin-800.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/tajawal/arabic-700.css";

const tools = { pen: Pencil, triangle: Triangle, rectangle: Square, circle: Circle };
const pieces = ["sun", "tent"] as const;

export function LandingBoard(): React.JSX.Element {
  // Locale, theme, and navigation
  const t = useTranslations("landing");
  const ar = useLocale() === "ar";
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  // Drawing and history
  const [tool, setTool] = useState<DemoTool>("pen");
  const [color, setColor] = useState(1);
  const [history, setHistory] = useState<Scene[]>([INITIAL_SCENE]);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Element>();
  const [moving, setMoving] = useState<{ kind: Piece; position: Position }>();
  const [size, setSize] = useState({ width: 1200, height: 550 });
  const [paused, setPaused] = useState(false);
  const [sunTouched, setSunTouched] = useState(false);
  const [measured, setMeasured] = useState(false);

  // Canvas coordinates
  const surface = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const points = useRef<Point[]>([]);
  const drag = useRef<Position | null>(null);
  const press = useRef<Position | null>(null);
  const strokeId = useRef("");
  const scene = history[step];
  const { example, lines } = scene;

  function commit(next: Scene): void {
    setHistory([...history.slice(0, step + 1), next]);
    setStep(step + 1);
  }

  function draw(e: PointerEvent<SVGSVGElement>, end = false): void {
    const svg = e.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix || !svg.hasPointerCapture(e.pointerId)) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    points.current.push([point.x, point.y, e.pressure || 0.5]);
    const stroke = makeStroke(tool, points.current, color, strokeId.current);
    if (!end) return setDraft(stroke);
    setDraft(undefined);
    if ("width" in stroke && (stroke.width < 2 || stroke.height < 2)) return;
    commit({ ...scene, lines: [...lines, stroke] });
  }

  function movePiece(kind: Piece, e: PointerEvent<HTMLButtonElement>, end = false): void {
    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (end && press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < (e.pointerType === "touch" ? 12 : 4)) {
      setMoving(undefined);
      drag.current = null;
      togglePiece(kind);
      return;
    }
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const position = {
      x: Math.max(0.001, Math.min(1, (e.clientX - rect.x - drag.current.x) / rect.width)),
      y: Math.max(0.001, Math.min(1, (e.clientY - rect.y - drag.current.y) / rect.height)),
    };
    if (!end) return setMoving({ kind, position });
    drag.current = null;
    setMoving(undefined);
    commit({ ...scene, [kind]: position });
  }

  function togglePiece(kind: Piece): void {
    if (kind === "sun") {
      setSunTouched(true);
      commit({ ...scene, sun: scene.sun.y > 0.55 ? INITIAL_SCENE.sun : { x: 0.76, y: 0.62 } });
    } else {
      commit({ ...scene, tent: scene.tent.x > 0.5 ? INITIAL_SCENE.tent : { x: 0.77, y: 0.73 } });
    }
  }

  // Canvas dimensions stay stable while a visitor draws or resizes the window.
  useEffect(() => {
    const container = surface.current;
    if (!container) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (!contentRect.width || !contentRect.height) return;
      setSize({ width: contentRect.width, height: contentRect.height });
      setMeasured(true);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = paper.current;
    if (!canvas) return;
    drawTrail(canvas, size.width, size.height, isDark);
  }, [size.width, size.height, isDark]);

  useEffect(() => {
    function undoRedo(e: KeyboardEvent): void {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      setStep((index) => Math.min(history.length - 1, Math.max(0, index + (e.shiftKey ? 1 : -1))));
    }
    window.addEventListener("keydown", undoRedo);
    return () => window.removeEventListener("keydown", undoRedo);
  }, [history.length]);

  const pieceRefs = {
    sun: useCallback((node: HTMLCanvasElement | null): void => {
      if (node) drawPiece(node, "sun", isDark);
    }, [isDark]),
    tent: useCallback((node: HTMLCanvasElement | null): void => { if (node) drawPiece(node, "tent"); }, []),
  };

  const scale = Math.min(size.width / (size.width < 700 ? 875 : 1230), size.height / 555);
  const tent = moving?.kind === "tent" ? moving.position : scene.tent;
  const sunPosition = moving?.kind === "sun" ? moving.position : scene.sun;
  const dusk = example && sunPosition.y > 0.55;
  const rangeX = size.width / scale / 2;
  const rangeY = size.height / scale / 2;
  const tentX = tent.x ? 600 + Math.max(130 - rangeX, Math.min(rangeX - 130, (tent.x * 2 - 1) * rangeX)) : 315;
  const tentY = tent.y ? 275 + Math.max(90 - rangeY, Math.min(rangeY - 90, (tent.y * 2 - 1) * rangeY)) : 393;
  const showSunCue = example && !sunTouched && !dusk && scene.sun.x === 0 && scene.sun.y === 0 && moving?.kind !== "sun";
  const sunOriginX = size.width < 700 ? 354 : 293;
  const sunW = 200 * scale;
  const sunH = 200 * scale;
  const sunRawX = sunPosition.x ? sunPosition.x * size.width : size.width / 2 + (sunOriginX - 600) * scale;
  const sunRawY = sunPosition.y ? sunPosition.y * size.height : size.height / 2 + (141 - 275) * scale;
  const sunLeft = Math.max(sunW / 2, Math.min(size.width - sunW / 2, sunRawX));
  const sunTop = Math.max(sunH / 2, Math.min(size.height - sunH / 2, sunRawY));
  const darkScene = measured && isDark;

  return (
    <main data-dusk={dusk} className="landing relative flex h-dvh min-h-[340px] w-full flex-col overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <header className="landing-header flex items-center justify-between gap-1 px-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:gap-2 sm:px-[4vw] sm:py-6">
        <Image
          src="/logo.webp"
          alt="Sketchly"
          width={64}
          height={64}
          className="size-8 min-[360px]:size-9 shrink-0 object-contain sm:size-16"
          priority
        />
        <nav className="flex items-center gap-0.5 text-xs font-extrabold sm:gap-7 sm:text-base">
          {example && (
            <button
              type="button"
              className="motion-toggle grid size-9 min-[375px]:size-11 place-items-center rounded-full hover:bg-white hover:text-primary active:scale-95 sm:size-10 dark:hover:bg-white/15 dark:hover:text-white"
              aria-label={t(paused ? "play" : "pause")} title={t(paused ? "play" : "pause")}
              onClick={() => setPaused(!paused)}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          <button
            type="button"
            className="relative grid size-9 min-[375px]:size-11 place-items-center rounded-full hover:bg-white hover:text-primary active:scale-95 sm:size-10 dark:hover:bg-white/15 dark:hover:text-white"
            aria-label={t("theme")}
            title={t("theme")}
            onClick={() => setTheme(isDark ? "light" : "dark")}
          >
            <Moon
              size={18}
              className="scale-100 rotate-0 transition-transform duration-300 dark:scale-0 dark:-rotate-90"
            />
            <Sun
              size={18}
              className="absolute scale-0 rotate-90 transition-transform duration-300 dark:scale-100 dark:rotate-0"
            />
          </button>
          <details className="relative z-20">
            <summary
              aria-label={t("live")}
              className="grid size-9 min-[375px]:size-11 cursor-pointer list-none place-items-center rounded-full hover:text-primary active:scale-95 md:flex md:size-auto md:min-h-10 md:gap-2"
            >
              <Users size={20} />
              <span className="hidden md:inline">{t("live")}</span>
            </summary>
            <p className="absolute end-0 top-full z-30 mt-2 w-60 rounded-xl bg-white p-5 font-semibold text-slate-800 shadow-lg max-md:fixed max-md:inset-x-5 max-md:top-[calc(4.25rem+env(safe-area-inset-top))] max-md:w-auto dark:bg-[#1a1f33] dark:text-slate-100 dark:ring-1 dark:ring-white/10">
              {t("help")}
            </p>
          </details>
          <Link
            href="/"
            locale={ar ? "en" : "ar"}
            className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-1 text-[11px] hover:text-primary sm:px-0 sm:text-base"
          >
            <Globe2 size={18} className="hidden sm:block" />
            {ar ? "English" : "العربية"}
          </Link>
          <Link
            href="/board"
            className="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-2 min-[360px]:px-2.5 py-2 text-[11px] text-white hover:bg-primary/90 active:scale-[0.98] sm:px-5 sm:py-3 sm:text-base"
          >
            {t("open")}
            <ArrowRight size={19} className="hidden sm:block rtl:rotate-180" />
          </Link>
        </nav>
      </header>
      <div className="landing-hero px-4 text-center">
        <h1 className="text-[clamp(1.5rem,5.5vw,3.6rem)] leading-tight font-extrabold tracking-tight rtl:tracking-normal">
          {t("title")}
        </h1>
        <p className="trail-caption landing-sub mx-auto mt-1 max-w-md text-balance text-[13px] leading-snug font-semibold sm:mt-2 sm:max-w-none sm:text-lg">
          {t("sub")}
        </p>
      </div>
      <div ref={surface} data-paused={paused || Boolean(draft || moving)} className="relative min-h-0 flex-1" dir="ltr">
        {example && <TrailMotion layer="sky" />}
        <canvas ref={paper} className="absolute size-full" hidden={!example} />
        {example && <TrailMotion layer="trail" x={tentX} y={tentY} />}
        {example && measured && pieces.map((kind) => {
          const sun = kind === "sun";
          const pieceLabel = sun && darkScene ? "moon" : kind;
          const position = moving?.kind === kind ? moving.position : scene[kind];
          const w = sun ? sunW : 260 * scale;
          const h = sun ? sunH : 180 * scale;
          const x = sun
            ? sunLeft
            : Math.max(w / 2, Math.min(size.width - w / 2, position.x ? position.x * size.width : size.width / 2 + (315 - 600) * scale));
          const y = sun
            ? sunTop
            : Math.max(h / 2, Math.min(size.height - h / 2, position.y ? position.y * size.height : size.height / 2 + (393 - 275) * scale));
          return (
            <button
              key={kind}
              data-piece={kind}
              data-beckon={sun && showSunCue ? "true" : undefined}
              aria-label={t(pieceLabel)}
              title={t(pieceLabel)}
              disabled={tool !== "pen"}
              className="absolute z-10 -translate-1/2 cursor-grab touch-none rounded-xl hover:outline-2 hover:outline-dashed hover:outline-primary/50 active:cursor-grabbing disabled:pointer-events-none"
              style={{
                width: w, height: h,
                left: x,
                top: y,
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                if (sun) setSunTouched(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                press.current = { x: e.clientX, y: e.clientY };
                const rect = e.currentTarget.getBoundingClientRect();
                drag.current = { x: e.clientX - rect.x - w / 2, y: e.clientY - rect.y - h / 2 };
              }}
              onPointerMove={(e) => movePiece(kind, e)}
              onPointerUp={(e) => movePiece(kind, e, true)}
              onClick={(e) => { if (e.detail === 0) togglePiece(kind); }}
              onPointerCancel={() => { drag.current = null; setMoving(undefined); }}
              onLostPointerCapture={() => { drag.current = null; setMoving(undefined); }}
              onKeyDown={(e) => {
                if (!e.key.startsWith("Arrow")) return;
                e.preventDefault();
                if (sun) setSunTouched(true);
                const dx = e.key === "ArrowLeft" ? -10 : e.key === "ArrowRight" ? 10 : 0;
                const dy = e.key === "ArrowUp" ? -10 : e.key === "ArrowDown" ? 10 : 0;
                commit({ ...scene, [kind]: {
                  x: Math.max(w / 2, Math.min(size.width - w / 2, x + dx)) / size.width,
                  y: Math.max(h / 2, Math.min(size.height - h / 2, y + dy)) / size.height,
                } });
              }}
            >
              <canvas className="size-full" ref={pieceRefs[kind]} />
            </button>
          );
        })}
        {example && measured && showSunCue && (
          <button
            type="button"
            disabled={tool !== "pen"}
            aria-label={t(darkScene ? "moon" : "sun")}
            title={t(darkScene ? "demoDark" : "demo")}
            onClick={() => togglePiece("sun")}
            className="sun-cue absolute flex min-h-11 items-center gap-1 rounded-xl px-2 py-1 text-left transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-40"
            style={{
              left: Math.max(8, Math.min(size.width - 140, sunLeft + sunW * 0.42)),
              top: Math.max(8, sunTop - sunH * 0.24),
            }}
          >
            <svg
              width="34"
              height="42"
              viewBox="0 0 42 52"
              fill="none"
              aria-hidden
              className="w-6 shrink-0 sm:w-8"
            >
              <path
                d="M6 6 Q26 12 24 44"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray="5 5"
              />
              <path
                d="M15 35 L24 45 L33 34"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              dir={ar ? "rtl" : "ltr"}
              className="whitespace-nowrap text-base leading-tight font-bold sm:text-2xl"
            >
              {t(darkScene ? "pullMoon" : "pullSun")}
            </span>
          </button>
        )}

        {example && (
          <div
            className="trail-labels pointer-events-none absolute left-1/2 top-1/2 -translate-1/2 select-none"
            data-paused={paused || Boolean(draft || moving || lines.length)}
          >
            <span className="absolute left-[62%] top-[4%] -rotate-6">
              {t("summit")}
            </span>
            <span className="absolute -rotate-3" style={{
              left: (tentX - 51) / 12 + "%",
              top: (tentY + (tentY > 275 + rangeY - 130 ? -144 : 80)) / 5.5 + "%",
            }}>
              {t("camp")}
            </span>
            {[
              ["Maya", "var(--rose-ink)"],
              ["Omar", "var(--primary)"],
            ].map(([name, ink]) => (
              <div
                key={name}
                className="trail-cursor absolute"
                style={{ color: ink }}
              >
                <MousePointer2
                  size={32}
                  fill="currentColor"
                  stroke="white"
                  strokeWidth={1.3}
                />
                <span
                  className="absolute left-6 top-6 rounded-lg rounded-tl-none px-3 py-1 font-sans text-sm font-bold text-white"
                  style={{ backgroundColor: ink }}
                >
                  {name}
                </span>
              </div>
            ))}
          </div>
        )}
        <svg
          aria-label={t("demo")}
          data-drawing=""
          viewBox="0 0 1200 550"
          preserveAspectRatio="xMidYMid slice"
          className="absolute size-full touch-none cursor-crosshair"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            strokeId.current = generateId();
            points.current = [];
            e.currentTarget.setPointerCapture(e.pointerId);
            draw(e);
          }}
          onPointerMove={(e) => draw(e)}
          onPointerUp={(e) => draw(e, true)}
          onPointerCancel={() => setDraft(undefined)}
          onLostPointerCapture={() => setDraft(undefined)}
        >
          {(draft ? [...lines, draft] : lines).map((stroke) => (
            <ElementRenderer key={stroke.id} element={stroke} />
          ))}
        </svg>
      </div>
      <div className="landing-dock mx-auto hidden w-full flex-col items-center gap-2 px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex sm:gap-3 sm:pb-8">
        <div
          className="palette flex items-center rounded-2xl bg-white p-1 sm:gap-1 sm:p-2 dark:bg-[#1a1f33] dark:text-slate-100 dark:ring-1 dark:ring-white/10"
          dir="ltr"
        >
          {(Object.keys(tools) as DemoTool[]).map((key) => {
            const Icon = tools[key];
            return (
              <button
                key={key}
                title={t(key)}
                aria-label={t(key)}
                aria-pressed={tool === key}
                onClick={() => setTool(key)}
                className="aria-pressed:bg-primary aria-pressed:text-white"
              >
                <Icon size={20} />
              </button>
            );
          })}
          <div className="mx-1 h-6 border-s border-slate-200 dark:border-slate-700" />
          {INKS.map((ink, i) => (
            <button
              key={ink}
              aria-label={t("colors." + i)}
              aria-pressed={color === i}
              onClick={() => setColor(i)}
            >
              <span
                style={{ backgroundColor: ink }}
                className="grid size-6 place-items-center rounded-full"
              >
                {color === i && <Check size={16} className={i === 0 ? "text-white dark:text-slate-900" : "text-white"} />}
              </span>
            </button>
          ))}
          <div className="mx-1 h-6 border-s border-slate-200 dark:border-slate-700" />
          <button
            disabled={step === 0}
            aria-label={t("undo")}
            title={t("undo")}
            onClick={() => setStep(step - 1)}
          >
            <Undo2 size={20} />
          </button>
          <button
            disabled={step === history.length - 1}
            aria-label={t("redo")}
            title={t("redo")}
            onClick={() => setStep(step + 1)}
          >
            <Redo2 size={20} />
          </button>
          
        </div>
        <p aria-live="polite" className="trail-caption px-2 text-center text-xs font-semibold sm:px-3 sm:text-sm">{t(example ? dusk ? (darkScene ? "aurora" : "dusk") : (darkScene ? "demoDark" : "demo") : "blankHint")}</p>
      </div>
    </main>
  );
}
