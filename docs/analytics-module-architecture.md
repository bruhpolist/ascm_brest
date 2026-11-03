# ExtBel Analytics module architecture

ExtBel IoT Platform is treated as a host platform with separately integrated modules. In this repository the first split is between ExtBel Scada and ExtBel Analytics.

## Client boundary

- `client/src/modules/analytics` is the public module boundary for ExtBel Analytics.
- The module exports route-level pages, settings contracts and presets.
- Analytical widgets, APIs, models, UI blocks, export helpers and integration screens live under `client/src/modules/analytics`.
- Other client modules must import Analytics functionality through `client/src/modules/analytics/index.ts` or through the platform module registry in `client/src/modules/index.ts`.
- `/analytics` is the primary route for the module.
- `/statistics` remains as a legacy compatibility route and is hidden from the sidebar.
- `/analytics/settings` is the admin configuration surface for selecting industry presets, visible tabs and page/widget composition.
- Analytics pages are rendered through a widget registry, so the saved page config controls which blocks appear in each tab and in what order.

## Server boundary

- `server/src/modules/analytics/index.ts` is the backend entrypoint for ExtBel Analytics. It exposes the service manifest, registers HTTP routers and starts module workers.
- `server/src/modules/analytics/router.ts` owns the `/api/analytics/*` namespace.
- AI analysis services and the scheduler live inside `server/src/modules/analytics`.
- `server/src/modules/index.ts` is the single server integration point for registering module routers and starting module workers.
- AI uses durable PostgreSQL jobs and a three-hour Europe/Minsk schedule; run returns 202 and status is available at `/api/analytics/ai-analysis/status`.
- AI analysis endpoints are exposed through `/api/analytics/ai-analysis/latest` and `/api/analytics/ai-analysis/run`.
- The old `/api/statistics/ai-analysis/*` endpoints remain available while clients migrate.
- `analytics_module_settings` stores module configuration as JSONB. This allows project-specific page and widget layouts without schema churn.
- The module still runs in the host API process, but it is microservice-ready: routes, workers, storage ownership and realtime events are declared in the Analytics service manifest.

## Integration model

- A host system integrates ExtBel Analytics by mounting the client route and the `/api/analytics` server router.
- Industry presets currently cover `energy` and `water`.
- Widget/page configuration is intentionally data-driven so a super admin can select only the blocks needed for a customer system.
- Shared operational entities such as repairs, warnings and telemetry can later be moved behind adapter interfaces when Analytics is deployed as a standalone microservice.

## Developer docs

- `docs/analytics/README.md` describes frontend/backend ownership, API, data sources and integration rules.
- `docs/analytics/AI_AGENT.md` is a handoff guide for the next AI agent: file map, data models, AI pipeline and safe-change rules.

## Next extraction steps

1. Split the legacy `/api/statistics/ai-analysis/*` aliases after clients migrate to `/api/analytics/*`.
2. Extend the existing atomic KPI/widget registry when a new standalone metric is needed.
3. Add integration adapters for customer data sources: DB/API, OPC/SCADA gateway, MQTT and batch imports.
4. Extend the existing builder and durable AI job tests when contracts change.
