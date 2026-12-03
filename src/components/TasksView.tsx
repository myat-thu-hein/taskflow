"use client";

import { useCallback, useEffect, useState } from "react";
import { api, tz } from "@/lib/api";
import type { Category, Status, Task } from "@/lib/types";
import TaskModal from "./TaskModal";
import TaskRow from "./TaskRow";

export type Filters = {
  q: string;
  status: string;
  priority: string;
  categoryId: string;
  scope: string;
  due: string;
  sort: string;
};

const EMPTY: Filters = { q: "", status: "", priority: "", categoryId: "", scope: "", due: "", sort: "due" };

export default function TasksView({ initial }: { initial: Partial<Filters> }) {
  const [filters, setFilters] = useState<Filters>({ ...EMPTY, ...initial });
  const [search, setSearch] = useState(initial.q ?? "");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<{ task: Task | null } | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ tz: String(tz()) });
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
    try {
      const d = await api<{ tasks: Task[] }>(`/api/tasks?${params}`);
      setTasks(d.tasks);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api<{ categories: Category[] }>("/api/categories").then((d) => setCategories(d.categories)).catch(() => {});
    api<{ user: { id: string } }>("/api/auth/me").then((d) => setMe(d.user.id)).catch(() => {});
  }, []);

  // Debounce the search box
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === search ? f : { ...f, q: search })), 300);
    return () => clearTimeout(t);
  }, [search]);

  async function changeStatus(task: Task, status: Status) {
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status } : t))); // optimistic
    try {
      await api(`/api/tasks/${task.id}`, { method: "PATCH", json: { status } });
    } catch (err) {
      setError((err as Error).message);
    }
    load();
  }

  const set = (k: keyof Filters) => (e: React.ChangeEvent<HTMLSelectElement>) => setFilters({ ...filters, [k]: e.target.value });
  const active = Object.entries(filters).some(([k, v]) => k !== "sort" && v);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-sm text-slate-500">{loading ? "Loading…" : `${tasks.length} task${tasks.length === 1 ? "" : "s"}`}</p>
        </div>
        <button onClick={() => setModal({ task: null })} className="btn-primary">+ New task</button>
      </div>

      {/* Filters */}
      <div className="card mb-4 space-y-3 p-4">
        <input className="input" placeholder="🔍  Search tasks by title or description…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <select className="input" value={filters.scope} onChange={set("scope")} aria-label="Whose tasks">
            <option value="">All my tasks</option>
            <option value="mine">Created by me</option>
            <option value="assigned">Tagged on me</option>
          </select>
          <select className="input" value={filters.status} onChange={set("status")} aria-label="Status">
            <option value="">Any status</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <select className="input" value={filters.priority} onChange={set("priority")} aria-label="Priority">
            <option value="">Any priority</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select className="input" value={filters.categoryId} onChange={set("categoryId")} aria-label="Category">
            <option value="">Any category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
            <option value="none">No category</option>
          </select>
          <select className="input" value={filters.due} onChange={set("due")} aria-label="Due date">
            <option value="">Any due date</option>
            <option value="overdue">Overdue</option>
            <option value="today">Due today</option>
            <option value="week">Next 7 days</option>
            <option value="none">No due date</option>
          </select>
          <select className="input" value={filters.sort} onChange={set("sort")} aria-label="Sort">
            <option value="due">Sort: due date</option>
            <option value="priority">Sort: priority</option>
            <option value="created">Sort: newest</option>
            <option value="title">Sort: title A–Z</option>
          </select>
        </div>
        {active && (
          <button
            onClick={() => {
              setSearch("");
              setFilters(EMPTY);
            }}
            className="text-sm text-brand-600 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="space-y-2">
        {!loading && tasks.length === 0 && (
          <div className="card p-10 text-center text-slate-500">
            {active ? "No tasks match these filters." : "No tasks yet. Create your first one!"}
          </div>
        )}
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} currentUserId={me} onOpen={() => setModal({ task: t })} onStatus={(s) => changeStatus(t, s)} />
        ))}
      </div>

      {modal && (
        <TaskModal
          task={modal.task}
          categories={categories}
          canEdit={!modal.task || modal.task.ownerId === me}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
    </div>
  );
}
