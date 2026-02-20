import type { Sticker } from '../entities/sticker';

export interface IStickerRepository {
  save(sticker: Sticker): Sticker;
  findByName(name: string): Sticker | null;
  findById(id: number): Sticker | null;
  searchByName(query: string): Sticker[];
  findAll(): Sticker[];
  delete(id: number): void;
  updateName(id: number, newName: string): Sticker;
  updateSlackFileId(id: number, slackFileId: string): void;
}
