import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EditStickerUseCase } from '../../../src/application/use-cases/edit-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../../src/domain/errors/sticker-not-found';
import { DuplicateStickerError } from '../../../src/domain/errors/duplicate-sticker';

describe('EditStickerUseCase', () => {
  let useCase: EditStickerUseCase;
  let mockRepository: IStickerRepository;

  const existingSticker = Sticker.reconstitute({
    id: 1,
    name: StickerName.create('happy_cat'),
    filePath: 'data/stickers/happy_cat.png',
    slackFileId: null,
    mimeType: 'image/png',
    fileSize: 1024,
    createdBy: 'U123',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(() => {
    mockRepository = {
      save: vi.fn(),
      findByName: vi.fn((name: string) =>
        name === 'happy_cat' ? existingSticker : null,
      ),
      findById: vi.fn(),
      searchByName: vi.fn(),
      findAll: vi.fn(),
      delete: vi.fn(),
      updateName: vi.fn().mockReturnValue(
        Sticker.reconstitute({
          ...existingSticker,
          id: 1,
          name: StickerName.create('joyful_cat'),
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ),
      updateSlackFileId: vi.fn(),
    };

    useCase = new EditStickerUseCase(mockRepository);
  });

  it('should rename sticker successfully', async () => {
    const result = await useCase.execute({
      currentName: 'happy_cat',
      newName: 'joyful_cat',
    });

    expect(result.name).toBe('joyful_cat');
    expect(mockRepository.updateName).toHaveBeenCalledWith(1, 'joyful_cat');
  });

  it('should throw StickerNotFoundError when sticker does not exist', async () => {
    await expect(useCase.execute({
      currentName: 'nonexistent',
      newName: 'new_name',
    })).rejects.toThrow(StickerNotFoundError);
  });

  it('should throw DuplicateStickerError when new name already exists', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(existingSticker);

    await expect(useCase.execute({
      currentName: 'happy_cat',
      newName: 'happy_cat',
    })).rejects.toThrow(DuplicateStickerError);
  });
});
