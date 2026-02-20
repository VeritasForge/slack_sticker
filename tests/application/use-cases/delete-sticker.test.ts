import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DeleteStickerUseCase } from '../../../src/application/use-cases/delete-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import type { IImageStorage } from '../../../src/domain/ports/image-storage';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../../src/domain/errors/sticker-not-found';

describe('DeleteStickerUseCase', () => {
  let useCase: DeleteStickerUseCase;
  let mockRepository: IStickerRepository;
  let mockStorage: IImageStorage;

  beforeEach(() => {
    mockRepository = {
      save: vi.fn(),
      findByName: vi.fn().mockReturnValue(
        Sticker.reconstitute({
          id: 1,
          name: StickerName.create('happy_cat'),
          filePath: 'data/stickers/happy_cat.png',
          slackFileId: null,
          mimeType: 'image/png',
          fileSize: 1024,
          createdBy: 'U123',
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ),
      findById: vi.fn(),
      searchByName: vi.fn(),
      findAll: vi.fn(),
      delete: vi.fn(),
      updateName: vi.fn(),
      updateSlackFileId: vi.fn(),
    };

    mockStorage = {
      save: vi.fn(),
      delete: vi.fn(),
      read: vi.fn(),
      exists: vi.fn(),
    };

    useCase = new DeleteStickerUseCase(mockRepository, mockStorage);
  });

  it('should delete sticker and its file', async () => {
    await useCase.execute({ name: 'happy_cat' });

    expect(mockStorage.delete).toHaveBeenCalledWith('data/stickers/happy_cat.png');
    expect(mockRepository.delete).toHaveBeenCalledWith(1);
  });

  it('should throw StickerNotFoundError when sticker does not exist', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(null);

    await expect(useCase.execute({ name: 'nonexistent' }))
      .rejects.toThrow(StickerNotFoundError);
  });
});
