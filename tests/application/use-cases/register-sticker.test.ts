import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RegisterStickerUseCase } from '../../../src/application/use-cases/register-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import type { IImageStorage } from '../../../src/domain/ports/image-storage';
import { DuplicateStickerError } from '../../../src/domain/errors/duplicate-sticker';
import { FileTooLargeError } from '../../../src/domain/errors/file-too-large';
import { UnsupportedFileTypeError } from '../../../src/domain/errors/unsupported-file-type';
import { InvalidStickerNameError } from '../../../src/domain/errors/invalid-sticker-name';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('RegisterStickerUseCase', () => {
  let useCase: RegisterStickerUseCase;
  let mockRepository: IStickerRepository;
  let mockStorage: IImageStorage;

  const validInput = {
    name: 'happy_cat',
    buffer: Buffer.from('fake-image'),
    mimeType: 'image/png',
    fileSize: 1024,
    createdBy: 'U123ABC',
  };

  beforeEach(() => {
    mockRepository = {
      save: vi.fn((sticker: Sticker) => Sticker.reconstitute({
        id: 1,
        name: sticker.name,
        filePath: sticker.filePath,
        slackFileId: null,
        mimeType: sticker.mimeType,
        fileSize: sticker.fileSize,
        createdBy: sticker.createdBy,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      findByName: vi.fn().mockReturnValue(null),
      findById: vi.fn(),
      searchByName: vi.fn(),
      findAll: vi.fn(),
      delete: vi.fn(),
      updateName: vi.fn(),
      updateSlackFileId: vi.fn(),
    };

    mockStorage = {
      save: vi.fn().mockReturnValue('data/stickers/happy_cat.png'),
      delete: vi.fn(),
      read: vi.fn(),
      exists: vi.fn(),
    };

    useCase = new RegisterStickerUseCase(mockRepository, mockStorage);
  });

  it('should register a sticker successfully', async () => {
    const result = await useCase.execute(validInput);

    expect(result.id).toBe(1);
    expect(result.name).toBe('happy_cat');
    expect(mockStorage.save).toHaveBeenCalledWith('happy_cat', validInput.buffer, 'image/png');
    expect(mockRepository.save).toHaveBeenCalled();
  });

  it('should throw DuplicateStickerError when name already exists', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(
      Sticker.reconstitute({
        id: 1,
        name: StickerName.create('happy_cat'),
        filePath: 'existing.png',
        slackFileId: null,
        mimeType: 'image/png',
        fileSize: 512,
        createdBy: 'U999',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    await expect(useCase.execute(validInput)).rejects.toThrow(DuplicateStickerError);
  });

  it('should throw FileTooLargeError when file exceeds 5MB', async () => {
    const largeInput = { ...validInput, fileSize: 6 * 1024 * 1024 };

    await expect(useCase.execute(largeInput)).rejects.toThrow(FileTooLargeError);
  });

  it('should throw UnsupportedFileTypeError for invalid mime type', async () => {
    const invalidInput = { ...validInput, mimeType: 'application/pdf' };

    await expect(useCase.execute(invalidInput)).rejects.toThrow(UnsupportedFileTypeError);
  });

  it('should throw InvalidStickerNameError for invalid name', async () => {
    const invalidInput = { ...validInput, name: 'INVALID' };

    await expect(useCase.execute(invalidInput)).rejects.toThrow(InvalidStickerNameError);
  });

  it.each([
    { mimeType: 'image/png' },
    { mimeType: 'image/jpeg' },
    { mimeType: 'image/gif' },
    { mimeType: 'image/webp' },
  ])('should accept $mimeType', async ({ mimeType }) => {
    const input = { ...validInput, mimeType };
    const result = await useCase.execute(input);
    expect(result.id).toBe(1);
  });
});
