import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { r2Config } from "@researchlab/config";
import { StorageProvider, StorageObject } from "./index";

export class R2StorageProvider implements StorageProvider {
  readonly name = "r2" as const;
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly endpoint: string;
  private readonly publicUrl?: string;

  constructor() {
    const cfg = r2Config();
    if (
      !cfg.endpoint ||
      !cfg.bucket ||
      !cfg.accessKeyId ||
      !cfg.secretAccessKey
    ) {
      throw new Error(
        "R2 storage is not fully configured (R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)",
      );
    }
    this.endpoint = cfg.endpoint.replace(/\/$/, "");
    this.client = new S3Client({
      endpoint: this.endpoint,
      region: "auto",
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      forcePathStyle: true,
    });
    this.bucket = cfg.bucket;
    this.publicUrl = cfg.publicUrl;
  }

  async put(key: string, body: Buffer | Uint8Array, mime: string): Promise<StorageObject> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: mime,
      }),
    );
    return { key, size: body.length, mime, url: this.url(key), lastModified: new Date() };
  }

  async get(key: string) {
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const chunks: Buffer[] = [];
    if (res.Body) {
      for await (const chunk of res.Body as unknown as AsyncIterable<unknown>) {
        chunks.push(Buffer.from(chunk as any));
      }
    }
    const mime = (res.ContentType as string) ?? "application/octet-stream";
    return { body: Buffer.concat(chunks), mime };
  }

  async delete(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  url(key: string): string {
    if (this.publicUrl) return `${this.publicUrl.replace(/\/$/, "")}/${key}`;
    return `${this.endpoint}/${this.bucket}/${key}`;
  }
}
