import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';

interface DeleteStickerInput {
  name: string;
}

export class DeleteStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
  ) {}

  async execute(input: DeleteStickerInput): Promise<void> {
    const sticker = this.repository.findByName(input.name);
    if (!sticker) {
      throw new StickerNotFoundError(input.name);
    }

    this.storage.delete(sticker.filePath);
    this.repository.delete(sticker.id!);
  }
}
