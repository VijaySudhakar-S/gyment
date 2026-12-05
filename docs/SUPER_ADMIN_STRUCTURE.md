# Super-admin code structure

How the super-admin portal is organised, and where new code should go.

## Layers (top → bottom; imports only go downward)

```
app/super-admin/**/page.tsx      Pages: fetch data, hold page state, compose components
components/super-admin/<feature> Feature UI (sections, modals, list rows)
components/shared                App-wide UI (ModalShell, DashboardKit, skeletons …)
lib/api/superadmin/*.api.ts      Browser → API calls (axios). No types declared here.
pages/api/v1/superadmin/**       API routes: auth, validate input, call lib/*, shape JSON
lib/billing · lib/reports ·      Server business logic (pure rules + DB services)
lib/notifications · lib/gyms
types/*                          ALL shared types and interfaces
constants/*                      Labels, colours, help texts
lib/formatters.ts                Pure display helpers (money, dates, plural …)
```

Rules
- **Types live in `src/types`.** Components, pages, API clients and lib files import them; they never declare shared types inline. (Small one-off local types inside a single function are fine.)
- `src/types` never imports from `lib/` or `components/`.
- Old import paths still work: lib/api files and `BillingKit` re-export what used to live there.
- Formatting (₹, dates, "3 gyms", "5 min ago") comes from `lib/formatters.ts` — don't re-write helpers in pages.
- Wording that appears on several screens (status labels, ⓘ help texts, colours) comes from `constants/superAdmin.ts`.

## Types (`src/types`)

| File | What's in it |
|---|---|
| `billing.ts` | Billing domain: invoice/period status, payment input, upgrade quote, billing config. Used by server **and** UI. |
| `subscription.ts` | Subscription list/invoice/payment API shapes, renew/upgrade payloads. Re-uses `billing.ts`. |
| `gym.ts` | Gym API shapes, list params, owner login, create/update (validated) inputs. |
| `analytics.ts` | Period ranges, Revenue + Reports analytics responses. |
| `dashboard.ts` | Dashboard endpoint response. |
| `notification.ts` | Notification item, feed item, list query/response. |
| `settings.ts` | Settings page data + payloads. |
| `user.ts`, `plan.ts`, `auth.ts`, `report.ts`, `api.ts` | Users, plans, auth, CSV export, `ApiResponse<T>`. |
| `modals.ts` | Props for super-admin modals, drawers and panels. |
| `superAdminUi.ts` | UI-only types: tabs, filters, form error maps, small view models, `BadgeTone`. |
| `superAdminContext.ts` | Context shape (sidebar, unread count). |

## Components (`src/components/super-admin`)

| Folder | Contents |
|---|---|
| `analytics/` | `AnalyticsKit` barrel → `PeriodFilter`, `Indicators` (Badge, InfoTip, CompareText, Meter), `Panels` (NowPanel, SectionHead, ShareBars, PanelTabs, Empty), `StatusBar` (StatusBar, GymStatusBar) |
| `billing/` | `BillingKit` (method meta, payment flag, paid bar), invoice / record payment / reason / extend modals, `GymBillingPanel` |
| `dashboard/` | `DashboardParts` (CountUp, DashboardPanel) |
| `gyms/` | Add / Edit / Renew-upgrade modals, toggle/delete modals, owner password, list + detail parts |
| `plans/` | Plan form + feature editor modals |
| `users/` | Add user modal, role/status pills, avatar |
| `subscriptions/` | Billing tile and helpers for the subscriptions page |
| `settings/` | `SettingsKit` (Field, Panel, SaveBar, Stepper, PasswordInput, validators) + one file per section |
| `notifications/` | `NotificationKit` (row, icons) |
| `header/`, `sidebar/`, `shared/` | Topbar + bell dropdown + profile menu, sidebar + nav config, layout bits |

## Adding something new — checklist
1. New API shape? → add the type to the right `src/types/*.ts` file.
2. New endpoint? → `pages/api/v1/superadmin/...` (wrap with `withSuperAdminAuth`), business logic in `lib/<domain>`.
3. Client call? → method on the matching `lib/api/superadmin/*.api.ts`.
4. UI? → component in `components/super-admin/<feature>/`, page only composes it.
5. Repeated text/colour? → `constants/superAdmin.ts`. Repeated formatting? → `lib/formatters.ts`.
