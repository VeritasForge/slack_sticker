export class FileTooLargeError extends Error {
  constructor(size: number, maxSize: number) {
    super(`File size ${size} bytes exceeds maximum ${maxSize} bytes.`);
    this.name = 'FileTooLargeError';
  }
}
