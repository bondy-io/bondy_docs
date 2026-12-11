---
outline: [2,3]
---
# Session
A session is an authenticated two-way link between a client and the Router, established when a client attaches to a [Realm](/connect/reference/wamp_api/realm) and torn down when it detaches. All WAMP interaction — calls, registrations, publications, subscriptions — happens in the context of a session.

Key characteristics:

* A session is attached to exactly one realm for its entire lifetime.
* A session is authenticated on that realm, unless the realm allows the `anonymous` authmethod.
* A session is **stateful**: Bondy Connect holds the session's identity, transport, and routing state for as long as it is open, rather than treating each request as an independent, unauthenticated interaction.
* Sessions are not replicated across the cluster — a session lives on the node the client is connected to. `wamp.session.get` (below) is routed cluster-wide to the node that owns the requested session; the caller does not need to know which node that is.

## Types
### session{.datatype}

<DataTreeView :data="session" :maxDepth="10" />

[`bondy.session.self`](#retrieve-the-caller-s-own-session) returns this type extended with two additional fields, not present when a session is retrieved by [`wamp.session.get`](#retrieve-a-session):

<DataTreeView :data="sessionSelfExtra" :maxDepth="10" />

## Procedures

|Name|URI|
|:---|:---|
|[Retrieve the caller's own session](#retrieve-the-caller-s-own-session)|`bondy.session.self`|
|[Retrieve a session](#retrieve-a-session)|`wamp.session.get`|

### Retrieve the caller's own session
##### bondy.session.self() -> session() {.wamp-procedure}
Retrieves the calling session's own details — the same information returned in the WAMP `WELCOME` message, plus two extra fields not present in [`wamp.session.get`](#retrieve-a-session)'s result.

#### Call

##### Positional Args
None.

##### Keyword Args
None.

#### Result

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'session',
            'description' : 'The calling session, extended with _authroles and _meta (see below).'
        }
    })"
/>

##### Keyword Results
None.

#### Errors
Raises `bondy.error.not_found` if the call somehow has no associated session — a defensive case, since a `CALL` always originates from an active session in practice.

### Retrieve a session
##### wamp.session.get(session_id) -> session() {.wamp-procedure}
Retrieves the details of a session in the caller's realm. Bondy Connect routes the call to whichever node owns the session, so the caller does not need to track session-to-node placement itself. The procedure takes no realm argument; a call with extra positional arguments fails with `wamp.error.invalid_argument`.

#### Call
##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'string',
            'description' : 'The session identifier, as returned in the `session_guid` field of the session object\'s `authextra`. The integer `session` field is not accepted: a call with it fails with `wamp.error.no_such_session`.'
        }
    })"
/>

##### Keyword Args
None.

#### Result

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'session',
            'description' : 'The requested session (see the `session` type above).'
        }
    })"
/>

##### Keyword Results
None.

#### Errors
Raises `wamp.error.no_such_session` if no session with the given identifier exists on the realm, whether because it never existed, has since closed, or lived on a node that is currently unreachable. Raises the same error if the argument is not a `session_guid` string.

## Topics

Bondy Connect publishes these two events in the session's realm, on the topics `wamp.session.on_join` and `wamp.session.on_leave`.

##### wamp.session.on_join{.wamp-topic}
Published when a session opens.

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'session',
            'description' : 'The session that just joined (see the `session` type above).'
        }
    })"
/>

##### Keyword Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        'session_guid':{
            'type': 'string',
            'description' : 'The internal, node-hash-qualified session identifier Bondy Connect uses for cluster-wide routing.'
        }
    })"
/>

### wamp.session.on_leave{.wamp-topic}
Published when a session closes, whether by client disconnect, explicit `GOODBYE`, or the router terminating it.

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'id',
            'description' : 'The external (client-facing) session identifier.'
        },
        '1':{
            'type': 'string',
            'description' : 'The session\'s authid. For an anonymous session, Bondy Connect generates a unique authid when the session opens.'
        },
        '2':{
            'type': 'string',
            'description' : 'The session\'s authrole.'
        }
    })"
/>

##### Keyword Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        'session_guid':{
            'type': 'string',
            'description' : 'The internal, node-hash-qualified session identifier Bondy Connect uses for cluster-wide routing.'
        }
    })"
/>

## See also

- [Registry Routing (RIB)](/connect/concepts/registry_routing) — how session lifecycle events feed cluster-wide routing.
- [Realm](/connect/reference/wamp_api/realm) — the administrative domain every session attaches to.

<script>
export default {
    data() {
        return {
            session: `{
                "session" : {
                    "description": "The session's external (client-facing) identifier, as sent in the WAMP WELCOME message.",
                    "type": "id",
                    "required": true,
                    "mutable": false
                },
                "authid" : {
                    "description": "The identity the session authenticated as.",
                    "type": "string",
                    "required": true,
                    "mutable": false
                },
                "authmethod" : {
                    "description": "The authentication method used to establish the session, e.g. \`cryptosign\`, \`wampcra\`, \`ticket\`, \`anonymous\`.",
                    "type": "string",
                    "required": true,
                    "mutable": false
                },
                "authprovider" : {
                    "description": "The identity provider that authenticated the session. Always \`com.leapsight.bondy\` for Bondy Connect's built-in security store.",
                    "type": "string",
                    "required": true,
                    "mutable": false
                },
                "authrole" : {
                    "description": "The groups of the session in one string, joined with commas: the group the client asked for, or every group of the user. Null when the session has no group.",
                    "type": "string",
                    "required": false,
                    "mutable": false
                },
                "authextra" : {
                    "description": "Extra authentication context: \`session_guid\` (the internal, node-hash-qualified session identifier used for cluster-wide routing), \`node\` (the node the session is attached to) and, for a session that is not anonymous, \`meta\` (the user's metadata).",
                    "type": "dict",
                    "required": true,
                    "mutable": false
                },
                "transport" : {
                    "description": "Transport-level information: the peer's \`peername\` (address and port). An internal session that has no socket has an empty map.",
                    "type": "dict",
                    "required": true,
                    "mutable": false
                }
            }`,
            sessionSelfExtra: `{
                "_authroles" : {
                    "description": "The groups of the session, as a list. \`authrole\` reports the same groups in one string.",
                    "type": "array",
                    "required": true,
                    "mutable": false
                },
                "_meta" : {
                    "description": "The user's metadata, taken from \`authextra.meta\`. An empty map for an anonymous session.",
                    "type": "dict",
                    "required": true,
                    "mutable": false
                }
            }`
        }
    }
}
</script>