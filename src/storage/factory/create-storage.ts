import type { StorageAdapter } from "@/src/storage/interfaces/storage";

type StorageProvider = "file" | "mongodb";

export async function createStorage(): Promise<StorageAdapter> {
  const provider = (process.env.STORAGE_PROVIDER ?? "file") as StorageProvider;

  switch (provider) {
    case "mongodb": {
      const { createMongoAdapter } = await import(
        "@/src/storage/adapters/mongodb"
      );
      return createMongoAdapter();
    }
    case "file": {
      const { createFileAdapter } = await import(
        "@/src/storage/adapters/file"
      );
      return createFileAdapter();
    }
    default: {
      throw new Error(
        `Unknown storage provider: ${provider}. Use "file" or "mongodb".`
      );
    }
  }
}
