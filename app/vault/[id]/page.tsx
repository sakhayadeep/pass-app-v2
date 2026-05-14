"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Favicon } from "@/components/favicon";
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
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
import { Separator } from "@/components/ui/separator";
import { useVaultStore } from "@/stores/vault-store";

export default function EntryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { entries, loadEntries, deleteEntry } = useVaultStore();
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const entry = entries.find((e) => e.id === params.id) ?? null;

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  async function handleCopy(text: string, field: string) {
    await navigator.clipboard.writeText(text);
    setCopied(field);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleDelete() {
    if (!entry) return;
    await deleteEntry(entry.id);
    router.push("/vault");
  }

  if (!entry) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading entry">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pt-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.push("/vault")}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            {entry.url ? (
              <Favicon url={entry.url} size={20} className="size-5" />
            ) : null}
            {entry.name}
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Entry Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={entry.name} readOnly />
            </div>

            <div className="space-y-2">
              <Label>URL</Label>
              <div className="flex gap-2">
                {entry.url ? (
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/30">
                    <Favicon url={entry.url} size={16} className="size-4" />
                  </div>
                ) : null}
                <Input value={entry.url} readOnly className="flex-1" />
                {entry.url && (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <a
                          href={entry.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open in new tab"
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-sm font-medium hover:bg-muted hover:text-foreground dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      }
                    />
                    <TooltipContent side="left">Open in new tab</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Username</Label>
              <div className="flex gap-2">
                <Input value={entry.username} readOnly className="flex-1" />
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleCopy(entry.username, "username")}
                        aria-label={copied === "username" ? "Copied" : "Copy username"}
                      >
                        {copied === "username" ? (
                          <Check className="size-4 text-primary" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                      </Button>
                    }
                  />
                  <TooltipContent side="left">Copy username</TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Password</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    value={entry.password}
                    readOnly
                    type={showPassword ? "text" : "password"}
                    className="flex-1"
                  />
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </Button>
                    }
                  />
                  <TooltipContent side="left">
                    {showPassword ? "Hide password" : "Show password"}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleCopy(entry.password, "password")}
                        aria-label={copied === "password" ? "Copied" : "Copy password"}
                      >
                        {copied === "password" ? (
                          <Check className="size-4 text-primary" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                      </Button>
                    }
                  />
                  <TooltipContent side="left">Copy password</TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={entry.notes} readOnly rows={3} />
            </div>
            <Separator />
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Created</span>
                <span>{new Date(entry.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Updated</span>
                <span>{new Date(entry.updatedAt).toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => router.push(`/vault/${entry.id}/edit`)}>
            Edit
          </Button>

          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" />
            Delete
          </Button>
        </div>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete entry?</DialogTitle>
              <DialogDescription>
                This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="destructive" onClick={handleDelete}>
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
