import TasksView, { type Filters } from "@/components/TasksView";

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const keys: (keyof Filters)[] = ["q", "status", "priority", "categoryId", "scope", "due", "sort"];
  const initial: Partial<Filters> = {};
  keys.forEach((k) => {
    if (sp[k]) initial[k] = sp[k];
  });
  return <TasksView initial={initial} />;
}
