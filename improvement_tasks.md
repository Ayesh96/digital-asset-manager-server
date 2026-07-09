# Managed Improvement Tasks

This file contains the tasks identified during the codebase audit to improve manageability and scalability.

## Tasks

### 1. Standardization of Coding Style
- [ ] Refactor `src/api/folders` module to use Classes (Controller and Service) for consistency with other modules.
- [ ] Ensure all controllers follow the `async/await` with `try/catch` next(error) pattern consistently.

### 2. Configuration & Entry Point Cleanup
- [ ] Remove duplicate CORS configuration. Use `src/index.ts` as the single source for CORS settings.
- [ ] Remove root-level `index.ts` and `routes.ts` as they contain redundant/outdated logic.
- [ ] Consolidate all route mounting into `src/api/index.ts`.

### 3. Interface & Type Management
- [ ] Create a central `src/types` directory for shared TypeScript interfaces and types.
- [ ] Move common Drizzle-inferred types from `schema.ts` to a more accessible location if they are used widely across modules.
- [ ] Ensure all API request/response bodies have corresponding TypeScript interfaces or Zod schemas.

### 4. Code Organization
- [ ] Standardize the location of Enums (e.g., move `WorkflowStatus` to a shared enums directory if used in multiple layers).
- [ ] Review `src/core` and ensure utilities are properly categorized.

### 5. Cleanup
- [ ] Remove unused scripts and configurations from the root directory.
- [ ] Update `package.json` scripts if necessary to reflect the new entry points.
