"use client";

import { formatDue, initials, isOverdue } from "@/lib/format";
import type { Status, Task } from "@/lib/types";
import { CategoryBadge, PriorityBadge, StatusBadge } from "./Badges";

const NEXT: Record<Status, Status> = { PENDING: "IN_PROGRESS", IN_PROGRESS: "COMPLETED", COMPLETED: "PENDING" };

export default function TaskRow({
  task,
  currentUserId,
  onOpen,
  onStatus,
}: {
  task: Task;
  currentUserId: string;
  onOpen: () => void;
  onStatus: (s: Status) => void;
}) {
  const done = task.status === "COMPLETED";
  const overdue = isOverdue(task.dueDate, task.status);
  const shared = task.ownerId !== currentUserId;

  return (
    <div className="card flex items-start gap-3 p-4 transition hover:border-brand-200 hover:shadow">
      <button
        onClick={() => onStatus(done ? "PENDING" : "COMPLETED")}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-xs transition ${
          done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-emerald-500"
        }`}
        title={done ? "Mark as pending" : "Mark as completed"}
        aria-label={done ? "Mark as pending" : "Mark as completed"}
      >
        {done && "✓"}
      </button>

      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className={`font-medium ${done ? "text-slate-400 line-through" : ""}`}>{task.title}</p>
        {task.description && <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{task.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {task.category && <CategoryBadge name={task.category.name} color={task.category.color} />}
          {task.dueDate && (
            <span className={`text-xs ${overdue ? "font-semibold text-red-600" : "text-slate-500"}`}>
              {overdue ? "Overdue · " : "Due "}
              {formatDue(task.dueDate)}
            </span>
          )}
          {shared && <span className="text-xs text-sky-700">· from {task.owner.name}</span>}
        </div>
      </button>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {task.assignees.length > 0 && (
          <div className="flex -space-x-1">
            {task.assignees.slice(0, 3).map((a) => (
              <span key={a.user.id} title={a.user.name} className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700 ring-2 ring-white">
                {initials(a.user.name)}
              </span>
            ))}
            {task.assignees.length > 3 && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] ring-2 ring-white">+{task.assignees.length - 3}</span>
            )}
          </div>
        )}
        {!done && (
          <button onClick={() => onStatus(NEXT[task.status])} className="text-xs text-brand-600 hover:underline">
            {task.status === "PENDING" ? "Start →" : "Finish →"}
          </button>
        )}
      </div>
    </div>
  );
}
