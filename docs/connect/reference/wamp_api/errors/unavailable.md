# bondy.error.unavailable
When one or more cluster nodes could not be reached to confirm the result of a cluster-wide request, or when a listener could not reopen its listening socket and stays suspended.

## Description
Some procedures — for example [`wamp.registration.get`](/connect/reference/wamp_api/registration#get-a-registration) or [`bondy.registration.callee.list`](/connect/reference/wamp_api/registration#list-callees) — answer a question that only makes sense cluster-wide, by asking every node that might hold the answer. When a node that could hold it does not respond in time, Bondy Connect cannot tell whether the resource exists there or not, so it raises this error instead of a false "not found". Retry; a failure that keeps repeating points to a node or network problem rather than a missing resource.

The [listener procedures](/connect/reference/wamp_api/#listener-procedures) and the [Certificate Manager](/connect/reference/wamp_api/cert_manager) procedures that change a listener raise it when a listener could not reopen its listening socket, for example because another process holds its port. The listener stays suspended and accepts no new connection. `details.listeners` names each such listener with its reason. Resolve the reason, then call `bondy.listener.resume`. Retrying the change does not resume the listener.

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
            'description': 'unavailable'
        },
        'description': {
            'type': 'string',
            'description': 'The error description'
        },
        'message': {
            'type': 'string',
            'description': 'The error message'
        }
	})"
/>
