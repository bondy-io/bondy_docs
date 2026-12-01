# bondy.error.no_such_groups
Bondy Connect does not return this error URI.

## Description
The condition is a user or group that names a group that does not exist in the realm or in its prototype. [`bondy.user.add`](/connect/reference/wamp_api/user), [`bondy.user.update`](/connect/reference/wamp_api/user), [`bondy.group.add`](/connect/reference/wamp_api/group) and [`bondy.group.update`](/connect/reference/wamp_api/group) check this condition.

The caller of a procedure that meets this condition receives `wamp.error.no_such_role` instead, and `details.groups` names the groups. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
