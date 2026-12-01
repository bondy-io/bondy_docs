# bondy.error.import_in_progress
Bondy Connect does not return this error URI.

## Description
The condition is a call to [`bondy.export.create`](/connect/reference/wamp_api/export) or [`bondy.export.import`](/connect/reference/wamp_api/export) while an import runs on the node. A node runs one export or import at a time.

The caller receives [`bondy.error.conflict`](/connect/reference/wamp_api/errors/conflict) instead. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

Call [`bondy.export.status`](/connect/reference/wamp_api/export) to see whether an export or import runs.
