import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import type { ISlackClient } from '../../domain/ports/slack-client';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';

interface SendStickerInput {
  name: string;
  channel: string;
}

export class SendStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
    private readonly slackClient: ISlackClient,
  ) {}

  async execute(input: SendStickerInput): Promise<void> {
    const sticker = this.repository.findByName(input.name);
    if (!sticker) {
      throw new StickerNotFoundError(input.name);
    }

    let slackFileId: string;

    if (sticker.hasSlackFileId()) {
      slackFileId = sticker.slackFileId!;
    } else {
      const buffer = this.storage.read(sticker.filePath);
      const filename = sticker.filePath.split('/').pop()!;
      slackFileId = await this.slackClient.uploadFile(buffer, filename, input.channel);
      this.repository.updateSlackFileId(sticker.id!, slackFileId);
    }

    await this.slackClient.sendStickerMessage(input.channel, slackFileId);
  }
}
