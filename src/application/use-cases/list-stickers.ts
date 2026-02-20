import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { SearchResultItem } from '../dto/search-result-dto';

export class ListStickersUseCase {
  constructor(private readonly repository: IStickerRepository) {}

  execute(): SearchResultItem[] {
    const stickers = this.repository.findAll();
    return stickers.map((s) => ({
      id: s.id!,
      name: s.name.value,
    }));
  }
}
