# Local Markdown issue tracker

Specs and tickets live in `.scratch/`. Use one directory per feature.

## Publish a spec or ticket

- Save the feature spec at `.scratch/<feature-slug>/spec.md`.
- Save each implementation ticket in its own file at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`.
- Create parent directories as needed.

## Read or update a ticket

- Read the file at the referenced path. For an issue number, look for that number within the feature's `issues/` directory.
- Record triage state in a `Status:` line near the top. Use the strings in [Triage labels](triage-labels.md).
- Append comments and conversation history under `## Comments` at the bottom of the file.

## Wayfinding operations

- Keep the Notes, Decisions-so-far, and Fog sections in the map at `.scratch/<effort>/map.md`.
- Save each child ticket at `.scratch/<effort>/issues/<NN>-<slug>.md`, numbered from `01`, with the question in the body. Record `research`, `prototype`, `grilling`, or `task` in `Type:`. Use `Status:` to record `claimed` or `resolved`.
- Record dependencies on a `Blocked by: NN, NN` line. A ticket is unblocked when every listed ticket is `resolved`.
- Pick the lowest-numbered open, unblocked, and unclaimed ticket in the effort's `issues/` directory. Save `Status: claimed` before starting work.
- To resolve a ticket, append the answer under `## Answer` and set `Status: resolved`. Add a short summary and a link to the ticket under Decisions-so-far in the map.
