"""A standalone Python 3 checker for a Codex PreToolUse event."""

import json, sys


def accepted(event, model, effort):
    params = event.get("tool_input") if isinstance(event, dict) else None
    return (
        bool(model and effort)
        and isinstance(params, dict)
        and params.get("model") == model
        and params.get("reasoning_effort") == effort
        and params.get("fork_turns") == "none"
    )


def main():
    model, effort = (sys.argv[1:] + ["", ""])[:2]
    try:
        raw = sys.stdin.buffer.read(8 * 1024 * 1024 + 1)
        if len(raw) <= 8 * 1024 * 1024 and accepted(json.loads(raw), model, effort):
            return
    except (OSError, ValueError, UnicodeError, RecursionError):
        pass
    reason = f"Retry spawn_agent with fork_turns=none, model={model} and reasoning_effort={effort}. Include the task context in message."
    print(
        json.dumps(
            {
                "hookSpecificOutput": {
                    "hookEventName": "PreToolUse",
                    "permissionDecision": "deny",
                    "permissionDecisionReason": reason,
                }
            }
        )
    )


if __name__ == "__main__":
    main()
