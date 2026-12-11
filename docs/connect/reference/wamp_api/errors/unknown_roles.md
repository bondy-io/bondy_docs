# bondy.error.unknown_roles
Bondy Connect does not return this error URI.

## Description
The condition is a call to [`bondy.grant.create`](/connect/reference/wamp_api/grant) or [`bondy.grant.revoke`](/connect/reference/wamp_api/grant) that names a role that is neither a user nor a group of the realm.

The caller receives `wamp.error.no_such_role` instead, and `details.roles` names the roles. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
