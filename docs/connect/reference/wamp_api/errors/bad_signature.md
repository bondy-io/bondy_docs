# bondy.error.bad_signature
Bondy Connect does not return this error URI.

## Description
The condition is a call to [`bondy.user.change_password`](/connect/reference/wamp_api/user) that supplies the old password, when the old password does not match the stored one.

The caller receives `bondy.error.invalid_credentials` instead. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
