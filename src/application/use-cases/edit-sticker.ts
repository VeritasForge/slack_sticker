import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import { StickerName } from '../../domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';
import { DuplicateStickerError } from '../../domain/errors/duplicate-sticker';

interface EditStickerInput {
  currentName: string;
  newName: string;
}

interface EditStickerOutput {
  id: number;
  name: string;
}

export class EditStickerUseCase {
  constructor(private readonly repository: IStickerRepository) {}

  async execute(input: EditStickerInput): Promise<EditStickerOutput> {
    const newStickerName = StickerName.create(input.newName);

    const existing = this.repository.findByName(input.currentName);
    if (!existing) {
      throw new StickerNotFoundError(input.currentName);
    }

    const duplicate = this.repository.findByName(newStickerName.value);
    if (duplicate) {
      throw new DuplicateStickerError(newStickerName.value);
    }

    const updated = this.repository.updateName(existing.id!, newStickerName.value);
    return { id: updated.id!, name: updated.name.value };
  }
}
