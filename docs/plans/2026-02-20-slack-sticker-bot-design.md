# Slack Sticker Bot — Design Document

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:writing-plans to create an implementation plan from this design.

**Goal:** Slack 워크스페이스에서 대형 스티커 이미지를 등록, 검색, 전송할 수 있는 봇 구축

**Architecture:** Clean Architecture + DDD + Ports & Adapters (Hexagonal)

**Tech Stack:** TypeScript, Bolt for JavaScript (Socket Mode), SQLite (better-sqlite3), Vitest, Docker Compose

---

## 1. Architecture Overview

### 레이어 구조

```
┌─────────────────────────────────────────────────┐
│              Presentation Layer                  │
│         (Slack 핸들러, 진입점)                     │
├─────────────────────────────────────────────────┤
│              Application Layer                   │
│         (유스케이스, DTO, 오케스트레이션)            │
├─────────────────────────────────────────────────┤
│              Domain Layer                        │
│    (엔티티, 값 객체, Port 인터페이스, 도메인 에러)   │
├─────────────────────────────────────────────────┤
│              Infrastructure Layer                │
│    (Port 구현체: DB, 파일시스템, Slack API)         │
└─────────────────────────────────────────────────┘
```

### 의존성 흐름

```
Presentation → Application → Domain ← Infrastructure
                                ↑
                         (Port 인터페이스)
```

- 의존성은 항상 안쪽(Domain 방향)으로만 향한다
- Domain은 외부 레이어를 절대 import하지 않는다
- 수동 생성자 주입(Constructor Injection) 사용, DI 컨테이너 없음
- `composition-root.ts`에서 의존성 조립

### 통신 방식

- **Socket Mode** (WebSocket): Slack 이벤트 수신에 공개 URL 불필요
- **HTTP API**: Slack API 호출(chat.postMessage, files.uploadV2 등)은 HTTP로 나감

---

## 2. Data Model

### stickers 테이블

```sql
CREATE TABLE stickers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL UNIQUE,
  file_path      TEXT NOT NULL,
  slack_file_id  TEXT,
  mime_type      TEXT NOT NULL,
  file_size      INTEGER NOT NULL,
  created_by     TEXT NOT NULL,
  created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_stickers_name ON stickers(name);
```

| 컬럼 | 타입 | 설명 |
|------|------|------|
| `id` | INTEGER | PK, 자동 증가 |
| `name` | TEXT | 스티커 이름 (영문+숫자+언더스코어, UNIQUE) |
| `file_path` | TEXT | 로컬 파일 경로 (`data/stickers/`) |
| `slack_file_id` | TEXT | Slack 파일 ID 캐시 (재업로드 방지) |
| `mime_type` | TEXT | MIME 타입 (image/png, image/gif 등) |
| `file_size` | INTEGER | 파일 크기 (bytes, 최대 5MB) |
| `created_by` | TEXT | 등록자 Slack User ID |
| `created_at` | DATETIME | 생성 시각 |
| `updated_at` | DATETIME | 수정 시각 |

### 이름 규칙

- 영문 소문자 + 숫자 + 언더스코어만 허용: `/^[a-z0-9_]+$/`
- 최소 1자, 최대 50자

---

## 3. Command Routing

### Slash Command: `/sticker`

```
/sticker register  → 스티커 등록 모달
/sticker search <query>  → 이름 검색 (에피머럴)
/sticker list  → 전체 목록 (에피머럴)
/sticker delete <name>  → 삭제 확인 버튼
/sticker edit <name>  → 이름 변경 모달
/sticker help  → 사용법 안내
```

### 스티커 전송: `!스티커이름`

- 메시지 이벤트(`message`)를 감지하여 `!`로 시작하는 스티커 이름 매칭
- 매칭 시 해당 채널에 스티커 이미지 전송
- 원본 메시지는 그대로 유지

---

## 4. Main Flows

### 4.1 스티커 등록 (Register)

```
사용자 → /sticker register
  → 모달 표시 (이름 입력 + 이미지 업로드)
  → 검증: 이름 형식, 중복, 파일 크기(5MB), MIME 타입
  → 로컬 저장: data/stickers/{name}.{ext}
  → DB 저장: stickers 테이블에 메타데이터
  → 에피머럴 응답: "스티커 '{name}' 등록 완료"
```

### 4.2 스티커 전송 (Send via !name)

```
사용자 → !happy_cat 메시지
  → DB 조회: name = 'happy_cat'
  → slack_file_id 캐시 확인
    → 있음: 캐시된 file_id로 바로 전송
    → 없음: files.uploadV2로 Slack에 업로드 → file_id 획득 → DB 캐시
  → chat.postMessage로 해당 채널에 이미지 전송
```

### 4.3 스티커 검색 (Search)

```
사용자 → /sticker search happy
  → DB 조회: WHERE name LIKE '%happy%'
  → 에피머럴 응답: 매칭된 스티커 이름 목록 (Block Kit 포맷)
  → 각 항목에 "전송" 버튼 포함
  → 버튼 클릭 시 → 해당 채널에 스티커 전송
```

### 4.4 이미지 전송 방식: `slack_file`

- `files.uploadV2`로 Slack 서버에 이미지 업로드
- 반환된 `file_id`를 DB에 캐시 (`slack_file_id` 컬럼)
- 이후 전송 시 캐시된 `file_id` 재사용 (재업로드 불필요)
- Slack 무료 플랜 90일 파일 접근 제한 대비: 로컬 원본 보관 → 만료 시 재업로드

---

## 5. Project Structure

