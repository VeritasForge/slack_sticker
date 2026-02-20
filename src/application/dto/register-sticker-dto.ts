export interface RegisterStickerInput {
  name: string;
  buffer: Buffer;
  mimeType: string;
  fileSize: number;
  createdBy: string;
}

export interface RegisterStickerOutput {
  id: number;
  name: string;
}
