# bondy.error.no_such_users
Bondy Connect does not return this error URI.

## Description
The condition is a call to [`bondy.source.add`](/connect/reference/wamp_api/source) whose `usernames` names a user that does not exist.

The caller receives [`wamp.error.no_such_principal`](/connect/reference/wamp_api/errors/wamp_no_such_principal) instead, and `details.usernames` names the users. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
