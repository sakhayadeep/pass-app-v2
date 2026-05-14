"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Favicon } from "@/components/favicon";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PasswordInput } from "@/components/password-input";
import { PasswordGenerator } from "@/components/password-generator";
import { useVaultStore, type VaultEntry } from "@/stores/vault-store";
import { normalizeUrl } from "@/lib/utils";

function EditForm({
  entry,
  onSave,
}: {
  entry: VaultEntry;
  onSave: (data: Partial<VaultEntry>) => Promise<void>;
}) {
  const [name, setName] = useState(entry.name);
  const [url, setUrl] = useState(entry.url);
  const [username, setUsername] = useState(entry.username);
  const [password, setPassword] = useState(entry.password);
  const [notes, setNotes] = useState(entry.notes);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ name, url: normalizeUrl(url), username, password, notes });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-label="Edit entry">
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="url">URL</Label>
        <div className="flex gap-2">
          {url ? (
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/30">
              <Favicon url={url} size={16} className="size-4" />
            </div>
          ) : null}
          <Input
            id="url"
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="flex gap-2">
          <PasswordInput
            id="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="flex-1"
          />
          <PasswordGenerator onSelect={setPassword} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <Button type="submit" className="w-full" disabled={saving}>
        <Save className="size-4" />
        {saving ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}

export default function EditEntryPage() {
  const params = useParams();
  const router = useRouter();
  const { entries, loadEntries, updateEntry } = useVaultStore();
  const entry = entries.find((e) => e.id === params.id) ?? null;

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  async function handleSave(data: Partial<VaultEntry>) {
    if (!entry) return;
    await updateEntry(entry.id, data);
    router.push(`/vault/${entry.id}`);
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
          <Button variant="ghost" size="sm" onClick={() => router.push(`/vault/${entry.id}`)}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Edit Entry</h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {entry.url ? (
                <Favicon url={entry.url} size={16} className="size-4" />
              ) : null}
              {entry.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EditForm
              entry={entry}
              onSave={handleSave}
            />
          </CardContent>
        </Card>
      </div>
  );
}
