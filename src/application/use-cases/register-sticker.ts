import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import type { RegisterStickerInput, RegisterStickerOutput } from '../dto/register-sticker-dto';
import { StickerName } from '../../domain/value-objects/sticker-name';
import { Sticker } from '../../domain/entities/sticker';
import { DuplicateStickerError } from '../../domain/errors/duplicate-sticker';
import { FileTooLargeError } from '../../domain/errors/file-too-large';
import { UnsupportedFileTypeError } from '../../domain/errors/unsupported-file-type';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const SUPPORTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;

export class RegisterStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
  ) {}

  async execute(input: RegisterStickerInput): Promise<RegisterStickerOutput> {
    const stickerName = StickerName.create(input.name);

    if (input.fileSize > MAX_FILE_SIZE) {
      throw new FileTooLargeError(input.fileSize, MAX_FILE_SIZE);
    }

    if (!SUPPORTED_MIME_TYPES.includes(input.mimeType as typeof SUPPORTED_MIME_TYPES[number])) {
      throw new UnsupportedFileTypeError(input.mimeType);
    }

    const existing = this.repository.findByName(stickerName.value);
    if (existing) {
      throw new DuplicateStickerError(stickerName.value);
    }

    const filePath = this.storage.save(input.name, input.buffer, input.mimeType);

    try {
      const sticker = Sticker.create({
        name: stickerName,
        filePath,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        createdBy: input.createdBy,
      });

      const saved = this.repository.save(sticker);
      return { id: saved.id!, name: saved.name.value };
    } catch (error) {
      this.storage.delete(filePath);
      throw error;
    }
  }
}
