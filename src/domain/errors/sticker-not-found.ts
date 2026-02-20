export class StickerNotFoundError extends Error {
  constructor(name: string) {
    super(`Sticker '${name}' not found.`);
    this.name = 'StickerNotFoundError';
  }
}
