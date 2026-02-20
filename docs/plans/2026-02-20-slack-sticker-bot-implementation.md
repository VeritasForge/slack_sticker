# Slack Sticker Bot — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Slack 워크스페이스에서 대형 스티커 이미지를 등록, 검색, 전송할 수 있는 봇 구축

**Architecture:** Clean Architecture + DDD + Ports & Adapters. Domain 레이어부터 안쪽에서 바깥쪽으로(inside-out) TDD 방식으로 구현. 모든 의존성은 Domain 방향으로만 흐르며, Port 인터페이스를 통해 외부 의존성을 격리한다.

**Tech Stack:** TypeScript, Bolt for JavaScript (Socket Mode), better-sqlite3, Vitest, Docker Compose

**Design Doc:** `docs/plans/2026-02-20-slack-sticker-bot-design.md`

**Convention Doc:** `CLAUDE.md`

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `eslint.config.mjs`
- Create: `.prettierrc`
- Create: `.gitignore`
- Create: `.env.example`

**Step 1: Initialize package.json**

```bash
npm init -y
```

**Step 2: Install dependencies**

```bash
npm install @slack/bolt better-sqlite3
npm install -D typescript @types/node @types/better-sqlite3 vitest @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint prettier tsx
```

**Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

**Step 4: Create vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.integration.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/app.ts', 'src/composition-root.ts'],
    },
  },
});
```

**Step 5: Create .gitignore**

```
node_modules/
dist/
data/db/*.db
data/stickers/*
!data/stickers/.gitkeep
!data/db/.gitkeep
.env
*.log
coverage/
```

**Step 6: Create .env.example**

```
SLACK_BOT_TOKEN=xoxb-your-token
SLACK_APP_TOKEN=xapp-your-token
```

**Step 7: Create data directories with .gitkeep**

```bash
mkdir -p data/db data/stickers
touch data/db/.gitkeep data/stickers/.gitkeep
```

**Step 8: Create eslint.config.mjs**

```javascript
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  {
    ignores: ['dist/', 'node_modules/', 'coverage/'],
  },
);
```

**Step 9: Create .prettierrc**

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

**Step 10: Update package.json scripts**

```json
{
  "scripts": {
    "build": "tsc",
    "start": "tsx src/app.ts",
    "dev": "tsx watch src/app.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint src/ tests/",
    "format": "prettier --write 'src/**/*.ts' 'tests/**/*.ts'"
  }
}
```

**Step 11: Verify setup**

Run: `npx vitest run`
Expected: "No test files found" (no error)

Run: `npx tsc --noEmit`
Expected: No errors (no source files yet)

**Step 12: Commit**

```bash
git add -A
git commit -m "chore: initialize project with TypeScript, Vitest, ESLint, Prettier"
```

---

## Task 2: Domain — StickerName Value Object

**Files:**
- Create: `src/domain/value-objects/sticker-name.ts`
- Create: `src/domain/errors/invalid-sticker-name.ts`
- Create: `tests/domain/value-objects/sticker-name.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/domain/value-objects/sticker-name.test.ts
import { describe, it, expect } from 'vitest';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { InvalidStickerNameError } from '../../../src/domain/errors/invalid-sticker-name';

