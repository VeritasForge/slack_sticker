import * as fs from 'node:fs';
import * as path from 'node:path';
import type { IImageStorage } from '../../domain/ports/image-storage';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export class LocalImageStorage implements IImageStorage {
  constructor(private readonly baseDir: string) {
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
  }

  save(name: string, buffer: Buffer, mimeType: string): string {
    const ext = MIME_TO_EXT[mimeType] ?? 'bin';
    const filename = `${name}.${ext}`;
    const filePath = path.join(this.baseDir, filename);
    fs.writeFileSync(filePath, buffer);
    return filePath;
  }

  delete(filePath: string): void {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  read(filePath: string): Buffer {
    return fs.readFileSync(filePath);
  }

  exists(filePath: string): boolean {
    return fs.existsSync(filePath);
  }
}
