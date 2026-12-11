# bondy.error.invalid_datatype
Bondy Connect does not return this error URI.

## Description
The condition is an argument whose value does not have the data type that the procedure requires.

The caller receives [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) instead. Before 1.3.0, Bondy Connect returned `bondy.error.unknown_error`. In that error, `code` is `invalid_datatype`. `details.key` names the property and `details.value` holds the value, as text. `description` names the data type that the property requires.
