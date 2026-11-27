# Agentic IQ architecture

Agentic IQ is a Next.js 16 App Router application. Student and teacher layouts keep the existing React navigation, Tailwind styling, charts, and voice controls. Browser Web Speech APIs handle recognition and narration. [System diagram](system-architecture.mmd)

## Authentication and authorization

The browser submits email and password to the application’s same-origin API. The official Neon Auth Next.js server SDK creates the provider session and sends its managed cookies. Proxy handles protected page navigation and refresh where supported. Server pages and APIs validate the current Neon session and resolve the provider’s string-valued subject to a unique application profile. Roles come from that application profile. An unmapped identity has no access. [Authentication flow](authentication-flow.mmd)

The PostgreSQL connection uses a dedicated runtime login. Authenticated queries run with transaction-local application identity and role settings. Policies check student ownership and teacher membership in assigned classes. Demo class access also requires matching demo scope. Curriculum reads use a limited grant. The runtime cannot write roles, class memberships, or curriculum and cannot read stored answer keys. Administrative commands use a separate direct connection.

## Data and UI

All 11 application tables are represented in Drizzle. The application retains existing profile UUIDs and uses a unique nullable `auth_subject` during identity recreation. PostgreSQL generates new UUIDs with `gen_random_uuid()`. `is_demo` separates shared demo profiles from private users. `assessment_results.mastery_update` records the calculated outcome for safe retries. [Schema diagram](database-schema.mmd)

The student dashboard, revision queue, and recommendations read scoped learning records. Published lessons use the Neon catalog under the existing Learning Atlas. The instructor dashboard, roster, and learner audit read current records within the teacher’s owned classes. The Learning Atlas baseline, Concept Constellation, and sample analytics and learner profiles are explicit bundled fixtures. Teacher fixtures are shown only to the public demo teacher. The diagnostic prompts and initial MCQ are bundled. Existing stored questions and their keys are preserved for data integrity.

## Assessment and inference

Groq evaluates reasoning using the existing prompt, JSON format, model configuration, and inference settings. The server validates the structured evaluation and signs a short-lived receipt bound to the learner, concept, and submitted response. Submit validates the receipt, persists the assessment and mastery transition, and inserts a pending revision where required in one database transaction. The reasoning weighting stays at 70% with the existing confidence adjustment. Uncertain evaluations are retained without updating mastery. An assessment ID can be retried without reapplying mastery. The tutor keeps its existing server-side prompt and browser voice integration. [Assessment flow](assessment-flow.mmd) · [Adaptive learning flow](adaptive-learning-flow.mmd)
