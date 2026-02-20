export class InvalidStickerNameError extends Error {
  constructor(name: string) {
    super(
      `Invalid sticker name: "${name}". ` +
      'Name must be 1-50 characters, lowercase letters, numbers, and underscores only.',
    );
    this.name = 'InvalidStickerNameError';
  }
}
