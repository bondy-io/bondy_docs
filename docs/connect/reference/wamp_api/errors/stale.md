# bondy.error.stale
Bondy Connect does not return this error URI.

## Description
The condition is a `cursor` keyword argument that decodes, but that another procedure, other arguments, another realm or an incompatible release minted.

The caller receives [`wamp.error.invalid_argument`](/connect/reference/wamp_api/errors/wamp_invalid_argument) instead, and `details.reason` is `stale`. Before 1.3.0, the registry procedures (`bondy.registration.*` and `bondy.subscription.*`) returned `bondy.error.internal_error`.

This applies to every paginated `bondy.*` procedure and to the Admin HTTP API routes that call one, where it answers `400`. See [Pagination](/connect/reference/wamp_api/pagination#a-refused-cursor). The client restarts from the first page, without `cursor`.
