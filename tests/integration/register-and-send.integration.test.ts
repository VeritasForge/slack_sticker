import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import Database from 'better-sqlite3';
import { SQLiteStickerRepository } from '../../src/infrastructure/persistence/sqlite-sticker-repository';
import { LocalImageStorage } from '../../src/infrastructure/storage/local-image-storage';
import { RegisterStickerUseCase } from '../../src/application/use-cases/register-sticker';
import { SendStickerUseCase } from '../../src/application/use-cases/send-sticker';
import { SearchStickersUseCase } from '../../src/application/use-cases/search-stickers';
import { DeleteStickerUseCase } from '../../src/application/use-cases/delete-sticker';
import type { ISlackClient } from '../../src/domain/ports/slack-client';

describe('Sticker Bot Integration', () => {
  let db: Database.Database;
  let tempDir: string;
  let repository: SQLiteStickerRepository;
  let storage: LocalImageStorage;
  let mockSlack: ISlackClient;

  beforeEach(() => {
    db = new Database(':memory:');
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sticker-int-'));
    repository = new SQLiteStickerRepository(db);
    storage = new LocalImageStorage(tempDir);
    mockSlack = {
      uploadFile: vi.fn().mockResolvedValue('F_UPLOADED'),
      sendStickerMessage: vi.fn().mockResolvedValue(undefined),
      sendEphemeral: vi.fn(),
      openModal: vi.fn(),
    };
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('should register then send a sticker', async () => {
    const register = new RegisterStickerUseCase(repository, storage);
    const send = new SendStickerUseCase(repository, storage, mockSlack);

    // Register
    const result = await register.execute({
      name: 'happy_cat',
      buffer: Buffer.from('PNG_DATA'),
      mimeType: 'image/png',
      fileSize: 1024,
      createdBy: 'U123',
    });
    expect(result.name).toBe('happy_cat');

    // Send (first time — uploads to Slack)
    await send.execute({ name: 'happy_cat', channel: 'C123' });
    expect(mockSlack.uploadFile).toHaveBeenCalledTimes(1);
    expect(mockSlack.sendStickerMessage).toHaveBeenCalledWith('C123', 'F_UPLOADED');

    // Send again (cached — no re-upload)
    await send.execute({ name: 'happy_cat', channel: 'C456' });
    expect(mockSlack.uploadFile).toHaveBeenCalledTimes(1); // still 1
    expect(mockSlack.sendStickerMessage).toHaveBeenCalledTimes(2);
  });

  it('should register, search, then delete', async () => {
    const register = new RegisterStickerUseCase(repository, storage);
    const search = new SearchStickersUseCase(repository);
    const del = new DeleteStickerUseCase(repository, storage);

    await register.execute({
      name: 'happy_cat',
      buffer: Buffer.from('DATA'),
      mimeType: 'image/png',
      fileSize: 512,
      createdBy: 'U123',
    });

    const results = search.execute({ query: 'happy' });
    expect(results).toHaveLength(1);

    await del.execute({ name: 'happy_cat' });

    const afterDelete = search.execute({ query: 'happy' });
    expect(afterDelete).toHaveLength(0);
  });
});
