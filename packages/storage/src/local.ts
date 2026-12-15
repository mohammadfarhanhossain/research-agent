import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { localStorageDir } from "@researchlab/config";
import { StorageProvider, StorageObject } from "./index";

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local" as const;
  private readonly root: string;

  constructor() {
    this.root = resolve(localStorageDir());
    mkdirSync(this.root, { recursive: true });
  }

  /** Resolve a storage key inside the root; rejects traversal escapes. */
  private resolveKey(key: string): string {
    const full = resolve(this.root, key);
    const rel = relative(this.root, full);
    if (rel.startsWith(".." + sep) || rel === ".." || rel.startsWith("/")) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return full;
  }

  async put(key: string, body: Buffer | Uint8Array, mime: string): Promise<StorageObject> {
    const full = this.resolveKey(key);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, Buffer.from(body));
    const st = statSync(full);
    return { key, size: st.size, mime, url: this.url(key), lastModified: new Date(st.mtimeMs) };
  }

  async get(key: string) {
    const full = this.resolveKey(key);
    if (!existsSync(full)) return null;
    const chunks: Buffer[] = [];
    for await (const chunk of createReadStream(full)) chunks.push(Buffer.from(chunk));
    const st = statSync(full);
    return { body: Buffer.concat(chunks), mime: mimeFor(full) };
  }

  async delete(key: string) {
    const full = this.resolveKey(key);
    if (existsSync(full)) unlinkSync(full);
  }

  url(key: string): string {
    return `/storage/${key}`;
  }
}

function mimeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "pdf": return "application/pdf";
    case "txt": return "text/plain";
    case "html": return "text/html";
    case "json": return "application/json";
    default: return "application/octet-stream";
  }
}
