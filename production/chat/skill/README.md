# Deployment Skills

Place shared deployment skills in this directory. Each skill should live in its own folder with a
`SKILL.md` file, for example:

```text
skill/
  my-shared-skill/
    SKILL.md
    references/
      notes.md
```

These skills are loaded at server startup, exposed read-only to all users with Skills enabled, and
are not persisted as Skill documents in MongoDB.

## Chatrix profile skills

This deployment includes 280 on-demand skills converted from the local Codex agent profiles in `~/.codex/agents`. Each skill is available in the Skills catalog and can be selected for an agent; the full instruction body is loaded only when that skill is invoked. The source profiles remain on the developer machine.
