"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Key, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PasswordInput } from "@/components/password-input";
import { useAuthStore } from "@/stores/auth-store";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const verifyMfa = useAuthStore((s) => s.verifyMfa);
  const verifyBackupCode = useAuthStore((s) => s.verifyBackupCode);
  const mfaToken = useAuthStore((s) => s.mfaToken);
  const mfaEmail = useAuthStore((s) => s.mfaEmail);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);

      const { mfaToken } = useAuthStore.getState();
      if (mfaToken) {
        setLoading(false);
        return;
      }

      router.push("/vault");
    } catch {
      setError("Invalid email or master password");
    } finally {
      setLoading(false);
    }
  }, [email, password, login, router]);

  const handleMfaSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await verifyMfa(mfaCode);
      router.push("/vault");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid verification code";
      if (msg.includes("log in again") || msg.includes("expired")) {
        useAuthStore.setState({ mfaToken: null, mfaEmail: null });
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [mfaCode, verifyMfa, router]);

  const handleBackupSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await verifyBackupCode(mfaCode);
      router.push("/vault");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid backup code";
      if (msg.includes("log in again") || msg.includes("expired")) {
        useAuthStore.setState({ mfaToken: null, mfaEmail: null });
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [mfaCode, verifyBackupCode, router]);

  if (mfaToken) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <Card className="w-full max-w-sm">
          <CardHeader className="items-center text-center">
            <Shield className="mb-2 size-10 text-primary" />
            <CardTitle>Two-Factor Authentication</CardTitle>
            <CardDescription>
              Enter the verification code from your authenticator app.
              {mfaEmail && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  Account: {mfaEmail}
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!showBackup ? (
              <form onSubmit={handleMfaSubmit} className="space-y-4" aria-label="MFA verification">
                <div className="space-y-2">
                  <Label htmlFor="mfa-code">Verification Code</Label>
                  <Input
                    id="mfa-code"
                    type="text"
                    inputMode="numeric"
                    placeholder="000000"
                    required
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive" role="alert">{error}</p>
                )}

                <Button type="submit" className="w-full" disabled={loading || mfaCode.length !== 6}>
                  {loading ? "Verifying..." : "Verify"}
                </Button>

                <button
                  type="button"
                  onClick={() => { setShowBackup(true); setError(""); setMfaCode(""); }}
                  className="w-full text-center text-sm text-muted-foreground underline hover:text-foreground"
                >
                  Use a backup code instead
                </button>
              </form>
            ) : (
              <form onSubmit={handleBackupSubmit} className="space-y-4" aria-label="Backup code verification">
                <div className="space-y-2">
                  <Label htmlFor="backup-code">Backup Code</Label>
                  <Input
                    id="backup-code"
                    type="text"
                    placeholder="XXXX-XXXXX"
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive" role="alert">{error}</p>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Verifying..." : "Verify Backup Code"}
                </Button>

                <button
                  type="button"
                  onClick={() => { setShowBackup(false); setError(""); setMfaCode(""); }}
                  className="w-full text-center text-sm text-muted-foreground underline hover:text-foreground"
                >
                  Use authenticator app instead
                </button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Key className="mb-2 size-10 text-primary" />
          <CardTitle>PassApp</CardTitle>
          <CardDescription>
            Sign in with your master password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" aria-label="Sign in">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Master Password</Label>
              <PasswordInput
                id="password"
                placeholder="Enter your master password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

                {error && (
                  <p className="text-sm text-destructive" role="alert">{error}</p>
                )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            <Link
              href="/register"
              className="font-medium text-primary hover:underline"
            >
              Don&apos;t have an account? Create one
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
