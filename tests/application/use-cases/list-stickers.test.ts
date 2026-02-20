import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ListStickersUseCase } from '../../../src/application/use-cases/list-stickers';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('ListStickersUseCase', () => {
  let useCase: ListStickersUseCase;
  let mockRepository: IStickerRepository;

  beforeEach(() => {
    mockRepository = {
      save: vi.fn(),
      findByName: vi.fn(),
      findById: vi.fn(),
      searchByName: vi.fn(),
      findAll: vi.fn().mockReturnValue([
        Sticker.reconstitute({
          id: 1,
          name: StickerName.create('happy_cat'),
          filePath: 'p1',
          slackFileId: null,
          mimeType: 'image/png',
          fileSize: 1024,
          createdBy: 'U1',
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ]),
      delete: vi.fn(),
      updateName: vi.fn(),
      updateSlackFileId: vi.fn(),
    };

    useCase = new ListStickersUseCase(mockRepository);
  });

  it('should return all stickers', () => {
    const results = useCase.execute();

    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('happy_cat');
  });

  it('should return empty array when no stickers', () => {
    vi.mocked(mockRepository.findAll).mockReturnValue([]);

    const results = useCase.execute();

    expect(results).toHaveLength(0);
  });
});
