"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import type { UserLite } from "@/lib/types";

/** Search users by name/email and tag them on a task. */
export default function UserPicker({ value, onChange }: { value: UserLite[]; onChange: (users: UserLite[]) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<UserLite[]>([]);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) return;
    const t = setTimeout(() => {
      api<{ users: UserLite[] }>(`/api/users?q=${encodeURIComponent(q)}`)
        .then((d) => setResults(d.users))
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q, focused]);

  const selectedIds = new Set(value.map((u) => u.id));
  const options = results.filter((u) => !selectedIds.has(u.id));

  return (
    <div>
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {value.map((u) => (
            <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pl-1 pr-2 text-xs text-brand-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] text-white">{initials(u.name)}</span>
              {u.name}
              <button type="button" onClick={() => onChange(value.filter((v) => v.id !== u.id))} className="ml-0.5 hover:text-red-600" aria-label={`Remove ${u.name}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <input
          className="input"
          placeholder="Search people by name or email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
        />
        {focused && options.length > 0 && (
          <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
            {options.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange([...value, u]);
                    setQ("");
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold">{initials(u.name)}</span>
                  <span>
                    {u.name} <span className="text-slate-400">{u.email}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
