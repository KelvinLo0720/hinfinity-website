H Infinity Cohort 02 — Applications Closed update

Confirmed deadline: 14 Nov 2026.
From 15 Nov 2026, public state should be Applications Closed.

Included full replacement files:
- lib/application-form-config.ts
- app/apply/page.tsx
- components/application-closed-notice.tsx

PATCH-INSTRUCTIONS.txt covers the remaining public CTAs and the critical server-side submit gate.

Important: changing copy alone is not enough. app/api/application/submit/route.ts must reject production submissions after deadline. APPLICATION_TEST_MODE=true remains exempt for internal testing.
