import { InvalidStickerNameError } from '../errors/invalid-sticker-name';

const STICKER_NAME_PATTERN = /^[a-z0-9_]+$/;
const MAX_LENGTH = 50;

export class StickerName {
  private constructor(public readonly value: string) {}

  static create(name: string): StickerName {
    if (!name || name.length > MAX_LENGTH || !STICKER_NAME_PATTERN.test(name)) {
      throw new InvalidStickerNameError(name);
    }
    return new StickerName(name);
  }

  equals(other: StickerName): boolean {
    return this.value === other.value;
  }
}
