import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AdminWorkspaceFrame({
  eyebrow = "PUNTR / ADMIN 2.0",
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-6">
      <header className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 px-5 py-6 shadow-sm sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </header>
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}

export interface AdminWorkspaceSection {
  value: string;
  label: string;
  content: ReactNode;
}

export function AdminWorkspaceTabs({ sections }: { sections: AdminWorkspaceSection[] }) {
  return (
    <Tabs defaultValue={sections[0]?.value} className="min-w-0 space-y-5">
      <TabsList aria-label="Workspace sections" className="flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border border-border bg-card/70 p-1">
        {sections.map((section) => (
          <TabsTrigger key={section.value} value={section.value} className="min-h-9 shrink-0 rounded-lg px-3 text-xs font-semibold data-[state=active]:bg-primary/10 data-[state=active]:text-primary sm:text-sm">
            {section.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((section) => (
        <TabsContent key={section.value} value={section.value} className="mt-0 min-w-0 space-y-5 focus-visible:outline-none">
          {section.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
