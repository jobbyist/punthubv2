import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  type HTMLMotionProps,
} from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Puntr motion kit (28 Nov 2026). Small, reusable pieces built on the free `motion` package. Rules for all of them:
 *  - transform and opacity only, so they stay on the compositor;
 *  - one shared spring and one shared ease, so the product moves as one system;
 *  - prefers-reduced-motion gets the final state with no movement;
 *  - original artwork and existing colour tokens only.
 */
export const SPRING = { type: "spring", stiffness: 380, damping: 28, mass: 0.7 } as const;
export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const;

/** Press feedback: a card or button that lifts a touch on hover and settles on tap. */
export function Press({
  children,
  className,
  lift = 2,
  ...rest
}: HTMLMotionProps<"div"> & { lift?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      {...(reduce ? {} : { whileHover: { y: -lift }, whileTap: { scale: 0.985 } })}
      transition={SPRING}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Children rise in one after another when the group scrolls into view (once). */
export function Stagger({
  children,
  className,
  gap = 0.06,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  gap?: number;
  as?: "div" | "ul" | "ol";
}) {
  const reduce = useReducedMotion();
  const Comp = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </Comp>
  );
}

export function StaggerItem({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  const reduce = useReducedMotion();
  const Comp = as === "li" ? motion.li : motion.div;
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  return (
    <Comp
      className={className}
      variants={{
        hidden: { opacity: 0, y: 14 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
      }}
    >
      {children}
    </Comp>
  );
}

/** A soft green highlight that follows the pointer across a card. Touch and reduced motion see a plain card. */
export function Spotlight({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const glow = useMotionTemplate`radial-gradient(220px circle at ${x}px ${y}px, oklch(0.596 0.145 152.5 / 14%), transparent 70%)`;
  return (
    <div
      className={cn("relative isolate overflow-hidden", className)}
      onPointerMove={
        reduce
          ? undefined
          : (e) => {
              if (e.pointerType !== "mouse") return;
              const r = e.currentTarget.getBoundingClientRect();
              x.set(e.clientX - r.left);
              y.set(e.clientY - r.top);
            }
      }
    >
      {!reduce && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: glow }}
        />
      )}
      {children}
    </div>
  );
}

/** Circular progress that draws itself in when it scrolls into view. `value` is 0 to 1. */
export function ProgressRing({
  value,
  size = 72,
  stroke = 7,
  className,
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  children?: ReactNode;
  /** Accessible description, already translated, e.g. "3 of 5 steps done". */
  label?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = reduce || inView ? clamped : 0;
  return (
    <span
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <svg ref={ref} width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="stroke-primary"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - clamped) : c }}
          animate={{ strokeDashoffset: c * (1 - shown) }}
          transition={{ duration: reduce ? 0 : 1.1, ease: EASE_OUT }}
        />
      </svg>
      {children && <span className="absolute inset-0 grid place-items-center">{children}</span>}
    </span>
  );
}

/** A number that glides to its new value whenever it changes (balances, points, counts). */
export function TickNumber({
  value,
  format = (n: number) => Math.round(n).toLocaleString("en-ZA"),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    if (reduce || last.current === value) {
      last.current = value;
      setShown(value);
      return;
    }
    const controls = animate(last.current, value, {
      duration: 0.7,
      ease: EASE_OUT,
      onUpdate: setShown,
    });
    last.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return <span className={cn("tnum", className)}>{format(shown)}</span>;
}

/** Audio level bars. Dances while `playing`; rests as a flat line when paused or for reduced motion. */
export function Equalizer({
  playing,
  bars = 28,
  className,
}: {
  playing: boolean;
  bars?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const live = playing && !reduce;
  return (
    <span className={cn("flex h-8 items-end gap-[3px]", className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => {
        // A fixed, pleasant-looking pattern (no randomness, so server and client markup match).
        const base = 0.28 + 0.72 * Math.abs(Math.sin(i * 1.7 + 0.6));
        return (
          <motion.span
            key={i}
            className="w-[3px] origin-bottom rounded-full bg-primary"
            style={{ height: "100%" }}
            initial={{ scaleY: 0.14 }}
            animate={
              live
                ? {
                    scaleY: [0.18, base, 0.3 + 0.5 * Math.abs(Math.cos(i * 0.9)), base * 0.6, 0.18],
                  }
                : { scaleY: 0.14 }
            }
            transition={
              live
                ? {
                    duration: 1.1 + (i % 5) * 0.12,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: (i % 7) * 0.05,
                  }
                : { duration: 0.3 }
            }
          />
        );
      })}
    </span>
  );
}

/** A ring that pings outward from its parent to draw the eye to one call to action. Still for reduced motion. */
export function PingRing({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <motion.span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-primary/50",
        className,
      )}
      initial={{ opacity: 0.7, scale: 1 }}
      animate={{ opacity: 0, scale: 1.12 }}
      transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.6, ease: "easeOut" }}
    />
  );
}

/** One-shot celebration: small squares fan out from the centre when `fire` changes. Never loops. */
export function SparkBurst({ fire, className }: { fire: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce || fire === 0) return null;
  const pieces = Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2;
    return { x: Math.cos(angle) * 34, y: Math.sin(angle) * 34, key: `${fire}-${i}` };
  });
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 grid place-items-center", className)}
    >
      {pieces.map((p) => (
        <motion.span
          key={p.key}
          className="absolute size-1.5 bg-primary"
          initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          animate={{ opacity: 0, x: p.x, y: p.y, scale: 0.4 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}
