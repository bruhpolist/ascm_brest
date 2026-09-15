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

- `server/src/modules/analytics/router.ts` owns the `/api/analytics/*` namespace.
- AI analysis services and the scheduler live inside `server/src/modules/analytics`.
- `server/src/modules/index.ts` is the single server integration point for registering module routers and starting module workers.
- AI analysis endpoints are exposed through `/api/analytics/ai-analysis/latest` and `/api/analytics/ai-analysis/run`.
- The old `/api/statistics/ai-analysis/*` endpoints remain available while clients migrate.
- `analytics_module_settings` stores module configuration as JSONB. This allows project-specific page and widget layouts without schema churn.

## Integration model

- A host system integrates ExtBel Analytics by mounting the client route and the `/api/analytics` server router.
- Industry presets currently cover `energy` and `water`.
- Widget/page configuration is intentionally data-driven so a super admin can select only the blocks needed for a customer system.
- Shared operational entities such as repairs, warnings and telemetry can later be moved behind adapter interfaces when Analytics is deployed as a standalone microservice.

## Next extraction steps

1. Split the legacy `/api/statistics/ai-analysis/*` aliases after clients migrate to `/api/analytics/*`.
2. Add granular KPI-card widgets so a user can place a single metric instead of the whole summary grid.
3. Add integration adapters for customer data sources: DB/API, OPC/SCADA gateway, MQTT and batch imports.
4. Add module-level tests for Analytics settings normalization, widget registry composition and AI-analysis endpoints.
