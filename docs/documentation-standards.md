# Documentation standards

[Documentation index](../README.md) · [Coverage register](documentation-register.md)

## Purpose and placement

Explain contracts a new maintainer cannot safely infer: responsibility, invariants, units, authorization, state transitions, transaction ownership, locking, idempotence, external dependencies, failure/partial-success behavior and cleanup.

Native PHP/TypeScript declarations remain authoritative for types. Do not repeat obvious getters, relationships, JSX or framework scaffolding merely to increase coverage.

Keep durable rationale near implementation; keep cross-module workflow and operator procedures in these guides. Link rather than duplicate large rule tables.

## PHPDoc

Use a concise summary, optional behavioral paragraphs and useful tags. Apply class docs to meaningful domain services/traits and method docs to externally used or complex operations.

- Describe parameter semantics/defaults, not just their native types.
- Use collection generics/array shapes when they add structure.
- Document expected domain exceptions with @throws, not an imagined list of every infrastructure exception.
- Say whether the method mutates/saves, returns prepared data, acquires locks or requires a caller transaction.
- Distinguish database commit from S3/SMTP/broadcast side effects.
- Identify required context/eligibility rather than suggesting every caller is automatically authorized.

Example for the existing catalog operation:

```php
/**
 * Delete a college only when historical records and event rules do not use it.
 *
 * Resolves legacy aliases before checking references, locks the college,
 * detaches offerings and invalidates the scoped catalog snapshot.
 *
 * @throws ValidationException When the college is referenced.
 */
public function deleteCollege(College $college): void
```

Do not change a signature just to match a comment. Fix an inaccurate comment against implementation first.

## TypeScript/JSDoc

Use JSDoc on shared hooks, business utilities and complex orchestration components. Explain props/options beyond their native shapes, callback obligations, units, SSR/browser prerequisites, persistence and error/cleanup behavior.

```typescript
/**
 * Coalesce automatic reloads without replacing active edits.
 *
 * reload must call finish on completion/cancellation. Manual refresh requests
 * discard edits when reload can proceed; navigation still defers it.
 * Dispose with the owning hook to cancel timers and active reloads.
 */
```

Do not duplicate interfaces with JSDoc type declarations. Document optional/omitted/null distinctions and server-authoritative decisions. UI visibility is not authorization.

Large components should have a short responsibility contract and a few navigational comments at meaningful workflow boundaries. Do not restructure code as part of a comments-only task.

## Inline rationale and infrastructure

Explain why a workaround/algorithm/lock exists. Preserve source provenance/version/page references for institutional rules. Historical source dates must not be documented as current deadlines.

Use PHPDoc for API contracts, // for local PHP/TS rationale, # for shell/YAML/Docker/Apache, and ; for INI/Supervisor comments. Place comments outside line continuations, heredocs, literal payloads and rendered text so behavior remains unchanged.

Migrations need data-loss/backfill/rollback caveats where meaningful. Ordinary up/down scaffolding needs no narration. A Queueable trait does not promise queued execution; describe the caller/contract actually used.

## Security and truthfulness

Never include actual keys, passwords, OTPs, recovery codes, cookies or real participant examples. Name environment variables without values. Distinguish enforced rules, operational assumptions, future recommendations and unverified deployment information.

Documentation cannot repair security/behavior defects. Record those separately and do not label unchanged behavior safe/compliant.

## Maintenance gate

For every behavior/contract change:

1. Identify routes, requests, domain logic, resource/types, client and affected tests.
2. Update nearby comments and linked guides in the same review.
3. Verify state names, payloads, defaults, units, errors and side effects against code.
4. Check links and examples; ensure commands exist and describe their effects.
5. Record reviewer/evidence and unresolved deployment decisions in the register.
6. Validate a representative workflow with an incoming maintainer.

Use existing Pint/Prettier/ESLint/type tools; none can verify semantic accuracy. New documentation tooling/dependencies require a separate decision.

References: [PHPDoc conventions](https://docs.phpdoc.org/guide/getting-started/what-is-a-docblock.html), [TypeScript JSDoc](https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html). Repository-specific behavior always takes precedence over generic examples.