describe('StickerName', () => {
  describe('create', () => {
    it.each([
      { input: 'happy_cat', description: 'lowercase with underscore' },
      { input: 'sticker1', description: 'lowercase with number' },
      { input: 'a', description: 'single character' },
      { input: 'a'.repeat(50), description: '50 characters (max)' },
    ])('should create valid StickerName for $description', ({ input }) => {
      const name = StickerName.create(input);
      expect(name.value).toBe(input);
    });

    it.each([
      { input: '', description: 'empty string' },
      { input: 'Happy_Cat', description: 'uppercase letters' },
      { input: 'happy-cat', description: 'hyphen' },
      { input: 'happy cat', description: 'space' },
      { input: '한글', description: 'Korean characters' },
      { input: 'a'.repeat(51), description: '51 characters (over max)' },
      { input: 'hello!', description: 'special character' },
    ])('should throw InvalidStickerNameError for $description', ({ input }) => {
      expect(() => StickerName.create(input)).toThrow(InvalidStickerNameError);
    });
  });

  describe('equals', () => {
    it('should return true for same value', () => {
      const a = StickerName.create('happy_cat');
      const b = StickerName.create('happy_cat');
      expect(a.equals(b)).toBe(true);
    });

    it('should return false for different value', () => {
      const a = StickerName.create('happy_cat');
      const b = StickerName.create('sad_dog');
      expect(a.equals(b)).toBe(false);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/domain/value-objects/sticker-name.test.ts`
Expected: FAIL — Cannot find module

**Step 3: Create InvalidStickerNameError**

```typescript
// src/domain/errors/invalid-sticker-name.ts
export class InvalidStickerNameError extends Error {
  constructor(name: string) {
    super(
      `Invalid sticker name: "${name}". ` +
      'Name must be 1-50 characters, lowercase letters, numbers, and underscores only.',
    );
    this.name = 'InvalidStickerNameError';
  }
}
```

**Step 4: Implement StickerName**

```typescript
// src/domain/value-objects/sticker-name.ts
import { InvalidStickerNameError } from '../errors/invalid-sticker-name';

const STICKER_NAME_PATTERN = /^[a-z0-9_]+$/;
const MAX_LENGTH = 50;

export class StickerName {
  private constructor(public readonly value: string) {}

  static create(name: string): StickerName {
    if (!name || name.length > MAX_LENGTH || !STICKER_NAME_PATTERN.test(name)) {
      throw new InvalidStickerNameError(name);
    }
    return new StickerName(name);
  }

  equals(other: StickerName): boolean {
    return this.value === other.value;
  }
}
```

**Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/domain/value-objects/sticker-name.test.ts`
Expected: All tests PASS

**Step 6: Commit**

```bash
git add src/domain/value-objects/sticker-name.ts src/domain/errors/invalid-sticker-name.ts tests/domain/value-objects/sticker-name.test.ts
git commit -m "feat: add StickerName value object with validation"
```

---

## Task 3: Domain — Sticker Entity

**Files:**
- Create: `src/domain/entities/sticker.ts`
- Create: `tests/domain/entities/sticker.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/domain/entities/sticker.test.ts
import { describe, it, expect } from 'vitest';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('Sticker', () => {
  const validProps = {
    name: StickerName.create('happy_cat'),
    filePath: 'data/stickers/happy_cat.png',
    mimeType: 'image/png',
    fileSize: 1024,
    createdBy: 'U123ABC',
  };

  describe('create', () => {
    it('should create a Sticker with valid properties', () => {
      const sticker = Sticker.create(validProps);

      expect(sticker.name.value).toBe('happy_cat');
      expect(sticker.filePath).toBe('data/stickers/happy_cat.png');
      expect(sticker.mimeType).toBe('image/png');
      expect(sticker.fileSize).toBe(1024);
      expect(sticker.createdBy).toBe('U123ABC');
      expect(sticker.slackFileId).toBeNull();
      expect(sticker.id).toBeUndefined();
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute a Sticker from persisted data', () => {
      const sticker = Sticker.reconstitute({
        id: 1,
        ...validProps,
        slackFileId: 'F123',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
      });

      expect(sticker.id).toBe(1);
      expect(sticker.slackFileId).toBe('F123');
    });
  });

  describe('updateName', () => {
    it('should update the sticker name', () => {
      const sticker = Sticker.create(validProps);
      const newName = StickerName.create('sad_dog');

      sticker.updateName(newName);

      expect(sticker.name.value).toBe('sad_dog');
    });
  });

  describe('cacheSlackFileId', () => {
    it('should set the slack file id', () => {
      const sticker = Sticker.create(validProps);

      sticker.cacheSlackFileId('F456');

      expect(sticker.slackFileId).toBe('F456');
    });
  });

  describe('hasSlackFileId', () => {
    it('should return false when no slack file id', () => {
      const sticker = Sticker.create(validProps);
      expect(sticker.hasSlackFileId()).toBe(false);
    });

    it('should return true when slack file id exists', () => {
      const sticker = Sticker.create(validProps);
      sticker.cacheSlackFileId('F456');
      expect(sticker.hasSlackFileId()).toBe(true);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/domain/entities/sticker.test.ts`
Expected: FAIL

**Step 3: Implement Sticker entity**

```typescript
// src/domain/entities/sticker.ts
import type { StickerName } from '../value-objects/sticker-name';

interface CreateStickerProps {
  name: StickerName;
  filePath: string;
  mimeType: string;
  fileSize: number;
  createdBy: string;
}

interface ReconstituteStickerProps extends CreateStickerProps {
  id: number;
  slackFileId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Sticker {
  public readonly id?: number;
  private _name: StickerName;
  public readonly filePath: string;
  private _slackFileId: string | null;
  public readonly mimeType: string;
  public readonly fileSize: number;
  public readonly createdBy: string;
  public readonly createdAt?: Date;
  public readonly updatedAt?: Date;

  private constructor(
    props: CreateStickerProps & { id?: number; slackFileId?: string | null; createdAt?: Date; updatedAt?: Date },
  ) {
    this.id = props.id;
    this._name = props.name;
    this.filePath = props.filePath;
    this._slackFileId = props.slackFileId ?? null;
    this.mimeType = props.mimeType;
    this.fileSize = props.fileSize;
    this.createdBy = props.createdBy;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(props: CreateStickerProps): Sticker {
    return new Sticker(props);
  }

  static reconstitute(props: ReconstituteStickerProps): Sticker {
    return new Sticker(props);
  }

  get name(): StickerName {
    return this._name;
  }

  get slackFileId(): string | null {
    return this._slackFileId;
  }

  updateName(newName: StickerName): void {
    this._name = newName;
  }

  cacheSlackFileId(fileId: string): void {
    this._slackFileId = fileId;
  }

  hasSlackFileId(): boolean {
    return this._slackFileId !== null;
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/domain/entities/sticker.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/domain/entities/sticker.ts tests/domain/entities/sticker.test.ts
git commit -m "feat: add Sticker entity with name update and file id caching"
```

---

## Task 4: Domain — Errors and Port Interfaces

**Files:**
- Create: `src/domain/errors/sticker-not-found.ts`
- Create: `src/domain/errors/duplicate-sticker.ts`
- Create: `src/domain/errors/file-too-large.ts`
- Create: `src/domain/errors/unsupported-file-type.ts`
- Create: `src/domain/ports/sticker-repository.ts`
- Create: `src/domain/ports/image-storage.ts`
- Create: `src/domain/ports/slack-client.ts`

**Step 1: Create remaining domain errors**

```typescript
// src/domain/errors/sticker-not-found.ts
export class StickerNotFoundError extends Error {
  constructor(name: string) {
    super(`Sticker '${name}' not found.`);
    this.name = 'StickerNotFoundError';
  }
}
```

```typescript
// src/domain/errors/duplicate-sticker.ts
export class DuplicateStickerError extends Error {
  constructor(name: string) {
    super(`Sticker '${name}' already exists.`);
    this.name = 'DuplicateStickerError';
  }
}
```

```typescript
// src/domain/errors/file-too-large.ts
export class FileTooLargeError extends Error {
  constructor(size: number, maxSize: number) {
    super(`File size ${size} bytes exceeds maximum ${maxSize} bytes.`);
    this.name = 'FileTooLargeError';
  }
}
```

```typescript
// src/domain/errors/unsupported-file-type.ts
export class UnsupportedFileTypeError extends Error {
  constructor(mimeType: string) {
    super(`Unsupported file type: ${mimeType}.`);
    this.name = 'UnsupportedFileTypeError';
  }
}
```

**Step 2: Create Port interfaces**

```typescript
// src/domain/ports/sticker-repository.ts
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
```

```typescript
// src/domain/ports/image-storage.ts
export interface IImageStorage {
  save(name: string, buffer: Buffer, mimeType: string): string;
  delete(filePath: string): void;
  read(filePath: string): Buffer;
  exists(filePath: string): boolean;
}
```

```typescript
// src/domain/ports/slack-client.ts
export interface ISlackClient {
  uploadFile(buffer: Buffer, filename: string, channel: string): Promise<string>;
  sendStickerMessage(channel: string, slackFileId: string): Promise<void>;
  sendEphemeral(channel: string, userId: string, blocks: unknown[]): Promise<void>;
  openModal(triggerId: string, view: unknown): Promise<void>;
}
```

**Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```bash
git add src/domain/errors/ src/domain/ports/
git commit -m "feat: add domain errors and port interfaces"
```

---

## Task 5: Application — RegisterStickerUseCase

**Files:**
- Create: `src/application/use-cases/register-sticker.ts`
- Create: `src/application/dto/register-sticker-dto.ts`
- Create: `tests/application/use-cases/register-sticker.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/application/use-cases/register-sticker.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/application/use-cases/register-sticker.test.ts`
Expected: FAIL

**Step 3: Create DTO**

```typescript
// src/application/dto/register-sticker-dto.ts
export interface RegisterStickerInput {
  name: string;
  buffer: Buffer;
  mimeType: string;
  fileSize: number;
  createdBy: string;
}

export interface RegisterStickerOutput {
  id: number;
  name: string;
}
```

**Step 4: Implement RegisterStickerUseCase**

```typescript
// src/application/use-cases/register-sticker.ts
import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import type { RegisterStickerInput, RegisterStickerOutput } from '../dto/register-sticker-dto';
import { StickerName } from '../../domain/value-objects/sticker-name';
import { Sticker } from '../../domain/entities/sticker';
import { DuplicateStickerError } from '../../domain/errors/duplicate-sticker';
import { FileTooLargeError } from '../../domain/errors/file-too-large';
import { UnsupportedFileTypeError } from '../../domain/errors/unsupported-file-type';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const SUPPORTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;

export class RegisterStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
  ) {}

  async execute(input: RegisterStickerInput): Promise<RegisterStickerOutput> {
    const stickerName = StickerName.create(input.name);

    if (input.fileSize > MAX_FILE_SIZE) {
      throw new FileTooLargeError(input.fileSize, MAX_FILE_SIZE);
    }

    if (!SUPPORTED_MIME_TYPES.includes(input.mimeType as typeof SUPPORTED_MIME_TYPES[number])) {
      throw new UnsupportedFileTypeError(input.mimeType);
    }

    const existing = this.repository.findByName(stickerName.value);
    if (existing) {
      throw new DuplicateStickerError(stickerName.value);
    }

    const filePath = this.storage.save(input.name, input.buffer, input.mimeType);

    const sticker = Sticker.create({
      name: stickerName,
      filePath,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      createdBy: input.createdBy,
    });

    const saved = this.repository.save(sticker);

    return { id: saved.id!, name: saved.name.value };
  }
}
```

**Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/application/use-cases/register-sticker.test.ts`
Expected: All tests PASS

**Step 6: Commit**

```bash
git add src/application/ tests/application/
git commit -m "feat: add RegisterStickerUseCase with validation"
```

---

## Task 6: Application — SendStickerUseCase

**Files:**
- Create: `src/application/use-cases/send-sticker.ts`
- Create: `tests/application/use-cases/send-sticker.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/application/use-cases/send-sticker.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/application/use-cases/send-sticker.test.ts`
Expected: FAIL

**Step 3: Implement SendStickerUseCase**

```typescript
// src/application/use-cases/send-sticker.ts
import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import type { ISlackClient } from '../../domain/ports/slack-client';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';

interface SendStickerInput {
  name: string;
  channel: string;
}

export class SendStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
    private readonly slackClient: ISlackClient,
  ) {}

  async execute(input: SendStickerInput): Promise<void> {
    const sticker = this.repository.findByName(input.name);
    if (!sticker) {
      throw new StickerNotFoundError(input.name);
    }

    let slackFileId: string;

    if (sticker.hasSlackFileId()) {
      slackFileId = sticker.slackFileId!;
    } else {
      const buffer = this.storage.read(sticker.filePath);
      const filename = sticker.filePath.split('/').pop()!;
      slackFileId = await this.slackClient.uploadFile(buffer, filename, input.channel);
      this.repository.updateSlackFileId(sticker.id!, slackFileId);
    }

    await this.slackClient.sendStickerMessage(input.channel, slackFileId);
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/application/use-cases/send-sticker.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/application/use-cases/send-sticker.ts tests/application/use-cases/send-sticker.test.ts
git commit -m "feat: add SendStickerUseCase with file id caching"
```

---

## Task 7: Application — SearchStickersUseCase

**Files:**
- Create: `src/application/use-cases/search-stickers.ts`
- Create: `src/application/dto/search-result-dto.ts`
- Create: `tests/application/use-cases/search-stickers.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/application/use-cases/search-stickers.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/application/use-cases/search-stickers.test.ts`
Expected: FAIL

**Step 3: Create DTO and implement use case**

```typescript
// src/application/dto/search-result-dto.ts
export interface SearchResultItem {
  id: number;
  name: string;
}
```

```typescript
// src/application/use-cases/search-stickers.ts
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
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/application/use-cases/search-stickers.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/application/use-cases/search-stickers.ts src/application/dto/search-result-dto.ts tests/application/use-cases/search-stickers.test.ts
git commit -m "feat: add SearchStickersUseCase"
```

---

## Task 8: Application — DeleteStickerUseCase

**Files:**
- Create: `src/application/use-cases/delete-sticker.ts`
- Create: `tests/application/use-cases/delete-sticker.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/application/use-cases/delete-sticker.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DeleteStickerUseCase } from '../../../src/application/use-cases/delete-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import type { IImageStorage } from '../../../src/domain/ports/image-storage';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../../src/domain/errors/sticker-not-found';

describe('DeleteStickerUseCase', () => {
  let useCase: DeleteStickerUseCase;
  let mockRepository: IStickerRepository;
  let mockStorage: IImageStorage;

  beforeEach(() => {
    mockRepository = {
      save: vi.fn(),
      findByName: vi.fn().mockReturnValue(
        Sticker.reconstitute({
          id: 1,
          name: StickerName.create('happy_cat'),
          filePath: 'data/stickers/happy_cat.png',
          slackFileId: null,
          mimeType: 'image/png',
          fileSize: 1024,
          createdBy: 'U123',
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ),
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
      read: vi.fn(),
      exists: vi.fn(),
    };

    useCase = new DeleteStickerUseCase(mockRepository, mockStorage);
  });

  it('should delete sticker and its file', async () => {
    await useCase.execute({ name: 'happy_cat' });

    expect(mockStorage.delete).toHaveBeenCalledWith('data/stickers/happy_cat.png');
    expect(mockRepository.delete).toHaveBeenCalledWith(1);
  });

  it('should throw StickerNotFoundError when sticker does not exist', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(null);

    await expect(useCase.execute({ name: 'nonexistent' }))
      .rejects.toThrow(StickerNotFoundError);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/application/use-cases/delete-sticker.test.ts`
Expected: FAIL

**Step 3: Implement DeleteStickerUseCase**

```typescript
// src/application/use-cases/delete-sticker.ts
import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import type { IImageStorage } from '../../domain/ports/image-storage';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';

interface DeleteStickerInput {
  name: string;
}

export class DeleteStickerUseCase {
  constructor(
    private readonly repository: IStickerRepository,
    private readonly storage: IImageStorage,
  ) {}

  async execute(input: DeleteStickerInput): Promise<void> {
    const sticker = this.repository.findByName(input.name);
    if (!sticker) {
      throw new StickerNotFoundError(input.name);
    }

    this.storage.delete(sticker.filePath);
    this.repository.delete(sticker.id!);
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/application/use-cases/delete-sticker.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/application/use-cases/delete-sticker.ts tests/application/use-cases/delete-sticker.test.ts
git commit -m "feat: add DeleteStickerUseCase"
```

---

## Task 9: Application — EditStickerUseCase & ListStickersUseCase

**Files:**
- Create: `src/application/use-cases/edit-sticker.ts`
- Create: `src/application/use-cases/list-stickers.ts`
- Create: `tests/application/use-cases/edit-sticker.test.ts`
- Create: `tests/application/use-cases/list-stickers.test.ts`

**Step 1: Write edit sticker test**

```typescript
// tests/application/use-cases/edit-sticker.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EditStickerUseCase } from '../../../src/application/use-cases/edit-sticker';
import type { IStickerRepository } from '../../../src/domain/ports/sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../../src/domain/errors/sticker-not-found';
import { DuplicateStickerError } from '../../../src/domain/errors/duplicate-sticker';

describe('EditStickerUseCase', () => {
  let useCase: EditStickerUseCase;
  let mockRepository: IStickerRepository;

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
      findByName: vi.fn((name: string) =>
        name === 'happy_cat' ? existingSticker : null,
      ),
      findById: vi.fn(),
      searchByName: vi.fn(),
      findAll: vi.fn(),
      delete: vi.fn(),
      updateName: vi.fn().mockReturnValue(
        Sticker.reconstitute({
          ...existingSticker,
          id: 1,
          name: StickerName.create('joyful_cat'),
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ),
      updateSlackFileId: vi.fn(),
    };

    useCase = new EditStickerUseCase(mockRepository);
  });

  it('should rename sticker successfully', async () => {
    const result = await useCase.execute({
      currentName: 'happy_cat',
      newName: 'joyful_cat',
    });

    expect(result.name).toBe('joyful_cat');
    expect(mockRepository.updateName).toHaveBeenCalledWith(1, 'joyful_cat');
  });

  it('should throw StickerNotFoundError when sticker does not exist', async () => {
    await expect(useCase.execute({
      currentName: 'nonexistent',
      newName: 'new_name',
    })).rejects.toThrow(StickerNotFoundError);
  });

  it('should throw DuplicateStickerError when new name already exists', async () => {
    vi.mocked(mockRepository.findByName).mockReturnValue(existingSticker);

    await expect(useCase.execute({
      currentName: 'happy_cat',
      newName: 'happy_cat',
    })).rejects.toThrow(DuplicateStickerError);
  });
});
```

**Step 2: Write list stickers test**

```typescript
// tests/application/use-cases/list-stickers.test.ts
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
```

**Step 3: Run tests to verify they fail**

Run: `npx vitest run tests/application/use-cases/edit-sticker.test.ts tests/application/use-cases/list-stickers.test.ts`
Expected: FAIL

**Step 4: Implement both use cases**

```typescript
// src/application/use-cases/edit-sticker.ts
import type { IStickerRepository } from '../../domain/ports/sticker-repository';
import { StickerName } from '../../domain/value-objects/sticker-name';
import { StickerNotFoundError } from '../../domain/errors/sticker-not-found';
import { DuplicateStickerError } from '../../domain/errors/duplicate-sticker';

interface EditStickerInput {
  currentName: string;
  newName: string;
}

interface EditStickerOutput {
  id: number;
  name: string;
}

export class EditStickerUseCase {
  constructor(private readonly repository: IStickerRepository) {}

  async execute(input: EditStickerInput): Promise<EditStickerOutput> {
    const newStickerName = StickerName.create(input.newName);

    const existing = this.repository.findByName(input.currentName);
    if (!existing) {
      throw new StickerNotFoundError(input.currentName);
    }

    const duplicate = this.repository.findByName(newStickerName.value);
    if (duplicate) {
      throw new DuplicateStickerError(newStickerName.value);
    }

    const updated = this.repository.updateName(existing.id!, newStickerName.value);
    return { id: updated.id!, name: updated.name.value };
  }
}
```

```typescript
// src/application/use-cases/list-stickers.ts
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
```

**Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/application/`
Expected: All tests PASS

**Step 6: Commit**

```bash
git add src/application/use-cases/edit-sticker.ts src/application/use-cases/list-stickers.ts tests/application/use-cases/
git commit -m "feat: add EditStickerUseCase and ListStickersUseCase"
```

---

## Task 10: Infrastructure — SQLiteStickerRepository

**Files:**
- Create: `src/infrastructure/persistence/sqlite-sticker-repository.ts`
- Create: `tests/infrastructure/persistence/sqlite-sticker-repository.integration.test.ts`

**Step 1: Write the failing integration test**

```typescript
// tests/infrastructure/persistence/sqlite-sticker-repository.integration.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { SQLiteStickerRepository } from '../../../src/infrastructure/persistence/sqlite-sticker-repository';
import { Sticker } from '../../../src/domain/entities/sticker';
import { StickerName } from '../../../src/domain/value-objects/sticker-name';

describe('SQLiteStickerRepository', () => {
  let db: Database.Database;
  let repository: SQLiteStickerRepository;

  const createSticker = (name: string): Sticker =>
    Sticker.create({
      name: StickerName.create(name),
      filePath: `data/stickers/${name}.png`,
      mimeType: 'image/png',
      fileSize: 1024,
      createdBy: 'U123',
    });

  beforeEach(() => {
    db = new Database(':memory:');
    repository = new SQLiteStickerRepository(db);
  });

  describe('save', () => {
    it('should save and return sticker with id', () => {
      const sticker = createSticker('happy_cat');
      const saved = repository.save(sticker);

      expect(saved.id).toBe(1);
      expect(saved.name.value).toBe('happy_cat');
    });
  });

  describe('findByName', () => {
    it('should find sticker by name', () => {
      repository.save(createSticker('happy_cat'));
      const found = repository.findByName('happy_cat');

      expect(found).not.toBeNull();
      expect(found!.name.value).toBe('happy_cat');
    });

    it('should return null when not found', () => {
      const found = repository.findByName('nonexistent');
      expect(found).toBeNull();
    });
  });

  describe('findById', () => {
    it('should find sticker by id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      const found = repository.findById(saved.id!);

      expect(found).not.toBeNull();
      expect(found!.name.value).toBe('happy_cat');
    });
  });

  describe('searchByName', () => {
    it('should find stickers matching query', () => {
      repository.save(createSticker('happy_cat'));
      repository.save(createSticker('happy_dog'));
      repository.save(createSticker('sad_cat'));

      const results = repository.searchByName('happy');

      expect(results).toHaveLength(2);
    });
  });

  describe('findAll', () => {
    it('should return all stickers', () => {
      repository.save(createSticker('a'));
      repository.save(createSticker('b'));

      const all = repository.findAll();
      expect(all).toHaveLength(2);
    });
  });

  describe('delete', () => {
    it('should delete sticker by id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      repository.delete(saved.id!);

      const found = repository.findByName('happy_cat');
      expect(found).toBeNull();
    });
  });

  describe('updateName', () => {
    it('should update sticker name', () => {
      const saved = repository.save(createSticker('happy_cat'));
      const updated = repository.updateName(saved.id!, 'joyful_cat');

      expect(updated.name.value).toBe('joyful_cat');
    });
  });

  describe('updateSlackFileId', () => {
    it('should update slack file id', () => {
      const saved = repository.save(createSticker('happy_cat'));
      repository.updateSlackFileId(saved.id!, 'F123');

      const found = repository.findById(saved.id!);
      expect(found!.slackFileId).toBe('F123');
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/infrastructure/persistence/sqlite-sticker-repository.integration.test.ts`
Expected: FAIL

**Step 3: Implement SQLiteStickerRepository**

```typescript
// src/infrastructure/persistence/sqlite-sticker-repository.ts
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
    const row = this.db.prepare('SELECT * FROM stickers WHERE name = ?').get(name) as StickerRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  findById(id: number): Sticker | null {
    const row = this.db.prepare('SELECT * FROM stickers WHERE id = ?').get(id) as StickerRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  searchByName(query: string): Sticker[] {
    const rows = this.db.prepare('SELECT * FROM stickers WHERE name LIKE ?').all(`%${query}%`) as StickerRow[];
    return rows.map((row) => this.toEntity(row));
  }

  findAll(): Sticker[] {
    const rows = this.db.prepare('SELECT * FROM stickers ORDER BY name').all() as StickerRow[];
    return rows.map((row) => this.toEntity(row));
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM stickers WHERE id = ?').run(id);
  }

  updateName(id: number, newName: string): Sticker {
    this.db.prepare('UPDATE stickers SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newName, id);
    return this.findById(id)!;
  }

  updateSlackFileId(id: number, slackFileId: string): void {
    this.db.prepare('UPDATE stickers SET slack_file_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(slackFileId, id);
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/infrastructure/persistence/sqlite-sticker-repository.integration.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/infrastructure/persistence/sqlite-sticker-repository.ts tests/infrastructure/persistence/
git commit -m "feat: add SQLiteStickerRepository with in-memory integration tests"
```

---

## Task 11: Infrastructure — LocalImageStorage

**Files:**
- Create: `src/infrastructure/storage/local-image-storage.ts`
- Create: `tests/infrastructure/storage/local-image-storage.integration.test.ts`

**Step 1: Write the failing integration test**

```typescript
// tests/infrastructure/storage/local-image-storage.integration.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { LocalImageStorage } from '../../../src/infrastructure/storage/local-image-storage';

describe('LocalImageStorage', () => {
  let storage: LocalImageStorage;
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sticker-test-'));
    storage = new LocalImageStorage(tempDir);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('save', () => {
    it('should save file and return path', () => {
      const buffer = Buffer.from('fake-image-data');
      const filePath = storage.save('happy_cat', buffer, 'image/png');

      expect(filePath).toContain('happy_cat.png');
      expect(fs.existsSync(path.join(tempDir, 'happy_cat.png'))).toBe(true);
    });

    it.each([
      { mimeType: 'image/png', ext: 'png' },
      { mimeType: 'image/jpeg', ext: 'jpg' },
      { mimeType: 'image/gif', ext: 'gif' },
      { mimeType: 'image/webp', ext: 'webp' },
    ])('should use correct extension for $mimeType', ({ mimeType, ext }) => {
      const filePath = storage.save('test', Buffer.from('data'), mimeType);
      expect(filePath).toContain(`.${ext}`);
    });
  });

  describe('read', () => {
    it('should read saved file', () => {
      const original = Buffer.from('fake-image-data');
      const filePath = storage.save('happy_cat', original, 'image/png');

      const read = storage.read(filePath);
      expect(read).toEqual(original);
    });
  });

  describe('delete', () => {
    it('should delete file', () => {
      const filePath = storage.save('happy_cat', Buffer.from('data'), 'image/png');
      storage.delete(filePath);

      expect(storage.exists(filePath)).toBe(false);
    });
  });

  describe('exists', () => {
    it('should return true for existing file', () => {
      const filePath = storage.save('happy_cat', Buffer.from('data'), 'image/png');
      expect(storage.exists(filePath)).toBe(true);
    });

    it('should return false for non-existing file', () => {
      expect(storage.exists('nonexistent.png')).toBe(false);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run tests/infrastructure/storage/local-image-storage.integration.test.ts`
Expected: FAIL

**Step 3: Implement LocalImageStorage**

```typescript
// src/infrastructure/storage/local-image-storage.ts
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { IImageStorage } from '../../domain/ports/image-storage';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export class LocalImageStorage implements IImageStorage {
  constructor(private readonly baseDir: string) {
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
  }

  save(name: string, buffer: Buffer, mimeType: string): string {
    const ext = MIME_TO_EXT[mimeType] ?? 'bin';
    const filename = `${name}.${ext}`;
    const filePath = path.join(this.baseDir, filename);
    fs.writeFileSync(filePath, buffer);
    return filePath;
  }

  delete(filePath: string): void {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  read(filePath: string): Buffer {
    return fs.readFileSync(filePath);
  }

  exists(filePath: string): boolean {
    return fs.existsSync(filePath);
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/infrastructure/storage/local-image-storage.integration.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/infrastructure/storage/local-image-storage.ts tests/infrastructure/storage/
git commit -m "feat: add LocalImageStorage with temp directory integration tests"
```

---

## Task 12: Infrastructure — BoltSlackClient (Adapter Stub)

**Files:**
- Create: `src/infrastructure/slack/bolt-slack-client.ts`

> **Note:** BoltSlackClient는 실제 Slack API를 호출하므로 단위 테스트 대신 Presentation 통합 테스트에서 mock으로 대체합니다. 여기서는 구현체만 작성합니다.

**Step 1: Implement BoltSlackClient**

```typescript
// src/infrastructure/slack/bolt-slack-client.ts
import type { WebClient } from '@slack/web-api';
import type { ISlackClient } from '../../domain/ports/slack-client';

export class BoltSlackClient implements ISlackClient {
  constructor(private readonly client: WebClient) {}

  async uploadFile(buffer: Buffer, filename: string, channel: string): Promise<string> {
    const result = await this.client.filesUploadV2({
      channel_id: channel,
      file: buffer,
      filename,
    });

    const fileId = result.files?.[0]?.id;
    if (!fileId) {
      throw new Error('Failed to upload file to Slack');
    }
    return fileId;
  }

  async sendStickerMessage(channel: string, slackFileId: string): Promise<void> {
    await this.client.chat.postMessage({
      channel,
      text: '',
      blocks: [
        {
          type: 'image',
          slack_file: { id: slackFileId },
          alt_text: 'sticker',
        },
      ],
    });
  }

  async sendEphemeral(channel: string, userId: string, blocks: unknown[]): Promise<void> {
    await this.client.chat.postEphemeral({
      channel,
      user: userId,
      text: '',
      blocks: blocks as never[],
    });
  }

  async openModal(triggerId: string, view: unknown): Promise<void> {
    await this.client.views.open({
      trigger_id: triggerId,
      view: view as never,
    });
  }
}
```

**Step 2: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add src/infrastructure/slack/bolt-slack-client.ts
git commit -m "feat: add BoltSlackClient adapter for Slack API"
```

---

## Task 13: Composition Root & App Entry Point

**Files:**
- Create: `src/composition-root.ts`
- Create: `src/app.ts`

**Step 1: Create Composition Root**

```typescript
// src/composition-root.ts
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
```

**Step 2: Create App entry point**

```typescript
// src/app.ts
import { App } from '@slack/bolt';
import { createDependencies } from './composition-root';

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

const deps = createDependencies(app.client);

// Command routing placeholder — will be implemented in Presentation tasks
app.command('/sticker', async ({ command, ack }) => {
  await ack();
  console.log('Received /sticker command:', command.text);
});

(async () => {
  await app.start();
  console.log('Sticker Bot is running!');
})();
```

**Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```bash
git add src/composition-root.ts src/app.ts
git commit -m "feat: add composition root and app entry point"
```

---

## Task 14: Presentation — Handlers (Command, Message, Action)

> **Note:** Presentation 핸들러는 Slack Bolt API와 깊이 결합되어 있어 단위 테스트보다는 통합 테스트에서 검증합니다. 핸들러 코드는 얇은 레이어로, 요청 파싱 → UseCase 호출 → 응답 포맷팅만 담당합니다. 이 태스크에서는 핸들러를 구현하고, Task 15에서 통합 테스트를 작성합니다.

**Files:**
- Create: `src/presentation/handlers/sticker-command-handler.ts`
- Create: `src/presentation/handlers/sticker-message-handler.ts`
- Create: `src/presentation/handlers/sticker-action-handler.ts`

> 이 태스크의 구체적인 Presentation 코드는 Slack Bolt API의 타입과 밀접하게 연관되므로, 실제 구현 시 Bolt API 문서를 참조하며 작성합니다. 핵심 구조만 아래에 명시합니다.

**Step 1: Create StickerCommandHandler**

핸들러가 담당할 역할:
- `/sticker register` → `openModal` 호출
- `/sticker search <query>` → `searchStickers.execute` → 에피머럴 응답
- `/sticker list` → `listStickers.execute` → 에피머럴 응답
- `/sticker delete <name>` → 확인 버튼 에피머럴
- `/sticker edit <name>` → 이름 변경 모달
- `/sticker help` → 사용법 에피머럴

**Step 2: Create StickerMessageHandler**

핸들러가 담당할 역할:
- `message` 이벤트에서 `!name` 패턴 감지
- `sendSticker.execute` 호출

**Step 3: Create StickerActionHandler**

핸들러가 담당할 역할:
- 검색 결과의 "전송" 버튼 클릭 → `sendSticker.execute`
- 삭제 확인 버튼 클릭 → `deleteSticker.execute`
- 모달 제출 → `registerSticker.execute` 또는 `editSticker.execute`

**Step 4: Wire handlers in app.ts**

**Step 5: Commit**

```bash
git add src/presentation/handlers/ src/app.ts
git commit -m "feat: add presentation handlers for commands, messages, and actions"
```

---

## Task 15: Integration Tests — Full Flow

**Files:**
- Create: `tests/integration/register-and-send.integration.test.ts`

> 통합 테스트에서는 실제 SQLite(in-memory) + LocalImageStorage(temp dir)를 사용하고, ISlackClient만 mock합니다.

**Step 1: Write integration test**

```typescript
// tests/integration/register-and-send.integration.test.ts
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
```

**Step 2: Run integration test**

Run: `npx vitest run tests/integration/`
Expected: All tests PASS

**Step 3: Commit**

```bash
git add tests/integration/
git commit -m "test: add integration tests for register-send and register-search-delete flows"
```

---

## Task 16: Docker Setup

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`

**Step 1: Create Dockerfile**

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY dist/ ./dist/

CMD ["node", "dist/app.js"]
```

**Step 2: Create docker-compose.yml**

```yaml
services:
  sticker-bot:
    build: .
    env_file: .env
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

**Step 3: Update package.json build script**

Add to scripts:
```json
{
  "docker:build": "npm run build && docker compose build",
  "docker:up": "docker compose up -d",
  "docker:down": "docker compose down"
}
```

**Step 4: Commit**

```bash
git add Dockerfile docker-compose.yml package.json
git commit -m "feat: add Docker and docker-compose configuration"
```

---

## Task 17: Run All Tests & Final Verification

**Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests PASS

**Step 2: Run linter**

Run: `npx eslint src/ tests/`
Expected: No errors

**Step 3: Run type check**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: final verification — all tests pass, lint clean, types valid"
```
