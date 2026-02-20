export interface ISlackClient {
  uploadFile(buffer: Buffer, filename: string, channel: string): Promise<string>;
  sendStickerMessage(channel: string, slackFileId: string): Promise<void>;
  sendEphemeral(channel: string, userId: string, blocks: unknown[]): Promise<void>;
  openModal(triggerId: string, view: unknown): Promise<void>;
}
