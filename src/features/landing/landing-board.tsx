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
  MousePointer2,
  Pencil,
  RotateCcw,
  Trash2,
  Triangle,
  Undo2,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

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
  // Locale and navigation
  const t = useTranslations("landing");
  const ar = useLocale() === "ar";

  // Drawing and history
  const [tool, setTool] = useState<DemoTool>("pen");
  const [color, setColor] = useState(1);
  const [history, setHistory] = useState<Scene[]>([INITIAL_SCENE]);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Element>();
  const [moving, setMoving] = useState<{ kind: Piece; position: Position }>();
  const [size, setSize] = useState({ width: 1200, height: 550 });
  const [paused, setPaused] = useState(false);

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
    if (end && press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < 4) {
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
      commit({ ...scene, sun: scene.sun.y > 0.55 ? INITIAL_SCENE.sun : { x: 0.76, y: 0.62 } });
    } else {
      commit({ ...scene, tent: scene.tent.x > 0.5 ? INITIAL_SCENE.tent : { x: 0.77, y: 0.73 } });
    }
  }

  // Canvas dimensions stay stable while a visitor draws or resizes the window.
  useEffect(() => {
    const canvas = paper.current;
    const container = surface.current;
    if (!canvas || !container) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (!contentRect.width || !contentRect.height) return;
      drawTrail(canvas, contentRect.width, contentRect.height);
      setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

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
    sun: useCallback((node: HTMLCanvasElement | null): void => { if (node) drawPiece(node, "sun"); }, []),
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

  return (
    <main data-dusk={dusk} className="landing relative flex h-dvh min-h-[480px] w-full flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-[4vw] py-4 sm:py-6">
        <Image
          src="/logo.webp"
          alt="Sketchly"
          width={64}
          height={64}
          className="size-12 object-contain sm:size-16"
          priority
        />
        <nav className="flex items-center gap-2 text-sm font-extrabold sm:gap-7 sm:text-base">
          {example && (
            <button className="motion-toggle grid size-9 place-items-center rounded-full hover:bg-white hover:text-primary"
              aria-label={t(paused ? "play" : "pause")} title={t(paused ? "play" : "pause")}
              onClick={() => setPaused(!paused)}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          <details className="relative z-20">
            <summary
              aria-label={t("live")}
              className="flex min-h-10 cursor-pointer list-none items-center gap-2 hover:text-primary"
            >
              <Users size={20} />
              <span className="hidden md:inline">{t("live")}</span>
            </summary>
            <p className="absolute end-0 top-full mt-2 w-60 rounded-xl bg-white p-5 font-semibold text-slate-800 shadow-lg max-md:fixed max-md:inset-x-5 max-md:top-16 max-md:w-auto">
              {t("help")}
            </p>
          </details>
          <Link
            href="/"
            locale={ar ? "en" : "ar"}
            className="flex items-center gap-2 py-2 hover:text-primary"
          >
            <Globe2 size={18} className="hidden sm:block" />
            {ar ? "English" : "العربية"}
          </Link>
          <Link
            href="/board"
            className="flex items-center gap-2 rounded-xl bg-primary px-3 py-3 text-white hover:bg-primary/90 sm:px-5"
          >
            {t("open")}
            <ArrowRight size={19} className="hidden sm:block rtl:rotate-180" />
          </Link>
        </nav>
      </header>
      <div className="px-4 text-center">
        <h1 className="text-[clamp(1.75rem,4vw,3.6rem)] leading-tight font-extrabold tracking-tight rtl:tracking-normal">
          {t("title")}
        </h1>
        <p className="trail-caption mt-2 text-sm font-semibold sm:text-lg">
          {t("sub")}
        </p>
      </div>
      <div ref={surface} data-paused={paused || Boolean(draft || moving)} className="relative min-h-0 flex-1" dir="ltr">
        {example && <TrailMotion layer="sky" />}
        <canvas ref={paper} className="absolute size-full" hidden={!example} />
        {example && <TrailMotion layer="trail" x={tentX} y={tentY} />}
        {example && pieces.map((kind) => {
          const sun = kind === "sun";
          const originX = sun ? (size.width < 700 ? 354 : 293) : 315;
          const position = moving?.kind === kind ? moving.position : scene[kind];
          const w = (sun ? 200 : 260) * scale;
          const h = (sun ? 200 : 180) * scale;
          const x = position.x ? position.x * size.width : size.width / 2 + (originX - 600) * scale;
          const y = position.y ? position.y * size.height : size.height / 2 + ((sun ? 141 : 393) - 275) * scale;
          return (
            <button
              key={kind}
              data-piece={kind}
              aria-label={t(kind)}
              title={t(kind)}
              disabled={tool !== "pen"}
              className="absolute z-10 -translate-1/2 cursor-grab touch-none rounded-xl hover:outline-2 hover:outline-dashed hover:outline-primary/50 active:cursor-grabbing disabled:pointer-events-none"
              style={{
                width: w, height: h,
                left: Math.max(w / 2, Math.min(size.width - w / 2, x)),
                top: Math.max(h / 2, Math.min(size.height - h / 2, y)),
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                press.current = { x: e.clientX, y: e.clientY };
                const rect = e.currentTarget.getBoundingClientRect();
                drag.current = { x: e.clientX - rect.x - w / 2, y: e.clientY - rect.y - h / 2 };
              }}
              onPointerMove={(e) => movePiece(kind, e)}
              onPointerUp={(e) => movePiece(kind, e, true)}
              onClick={(e) => { if (e.detail === 0) togglePiece(kind); }}
              onPointerCancel={() => { drag.current = null; setMoving(undefined); }}
              onKeyDown={(e) => {
                if (!e.key.startsWith("Arrow")) return;
                e.preventDefault();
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
              [32, 44, "Maya", "var(--rose-ink)"],
              [67, 69, "Omar", "var(--primary)"],
            ].map(([x, y, name, ink]) => (
              <div
                key={name}
                className="trail-cursor absolute"
                style={{ left: x + "%", top: y + "%", color: String(ink) }}
              >
                <MousePointer2
                  size={32}
                  fill="currentColor"
                  stroke="white"
                  strokeWidth={1.3}
                />
                <span
                  className="absolute left-6 top-6 rounded-lg rounded-tl-none px-3 py-1 font-sans text-sm font-bold text-white"
                  style={{ backgroundColor: String(ink) }}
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
          preserveAspectRatio="none"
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
        >
          {(draft ? [...lines, draft] : lines).map((stroke) => (
            <ElementRenderer key={stroke.id} element={stroke} />
          ))}
        </svg>
      </div>
      <div className="mx-auto flex flex-col items-center gap-3 pb-5 sm:pb-8">
        <div
          className="palette flex items-center rounded-2xl bg-white p-1 sm:gap-1 sm:p-2"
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
          <div className="mx-1 h-6 border-s border-slate-200" />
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
                {color === i && <Check size={16} className="text-white" />}
              </span>
            </button>
          ))}
          <div className="mx-1 h-6 border-s border-slate-200" />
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
          <button
            aria-label={t(example ? "blank" : "reset")}
            title={t(example ? "blank" : "reset")}
            onClick={() => {
              commit(example ? { ...INITIAL_SCENE, example: false } : INITIAL_SCENE);
            }}
          >
            {example ? <Trash2 size={19} /> : <RotateCcw size={19} />}
          </button>
        </div>
        <p aria-live="polite" className="trail-caption px-3 text-center text-sm font-semibold">{t(example ? dusk ? "dusk" : "demo" : "blankHint")}</p>
      </div>
    </main>
  );
}
