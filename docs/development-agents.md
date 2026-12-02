# Specialized development agents

Furniture development also includes a [geometry and stock reviewer for OpenCode](../.opencode/agents/furniture-review.md) and a [studio reviewer for Claude Code](../.claude/agents/mark-studio-review.md). Invoke them in the corresponding host with the project open. Both profiles inherit the model selected there. Their reference library is [Workshop ideas](workshop-ideas.md). Configuration references: [OpenCode agents](https://opencode.ai/docs/agents/) and [Claude Code subagents](https://code.claude.com/docs/en/sub-agents).

The repository includes three original GitHub Copilot custom-agent profiles in `.github/agents`: WOW security reviewer, WOW calls and chat engineer, and Mark invoice delivery engineer. They focus on this application's real code, permission model and verification commands.

The profile schema and portable tool aliases follow [GitHub's custom agents configuration reference](https://docs.github.com/en/copilot/reference/custom-agents-configuration), checked on 2026-11-28. Each profile inherits the model selected by its compatible host. No third-party executable agent package or external MCP server is installed by these files.

Use a profile from the agent selector in a compatible Copilot environment for a bounded task. Profiles are instructions for that environment; committing them does not start background workers, purchase a subscription, configure a model API key, or increase this application's runtime capacity.

Give implementation and review to separate specialists. Share the exact branch or commit, reproduction, allowed files and expected result. The final release owner reconciles findings, verifies the exact published tree and records outstanding operational dependencies. Existing user authorization remains the authority for external actions.
