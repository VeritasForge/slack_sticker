export interface IImageStorage {
  save(name: string, buffer: Buffer, mimeType: string): string;
  delete(filePath: string): void;
  read(filePath: string): Buffer;
  exists(filePath: string): boolean;
}
