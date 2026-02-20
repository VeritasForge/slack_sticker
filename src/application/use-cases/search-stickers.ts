import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { SearchResultItem } from '../dto/search-result-dto';

interface SearchStickersInput {
  query: string;
}

export class SearchStickersUseCase {
  constructor(private readonly repository: IStickerRepository) {}

  execute(input: SearchStickersInput): SearchResultItem[] {
    const stickers = this.repository.searchByName(input.query);
    return stickers.map((s) => ({
      id: s.id!,
      name: s.name.value,
    }));
  }
}
