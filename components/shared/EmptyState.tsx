import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export function EmptyState({
  title,
  body,
  href,
  action
}: {
  title: string;
  body: string;
  href?: string;
  action?: string;
}) {
  return (
    <section className="panel mx-auto grid w-full max-w-xl gap-4 rounded-lg p-6 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-pitch-orange/15 text-pitch-orange">
        <AlertTriangle size={22} aria-hidden />
      </div>
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">{body}</p>
      </div>
      {href && action ? (
        <Link
          href={href}
          className="mx-auto rounded-full bg-pitch-orange px-4 py-2 text-sm font-bold text-[#08111E] transition hover:bg-[#ffc15a]"
        >
          {action}
        </Link>
      ) : null}
    </section>
  );
}
