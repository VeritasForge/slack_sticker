import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { LocalImageStorage } from '../../../src/infrastructure/storage/local-image-storage';

describe('LocalImageStorage', () => {
  let storage: LocalImageStorage;
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sticker-test-'));
    storage = new LocalImageStorage(tempDir);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('save', () => {
    it('should save file and return path', () => {
      const buffer = Buffer.from('fake-image-data');
      const filePath = storage.save('happy_cat', buffer, 'image/png');

      expect(filePath).toContain('happy_cat.png');
      expect(fs.existsSync(path.join(tempDir, 'happy_cat.png'))).toBe(true);
    });

    it.each([
      { mimeType: 'image/png', ext: 'png' },
      { mimeType: 'image/jpeg', ext: 'jpg' },
      { mimeType: 'image/gif', ext: 'gif' },
      { mimeType: 'image/webp', ext: 'webp' },
    ])('should use correct extension for $mimeType', ({ mimeType, ext }) => {
      const filePath = storage.save('test', Buffer.from('data'), mimeType);
      expect(filePath).toContain(`.${ext}`);
    });
  });

  describe('read', () => {
    it('should read saved file', () => {
      const original = Buffer.from('fake-image-data');
      const filePath = storage.save('happy_cat', original, 'image/png');

      const read = storage.read(filePath);
      expect(read).toEqual(original);
    });
  });

  describe('delete', () => {
    it('should delete file', () => {
      const filePath = storage.save('happy_cat', Buffer.from('data'), 'image/png');
      storage.delete(filePath);

      expect(storage.exists(filePath)).toBe(false);
    });
  });

  describe('exists', () => {
    it('should return true for existing file', () => {
      const filePath = storage.save('happy_cat', Buffer.from('data'), 'image/png');
      expect(storage.exists(filePath)).toBe(true);
    });

    it('should return false for non-existing file', () => {
      expect(storage.exists('nonexistent.png')).toBe(false);
    });
  });
});
