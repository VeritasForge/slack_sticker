export class UnsupportedFileTypeError extends Error {
  constructor(mimeType: string) {
    super(`Unsupported file type: ${mimeType}.`);
    this.name = 'UnsupportedFileTypeError';
  }
}
