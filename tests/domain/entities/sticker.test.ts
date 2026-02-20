import { describe, it, expect } from 'vitest';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('Sticker', () => {
  const validProps = {
    name: StickerName.create('happy_cat'),
    filePath: 'data/stickers/happy_cat.png',
    mimeType: 'image/png',
    fileSize: 1024,
    createdBy: 'U123ABC',
  };

  describe('create', () => {
    it('should create a Sticker with valid properties', () => {
      const sticker = Sticker.create(validProps);

      expect(sticker.name.value).toBe('happy_cat');
      expect(sticker.filePath).toBe('data/stickers/happy_cat.png');
      expect(sticker.mimeType).toBe('image/png');
      expect(sticker.fileSize).toBe(1024);
      expect(sticker.createdBy).toBe('U123ABC');
      expect(sticker.slackFileId).toBeNull();
      expect(sticker.id).toBeUndefined();
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute a Sticker from persisted data', () => {
      const sticker = Sticker.reconstitute({
        id: 1,
        ...validProps,
        slackFileId: 'F123',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      expect(sticker.id).toBe(1);
      expect(sticker.slackFileId).toBe('F123');
    });
  });

  describe('updateName', () => {
    it('should update the sticker name', () => {
      const sticker = Sticker.create(validProps);
      const newName = StickerName.create('sad_dog');

      sticker.updateName(newName);

      expect(sticker.name.value).toBe('sad_dog');
    });
  });

  describe('cacheSlackFileId', () => {
    it('should set the slack file id', () => {
      const sticker = Sticker.create(validProps);

      sticker.cacheSlackFileId('F456');

      expect(sticker.slackFileId).toBe('F456');
    });
  });

  describe('hasSlackFileId', () => {
    it('should return false when no slack file id', () => {
      const sticker = Sticker.create(validProps);
      expect(sticker.hasSlackFileId()).toBe(false);
    });

    it('should return true when slack file id exists', () => {
      const sticker = Sticker.create(validProps);
      sticker.cacheSlackFileId('F456');
      expect(sticker.hasSlackFileId()).toBe(true);
    });
  });
});
