# bondy.error.unknown_group
Bondy Connect does not return this error URI.

## Description
The condition is a group operation, such as [`bondy.group.update`](/connect/reference/wamp_api/group) or [`bondy.group.delete`](/connect/reference/wamp_api/group), on a group that does not exist in the realm.

The caller receives [`bondy.error.not_found`](/connect/reference/wamp_api/errors/not_found) instead. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
