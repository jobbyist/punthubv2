import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ArenaCard } from "@/lib/arena-cards/data";
import { cardFile } from "@/lib/arena-cards/data";
import { cardNumber, unscramble } from "@/lib/arena-cards/pack";
import { cn } from "@/lib/utils";

import {
  drawModel,
  dropModel,
  hasWebGl,
  loadModel,
  loadSides,
  type CardModel,
} from "./card-engine";

const stop = (e: { preventDefault: () => void }) => e.preventDefault();
/**
 * Right-click, long-press, dragging and printing do not save a card. Nothing on a website can stop a screenshot, so no
 * copy anywhere may say a card cannot be copied.
 */
const guard = {
  onContextMenu: stop,
  onDragStart: stop,
  draggable: false,
  style: { WebkitTouchCallout: "none" } as React.CSSProperties,
};
const guarded = "select-none print:hidden";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The card floats: up and down slowly, with its shadow on the ground. Still for people who ask for less movement. */
function Float({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string | undefined;
}) {
  const at = { animationDelay: `${-delay}s` };
  return (
    <span className={cn("relative block", className)}>
      <span
        aria-hidden="true"
        className="arena-card-shadow absolute inset-x-[20%] bottom-[1%] h-[3.5%] rounded-[50%] bg-black/60 blur-md"
        style={at}
      />
      <span className="arena-card-float relative block" style={at}>
        {children}
      </span>
    </span>
  );
}

/** A small floating picture of a card. Its file loads only when it comes near the screen. */
export function CardPicture({
  slug,
  dim = false,
  delay = 0,
  className,
}: {
  slug: string;
  dim?: boolean;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let live = true;
    const load = async () => {
      const bytes = unscramble(await cardFile(slug, "still"));
      const picture = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
      if (!live) return picture.close();
      canvas.width = picture.width;
      canvas.height = picture.height;
      canvas.getContext("2d")?.drawImage(picture, 0, 0);
      picture.close();
      setReady(true);
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        load().catch((e) => console.error("card picture failed", e));
      },
      { rootMargin: "200px" },
    );
    near.observe(canvas);
    return () => {
      live = false;
      near.disconnect();
    };
  }, [slug]);
  return (
    <Float delay={delay} className={className}>
      <canvas
        ref={ref}
        width={420}
        height={640}
        aria-hidden="true"
        {...guard}
        className={cn(
          "block h-auto w-full transition-opacity duration-500 motion-reduce:transition-none",
          guarded,
          !ready && "opacity-0",
          ready && dim && "opacity-55",
        )}
      />
    </Float>
  );
}

const PI = Math.PI;
/** The turn slows down at the front and at the back. */
const ease = (p: number) => p - 0.32 * Math.sin(2 * p);
const unease = (y: number) => {
  let p = y;
  for (let i = 0; i < 8; i += 1) p -= (ease(p) - y) / (1 - 0.64 * Math.cos(2 * p));
  return p;
};

/** Where the layers of the holder's edge sit, front to back, for the version without WebGL. */
const EDGES = Array.from({ length: 17 }, (_, i) => i / 8 - 1);

/**
 * The card in 3D: it floats and turns by itself, and can be dragged, tilted or turned with the arrow keys. A browser
 * without WebGL turns the two finished sides with CSS instead.
 */
