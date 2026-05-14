"use client";

import { useState, useEffect, useCallback } from "react";
import QRCode from "qrcode";
import { Shield, Key, Info, Lock, CheckCircle, AlertCircle, Smartphone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { PasswordInput } from "@/components/password-input";
import { PasswordGenerator } from "@/components/password-generator";
import { useAuthStore } from "@/stores/auth-store";
import { useMfaStore } from "@/stores/mfa-store";

export default function SettingsPage() {
  const changeMasterPassword = useAuthStore((s) => s.changeMasterPassword);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [totpCode, setTotpCode] = useState("");

  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaStatusLoading, setMfaStatusLoading] = useState(true);

  const mfaStore = useMfaStore();
  const [verifyCode, setVerifyCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/mfa/status")
      .then((r) => r.json())
      .then((data) => {
        setMfaEnabled(data.enabled);
        setMfaStatusLoading(false);
      })
      .catch(() => setMfaStatusLoading(false));
  }, []);

  useEffect(() => {
    if (!mfaStore.setupUri) return;
    let cancelled = false;
    QRCode.toDataURL(mfaStore.setupUri, { width: 200, margin: 2 })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => { if (!cancelled) setQrDataUrl(null); });
    return () => { cancelled = true; };
  }, [mfaStore.setupUri]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (!currentPassword || !newPassword) {
      setError("All fields are required");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }

    if (mfaEnabled && totpCode.length !== 6) {
      setError("Enter a valid 6-digit authentication code");
      return;
    }

    setLoading(true);

    try {
      await changeMasterPassword(currentPassword, newPassword, totpCode || undefined);
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTotpCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change master password");
    } finally {
      setLoading(false);
    }
  }

  const handleStartMfaSetup = useCallback(async () => {
    try {
      mfaStore.reset();
      await mfaStore.startSetup();
    } catch {
      // error is set in store
    }
  }, [mfaStore]);

  const handleVerifyAndEnable = useCallback(async () => {
    try {
      await mfaStore.enable(verifyCode);
      setMfaEnabled(true);
      setVerifyCode("");
    } catch {
      // error is set in store
    }
  }, [verifyCode, mfaStore]);

  const handleDisableMfa = useCallback(async () => {
    try {
      await mfaStore.disable(disableCode);
      setMfaEnabled(false);
      setDisableCode("");
      mfaStore.reset();
    } catch {
      // error is set in store
    }
  }, [disableCode, mfaStore]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pt-8">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock className="size-5 text-primary" />
            <CardTitle>Change Master Password</CardTitle>
          </div>
          <CardDescription>
            Your vault will be re-encrypted with your new master password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4" aria-label="Change master password">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current Master Password</Label>
              <PasswordInput
                id="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password">New Master Password</Label>
              <div className="flex gap-2">
                <PasswordInput
                  id="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1"
                />
                <PasswordGenerator onSelect={setNewPassword} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Master Password</Label>
              <PasswordInput
                id="confirm-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            {mfaEnabled && (
              <div className="space-y-2">
                <Label htmlFor="totp-code">
                  Authentication Code
                  <span className="ml-1 text-xs text-muted-foreground">(required — MFA is enabled)</span>
                </Label>
                <Input
                  id="totp-code"
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                <AlertCircle className="size-4 shrink-0" />
                {error}
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="size-4 shrink-0" />
                Master password changed successfully.
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              <Lock className="size-4" />
              {loading ? "Changing..." : "Change Master Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="size-5 text-primary" />
            <CardTitle>Two-Factor Authentication</CardTitle>
          </div>
          <CardDescription>
            Add an extra layer of security to your account using an authenticator app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mfaStatusLoading ? (
            <p className="text-sm text-muted-foreground">Checking status...</p>
          ) : mfaEnabled && !mfaStore.backupCodes ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="size-4" />
                <span>MFA is currently enabled</span>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="disable-code">Enter TOTP code to disable MFA</Label>
                <Input
                  id="disable-code"
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>

              {mfaStore.error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  <AlertCircle className="size-4 shrink-0" />
                  {mfaStore.error}
                </div>
              )}

              <Button
                type="button"
                variant="destructive"
                onClick={handleDisableMfa}
                disabled={mfaStore.isDisabling || disableCode.length !== 6}
              >
                {mfaStore.isDisabling ? "Disabling..." : "Disable MFA"}
              </Button>
            </div>
          ) : mfaStore.backupCodes ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="size-4" />
                <span>MFA enabled successfully</span>
              </div>
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="mb-2 text-sm font-medium text-foreground">
                  Save these backup codes in a secure place. Each code can be used only once.
                </p>
                <div className="space-y-1 font-mono text-sm">
                  {mfaStore.backupCodes.map((code) => (
                    <div key={code} className="rounded bg-background px-2 py-1">
                      {code}
                    </div>
                  ))}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => mfaStore.reset()}
              >
                Done
              </Button>
            </div>
          ) : mfaStore.setupUri ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Scan this QR code with your authenticator app, then enter the verification code below.
              </p>

              {qrDataUrl && (
                <div className="flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrDataUrl} alt="TOTP QR Code" className="max-w-full rounded-lg" />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="verify-code">Verification Code</Label>
                <Input
                  id="verify-code"
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>

              {mfaStore.error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  <AlertCircle className="size-4 shrink-0" />
                  {mfaStore.error}
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={handleVerifyAndEnable}
                  disabled={mfaStore.isEnabling || verifyCode.length !== 6}
                >
                  {mfaStore.isEnabling ? "Enabling..." : "Verify & Enable"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => mfaStore.reset()}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                When you enable two-factor authentication, you will be asked to enter a
                verification code from your authenticator app each time you sign in.
              </p>

              {mfaStore.error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  <AlertCircle className="size-4 shrink-0" />
                  {mfaStore.error}
                </div>
              )}

              <Button type="button" onClick={handleStartMfaSetup}>
                <Shield className="size-4" />
                Enable Two-Factor Authentication
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="size-5 text-primary" />
            <CardTitle>Security</CardTitle>
          </div>
          <CardDescription>
            Your vault is encrypted end-to-end. The server never sees your
            master password or plaintext data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
            <Key className="size-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium text-foreground">
                Zero Knowledge Architecture
              </p>
              <p>
                Encryption and decryption happen entirely on your device.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
            <Info className="size-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium text-foreground">
                AES-256-GCM Encryption
              </p>
              <p>
                Your vault is encrypted using industry-standard
                AES-256-GCM before it leaves your device.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
          <CardDescription>
            PassApp - Zero Knowledge Password Manager
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Version 0.1.0</p>
          <Separator />
          <p>
            This application uses a zero-knowledge architecture. Your master
            password and vault contents are never sent to or stored on the
            server.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
