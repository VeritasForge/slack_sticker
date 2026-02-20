# Slack Sticker Bot — Project Guidelines

## Architecture

이 프로젝트는 **Clean Architecture + DDD + Ports & Adapters (Hexagonal)** 패턴을 따릅니다.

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

| 레이어 | 위치 | 역할 | 의존 가능 대상 |
|--------|------|------|---------------|
| Domain | `src/domain/` | 엔티티, 값 객체, Port 인터페이스, 도메인 에러 | 없음 (순수 비즈니스 로직) |
| Application | `src/application/` | 유스케이스, DTO, 오케스트레이션 | Domain만 |
| Infrastructure | `src/infrastructure/` | Port 구현체 (DB, 파일, Slack API) | Domain, Application |
| Presentation | `src/presentation/` | 진입점 (핸들러, 라우터) | Application, Domain |

### 디렉토리 구조

```
src/
├── domain/
│   ├── entities/          # 엔티티 (Sticker 등)
│   ├── value-objects/     # 값 객체 (StickerName 등)
│   ├── ports/             # Port 인터페이스 (IStickerRepository 등)
│   └── errors/            # 도메인 에러 (StickerNotFoundError 등)
├── application/
│   ├── use-cases/         # 유스케이스 (RegisterStickerUseCase 등)
│   └── dto/               # Data Transfer Objects
├── infrastructure/
│   ├── persistence/       # DB Adapter (SQLiteStickerRepository 등)
│   ├── storage/           # 파일 Adapter (LocalImageStorage 등)
│   └── slack/             # Slack API Adapter (BoltSlackClient 등)
└── presentation/
    └── handlers/          # Slack 커맨드/이벤트 핸들러
```

### Dependency Rule (절대 규칙)

- 의존성은 항상 안쪽(Domain 방향)으로만 향한다
- Domain 레이어는 외부 레이어를 절대 import하지 않는다
- 외부 의존이 필요하면 Domain에 인터페이스(Port)를 정의하고, Infrastructure에서 구현(Adapter)한다
- 구체 클래스가 아닌 인터페이스에 의존한다 (Dependency Inversion Principle)

```
Presentation → Application → Domain ← Infrastructure
                                ↑
                         (Port 인터페이스)
```

### 금지 사항

- `domain/` 에서 `infrastructure/` 또는 `presentation/` import 금지
- `application/` 에서 `infrastructure/` 직접 import 금지 (Port 인터페이스를 통해서만)
- 비즈니스 로직을 `presentation/` 또는 `infrastructure/`에 작성 금지

### 하지 말 것 (Don'ts)

- **NestJS 사용 금지**: 이 프로젝트 규모에서 과도한 프레임워크. Bolt for JavaScript로 충분
- **Inversify 등 DI 컨테이너 사용 금지**: 수동 생성자 주입(Constructor Injection)으로 충분. `composition-root.ts`에서 의존성 조립
- **CQRS/Event Sourcing 금지**: 단순 CRUD 수준의 스티커 관리에 과도한 패턴

## Coding Convention

### 네이밍 규칙

| 대상 | 규칙 | 예시 |
|------|------|------|
| 파일/디렉토리 | kebab-case | `sticker-repository.ts`, `use-cases/` |
| 변수/함수/메서드 | camelCase | `getSticker`, `stickerName` |
| 클래스 | PascalCase | `RegisterStickerUseCase` |
| 인터페이스 (Port) | I + PascalCase | `IStickerRepository` |
| 타입 | PascalCase | `StickerStatus`, `CreateStickerDto` |
| 상수 | UPPER_SNAKE_CASE | `MAX_FILE_SIZE`, `SUPPORTED_MIME_TYPES` |
| Boolean 변수 | is/has/should/can 접두사 | `isValid`, `hasPermission` |
| 약어 | 첫 글자만 대문자 | `loadHttpUrl` (X: `loadHTTPURL`) |

### TypeScript 필수 규칙

- `strict: true` (tsconfig.json) — 모든 strict 옵션 활성화
- `any` 사용 금지 → `unknown` 사용 후 타입 좁히기 (type guard)
- `var` 금지 → `const` 우선, 재할당 필요 시 `let`
- `==` / `!=` 금지 → `===` / `!==` 사용
- `default export` 금지 → `named export`만 사용
- `import type { Foo }` — 타입 전용 import는 `import type`으로 분리
- 공개 함수/메서드는 반환 타입 명시적 선언
- Type assertion (`as`) 최소화 — 불가피할 경우 주석으로 이유 명시

