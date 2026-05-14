"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Favicon } from "@/components/favicon";
import {
  Plus,
  Search,
  Globe,
  ExternalLink,
  Trash2,
  Pin,
  Lock,
  AlertTriangle,
  Copy,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useVaultStore, type VaultEntry } from "@/stores/vault-store";
import { passwordStrength } from "@/src/lib/crypto/generate-password";

type FilterType = "all" | "weak" | "duplicates" | "no-url";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export default function VaultPage() {
  const router = useRouter();
  const { entries, isLoading, searchQuery, setSearchQuery, loadEntries, deleteEntry, togglePin } =
    useVaultStore();
  const [deleteEntryId, setDeleteEntryId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const stats = useMemo(() => {
    const weakIds = new Set(
      entries
        .filter((e) => passwordStrength(e.password).label === "Weak")
        .map((e) => e.id)
    );

    const passwordGroups = new Map<string, string[]>();
    entries.forEach((e) => {
      const ids = passwordGroups.get(e.password) ?? [];
      ids.push(e.id);
      passwordGroups.set(e.password, ids);
    });

    const duplicateIds = new Set<string>();
    passwordGroups.forEach((ids) => {
      if (ids.length > 1) ids.forEach((id) => duplicateIds.add(id));
    });

    const noUrlIds = new Set(
      entries.filter((e) => !e.url).map((e) => e.id)
    );

    return {
      total: entries.length,
      weak: weakIds.size,
      duplicates: duplicateIds.size,
      noUrl: noUrlIds.size,
      weakIds,
      duplicateIds,
      noUrlIds,
    };
  }, [entries]);

  const filtered = entries.filter((e) => {
    if (activeFilter === "weak" && !stats.weakIds.has(e.id)) return false;
    if (activeFilter === "duplicates" && !stats.duplicateIds.has(e.id)) return false;
    if (activeFilter === "no-url" && !stats.noUrlIds.has(e.id)) return false;

    const q = searchQuery.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.url.toLowerCase().includes(q) ||
      e.username.toLowerCase().includes(q)
    );
  });

  const displayEntries = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (a.pinned === b.pinned) return 0;
      return a.pinned ? -1 : 1;
    });
  }, [filtered]);

  const displayGroups = useMemo(() => {
    if (activeFilter !== "duplicates") return null;
    const groups = new Map<string, VaultEntry[]>();
    displayEntries.forEach((entry) => {
      const list = groups.get(entry.password) ?? [];
      list.push(entry);
      groups.set(entry.password, list);
    });
    for (const [password, list] of groups) {
      if (list.length < 2) groups.delete(password);
    }
    return groups;
  }, [displayEntries, activeFilter]);

  function renderEntryCard(entry: VaultEntry) {
    const strength = passwordStrength(entry.password);
    return (
      <Card
        key={entry.id}
        className="group relative transition-all hover:-translate-y-0.5 hover:ring-primary/30 dark:hover:ring-primary/60 gap-0"
      >
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="text-base">
                <Link
                  href={`/vault/${entry.id}`}
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  {entry.url ? (
                    <Favicon url={entry.url} size={18} className="size-4.5 shrink-0" />
                  ) : null}
                  {entry.name}
                </Link>
              </CardTitle>
              {entry.url && (
                <CardDescription className="flex items-center gap-1 text-xs">
                  <Globe className="size-3" />
                  {entry.url}
                </CardDescription>
              )}
            </div>
            <div className="flex items-center gap-0.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={entry.pinned ? "Unpin entry" : "Pin entry"}
                      onClick={() => togglePin(entry.id)}
                    >
                      <Pin
                        className={`size-3.5 ${
                          entry.pinned
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                        fill={entry.pinned ? "currentColor" : "none"}
                      />
                    </Button>
                  }
                />
                <TooltipContent side="left">
                  {entry.pinned ? "Unpin entry" : "Pin entry"}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label="Delete entry"
                      onClick={() => setDeleteEntryId(entry.id)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  }
                />
                <TooltipContent side="left">Delete entry</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">
              {entry.username}
            </span>
            {entry.url && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                      aria-label="Open in new tab"
                    >
                      <ExternalLink className="size-3.5" />
                    </a>
                  }
                />
                <TooltipContent side="left">Open in new tab</TooltipContent>
              </Tooltip>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all ${strength.color}`}
                style={{ width: `${strength.score * 100}%` }}
              />
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">{strength.label}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Updated {timeAgo(entry.updatedAt)}
          </div>
        </CardContent>
      </Card>
    );
  }

  function toggleFilter(filter: FilterType) {
    setActiveFilter((prev) => (prev === filter ? "all" : filter));
  }

  const statCards = [
    { key: "all" as FilterType, label: "Total", value: stats.total, icon: Lock },
    { key: "weak" as FilterType, label: "Weak", value: stats.weak, icon: AlertTriangle },
    { key: "duplicates" as FilterType, label: "Duplicates", value: stats.duplicates, icon: Copy },
    { key: "no-url" as FilterType, label: "No URL", value: stats.noUrl, icon: Link2 },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Vault</h1>
        <Button onClick={() => router.push("/vault/new")}>
          <Plus className="size-4" />
          Add Entry
        </Button>
      </div>

      {!isLoading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Filter controls">
          {statCards.map(({ key, label, value, icon: Icon }) => (
            <Tooltip key={key}>
              <TooltipTrigger
                render={
                  <Card
                    role="button"
                    tabIndex={0}
                    aria-pressed={activeFilter === key}
                    className={`cursor-pointer transition-all hover:ring-2 hover:ring-primary/30 ${
                      activeFilter === key ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => toggleFilter(key)}
                    onKeyDown={(e: React.KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleFilter(key);
                      }
                    }}
                  >
                    <CardContent className="flex flex-col items-center gap-1 p-4">
                      <Icon className="size-4 text-muted-foreground" />
                      <div className="text-2xl font-bold">{value}</div>
                      <div className="text-xs text-muted-foreground">{label}</div>
                    </CardContent>
                  </Card>
                }
              />
              <TooltipContent>
                {activeFilter === key ? "Clear filter" : `Filter by ${label.toLowerCase()}`}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <label htmlFor="search-entries" className="sr-only">Search entries</label>
        <Input
          id="search-entries"
          placeholder="Search entries..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12" role="status" aria-label="Loading vault">
          <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : displayEntries.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {searchQuery
            ? "No entries match your search"
            : activeFilter !== "all"
              ? "No entries match this filter"
              : "No entries yet. Add your first password entry."}
        </div>
      ) : activeFilter === "duplicates" && displayGroups ? (
        <div className="space-y-4">
          {Array.from(displayGroups.entries()).map(([password, entries]) => (
            <div key={password} className="space-y-2">
              <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-1.5 text-sm">
                <Copy className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  Reused in {entries.length} entries
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {entries.map(renderEntryCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {displayEntries.map(renderEntryCard)}
        </div>
      )}

      <Dialog
        open={deleteEntryId !== null}
        onOpenChange={(open) => !open && setDeleteEntryId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete entry?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The entry will be
              permanently removed from your vault.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteEntryId) deleteEntry(deleteEntryId);
                setDeleteEntryId(null);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
