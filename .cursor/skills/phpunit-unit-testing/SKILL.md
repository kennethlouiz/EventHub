---
name: phpunit-unit-testing
description: "Use this skill for PHPUnit unit tests in Laravel projects. Trigger when writing, editing, fixing, or refactoring tests in tests/Unit/, when the user asks about unit testing with PHPUnit, or when testing isolated classes (services, rules, helpers, value objects) without HTTP. Covers class-based tests, setUp/tearDown, data providers, mocking with Mockery or PHPUnit doubles, and extending Tests\\TestCase when the Laravel container is needed. Do NOT use for tests/Feature/, browser tests, or Pest test()/it() syntax — use pest-testing for those."
license: MIT
metadata:
  author: eventhub
---

# PHPUnit Unit Testing

## When to Use

- **Unit tests** live in `tests/Unit/` and use PHPUnit class-based tests.
- **Feature tests** live in `tests/Feature/` and use Pest — activate `pest-testing` instead.

Use PHPUnit unit tests for isolated logic: custom rules, pure helpers, service methods, enums, and domain calculations. Prefer feature tests when the behavior requires HTTP, auth guards, middleware, or full request/response cycles.

## Creating Tests

```bash
php artisan make:test SomeServiceTest --unit --phpunit
```

The `{name}` argument must not include the `Unit/` prefix:
- Correct: `SomeServiceTest` → `tests/Unit/SomeServiceTest.php`
- Incorrect: `Unit/SomeServiceTest` → `tests/Unit/Unit/SomeServiceTest.php`

## Base Test Case

| Need | Extend |
|------|--------|
| Pure PHP, no Laravel | `PHPUnit\Framework\TestCase` |
| Laravel container, config, facades | `Tests\TestCase` |

Add `RefreshDatabase` only when a unit test truly needs the database (rare — consider a feature test instead).

## Basic Structure

```php
<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class ExampleTest extends TestCase
{
    public function test_something(): void
    {
        $this->assertTrue(true);
    }
}
```

Use `test_*` method names or `@test` annotations. Prefer explicit return types (`: void`).

## Running Tests

```bash
php artisan test --compact tests/Unit/SomeServiceTest.php
php artisan test --compact --testsuite=Unit
php artisan test --compact --filter=test_something
```

## Assertions

Use PHPUnit assertions (`$this->assertEquals()`, `$this->assertTrue()`, `$this->assertInstanceOf()`, etc.). For Laravel-specific unit tests extending `Tests\TestCase`, you may also use `$this->assertDatabaseHas()` when appropriate.

## Mocking

- Use `Mockery` (included with Laravel) or PHPUnit test doubles for dependencies.
- Mock interfaces, not concrete classes, when possible.
- Do not hit external HTTP APIs — fake or mock them.

## Conventions

- One test class per class under test when practical (e.g. `InstitutionalEmailTest` for `App\Rules\InstitutionalEmail`).
- Keep unit tests fast: no unnecessary database, no HTTP.
- Do NOT delete tests without approval.
- Do NOT convert existing Pest feature tests to PHPUnit.
