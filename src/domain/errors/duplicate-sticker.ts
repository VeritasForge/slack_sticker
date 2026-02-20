export class DuplicateStickerError extends Error {
  constructor(name: string) {
    super(`Sticker '${name}' already exists.`);
    this.name = 'DuplicateStickerError';
  }
}
