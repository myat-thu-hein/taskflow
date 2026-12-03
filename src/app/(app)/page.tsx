"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, tz } from "@/lib/api";
import { formatDue } from "@/lib/format";
import type { Task } from "@/lib/types";
import { PriorityBadge } from "@/components/Badges";

type Dashboard = {
  total: number;
  status: { PENDING: number; IN_PROGRESS: number; COMPLETED: number };
  priority: { LOW: number; MEDIUM: number; HIGH: number };
  overdue: number;
  dueToday: number;
  assignedToMe: number;
  completionRate: number;
  categories: { name: string; color: string; count: number }[];
  upcoming: Task[];
  week: { date: string; completed: number }[];
};

function Stat({ label, value, href, tone = "slate" }: { label: string; value: number | string; href?: string; tone?: string }) {
  const tones: Record<string, string> = {
    slate: "text-slate-900",
    red: "text-red-600",
    amber: "text-amber-600",
    brand: "text-brand-600",
    emerald: "text-emerald-600",
  };
  const inner = (
    <>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${tones[tone]}`}>{value}</p>
    </>
  );
  return href ? (
    <Link href={href} className="card block p-5 transition hover:border-brand-200 hover:shadow">{inner}</Link>
  ) : (
    <div className="card p-5">{inner}</div>
  );
}

export default function DashboardPage() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Dashboard>(`/api/dashboard?tz=${tz()}`).then(setD).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  if (!d) return <p className="text-slate-500">Loading dashboard…</p>;

  const statusData = [
    { name: "Pending", value: d.status.PENDING, color: "#f59e0b" },
    { name: "In progress", value: d.status.IN_PROGRESS, color: "#0ea5e9" },
    { name: "Completed", value: d.status.COMPLETED, color: "#10b981" },
  ];
  const weekData = d.week.map((w) => ({
    day: new Date(w.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short" }),
    completed: w.completed,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">Overview of all tasks you own or are tagged on</p>
        </div>
        <Link href="/tasks" className="btn-primary">View tasks</Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Total tasks" value={d.total} href="/tasks" />
        <Stat label="Completed" value={`${d.completionRate}%`} tone="emerald" href="/tasks?status=COMPLETED" />
        <Stat label="Due today" value={d.dueToday} tone="amber" href="/tasks?due=today" />
        <Stat label="Overdue" value={d.overdue} tone="red" href="/tasks?due=overdue" />
        <Stat label="Tagged on me (open)" value={d.assignedToMe} tone="brand" href="/tasks?scope=assigned" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="mb-2 font-semibold">By status</h2>
          {d.total === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No tasks yet</p>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                      {statusData.map((s) => <Cell key={s.name} fill={s.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 text-xs">
                {statusData.map((s) => (
                  <span key={s.name} className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name} ({s.value})
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-2 font-semibold">Tasks per category</h2>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={d.categories} layout="vertical" margin={{ left: 10, right: 10 }}>
                <XAxis type="number" allowDecimals={false} fontSize={12} />
                <YAxis type="category" dataKey="name" width={90} fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" radius={[0, 4, 4, 0]}>
                  {d.categories.map((c) => <Cell key={c.name} fill={c.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-2 font-semibold">Completed in the last 7 days</h2>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={weekData}>
                <XAxis dataKey="day" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} width={30} />
                <Tooltip />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold">Upcoming deadlines</h2>
          {d.upcoming.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing scheduled. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.upcoming.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatDue(t.dueDate)}
                      {t.category && ` · ${t.category.name}`}
                    </p>
                  </div>
                  <PriorityBadge priority={t.priority} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Open tasks by priority</h2>
          {(["HIGH", "MEDIUM", "LOW"] as const).map((p) => {
            const open = d.status.PENDING + d.status.IN_PROGRESS;
            const pct = open ? Math.round((d.priority[p] / open) * 100) : 0;
            const color = { HIGH: "bg-red-500", MEDIUM: "bg-orange-400", LOW: "bg-slate-400" }[p];
            return (
              <Link key={p} href={`/tasks?priority=${p}`} className="mb-3 block">
                <div className="mb-1 flex justify-between text-sm">
                  <span>{p[0] + p.slice(1).toLowerCase()}</span>
                  <span className="text-slate-500">{d.priority[p]}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${color}`} style={{ width: `${pct}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