export function Card3D({
  card,
  holder,
  className,
}: {
  card: ArenaCard;
  holder: string | null;
  className?: string;
}) {
  const { t } = useTranslation("fantasy-arena");
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slab = useRef<HTMLSpanElement>(null);
  const turn = useRef<(side: 0 | 1) => void>(() => undefined);
  const [state, setState] = useState<"loading" | "live" | "sides" | "flat">("loading");
  const { slug, name, sport, boost, edition, number } = card;

  useEffect(() => {
    const el = box.current;
    const view = canvas.current;
    if (!el || !view) return;
    const still = reduced();
    let live = true;
    let model: CardModel | null = null;
    let sides = false;
    let frame = 0;
    let last = 0;
    let quality = Math.min(window.devicePixelRatio || 1, 2);
    let slow = 0;
    let rx = 0.07;
    let ry = still ? -0.25 : -0.5;
    let speed = 0;
    let target: number | null = null;
    let phase: number | null = null;
    let wait = 0;
    let tiltX = 0;
    let tiltY = 0;
    let goX = 0;
    let goY = 0;
    let drag: { x: number; y: number; t: number } | null = null;

    const draw = () => {
      if (sides && slab.current) {
        const x = rx + tiltX;
        const y = ry + tiltY;
        slab.current.style.transform = `rotateX(${-x}rad) rotateY(${y}rad)`;
        // The foil catches the light as the card turns.
        slab.current.style.setProperty("--lit", String(0.5 + 0.5 * Math.sin(y * 4.4 + x * 5)));
        return;
      }
      const w = Math.round(el.clientWidth * quality);
      const h = Math.round(el.clientHeight * quality);
      if (view.width !== w || view.height !== h) {
        view.width = w;
        view.height = h;
      }
      if (model && !drawModel(model, view, rx + tiltX, ry + tiltY)) {
        // The graphics card dropped us: go on without it.
        model = null;
        void turnSides();
      }
    };
    const tick = (now: number) => {
      frame = 0;
      if (!live || (!model && !sides)) return;
      const real = (now - last) / 1000;
      const dt = Math.min(0.05, real || 0.016);
      last = now;
      let moving = false;
      if (target !== null) {
        const d = target - ry;
        if (still || Math.abs(d) < 0.002) {
          ry = target;
          target = null;
        } else {
          ry += d * Math.min(1, dt * 6);
        }
        moving = true;
      } else if (!drag && Math.abs(speed) > 0.02) {
        ry += speed * dt;
        speed *= Math.exp(-dt * 2.6);
        moving = true;
      } else if (!drag && !still) {
        if (now > wait) {
          phase ??= unease(ry);
          phase += dt * 0.62;
          ry = ease(phase);
          rx += (0.07 - rx) * Math.min(1, dt * 2);
        }
        moving = true;
      }
      tiltX += (goX - tiltX) * Math.min(1, dt * 7);
      tiltY += (goY - tiltY) * Math.min(1, dt * 7);
      draw();
      // A slower phone gets a softer picture instead of a jerky one.
      if (moving && !sides && real > 0.03 && real < 0.5) {
        slow += 1;
        if (slow > 20 && quality > 0.8) {
          quality *= 0.82;
          slow = 0;
        }
      } else slow = Math.max(0, slow - 1);
      if (moving || drag || Math.abs(goX - tiltX) + Math.abs(goY - tiltY) > 0.002) wake();
    };
    const wake = () => {
      if (!frame && live) frame = requestAnimationFrame(tick);
    };
    turn.current = (side) => {
      const base = side ? PI : 0;
      target = base + Math.round((ry - base) / (2 * PI)) * 2 * PI;
      phase = null;
      speed = 0;
      wait = performance.now() + 6000;
      wake();
    };
    const down = (e: PointerEvent) => {
      if (e.button) return;
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      speed = 0;
      target = null;
      phase = null;
      goX = goY = 0;
      el.setPointerCapture?.(e.pointerId);
      wake();
    };
    const move = (e: PointerEvent) => {
      if (drag) {
        const k = PI / el.clientWidth;
        const dx = (e.clientX - drag.x) * k;
        ry += dx;
        rx = Math.max(-0.6, Math.min(0.6, rx + (e.clientY - drag.y) * k * 0.6));
        speed = (dx / Math.max(0.008, (e.timeStamp - drag.t) / 1000)) * 0.6;
        speed = Math.max(-7, Math.min(7, speed));
        drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      } else if (e.pointerType === "mouse" && !still) {
        const r = el.getBoundingClientRect();
        goY = ((e.clientX - r.left) / r.width - 0.5) * 0.3;
        goX = ((e.clientY - r.top) / r.height - 0.5) * 0.22;
      }
      wake();
    };
    const up = (e: PointerEvent) => {
      if (!drag) return;
      if (e.timeStamp - drag.t > 90 || still) speed = 0;
      drag = null;
      wait = performance.now() + 2500;
      wake();
    };
    const leave = () => {
      goX = goY = 0;
      wake();
    };
    const key = (e: KeyboardEvent) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      target = (target ?? ry) + step * 0.5;
      phase = null;
      wait = performance.now() + 6000;
      wake();
    };
    const listeners = [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", up],
      ["pointercancel", up],
      ["pointerleave", leave],
      ["keydown", key],
    ] as const;
    listeners.forEach(([type, fn]) => el.addEventListener(type, fn as EventListener));
    const sized = new ResizeObserver(wake);
    sized.observe(el);

    const kind = t(`cards.kind.${sport}`);
    const of =
      number === null
        ? t("cards.made", { count: edition })
        : t("cards.of", { number: cardNumber(number), edition });
    const facts = { name, sport, boost, edition, number, holder };
    const words = {
      made: t("cards.made", { count: edition }),
      of,
      line: `${kind}, ${of}`,
      note: [
        t("cards.back.one", { boost: Number((boost * 100).toFixed(1)), player: name }),
        t("cards.back.two"),
      ] as [string, string],
      label: holder ? t("cards.heldBy", { name: holder }) : "Fantasy Arena",
    };
    const failed = (e: unknown) => {
      console.error("3D card failed", e);
      if (live) setState("flat");
    };
    async function turnSides() {
      const pictures = await loadSides(await cardFile(slug, "flat"), facts, words);
      const places = slab.current?.querySelectorAll<HTMLElement>("[data-side]");
      if (!live || !places) return;
      places.forEach((place, i) => {
        const picture = pictures[i]!;
        picture.className = "block size-full";
        place.replaceChildren(picture);
      });
      sides = true;
      draw();
      setState("sides");
      wake();
    }
    const start = async () => {
      if (!hasWebGl()) return turnSides();
      const m = await loadModel(await cardFile(slug, "card"), facts, words);
      if (!live) return void (m && dropModel(m));
      if (!m) return turnSides();
      model = m;
      draw();
      setState("live");
      wake();
    };
    start().catch(failed);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      sized.disconnect();
      listeners.forEach(([type, fn]) => el.removeEventListener(type, fn as EventListener));
      if (model) dropModel(model);
    };
  }, [slug, name, sport, boost, edition, number, holder, t]);

  return (
    <div className={cn("space-y-3", className)}>
      <Float>
        <span
          ref={box}
          role="img"
          tabIndex={0}
          aria-label={t("cards.aria", { player: name })}
          {...guard}
          className={cn(
            "relative mx-auto block aspect-[.7] w-full cursor-grab touch-pan-y rounded-3xl active:cursor-grabbing",
            guarded,
          )}
        >
          {(state === "loading" || state === "flat") && (
            <span className="absolute inset-0 grid place-items-center">
              <CardPicture slug={slug} className="w-[92%]" />
            </span>
          )}
          <canvas
            ref={canvas}
            aria-hidden="true"
            className={cn("absolute inset-0 size-full", state !== "live" && "opacity-0")}
          />
          <span
            aria-hidden="true"
            className={cn("arena-card-room absolute inset-0", state !== "sides" && "invisible")}
          >
            <span ref={slab} className="arena-card-slab">
              {EDGES.map((at) => (
                <span
                  key={at}
                  className="arena-card-edge"
                  style={{
                    transform: `translateZ(calc(${at} * var(--half)))`,
                    opacity: Math.abs(at) === 1 ? 1 : 0.4,
                  }}
                />
              ))}
              <span className="arena-card-wall -translate-x-1/2" />
              <span className="arena-card-wall left-full -translate-x-1/2" />
              <span data-side className="arena-card-side" />
              <span data-side className="arena-card-side arena-card-lit" />
              <span data-side className="arena-card-side arena-card-behind" />
              <span data-side className="arena-card-side arena-card-behind arena-card-lit" />
            </span>
          </span>
        </span>
      </Float>
      {(state === "live" || state === "sides") && (
        <div className="flex justify-center gap-2">
          {([0, 1] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => turn.current(side)}
              className="min-h-11 rounded-full bg-muted px-5 text-sm font-semibold text-foreground"
            >
              {t(side ? "cards.showBack" : "cards.showFront")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
