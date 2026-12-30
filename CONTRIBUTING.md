# Contributing

1. Follow the installation steps in the [README](README.md).
2. Put code where it belongs: calculations in `src/domain`, database and API work in `src/server`, outside systems in `src/integrations`, screens in `src/components`.
3. Before a pull request, run:

   ```bash
   npm run typecheck && npm run lint && npm test && npm run test:integration && npm run build
   ```

## Rules

- **Permissions are enforced in SQL.** A new table needs Row Level Security, a policy, and a line in `tests/integration/access.test.ts`.
- **Never edit a migration that has been deployed.** Add a new one, then run `npm run db:types`.
- **AI never supplies figures.** Calculate them in `src/domain`, then let Claude explain them.
- **Never show a status that was not earned.** "Connected" requires a successful live call.
- **No secrets in the repository.** New variables go into `.env.example` without a value.
- Mark a known shortcut with `// shortcut: <limit>, <when to change it>`.