```
slack_sticker/
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   │   └── sticker.ts              # Sticker 엔티티
│   │   ├── value-objects/
│   │   │   └── sticker-name.ts         # StickerName 값 객체
│   │   ├── ports/
│   │   │   ├── sticker-repository.ts   # IStickerRepository
│   │   │   ├── image-storage.ts        # IImageStorage
│   │   │   └── slack-client.ts         # ISlackClient
│   │   └── errors/
│   │       ├── sticker-not-found.ts
│   │       ├── duplicate-sticker.ts
│   │       └── invalid-sticker-name.ts
│   ├── application/
│   │   ├── use-cases/
│   │   │   ├── register-sticker.ts
│   │   │   ├── send-sticker.ts
│   │   │   ├── search-stickers.ts
│   │   │   ├── delete-sticker.ts
│   │   │   ├── edit-sticker.ts
│   │   │   └── list-stickers.ts
│   │   └── dto/
│   │       ├── register-sticker-dto.ts
│   │       └── search-result-dto.ts
│   ├── infrastructure/
│   │   ├── persistence/
│   │   │   └── sqlite-sticker-repository.ts
│   │   ├── storage/
│   │   │   └── local-image-storage.ts
│   │   └── slack/
│   │       └── bolt-slack-client.ts
│   └── presentation/
│       └── handlers/
│           ├── sticker-command-handler.ts
│           ├── sticker-action-handler.ts
│           └── sticker-message-handler.ts
├── tests/
│   ├── domain/
│   ├── application/
│   ├── infrastructure/
│   └── integration/
├── data/
│   ├── db/                  # stickers.db
│   └── stickers/            # 이미지 원본 파일
├── src/composition-root.ts  # 의존성 조립
├── src/app.ts               # Bolt 앱 진입점
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── eslint.config.mjs
└── CLAUDE.md
```

---

## 6. Port Interfaces

### IStickerRepository

```typescript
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

### IImageStorage

```typescript
export interface IImageStorage {
  save(name: string, buffer: Buffer, mimeType: string): string; // returns file_path
  delete(filePath: string): void;
  read(filePath: string): Buffer;
  exists(filePath: string): boolean;
}
```

### ISlackClient

```typescript
export interface ISlackClient {
  uploadFile(buffer: Buffer, filename: string, channel: string): Promise<string>; // returns file_id
  sendStickerMessage(channel: string, slackFileId: string): Promise<void>;
  sendEphemeral(channel: string, userId: string, blocks: unknown[]): Promise<void>;
  openModal(triggerId: string, view: unknown): Promise<void>;
}
```

---

## 7. Error Handling

### 도메인 에러

| 에러 | 발생 조건 | 사용자 응답 |
|------|----------|-----------|
| `StickerNotFoundError` | 존재하지 않는 스티커 조회/전송 | "스티커 '{name}'을 찾을 수 없습니다" |
| `DuplicateStickerError` | 이미 존재하는 이름으로 등록 | "스티커 '{name}'은 이미 존재합니다" |
| `InvalidStickerNameError` | 이름 형식 위반 | "스티커 이름은 영문 소문자, 숫자, 언더스코어만 가능합니다" |
| `FileTooLargeError` | 5MB 초과 | "파일 크기가 5MB를 초과합니다" |
| `UnsupportedFileTypeError` | 지원하지 않는 MIME 타입 | "지원하지 않는 파일 형식입니다" |

### 에러 응답 방식

- 모든 에러는 **에피머럴 메시지**로 응답 (본인만 보임)
- Slack API 에러는 로깅 후 일반적인 에러 메시지 표시

---

## 8. Testing Strategy

| 레이어 | 테스트 종류 | Mock 대상 | 예시 |
|--------|-----------|----------|------|
| Domain | 순수 단위 테스트 | 없음 | Sticker 엔티티, StickerName 값 객체 |
| Application | 단위 테스트 | Port 인터페이스 | RegisterStickerUseCase |
| Infrastructure | 통합 테스트 | 없음 (실제) | SQLiteStickerRepository (in-memory) |
| Presentation | 통합 테스트 | UseCase | CommandHandler |
| Integration | E2E 테스트 | Slack API만 | 전체 플로우 |

- **프레임워크**: Vitest
- **TDD**: RED → GREEN → REFACTOR
- **Parameterized Test**: `it.each` 적극 활용

---

## 9. Deployment

### Docker Compose

```yaml
services:
  sticker-bot:
    build: .
    environment:
      - SLACK_BOT_TOKEN=${SLACK_BOT_TOKEN}
      - SLACK_APP_TOKEN=${SLACK_APP_TOKEN}
    volumes:
      - ./data:/app/data    # DB + 이미지 파일 영속화
    restart: unless-stopped
```

### 환경 변수

| 변수 | 용도 |
|------|------|
| `SLACK_BOT_TOKEN` | Bot User OAuth Token (`xoxb-`) |
| `SLACK_APP_TOKEN` | App-Level Token (`xapp-`) — Socket Mode용 |

### 데이터 영속화

- `data/db/stickers.db`: SQLite 데이터베이스
- `data/stickers/`: 이미지 원본 파일
- Docker volume으로 호스트에 마운트하여 컨테이너 재시작 시에도 보존

---

## 10. Scope & Constraints

### In Scope (최소 기능)

- 스티커 등록 (이름 + 이미지 업로드)
- 스티커 삭제
- 스티커 이름 편집
- 이름으로 검색
- `!name` 패턴으로 채널에 전송
- 전체 목록 조회

### Out of Scope (향후 고려)

- 태그 기반 검색
- 스티커 팩 (그룹핑)
- 사용 통계
- 권한 관리 (현재는 모든 멤버가 등록/삭제 가능)
- 다중 워크스페이스 지원
