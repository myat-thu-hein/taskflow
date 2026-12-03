"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Category } from "@/lib/types";

const COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#64748b"];

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [editing, setEditing] = useState<{ id: string; name: string; color: string } | null>(null);
  const [error, setError] = useState("");

  const load = () => api<{ categories: Category[] }>("/api/categories").then((d) => setCategories(d.categories));
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Categories</h1>
      <p className="mb-6 text-sm text-slate-500">Group your tasks. Deleting a category keeps its tasks.</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api("/api/categories", { method: "POST", json: { name, color } });
            setName("");
          });
        }}
        className="card mb-4 flex flex-wrap items-center gap-3 p-4"
      >
        <input className="input min-w-40 flex-1" placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} required />
        <div className="flex gap-1">
          {COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Color ${c}`}
              className={`h-6 w-6 rounded-full transition ${color === c ? "ring-2 ring-slate-800 ring-offset-2" : ""}`}
              style={{ backgroundColor: c }} />
          ))}
        </div>
        <button className="btn-primary">Add</button>
      </form>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="card divide-y divide-slate-100">
        {categories.length === 0 && <p className="p-6 text-center text-slate-500">No categories yet.</p>}
        {categories.map((c) =>
          editing?.id === c.id ? (
            <form
              key={c.id}
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await api(`/api/categories/${c.id}`, { method: "PATCH", json: { name: editing.name, color: editing.color } });
                  setEditing(null);
                });
              }}
              className="flex flex-wrap items-center gap-3 p-4"
            >
              <input className="input min-w-32 flex-1" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required autoFocus />
              <div className="flex gap-1">
                {COLORS.map((col) => (
                  <button key={col} type="button" onClick={() => setEditing({ ...editing, color: col })} aria-label={`Color ${col}`}
                    className={`h-5 w-5 rounded-full ${editing.color === col ? "ring-2 ring-slate-800 ring-offset-1" : ""}`}
                    style={{ backgroundColor: col }} />
                ))}
              </div>
              <button className="btn-primary py-1.5">Save</button>
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost py-1.5">Cancel</button>
            </form>
          ) : (
            <div key={c.id} className="flex items-center gap-3 p-4">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
              <Link href={`/tasks?categoryId=${c.id}`} className="flex-1 font-medium hover:text-brand-600">{c.name}</Link>
              <span className="text-sm text-slate-500">{c._count?.tasks ?? 0} tasks</span>
              <button onClick={() => setEditing({ id: c.id, name: c.name, color: c.color })} className="text-sm text-brand-600 hover:underline">Edit</button>
              <button
                onClick={() => confirm(`Delete category "${c.name}"? Its tasks will be kept.`) && run(() => api(`/api/categories/${c.id}`, { method: "DELETE" }))}
                className="text-sm text-red-600 hover:underline"
              >
                Delete
              </button>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
