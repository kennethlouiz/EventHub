# Architecture

[Documentation index](../README.md) · [Source navigation](codebase-guide.md)

## Application boundaries

Laravel handles named routes, session guards, authorization, validation, persistence and integrations. Inertia responses feed role-specific React pages. Browser visibility controls do not establish permission.

```mermaid
flowchart LR
    Browser["React / Inertia"] --> Web["Apache + Laravel"]
    Web --> Access["Guard / workspace / duty / policy"]
    Access --> Input["Form Requests"]
    Input --> Domain["Controllers + Support / Services"]
    Domain --> DB[("MySQL")]
    Domain --> Disks["public / private disk aliases"]
    Disks --> Objects[("Silo or local files")]
    Domain --> Notifications["Notifications / mail"]
    Notifications --> Queue["Queue worker"]
    Queue --> SMTP["Campus SMTP"]
    Domain --> Reverb["Private broadcasts"]
    Reverb --> Browser
    Web --> SSR["Node SSR"]
    Scheduler["Laravel scheduler"] --> Domain
```

Not all mail is queued. Verification and security-code paths send synchronously; StudentEventNotification selects connections per channel.

## Runtime topology

[Compose](../compose.yaml) defines:

| Service  | Responsibility                                                 | Persistence         |
| -------- | -------------------------------------------------------------- | ------------------- |
| app      | Apache/mod_php, SSR, queue, Reverb, scheduler under Supervisor | application-storage |
| database | MySQL 8.4                                                      | database-data       |
| silo     | S3 API and console                                             | silo-data           |

App startup depends on healthy database and Silo. Host bindings default to loopback; container endpoints use service DNS. Campus TLS/ingress is external to this checkout.

[Dockerfile](../Dockerfile) uses PHP 8.4 Apache, Node 22 and Composer 2 stages. Production excludes development Composer packages but retains Node for SSR. The volttest-runner target adds load-generation development dependencies.

There is no checked-in Nginx/PHP-FPM configuration. An ICTU proxy can front Apache/Reverb, but its production configuration cannot be inferred here.

## Source responsibilities

| Layer       | Source                                                                                                                               | Responsibility                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Bootstrap   | [app.php](../bootstrap/app.php), [providers](../bootstrap/providers.php)                                                             | Routes, middleware aliases, providers                                 |
| HTTP        | [controllers](../app/Http/Controllers), [requests](../app/Http/Requests)                                                             | Orchestration and contextual validation                               |
| Access      | [middleware](../app/Http/Middleware), [policy](../app/Policies/EventPolicy.php)                                                      | Guard, workspace and event boundaries                                 |
| Domain      | [Support](../app/Support), [Services](../app/Services)                                                                               | Schedules, verification, competitions, reports, receipts/certificates |
| Persistence | [models](../app/Models), [migrations](../database/migrations)                                                                        | Relationships, casts, hooks, schema/data history                      |
| Payloads    | [resources](../app/Http/Resources), [shared props](../app/Http/Middleware/HandleInertiaRequests.php)                                 | Conditional fields, loaded relations, presentation URLs               |
| Client      | [pages](../resources/js/pages), [components](../resources/js/components), [hooks](../resources/js/hooks), [lib](../resources/js/lib) | UI, browser state, subscriptions                                      |
| Output      | [Blade](../resources/views), certificate services                                                                                    | Mail/report/PDF/image rendering                                       |
| Operations  | [Docker config](../config/docker), [schedule](../routes/console.php)                                                                 | Processes and readiness                                               |

## Important contracts

- A student officer's managed organization differs from the authenticated actor.
- Verification and publication/lifecycle are independent event state axes.
- Schedule wall-clock strings are not interchangeable with UTC ISO timestamps.
- Resources may omit fields depending on context/eager loading; absent differs from null.
- DB transactions do not roll back object storage, delivered mail or broadcasts.
- Cached live scores differ from persisted results.
- Browser drafts use sessionStorage and IndexedDB; they are not submitted events.
- Academic aliases preserve historical string references.

## Non-obvious side effects

[AppServiceProvider](../app/Providers/AppServiceProvider.php) can query/alter a historical sport schema during boot. Lifecycle synchronization runs from scheduled work and some page controllers. Participant listing can reconcile fee waivers with saveQuietly(). PlatformSetting::current() creates defaults if absent.

Therefore a command that boots Laravel cannot be assumed operationally read-only from its name alone. Source inspection and PHP syntax checking avoid application boot.
