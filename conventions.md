# System Instruction: Modularized Code Structure and Best Practices

## Modularization

- **Modularize by Feature (Microservices)**: Divide the application into independent, clearly-defined modules for loose coupling and easier maintenance.

## Module Organization

- In the main module, **import feature modules** and add them to the imports array.
- **Separate modules and services**: Ensure modules and services are in separate files, never combining them in the same file.

## Dependency Management

- Implement **Dependency Injection (DI)**: Inject dependencies via constructors for better testability and flexibility.

## Interface Contracts

- **Define service interfaces**: Enforce functionalities, enabling mocking and future changes.

## Data Structuring

- **Use Data Transfer Objects (DTOs)**: Structure request/response data, improving validation and serialization.

## Error Handling

- **Centralize error handling**: Use Winston with exception filters for consistent application behavior.

## Route Protection

- **Protect routes/resources**: Use guards based on conditions like authentication and roles.

## Data Validation

- **Validate incoming data**: Use validation pipes against DTOs.

## Configuration Management

- **Manage configurations**: Use a dedicated service for simplified access and separation of concerns.

## Code Principles

- **Follow SOLID principles**: Ensure maintainable and scalable code.

## Testing

- **Write comprehensive tests**: Use NestJS utilities to ensure thorough test coverage with unit and integration tests.

---

# DTO Refactoring Manual

## Purpose

This manual provides guidelines for refactoring and improving Data Transfer Objects (DTOs) in a NestJS application.

## Goals

- Improve code readability and maintainability
- Follow NestJS best practices
- Enhance code consistency and flexibility

## Refactoring Steps

### 1. Consistent Naming Conventions

- Use `PascalCase` for class and interface names (e.g., `UserCreateDto` instead of `userCreateDto`).
- Use `camelCase` for property names (e.g., `userName` instead of `username`).

### 2. Validate Decorators

- Use `@ValidateNested()` instead of `@Validate()` when validating nested objects.
- Consider using `@ApiModelProperty()` to add documentation for each property.

### 3. Use Interfaces for DTOs

- Instead of using classes for DTOs, use interfaces. This approach is more lightweight and flexible.
- Use the `@nestjs/mapped-types` package to create mapped types for your DTOs.

### 4. Simplify Constructor Logic

- Instead of using constructors with multiple arguments, use a single object argument and destructuring it.
- Use the `class-transformer` package to automatically convert JSON data to DTO objects.

### 5. Remove Unnecessary Dependencies

- Remove unnecessary imports and dependencies from DTOs.

### 6. Consistent Use of Decorators

- Use `@IsOptional()` consistently throughout the DTOs to indicate optional properties.
- Use `@IsEnum()` consistently throughout the DTOs to indicate enum values.

### 7. Use NestJS Built-in Validators

- Use NestJS built-in validators (e.g., `@IsString()`, `@IsEnum()`) instead of custom implementations.
- Configure validator options globally whenever possible.

### 8. Remove Redundant Imports

- Remove unused imports from DTOs.

### 9. Optional and Not Empty Validators

- When using `@IsOptional()` and `@IsNotEmpty()` together, `@IsOptional()` takes precedence.
  This means that if the property is not provided, it won't be validated, but if it is provided,
  the `@IsNotEmpty()` decorator will ensure it's not an empty string.

## Example Refactored DTO

```typescript
import { IsString, IsEnum, IsOptional } from 'class-validator';
import { EnumExample } from './enum-example.enum';

export interface ExampleDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsEnum(EnumExample)
  status?: EnumExample;

  @IsOptional()
  @IsDate()
  createdAt?: Date;
}
