# wamp.error.no_such_principal
When the given authid does not exist.

## Description
The request failed because the authid provided does not exist.

##### Positional Results
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
        0: {
            'type': 'string',
            'description': 'The error message'
        }
	})"
/>

##### Keyword Results
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
        'code': {
            'type': 'string',
            'description': 'wamp.error.no_such_principal'
        },
        'description': {
            'type': 'string',
            'description': 'The error description'
        },
        'message': {
            'type': 'string',
            'description': 'The error message'
        },
        'details': {
            'type': 'object',
            'description': 'Holds authid, the authid that does not exist, when Bondy Connect knows it. authid also appears at the top level.'
        }
	})"
/>