import Database from 'better-sqlite3';
import type { WebClient } from '@slack/web-api';
import { SQLiteStickerRepository } from './infrastructure/persistence/sqlite-sticker-repository';
import { LocalImageStorage } from './infrastructure/storage/local-image-storage';
import { BoltSlackClient } from './infrastructure/slack/bolt-slack-client';
import { RegisterStickerUseCase } from './application/use-cases/register-sticker';
import { SendStickerUseCase } from './application/use-cases/send-sticker';
import { SearchStickersUseCase } from './application/use-cases/search-stickers';
import { DeleteStickerUseCase } from './application/use-cases/delete-sticker';
import { EditStickerUseCase } from './application/use-cases/edit-sticker';
import { ListStickersUseCase } from './application/use-cases/list-stickers';

export interface AppDependencies {
  registerSticker: RegisterStickerUseCase;
  sendSticker: SendStickerUseCase;
  searchStickers: SearchStickersUseCase;
  deleteSticker: DeleteStickerUseCase;
  editSticker: EditStickerUseCase;
  listStickers: ListStickersUseCase;
}

export function createDependencies(slackClient: WebClient): AppDependencies {
  const db = new Database('data/db/stickers.db');
  const repository = new SQLiteStickerRepository(db);
  const storage = new LocalImageStorage('data/stickers');
  const slack = new BoltSlackClient(slackClient);

  return {
    registerSticker: new RegisterStickerUseCase(repository, storage),
    sendSticker: new SendStickerUseCase(repository, storage, slack),
    searchStickers: new SearchStickersUseCase(repository),
    deleteSticker: new DeleteStickerUseCase(repository, storage),
    editSticker: new EditStickerUseCase(repository),
    listStickers: new ListStickersUseCase(repository),
  };
}
