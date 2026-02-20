import type { WebClient } from '@slack/web-api';
import type { ISlackClient } from '../../domain/ports/slack-client';

export class BoltSlackClient implements ISlackClient {
  constructor(private readonly client: WebClient) {}

  async uploadFile(buffer: Buffer, filename: string, channel: string): Promise<string> {
    const result = await this.client.filesUploadV2({
      channel_id: channel,
      file: buffer,
      filename,
    });

    const fileId = result.files?.[0]?.files?.[0]?.id;
    if (!fileId) {
      throw new Error('Failed to upload file to Slack');
    }
    return fileId;
  }

  async sendStickerMessage(channel: string, slackFileId: string): Promise<void> {
    await this.client.chat.postMessage({
      channel,
      text: '',
      blocks: [
        {
          type: 'image',
          slack_file: { id: slackFileId },
          alt_text: 'sticker',
        },
      ],
    });
  }

  async sendEphemeral(channel: string, userId: string, blocks: unknown[]): Promise<void> {
    await this.client.chat.postEphemeral({
      channel,
      user: userId,
      text: '',
      blocks: blocks as never[],
    });
  }

  async openModal(triggerId: string, view: unknown): Promise<void> {
    await this.client.views.open({
      trigger_id: triggerId,
      view: view as never,
    });
  }
}
