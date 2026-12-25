import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";

/** Counts 0 to `last`, holds, and starts again. With reduced motion it rests on the finished picture. */
function useBeat(last: number, ms: number) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(last);
  useEffect(() => {
    if (reduce) {
      setN(last);
      return;
    }
    setN(0);
    const id = window.setInterval(() => setN((x) => (x >= last + 2 ? 0 : x + 1)), ms);
    return () => window.clearInterval(id);
  }, [reduce, last, ms]);
  return Math.min(n, last);
}

const PICKS = [
  { odds: "1.92", chance: 52, w: "w-24" },
  { odds: "3.69", chance: 27, w: "w-28" },
  { odds: "7.16", chance: 14, w: "w-20" },
];

/** A slip filling up: every pick lifts the odds and shrinks the chance. The builder's one idea, drawn. */
export function BuilderGraphic() {
  const n = useBeat(PICKS.length, 1100);
  const now = PICKS[Math.max(0, n - 1)]!;
  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden className="relative mx-auto h-80 w-full max-w-sm">
        <div className="absolute inset-x-6 top-0 rounded-3xl bg-pitch-raised p-5 pb-6 shadow-lift">
          <div className="space-y-2">
            {PICKS.map((p, i) => (
              <div key={p.odds} className="h-13 rounded-2xl border border-dashed border-pitch-line">
                <AnimatePresence>
                  {n > i && (
                    <motion.div
                      initial={{ x: 90, y: -14, rotate: 7, opacity: 0 }}
                      animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 24 }}
                      className="flex h-full items-center gap-3 rounded-2xl bg-pitch-line px-3"
                    >
                      <span className="flex -space-x-1.5">
                        <span className="size-6 rounded-full bg-mint ring-2 ring-pitch-line" />
                        <span className="size-6 rounded-full bg-sun ring-2 ring-pitch-line" />
                      </span>
                      <span className={`h-2 rounded-full bg-white/70 ${p.w}`} />
                      <Check className="ml-auto size-4 text-volt" strokeWidth={3} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-end justify-between">
            <motion.span
              key={`o${n}`}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="font-display text-4xl font-extrabold tnum text-ink-foreground"
            >
              {n ? now.odds : "0.00"}
            </motion.span>
            <motion.span
              key={`c${n}`}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="font-display text-2xl font-extrabold tnum text-volt"
            >
              {n ? `${now.chance}%` : "–"}
            </motion.span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-pitch-line">
            <motion.div
              className="h-full rounded-full bg-volt"
              animate={{ width: n ? `${now.chance}%` : "100%" }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

/** A paper slip being read line by line; each line comes out as a ticked pick. */
export function ConverterGraphic() {
  const n = useBeat(3, 1000);
  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden className="relative mx-auto h-80 w-full max-w-sm">
        <svg
          viewBox="0 0 170 260"
          className="absolute left-2 top-1 h-72 -rotate-6 drop-shadow-xl"
          fill="none"
        >
          <path
            d="M0 12A12 12 0 0 1 12 0h146a12 12 0 0 1 12 12v240l-14-9-14 9-14-9-14 9-14-9-15 9-14-9-14 9-14-9-14 9-14-9-14 9Z"
            fill="#ffffff"
          />
          <rect x="18" y="20" width="66" height="10" rx="5" fill="#0d0d0d" />
          <rect x="18" y="38" width="42" height="6" rx="3" fill="#c9cfca" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(0 ${66 + i * 44})`}>
              <rect
                x="10"
                y="-10"
                width="150"
                height="36"
                rx="10"
                fill={n > i ? "#dcfce7" : "#f4f6f4"}
              />
              <rect x="20" y="0" width={[76, 60, 84][i]} height="7" rx="3.5" fill="#4b5563" />
              <rect x="20" y="12" width="44" height="5" rx="2.5" fill="#c9cfca" />
              <rect
                x="124"
                y="3"
                width="24"
                height="9"
                rx="4.5"
                fill={n > i ? "#16a34a" : "#9ca3af"}
              />
            </g>
          ))}
          <motion.rect
            x="6"
            width="158"
            height="5"
            rx="2.5"
            fill="#4ade80"
            initial={false}
            animate={{ y: 58 + Math.min(n, 3) * 42 }}
            transition={{ duration: 0.7, ease: "easeInOut" }}
          />
        </svg>
        <div className="absolute bottom-2 right-0 w-52 space-y-2.5">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              initial={false}
              animate={n > i ? { x: 0, opacity: 1, scale: 1 } : { x: -56, opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
              className="flex h-14 items-center gap-3 rounded-2xl bg-pitch-line px-3 shadow-lift"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-volt text-volt-ink">
                <Check className="size-4" strokeWidth={3} />
              </span>
              <span className="space-y-1.5">
                <span
                  className={`block h-2 rounded-full bg-white/80 ${["w-24", "w-20", "w-28"][i]}`}
                />
                <span className="block h-1.5 w-14 rounded-full bg-white/35" />
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </MotionConfig>
  );
}