### 코드 스타일

- 콜백에는 arrow function 사용
- 배열 순회에는 `for...of` 사용
- 구조 분해 할당 (destructuring) 적극 활용
- Optional chaining (`?.`) 및 nullish coalescing (`??`) 활용
- 함수 인자가 3개 이상이면 객체 파라미터로 전환

### 도구 설정

- **ESLint**: flat config (`eslint.config.mjs`) + `@typescript-eslint/recommended`
- **Prettier**: 코드 포맷팅 자동화
- **tsconfig.json**: `strict: true`, `noUncheckedIndexedAccess: true`

### 하지 말 것 (Don'ts)

- **`enum` 사용 금지** → `as const` + union type 사용. enum은 런타임 코드를 생성하고 tree-shaking 불가
- **클래스 상속 남용 금지** → 합성(Composition) 우선. 인터페이스 + 합성이 더 유연하고 테스트하기 쉬움
- **`namespace` 사용 금지** → ES 모듈(`import`/`export`) 사용

## Testing

### TDD 워크플로우 (절대 규칙)

모든 기능 개발은 **RED → GREEN → REFACTOR** 순서를 따른다.

1. **RED**: 실패하는 테스트를 먼저 작성
2. **GREEN**: 테스트를 통과하는 최소한의 코드 작성
3. **REFACTOR**: 중복 제거, 구조 개선 (테스트는 계속 통과해야 함)

### 테스트 프레임워크

- **Vitest** 사용 (네이티브 TypeScript 지원, Jest 호환 API)

### 레이어별 테스트 전략

| 레이어 | 테스트 종류 | Mock 대상 | 테스트 대상 |
|--------|-----------|----------|-----------|
| Domain | 순수 단위 테스트 | 없음 | 엔티티, 값 객체, 도메인 규칙 |
| Application | 단위 테스트 | Port 인터페이스 | 유스케이스 로직 |
| Infrastructure | 통합 테스트 | 없음 (실제 의존성) | DB 쿼리, 파일 I/O |
| Presentation | 통합 테스트 | UseCase | 핸들러 입출력 |

### 테스트 디렉토리 구조

`tests/` 디렉토리가 `src/` 구조를 미러링한다.

```
tests/
├── domain/          # 순수 단위 테스트
├── application/     # 유스케이스 단위 테스트 (mock 사용)
├── infrastructure/  # 통합 테스트 (실제 DB/파일)
└── integration/     # 레이어 간 통합 테스트
```

### 테스트 파일 네이밍

- 단위 테스트: `*.test.ts`
- 통합 테스트: `*.integration.test.ts`

### Parameterized Test (`it.each`)

반복적인 입력-출력 검증에는 `it.each` 또는 `describe.each`를 적극 활용한다.

```typescript
it.each([
  { input: 'happy_cat', expected: true },
  { input: '',          expected: false },
])('validate "$input" → $expected', ({ input, expected }) => {
  expect(isValid(input)).toBe(expected);
});
```

### Mocking 원칙

- **Domain 테스트**: mock 사용하지 않음 (순수 로직)
- **Application 테스트**: Port 인터페이스를 mock하여 외부 의존성 격리
- **Infrastructure 테스트**: 실제 의존성 사용 (SQLite in-memory, 임시 디렉토리)
- `vi.fn()`, `vi.spyOn()` 사용

### 테스트 작성 규칙

- **AAA 패턴**: Arrange → Act → Assert
- **테스트 이름**: `should [동작] when [조건]` 형식
- 하나의 테스트에 하나의 assertion 원칙 (관련된 assertion은 그룹 가능)
- 테스트 간 상태 공유 금지 — 각 테스트는 독립적

### 하지 말 것 (Don'ts)

- **구현 상세를 테스트하지 말 것** → 외부 동작(입력-출력)만 테스트
- **테스트에서 비즈니스 로직을 복제하지 말 것** → 기대값은 하드코딩
- **snapshot 테스트 남용 금지** → 의도적인 변경도 실패로 표시됨

## 기존 테스트 보호 (절대 규칙)

### 새 기능 추가 워크플로우

