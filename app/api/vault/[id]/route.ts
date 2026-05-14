import { NextResponse } from "next/server";
import { getUserIdFromSession } from "../helpers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { requireCsrf } from "@/src/lib/security/csrf";
import { safeError } from "@/src/lib/security/logger";

export async function PUT(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const userId = await getUserIdFromSession();

  if (!userId) {
    return NextResponse.json(
      { error: "Not authenticated" },
      { status: 401 }
    );
  }

  try {
    const raw = await request.text();
    if (raw.length > 5_000_000) {
      return NextResponse.json(
        { error: "Request body too large" },
        { status: 413 }
      );
    }

    const { encryptedData, vaultVersion: clientVersion } = JSON.parse(raw);

    if (typeof encryptedData !== "string") {
      return NextResponse.json(
        { error: "encryptedData is required" },
        { status: 400 }
      );
    }

    if (typeof clientVersion !== "number") {
      return NextResponse.json(
        { error: "vaultVersion is required" },
        { status: 400 }
      );
    }

    const storage = await createStorage();
    const existing = await storage.loadVault(userId);

    if (existing) {
      if (existing.vaultVersion !== clientVersion) {
        return NextResponse.json(
          { error: "Vault was modified by another session. Please reload." },
          { status: 409 }
        );
      }

      await storage.updateVault({
        vaultId: existing.id,
        encryptedVault: encryptedData,
        vaultVersion: clientVersion + 1,
      });
    } else {
      if (clientVersion !== 0) {
        return NextResponse.json(
          { error: "Vault version mismatch" },
          { status: 409 }
        );
      }

      await storage.saveVault({
        userId,
        encryptedVault: encryptedData,
        vaultVersion: 1,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    safeError("vault", error);
    return NextResponse.json(
      { error: "Failed to save vault" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const userId = await getUserIdFromSession();

  if (!userId) {
    return NextResponse.json(
      { error: "Not authenticated" },
      { status: 401 }
    );
  }

  try {
    const raw = await request.text();
    if (raw.length > 5_000_000) {
      return NextResponse.json(
        { error: "Request body too large" },
        { status: 413 }
      );
    }

    const { encryptedData, vaultVersion: clientVersion } = JSON.parse(raw);

    if (typeof encryptedData !== "string") {
      return NextResponse.json(
        { error: "encryptedData is required" },
        { status: 400 }
      );
    }

    if (typeof clientVersion !== "number") {
      return NextResponse.json(
        { error: "vaultVersion is required" },
        { status: 400 }
      );
    }

    const storage = await createStorage();
    const existing = await storage.loadVault(userId);

    if (existing) {
      if (existing.vaultVersion !== clientVersion) {
        return NextResponse.json(
          { error: "Vault was modified by another session. Please reload." },
          { status: 409 }
        );
      }

      await storage.updateVault({
        vaultId: existing.id,
        encryptedVault: encryptedData,
        vaultVersion: clientVersion + 1,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    safeError("vault-delete", error);
    return NextResponse.json(
      { error: "Failed to delete vault entry" },
      { status: 500 }
    );
  }
}
