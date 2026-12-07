"use client";

import { useMemo, useState } from "react";
import { Lock, Search, ServerCog } from "lucide-react";
import type { HttpEndpoint, ServerActionEntry } from "@/lib/api-catalogue";
import { Badge, Panel, cn, inputClass } from "@/components/ui";
import { CopyText } from "./CopyText";

function MethodBadge({ method }: { method: HttpEndpoint["method"] }) {
  return (
    <span
      className={cn(
        "inline-flex w-12 shrink-0 items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide",
        method === "GET"
          ? "border-accent/30 bg-accent/10 text-accent"
          : "border-info/30 bg-info/10 text-info",
      )}
    >
      {method}
    </span>
  );
}

function groupBy<T extends { group: string }>(items: T[]): Array<{ group: string; items: T[] }> {
  const order: string[] = [];
  const map = new Map<string, T[]>();
  for (const item of items) {
    if (!map.has(item.group)) {
      map.set(item.group, []);
      order.push(item.group);
    }
    map.get(item.group)!.push(item);
  }
  return order.map((group) => ({ group, items: map.get(group)! }));
}

export function ApiCatalogue({
  endpoints,
  actions,
}: {
  endpoints: HttpEndpoint[];
  actions: ServerActionEntry[];
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = (values: Array<string | undefined>) =>
    !needle || values.some((v) => (v ?? "").toLowerCase().includes(needle));

  const visibleEndpoints = useMemo(
    () =>
      endpoints.filter((e) =>
        matches([e.title, e.path, e.method, e.group, e.description, e.access]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endpoints, needle],
  );
  const visibleActions = useMemo(
    () =>
      actions.filter((a) =>
        matches([a.name, a.file, a.group, a.permission, a.description]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actions, needle],
  );

  const endpointGroups = groupBy(visibleEndpoints);
  const actionGroups = groupBy(visibleActions);
  const totalVisible = visibleEndpoints.length + visibleActions.length;

  return (
    <div>
      <div className="relative mb-5 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search endpoints, actions, permissions… e.g. import, custody:sign, /api/health"
          aria-label="Search the endpoint catalogue"
          className={cn(inputClass, "h-11 pl-9")}
        />
      </div>

      {totalVisible === 0 && (
        <Panel className="p-6 text-center text-sm text-muted">
          Nothing matches “{query}”. Try a module name like <em>custody</em> or a permission like{" "}
          <span className="font-mono text-foreground">asset:write</span>.
        </Panel>
      )}

      {endpointGroups.length > 0 && (
        <div className="space-y-6">
          {endpointGroups.map(({ group, items }) => (
            <section key={group} aria-label={group}>
              <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-foreground">
                {group}
                <span className="text-[10px] font-medium text-muted-2">
                  {items.length} endpoint{items.length === 1 ? "" : "s"}
                </span>
              </h3>
              <div className="space-y-3">
                {items.map((endpoint) => (
                  <Panel key={endpoint.id} className="overflow-hidden">
                    <div className="flex flex-wrap items-start gap-3 px-4 py-3">
                      <MethodBadge method={endpoint.method} />
                      <div className="min-w-0 flex-1">
                        <p className="break-all font-mono text-[13px] font-medium text-foreground">
                          {endpoint.path}
                        </p>
                        <p className="mt-0.5 text-[13px] font-medium text-foreground">{endpoint.title}</p>
                        <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-muted">
                          {endpoint.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Badge tone="muted">
                            <Lock className="h-3 w-3" /> {endpoint.access}
                          </Badge>
                          {endpoint.responses.slice(0, 1).map((r) => (
                            <Badge key={r} tone="neutral">
                              {r}
                            </Badge>
                          ))}
                        </div>
                        {endpoint.responses.length > 1 && (
                          <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[11px] text-muted-2">
                            {endpoint.responses.slice(1).map((r) => (
                              <li key={r} className="font-mono">
                                {r}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2 border-t border-border bg-surface-raised/60 px-4 py-2.5">
                      <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[11px] leading-relaxed text-muted scroll-thin">
                        {endpoint.curl}
                      </pre>
                      <CopyText text={endpoint.curl} />
                    </div>
                  </Panel>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {actionGroups.length > 0 && (
        <div className="mt-10 space-y-6">
          <div>
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
              <ServerCog className="h-4 w-4 text-brand" /> Server Actions
            </h3>
            <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-muted">
              Most ITAMS mutations run as Next.js Server Actions — invoked from the web UI over a
              signed-in session and re-authorized on the server with the permission shown. They are
              not directly callable with curl; this table is the backend reference for each one.
            </p>
          </div>
          {actionGroups.map(({ group, items }) => (
            <section key={group} aria-label={`${group} server actions`}>
              <h4 className="mb-2 text-[13px] font-semibold text-foreground">
                {group}{" "}
                <span className="text-[10px] font-medium text-muted-2">
                  {items.length} action{items.length === 1 ? "" : "s"}
                </span>
              </h4>
              <Panel className="overflow-hidden">
                <div className="overflow-x-auto scroll-thin">
                  <table className="w-full min-w-[680px] text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border bg-surface-raised/70 text-[10px] uppercase tracking-wider text-muted-2">
                        <th className="px-4 py-2.5 font-medium">Action</th>
                        <th className="px-4 py-2.5 font-medium">Permission</th>
                        <th className="px-4 py-2.5 font-medium">What it does</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {items.map((action) => (
                        <tr key={action.name} className="transition hover:bg-surface-raised/50">
                          <td className="px-4 py-2.5">
                            <span className="font-mono text-[12px] font-medium text-foreground">
                              {action.name}
                            </span>
                            <span className="mt-0.5 block font-mono text-[10px] text-muted-2">
                              {action.file}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="whitespace-nowrap rounded-md border border-accent/25 bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
                              {action.permission}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 leading-relaxed text-muted">{action.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
