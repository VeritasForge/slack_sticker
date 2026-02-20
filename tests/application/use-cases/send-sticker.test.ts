import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SendStickerUseCase } from '../../../src/application/use-cases/send-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import type { IImageStorage } from '../../../src/domain/ports/image-storage';
import type { ISlackClient } from '../../../src/domain/ports/slack-client';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../../src/domain/errors/sticker-not-found';

describe('SendStickerUseCase', () => {
  let useCase: SendStickerUseCase;
  let mockRepository: IStickerRepository;
  let mockStorage: IImageStorage;
  let mockSlackClient: ISlackClient;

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
      findByName: vi.fn().mockReturnValue(existingSticker),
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
      read: vi.fn().mockReturnValue(Buffer.from('image-data')),
      exists: vi.fn().mockReturnValue(true),
    };

    mockSlackClient = {
      uploadFile: vi.fn().mockResolvedValue('F_NEW_123'),
      sendStickerMessage: vi.fn().mockResolvedValue(undefined),
      sendEphemeral: vi.fn(),
      openModal: vi.fn(),
    };

    useCase = new SendStickerUseCase(mockRepository, mockStorage, mockSlackClient);
  });

  it('should upload and send sticker when no cached file id', async () => {
    await useCase.execute({ name: 'happy_cat', channel: 'C123' });

    expect(mockStorage.read).toHaveBeenCalledWith('data/stickers/happy_cat.png');
    expect(mockSlackClient.uploadFile).toHaveBeenCalled();
    expect(mockRepository.updateSlackFileId).toHaveBeenCalledWith(1, 'F_NEW_123');
    expect(mockSlackClient.sendStickerMessage).toHaveBeenCalledWith('C123', 'F_NEW_123');
  });

  it('should use cached file id when available', async () => {
    const cachedSticker = Sticker.reconstitute({
      ...existingSticker,
      id: 1,
      name: StickerName.create('happy_cat'),
      slackFileId: 'F_CACHED',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(mockRepository.findByName).mockReturnValue(cachedSticker);

    await useCase.execute({ name: 'happy_cat', channel: 'C123' });

    expect(mockSlackClient.uploadFile).not.toHaveBeenCalled();
    expect(mockSlackClient.sendStickerMessage).toHaveBeenCalledWith('C123', 'F_CACHED');
  });

  it('should throw StickerNotFoundError when sticker does not exist', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(null);

    await expect(useCase.execute({ name: 'nonexistent', channel: 'C123' }))
      .rejects.toThrow(StickerNotFoundError);
  });
});
