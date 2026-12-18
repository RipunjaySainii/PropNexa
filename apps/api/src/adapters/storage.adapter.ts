import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable } from '@nestjs/common';
import { getEnv } from '../config/env';

export const STORAGE_ADAPTER = Symbol('STORAGE_ADAPTER');

export interface PutObjectResult {
  storageKey: string;
  sizeBytes: number;
}

export interface StorageAdapter {
  putObject(key: string, buffer: Buffer, mimeType: string): Promise<PutObjectResult>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

@Injectable()
export class LocalDiskStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;

  constructor() {
    this.baseDir = path.resolve(process.cwd(), getEnv().LOCAL_UPLOAD_DIR);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normalized || normalized.includes('..') || path.isAbsolute(normalized)) {
      throw new Error('Invalid storage key (path traversal blocked)');
    }
    const target = path.resolve(this.baseDir, normalized);
    if (!target.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage key (escapes upload root)');
    }
    return target;
  }

  async putObject(key: string, buffer: Buffer, _mimeType: string): Promise<PutObjectResult> {
    const fullPath = this.resolveSafePath(key);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, buffer);
    return { storageKey: key, sizeBytes: buffer.byteLength };
  }

  async getObject(key: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(key);
    return fs.promises.readFile(fullPath);
  }

  async deleteObject(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await fs.promises.rm(fullPath, { force: true });
  }

  async exists(key: string): Promise<boolean> {
    const fullPath = this.resolveSafePath(key);
    return fs.existsSync(fullPath);
  }
}
