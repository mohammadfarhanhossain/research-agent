import {
  localStorageDir,
  r2Config,
  storageProvider,
} from "@researchlab/config";

export interface StorageObject {
  key: string;
  size: number;
  mime: string;
  url: string;
  lastModified: Date;
}

export interface StorageProvider {
  readonly name: "r2" | "local";
  put(key: string, body: Buffer | Uint8Array, mime: string): Promise<StorageObject>;
  get(key: string): Promise<{ body: Buffer; mime: string } | null>;
  delete(key: string): Promise<void>;
  url(key: string): string;
}

export class StorageError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "StorageError";
  }
}

function keyForPaper(paperId: string, filename: string): string {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `papers/${paperId}/${safe}`;
}

export { keyForPaper };

export async function getStorageProvider(): Promise<StorageProvider> {
  const provider = storageProvider();
  if (provider === "r2") {
    const { R2StorageProvider } = await import("./r2");
    return new R2StorageProvider();
  }
  const { LocalStorageProvider } = await import("./local");
  return new LocalStorageProvider();
}