1. 새 기능 작업 **전에** 기존 테스트 전체 실행 (`vitest run`)
2. 새 기능 작업 **후에** 기존 테스트 전체 재실행
3. 기존 테스트가 깨지면 → **코드를 수정하지 말고 사용자에게 보고**
4. 기존 테스트 수정이 불가피한 경우 → **반드시 사용자 승인 후 진행**

### 하지 말 것 (Don'ts)

- **기존 테스트를 삭제하지 말 것**
- **기존 테스트를 `.skip` 처리하지 말 것**
- **기존 테스트의 assertion을 느슨하게 변경하지 말 것** (예: `toBe` → `toBeTruthy`로 바꿔서 통과시키기)
- **새 기능을 위해 기존 인터페이스(Port)의 시그니처를 임의로 변경하지 말 것** — 변경이 필요하면 사용자와 논의

## OOP & SOLID 원칙

### SOLID 적용 가이드

| 원칙 | 규칙 | 프로젝트 적용 |
|------|------|-------------|
| **SRP** | 하나의 클래스는 하나의 책임만 | UseCase 하나당 하나의 비즈니스 동작 |
| **OCP** | 확장에 열려있고 수정에 닫혀있음 | Port 인터페이스로 구현체 교체 가능 |
| **LSP** | 하위 타입은 상위 타입을 대체 가능 | 모든 Adapter는 Port 인터페이스 계약 준수 |
| **ISP** | 인터페이스는 작고 구체적으로 분리 | `IStickerRepository`, `IImageStorage`, `ISlackClient` 분리 |
| **DIP** | 추상에 의존, 구체에 의존하지 않음 | UseCase는 Port 인터페이스에만 의존 |

### OOP 실천 규칙

- **합성(Composition) 우선** — 상속은 명확한 is-a 관계에서만 사용
- 인터페이스로 행동을 정의하고, 클래스로 구현
- 클래스 필드는 `private readonly` 기본
- 생성자 주입(Constructor Injection)으로 의존성 전달

### 하지 말 것 (Don'ts)

- **하나의 클래스에 여러 책임을 넣지 말 것** — 책임이 2개 이상이면 분리
- **구체 클래스에 직접 의존하지 말 것** — Port 인터페이스를 통해 의존
- **깊은 상속 체인 금지** — 최대 1단계 상속, 그 이상은 합성으로 전환
- **God Object 금지** — 거대한 서비스 클래스 대신 작은 유스케이스로 분리

## Design Pattern (GoF)

### 적극 활용할 패턴

| 패턴 | 적용 위치 | 용도 |
|------|----------|------|
| **Strategy** | Port/Adapter | 인터페이스 뒤에 구현체 교체 (`IStickerRepository` → `SQLiteStickerRepository`) |
| **Facade** | Infrastructure | 복잡한 외부 API를 단순한 인터페이스로 감싸기 (`BoltSlackClient`) |
| **Factory Method** | `composition-root.ts` | 의존성 객체 생성 및 조립 |
| **Builder** | Presentation | 복잡한 Block Kit 메시지 구성 시 |

### 필요 시 고려할 패턴

| 패턴 | 적용 조건 |
|------|----------|
| **Template Method** | 유스케이스에 공통 전처리/후처리 로직이 반복될 경우 |
| **Decorator** | 기존 기능에 로깅, 캐싱 등을 투명하게 추가할 경우 |

### 남용 방지 기준 (YAGNI)

- **패턴은 문제를 해결할 때만 적용** — 문제가 없으면 패턴도 필요 없음
- **현재 필요한 경우에만** 적용 — 미래 확장을 위한 선제적 패턴 적용 금지
- **패턴 적용 후 코드가 더 복잡해지면** 잘못된 적용 — 제거할 것
- 3번 이상 반복되는 패턴이 보일 때 도입 검토

### 하지 말 것 (Don'ts)

- **Singleton 클래스 금지** — 모듈 스코프 인스턴스로 충분. Singleton은 테스트를 어렵게 만듦
- **Abstract Factory 금지** — 구현체가 1종류뿐인 상황에서 과도한 추상화
- **Observer 직접 구현 금지** — Slack 이벤트는 Bolt 프레임워크가 처리
- **패턴 이름을 위한 패턴 금지** — "이 코드에 패턴을 적용해야 해"가 아니라 "이 문제를 해결하려면 이 패턴이 적합해"
