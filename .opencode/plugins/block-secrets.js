import { spawnSync } from 'node:child_process';
import { fileURLToPath, URL } from 'node:url';

// Stops OpenCode agents from reading or writing credentials. The rules live in .claude/hooks/block-secrets.py,
// shared with Claude Code. Uses the OpenCode V2 plugin shape (`{ id, setup }`).
const guard = fileURLToPath(new URL('../../.claude/hooks/block-secrets.py', import.meta.url));
const projectRoot = fileURLToPath(new URL('../../', import.meta.url));

export default {
  id: 'tabletune.block-secrets',
  async setup(ctx) {
    await ctx.tool.hook('execute.before', event => {
      const input = event.input ?? {};
      const result = spawnSync('python3', [guard], {
        input: JSON.stringify({ tool_name: event.tool, tool_input: input, cwd: input.workdir ?? projectRoot }),
        encoding: 'utf8',
        timeout: 15_000,
      });
      // Anything but a clean pass blocks the call, including a missing or crashing guard
      if (result.status !== 0) throw new Error(result.stderr?.trim() || 'Blocked: the credential guard could not run.');
    });
  },
};
