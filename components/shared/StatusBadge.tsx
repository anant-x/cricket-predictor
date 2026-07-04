import { CheckCircle2, Clock3, LockKeyhole, Radio, Trophy } from "lucide-react";
import type { Ball } from "@/types/domain";

type StatusBadgeProps = {
  ball?: Ball;
  label: string;
};

export function StatusBadge({ ball, label }: StatusBadgeProps) {
  const tone =
    !ball || ball.status === "pending"
      ? "border-slate-400/20 bg-slate-400/10 text-slate-200"
      : ball.status === "open"
        ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
        : ball.status === "locked"
          ? "border-slate-300/20 bg-slate-300/10 text-slate-200"
          : "border-pitch-orange/35 bg-pitch-orange/15 text-pitch-orange";

  const Icon =
    !ball || ball.status === "pending"
      ? Clock3
      : ball.status === "open"
        ? Radio
        : ball.status === "locked"
          ? LockKeyhole
          : ball.actualOutcome
            ? CheckCircle2
            : Trophy;

  return (
    <span className={`pill text-xs font-bold ${tone}`}>
      <Icon size={15} aria-hidden />
      <span>{label}</span>
    </span>
  );
}
