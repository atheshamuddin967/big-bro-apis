# AGENTS.md - Coding Agent Guidelines

This file contains guidelines for agentic coding agents working in this repository.

## Project Overview

This is a NestJS-based backend application (bigbros-backend) with Prisma ORM, PostgreSQL, and Supabase JWT authentication. It's a security guard booking platform with modules for users, guards, companies, bookings, chat, notifications, wallet, reviews, and reports.

## Build/Test/Lint Commands

```bash
# Development
npm run dev              # Start in watch mode
npm run start            # Start normally
npm run start:debug      # Start with debugger
npm run start:prod       # Run compiled dist

# Build
npm run build            # Compile TypeScript

# Lint & Format
npm run lint             # Run ESLint with auto-fix
npm run format           # Run Prettier on src/ and test/

# Testing
npm run test             # Run all unit tests
npm run test:watch       # Run tests in watch mode
npm run test:cov         # Run tests with coverage
npm run test:debug       # Debug tests
npm run test:e2e         # Run e2e tests

# Run a single test file:
npm run test -- auth.service.spec.ts
# or:
npx jest auth.service.spec.ts

# Prisma
npx prisma migrate dev   # Run migrations
npx prisma generate      # Generate Prisma client
npx prisma db seed       # Run seed script

# Generate JWT (utility)
npm run gen:jwt          # Generate JWT for testing
```

## Code Style Guidelines

### TypeScript Configuration

- **Module**: `nodenext` with `nodenext` resolution
- **Target**: ES2023
- **Strict null checks**: Enabled
- **Decorators**: Experimental decorators enabled (NestJS requirement)

### Imports & Organization

- Group imports: 1) External libs, 2) Internal modules, 3) Types
- Use `type` keyword for type-only imports: `import type { UserContext } from '...'`
- Use barrel exports (index.ts) for clean imports from modules
- Relative imports for same module, path aliases for cross-module

### Naming Conventions

- **Classes**: PascalCase (e.g., `AuthService`, `LoginDto`)
- **Interfaces**: PascalCase (e.g., `UserContext`)
- **Files**: kebab-case (e.g., `auth.controller.ts`, `jwt-auth.guard.ts`)
- **Properties**: camelCase (e.g., `userName`, `createdAt`)
- **DTOs**: Suffix with `Dto` (e.g., `LoginDto`, `CreateUserDto`)
- **Controllers**: Suffix with `Controller`
- **Services**: Suffix with `Service`
- **Modules**: Suffix with `Module`
- **Guards**: Suffix with `Guard`
- **Filters**: Suffix with `Filter`
- **Interceptors**: Suffix with `Interceptor`

### Formatting (Prettier)

- Single quotes: `true`
- Trailing commas: `all`
- End of line: `auto` (handled by ESLint)
- Run `npm run format` before committing

### DTOs & Validation

- Use `class-validator` decorators: `@IsString()`, `@IsOptional()`, `@IsEnum()`
- Use `@ApiProperty()` from `@nestjs/swagger` for Swagger docs
- Export DTOs through `dto/index.ts` barrel files
- Use `@IsOptional()` + `@IsNotEmpty()` together (optional takes precedence)

### Error Handling

- Use built-in NestJS exceptions: `UnauthorizedException`, `BadRequestException`
- Centralized exception filters in `src/common/filters/`
- Winston logger used with exception filters
- Log errors with context before throwing

### Module Structure

```
modules/
  feature/
    feature.module.ts
    feature.controller.ts
    feature.service.ts
    dto/
      feature.dto.ts
      index.ts
```

### Key Patterns

- **Dependency Injection**: Always use constructor injection
- **Guards**: Use `@Public()` decorator to skip auth, apply globally via APP_GUARD
- **Decorators**: Custom decorators in `src/common/decorators/`
- **Pipes**: Global ValidationPipe with whitelist, forbidNonWhitelisted, transform
- **Interceptors**: Logging and response transformation applied globally
- **Config**: Use ConfigService for environment variables

### ESLint Rules

- TypeScript recommended with strict type checking
- Prettier integration
- `@typescript-eslint/no-explicit-any`: off (allowed)
- `@typescript-eslint/no-floating-promises`: warn
- Unused vars and imports should be removed

### Testing Patterns

- Use `@nestjs/testing` Test module
- Mock dependencies using Jest
- Test file naming: `*.spec.ts` for unit, `*.e2e-spec.ts` for e2e
- Jest config in package.json (rootDir: "src", testRegex: ".\*\\.spec\\.ts$")

### Prisma

- Schema changes require migration
- Use PrismaService (extends PrismaClient) for database access
- Seed script in `prisma/seed.ts`

### API Versioning

- Use version prefix in controller routes: `@Controller('v1/auth')`

### Swagger/OpenAPI

- All controllers should have `@ApiTags()`
- All endpoints should have `@ApiOperation()`
- Protected endpoints use `@ApiBearerAuth()`
- DTOs use `@ApiProperty()` for documentation

## File Conventions

- Maximum 200-300 lines per file (split if larger)
- One class per file (except small DTO files)
- Export default class at bottom: `export class ClassName {}`
- Use barrel exports (index.ts) to clean up imports

## Environment Variables

Key env vars used (see `.env`):

- `PORT` - Server port (default: 4000)
- `SUPABASE_JWT_SECRET` - JWT signing secret
- `DATABASE_URL` - PostgreSQL connection string

## Additional Notes

- Follow SOLID principles
- Keep modules loosely coupled
- Use Dependency Injection for testability
- Prefer interfaces for DTO contracts
- Refer to `conventions.md` for detailed DTO refactoring guidelines

## Workflow Orchestration (Grok Guidelines)

### 1. Plan Mode Default

- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately - don't keep pushing
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy

- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop

- After ANY correction from the user: update 'tasks/lessons.md' with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review lessons at session start for relevant project

### 4. Verification Before Done

- Never mark a task complete without proving it works
- Diff behavior between main and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness

### 5. Demand Elegance (Balanced)

- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes - don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing

- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests -> then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

### Task Management

1. **Plan First**: Write plan to 'tasks/todo.md' with checkable items
2. **Verify Plan**: Check in before starting implementation
3. **Track Progress**: Mark items complete as you go
4. **Explain Changes**: High-level summary at each step
5. **Document Results**: Add review to 'tasks/todo.md'
6. **Capture Lessons**: Update 'tasks/lessons.md' after corrections

### Core Principles

- **Simplicity First**: Make every change as simple as possible. Impact minimal code.
- **No Laziness**: Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact**: Changes should only touch what's necessary. Avoid introducing bugs.
