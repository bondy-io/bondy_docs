# bondy.error.malformed
Bondy Connect does not return this error URI.

## Description
The condition is a `cursor` keyword argument that does not decode as a pagination cursor.

The caller receives [`wamp.error.invalid_argument`](/connect/reference/wamp_api/errors/wamp_invalid_argument) instead, and `details.reason` is `malformed`. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

This applies to the paginated registry procedures, for example [`bondy.registration.list`](/connect/reference/wamp_api/registration#list-registrations-paginated). [`bondy.alarm.history`](/connect/reference/wamp_api/alarm) answers the same condition in the same way. Restart from the first page: omit `cursor`.
