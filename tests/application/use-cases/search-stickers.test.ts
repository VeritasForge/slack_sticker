import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SearchStickersUseCase } from '../../../src/application/use-cases/search-stickers';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('SearchStickersUseCase', () => {
  let useCase: SearchStickersUseCase;
  let mockRepository: IStickerRepository;

  const makeSticker = (name: string, id: number): Sticker =>
    Sticker.reconstitute({
      id,
      name: StickerName.create(name),
      filePath: `data/stickers/${name}.png`,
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
      findByName: vi.fn(),
      findById: vi.fn(),
      searchByName: vi.fn().mockReturnValue([
        makeSticker('happy_cat', 1),
        makeSticker('happy_dog', 2),
      ]),
      findAll: vi.fn(),
      delete: vi.fn(),
      updateName: vi.fn(),
      updateSlackFileId: vi.fn(),
    };

    useCase = new SearchStickersUseCase(mockRepository);
  });

  it('should return matching stickers', () => {
    const results = useCase.execute({ query: 'happy' });

    expect(results).toHaveLength(2);
    expect(results[0].name).toBe('happy_cat');
    expect(results[1].name).toBe('happy_dog');
    expect(mockRepository.searchByName).toHaveBeenCalledWith('happy');
  });

  it('should return empty array when no matches', () => {
    vi.mocked(mockRepository.searchByName).mockReturnValue([]);

    const results = useCase.execute({ query: 'nonexistent' });

    expect(results).toHaveLength(0);
  });
});
