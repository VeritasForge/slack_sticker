import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { SQLiteStickerRepository } from '../../../src/infrastructure/persistence/sqlite-sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('SQLiteStickerRepository', () => {
  let db: Database.Database;
  let repository: SQLiteStickerRepository;

  const createSticker = (name: string): Sticker =>
    Sticker.create({
      name: StickerName.create(name),
      filePath: `data/stickers/${name}.png`,
      mimeType: 'image/png',
      fileSize: 1024,
      createdBy: 'U123',
    });

  beforeEach(() => {
    db = new Database(':memory:');
    repository = new SQLiteStickerRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('save', () => {
    it('should save and return sticker with id', () => {
      const sticker = createSticker('happy_cat');
      const saved = repository.save(sticker);

      expect(saved.id).toBe(1);
      expect(saved.name.value).toBe('happy_cat');
    });
  });

  describe('findByName', () => {
    it('should find sticker by name', () => {
      repository.save(createSticker('happy_cat'));
      const found = repository.findByName('happy_cat');

      expect(found).not.toBeNull();
      expect(found!.name.value).toBe('happy_cat');
    });

    it('should return null when not found', () => {
      const found = repository.findByName('nonexistent');
      expect(found).toBeNull();
    });
  });

  describe('findById', () => {
    it('should find sticker by id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      const found = repository.findById(saved.id!);

      expect(found).not.toBeNull();
      expect(found!.name.value).toBe('happy_cat');
    });
  });

  describe('searchByName', () => {
    it('should find stickers matching query', () => {
      repository.save(createSticker('happy_cat'));
      repository.save(createSticker('happy_dog'));
      repository.save(createSticker('sad_cat'));

      const results = repository.searchByName('happy');

      expect(results).toHaveLength(2);
    });
  });

  describe('findAll', () => {
    it('should return all stickers', () => {
      repository.save(createSticker('a'));
      repository.save(createSticker('b'));

      const all = repository.findAll();
      expect(all).toHaveLength(2);
    });
  });

  describe('delete', () => {
    it('should delete sticker by id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      repository.delete(saved.id!);

      const found = repository.findByName('happy_cat');
      expect(found).toBeNull();
    });
  });

  describe('updateName', () => {
    it('should update sticker name', () => {
      const saved = repository.save(createSticker('happy_cat'));
      const updated = repository.updateName(saved.id!, 'joyful_cat');

      expect(updated.name.value).toBe('joyful_cat');
    });
  });

  describe('updateSlackFileId', () => {
    it('should update slack file id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      repository.updateSlackFileId(saved.id!, 'F123');

      const found = repository.findById(saved.id!);
      expect(found!.slackFileId).toBe('F123');
    });
  });
});
