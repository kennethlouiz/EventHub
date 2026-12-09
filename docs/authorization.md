# Authorization and trust boundaries

[Documentation index](../README.md) · [Workflows](system-workflows.md)

## Identity and workspace

[auth.php](../config/auth.php) defines student/organization/admin session guards and separate providers/password brokers. [SetAuthGuard](../app/Http/Middleware/SetAuthGuard.php), [EnsureUserHasRole](../app/Http/Middleware/EnsureUserHasRole.php) and [Fortify provider](../app/Providers/FortifyServiceProvider.php) coordinate selection. Generic request user resolution depends on that selected guard.

[OrganizationContext](../app/Support/OrganizationContext.php) resolves a real organization login or a student officer's selected organization. The session organization ID selects context; membership/organization checks establish access. enter() does not create membership. actor() is the real acting account; stamp() saves audit fields.

## Capability matrix

Exact endpoint exceptions remain in source. Admin oversight uses separate routes and does not imply access to every student/organization mutation.

| Capability                              | Admin                       | Organization account                  | Student                    | Officer workspace                                   |
| --------------------------------------- | --------------------------- | ------------------------------------- | -------------------------- | --------------------------------------------------- |
| Admin settings/catalog/moderation       | Admin routes                | No                                    | No                         | No                                                  |
| Proposal review/decision                | Admin review routes         | Submit/access own proposal            | No                         | Context/duty-dependent submission, not admin review |
| Managed organization tools              | Separate oversight          | Approved/complete/unsuspended context | No direct access           | Eligible membership and assigned duties             |
| Collaborator tools                      | Separate oversight          | Event-granted duties                  | No direct access           | Event grant intersected with officer duties         |
| Change collaborators/delete owner event | Separate moderation actions | Owner plus action requirements        | No                         | Owner workspace plus duty/confirmation              |
| Register/evaluate/student QR            | Not inherited from admin    | Not a student identity                | Own eligible participation | Real student identity for student endpoints         |
| Personal receipt/certificate            | Role-specific routes        | No general student entitlement        | Own eligible record        | No entitlement to other students' records           |
| Public competition results              | Public                      | Public                                | Public                     | Public                                              |

## Enforcement chain

1. [Bootstrap](../bootstrap/app.php) registers middleware aliases.
2. [Routes](../routes/web.php) apply guard/profile/workspace/event-duty groups.
3. Form Requests validate context and payload.
4. [EventPolicy](../app/Policies/EventPolicy.php) checks owner/collaborator management.
5. [EventCollaboration](../app/Support/EventCollaboration.php) restricts grants and intersects officer duties.
6. Domain operations recheck mutable state and use locks where implemented.

[OfficerDuties](../app/Support/OfficerDuties.php) intentionally checks more-specific route prefixes before general ones. Receipt-template access has a documented exception; collaborator management and deletion have owner-specific checks. An event update grant is not blanket access to every event tool.

## UI and channels

[useOfficerAccess](../resources/js/hooks/use-officer-access.ts) controls visibility from shared workspace/event props. It cannot replace server enforcement. EventResource omits organization-only access fields outside eligible internal contexts.

[CompetitionChannel](../app/Broadcasting/CompetitionChannel.php) authorizes subscriptions separately. Admins can join competition channels. Organization contexts require sports grants; eligible students can see published/ongoing/completed competitions or officer-accessible drafts. Subscription never authorizes score writes.

Admin overview counts and invalidations are separate from competition subscriptions. GET /admin/attention is in the admin route group and returns only the two pending counts with no-store headers. The private admin.overview channel requires the admin guard and an actual Admin model; organization/student identities cannot subscribe. Browser badge visibility does not grant access.

## Credential and session boundaries

Administrator OTP state binds account/email/password fingerprint, expiry and failed attempts. Password change logs out and invalidates the current session; it does not prove revocation of every other session. Shared password settings differ from admin settings. Account deletion logs out guards and invalidates the current session.

Browser inactivity state and localStorage signals support UX. They do not enforce server revocation or replace authorization.

## Unchanged security decisions requiring review

This documentation records, rather than endorses, these behaviors:

- bootstrap/app.php trusts all proxies and excludes login and student/events/\* from CSRF validation.
- AppServiceProvider derives scheme/root URL from request/proxy data and app.url heuristics.
- Google uses stateless OAuth with client-carried state/intended navigation. Its direct login path differs from password-controller suspension and confirmed-two-factor checks.
- Pending organization signup retains submitted credentials in session until verification.
- Some platform switches have no identified enforcement consumer; see [business rules](business-rules.md).
- QR signature/window checking is not a full malformed-envelope schema validator.

ICTU must confirm proxy boundaries/direct-origin access, TLS, cookie policy, OAuth state/callback handling and session-revocation requirements. No behavior/security fixes are part of this documentation change.

Never place secrets, OTPs, recovery codes, cookies or real participant data in documentation or shared diagnostic output.
