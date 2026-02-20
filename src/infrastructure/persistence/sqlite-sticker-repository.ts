import type Database from 'better-sqlite3';
import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import { Sticker } from '../../domain/entities/sticker';
import { StickerName } from '../../domain/value-objects/sticker-name';

interface StickerRow {
  id: number;
  name: string;
  file_path: string;
  slack_file_id: string | null;
  mime_type: string;
  file_size: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export class SQLiteStickerRepository implements IStickerRepository {
  constructor(private readonly db: Database.Database) {
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS stickers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        file_path TEXT NOT NULL,
        slack_file_id TEXT,
        mime_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        created_by TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_stickers_name ON stickers(name);
    `);
    this.db.pragma('journal_mode = WAL');
  }

  private toEntity(row: StickerRow): Sticker {
    return Sticker.reconstitute({
      id: row.id,
      name: StickerName.create(row.name),
      filePath: row.file_path,
      slackFileId: row.slack_file_id,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      createdBy: row.created_by,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    });
  }

  save(sticker: Sticker): Sticker {
    const stmt = this.db.prepare(`
      INSERT INTO stickers (name, file_path, mime_type, file_size, created_by)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      sticker.name.value,
      sticker.filePath,
      sticker.mimeType,
      sticker.fileSize,
      sticker.createdBy,
    );
    return this.findById(Number(result.lastInsertRowid))!;
  }

  findByName(name: string): Sticker | null {
    const row = this.db
      .prepare('SELECT * FROM stickers WHERE name = ?')
      .get(name) as StickerRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  findById(id: number): Sticker | null {
    const row = this.db
      .prepare('SELECT * FROM stickers WHERE id = ?')
      .get(id) as StickerRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  searchByName(query: string): Sticker[] {
    const escaped = query.replace(/[%_]/g, '\\$&');
    const rows = this.db
      .prepare("SELECT * FROM stickers WHERE name LIKE ? ESCAPE '\\'")
      .all(`%${escaped}%`) as StickerRow[];
    return rows.map((row) => this.toEntity(row));
  }

  findAll(): Sticker[] {
    const rows = this.db
      .prepare('SELECT * FROM stickers ORDER BY name')
      .all() as StickerRow[];
    return rows.map((row) => this.toEntity(row));
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM stickers WHERE id = ?').run(id);
  }

  updateName(id: number, newName: string): Sticker {
    this.db
      .prepare(
        'UPDATE stickers SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      )
      .run(newName, id);
    return this.findById(id)!;
  }

  updateSlackFileId(id: number, slackFileId: string): void {
    this.db
      .prepare(
        'UPDATE stickers SET slack_file_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      )
      .run(slackFileId, id);
  }
}
