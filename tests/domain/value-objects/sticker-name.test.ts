import { describe, it, expect } from 'vitest';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { InvalidStickerNameError } from '../../../src/domain/errors/invalid-sticker-name';

describe('StickerName', () => {
  describe('create', () => {
    it.each([
      { input: 'happy_cat', description: 'lowercase with underscore' },
      { input: 'sticker1', description: 'lowercase with number' },
      { input: 'a', description: 'single character' },
      { input: 'a'.repeat(50), description: '50 characters (max)' },
    ])('should create valid StickerName for $description', ({ input }) => {
      const name = StickerName.create(input);
      expect(name.value).toBe(input);
    });

    it.each([
      { input: '', description: 'empty string' },
      { input: 'Happy_Cat', description: 'uppercase letters' },
      { input: 'happy-cat', description: 'hyphen' },
      { input: 'happy cat', description: 'space' },
      { input: '\ud55c\uae00', description: 'Korean characters' },
      { input: 'a'.repeat(51), description: '51 characters (over max)' },
      { input: 'hello!', description: 'special character' },
    ])('should throw InvalidStickerNameError for $description', ({ input }) => {
      expect(() => StickerName.create(input)).toThrow(InvalidStickerNameError);
    });
  });

  describe('equals', () => {
    it('should return true for same value', () => {
      const a = StickerName.create('happy_cat');
      const b = StickerName.create('happy_cat');
      expect(a.equals(b)).toBe(true);
    });

    it('should return false for different value', () => {
      const a = StickerName.create('happy_cat');
      const b = StickerName.create('sad_dog');
      expect(a.equals(b)).toBe(false);
    });
  });
});
