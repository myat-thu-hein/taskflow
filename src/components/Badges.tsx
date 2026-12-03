import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type Status } from "@/lib/types";

const STATUS_STYLE: Record<Status, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  IN_PROGRESS: "bg-sky-50 text-sky-700 ring-sky-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const PRIORITY_STYLE: Record<Priority, string> = {
  LOW: "bg-slate-100 text-slate-600 ring-slate-200",
  MEDIUM: "bg-orange-50 text-orange-700 ring-orange-200",
  HIGH: "bg-red-50 text-red-700 ring-red-200",
};

const base = "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset";

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${base} ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`${base} ${PRIORITY_STYLE[priority]}`}>{PRIORITY_LABEL[priority]}</span>;
}

export function CategoryBadge({ name, color }: { name: string; color: string }) {
  return (
    <span className={`${base} bg-white text-slate-700 ring-slate-200`}>
      <span className="mr-1.5 h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}
