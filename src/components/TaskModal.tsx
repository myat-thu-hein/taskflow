"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { toLocalInput } from "@/lib/format";
import type { Category, Priority, Status, Task, UserLite } from "@/lib/types";
import UserPicker from "./UserPicker";

type Props = {
  task: Task | null; // null = create new
  categories: Category[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export default function TaskModal({ task, categories, canEdit, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<Status>(task?.status ?? "PENDING");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "MEDIUM");
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? "");
  const [due, setDue] = useState(toLocalInput(task?.dueDate ?? null));
  const [assignees, setAssignees] = useState<UserLite[]>(task?.assignees.map((a) => a.user) ?? []);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const body = canEdit
      ? {
          title,
          description: description || null,
          status,
          priority,
          categoryId: categoryId || null,
          dueDate: due ? new Date(due).toISOString() : null,
          assigneeIds: assignees.map((a) => a.id),
        }
      : { status };
    try {
      await api(task ? `/api/tasks/${task.id}` : "/api/tasks", { method: task ? "PATCH" : "POST", json: body });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  async function remove() {
    if (!task || !confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await api(`/api/tasks/${task.id}`, { method: "DELETE" });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-b-xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <h2 className="text-lg font-semibold">{task ? (canEdit ? "Edit task" : "Task details") : "New task"}</h2>
          <button type="button" onClick={onClose} className="text-xl leading-none text-slate-400 hover:text-slate-600" aria-label="Close">×</button>
        </div>

        {!canEdit && task && (
          <p className="mb-4 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">
            {task.owner.name} tagged you on this task. You can update its status.
          </p>
        )}

        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required disabled={!canEdit} autoFocus={canEdit} />
          </div>
          <div>
            <label className="label" htmlFor="desc">Description</label>
            <textarea id="desc" className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canEdit} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="status">Status</label>
              <select id="status" className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="priority">Priority</label>
              <select id="priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} disabled={!canEdit}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="category">Category</label>
              <select id="category" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} disabled={!canEdit}>
                <option value="">No category</option>
                {(canEdit ? categories : task?.category ? [task.category] : []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="due">Due date &amp; time</label>
              <input id="due" type="datetime-local" className="input" value={due} onChange={(e) => setDue(e.target.value)} disabled={!canEdit} />
            </div>
          </div>
          {canEdit ? (
            <div>
              <label className="label">Tag people</label>
              <UserPicker value={assignees} onChange={setAssignees} />
            </div>
          ) : (
            assignees.length > 0 && (
              <p className="text-sm text-slate-600">Tagged: {assignees.map((a) => a.name).join(", ")}</p>
            )
          )}
        </div>

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex items-center justify-between gap-2">
          {task && canEdit ? (
            <button type="button" onClick={remove} className="btn text-red-600 hover:bg-red-50" disabled={saving}>Delete</button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : task ? "Save" : "Create task"}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
