---
outline: [2,3]
related:
    - text: WAMP API
      type: WAMP API Reference
      link: /connect/reference/wamp_api/index
      description: The administration procedures and the WAMP Meta API.
    - text: Admin HTTP API
      type: HTTP API Reference
      link: /connect/reference/http_api/index
      description: The HTTP routes that call the administration procedures, with `_limit` and `_cursor`.
---

# Pagination
Every `bondy.*` procedure that returns a collection returns one page of it. A call without `limit` gets the first page, never the whole collection. The Admin HTTP API routes that call these procedures return the same page. This reference describes the page, the arguments that select it, and the rules a client follows to read a collection to its end.

Pagination is keyset pagination. Each page carries an opaque **cursor** that names where the page ended. To read the next page, the client calls the procedure again with the same arguments and that cursor.

Pagination applies from Bondy Connect 1.3.0. Before 1.3.0, most of these procedures returned the whole collection in one result.

## The page
The result of a paginated procedure has one positional argument: the page. It has no keyword results.

<DataTreeView :data="page" :maxDepth="10" />

`cursor` is present only when `has_more` is `true`. A page with `has_more` set to `false` is the last page.

Some procedures put more entries in the page, beside `values`. Bondy Connect sends these entries on every page, not only on the first:

|Procedure|Entries beside `values`|
|:---|:---|
|[`bondy.alarm.history`](/connect/reference/wamp_api/alarm)|`not_reached`: the nodes the walk asked for history and did not hear from. It accumulates, so the last page names every node the walk missed.|
|[`bondy.alarm.list`](/connect/reference/wamp_api/alarm)|`nodes`: the `answered` and `silent` node lists. Every page reads the alarms again from every node, so every page has its own `nodes`.|
|[`bondy.cluster.connections`](/connect/reference/wamp_api/cluster)|`node`: the name of the node that answers.|
|[`bondy.task.catalogue`](/connect/reference/wamp_api/task)|`vocabularies` and `out_of_scope`.|

## Selecting a page
A paginated procedure takes two keyword arguments. Its positional arguments do not change.

<DataTreeView :data="kwargs" :maxDepth="10" />

### Page size
`limit` defaults to 100, and its maximum is 1000. Bondy Connect does not refuse a bad `limit`. A value that is not a positive integer or a string of decimal digits uses the default. A value greater than the maximum also uses the default, not the maximum.

The registry procedures take their bounds from the registry, not from the shared bounds above. The registry's default is also 100 and its maximum is also 1000. `bondy.conf` has no option for either. The registry procedures are:

- `bondy.registration.list`
- `bondy.registration.match`
- `bondy.registration.callee.list`
- `bondy.registration.list_callees`
- `bondy.subscription.list`
- `bondy.subscription.match`
- `bondy.subscription.list_subscribers`

### Cursor
A cursor is opaque. A client sends a cursor back exactly as it received it. The client does not read, build or change a cursor.

A cursor is valid only for the procedure and the positional arguments that returned it, including the realm URI. A cursor of `bondy.user.list` for one realm is not valid for `bondy.user.list` in another realm, or for `bondy.group.list` in the same realm. A cursor that an incompatible release minted is also not valid.

A cursor is base64url text with no padding. It holds only the characters `A`–`Z`, `a`–`z`, `0`–`9`, `-` and `_`. A client can put it in an HTTP query string without escaping it. Before 1.3.0, a cursor used the standard base64 alphabet. Bondy Connect refuses a cursor from an earlier release that holds `+`, `/` or `=`.

### A refused cursor
Bondy Connect refuses a cursor with [`wamp.error.invalid_argument`](/connect/reference/wamp_api/errors/wamp_invalid_argument). The error's `details.reason` tells why:

|`details.reason`|Condition|
|:---|:---|
|`stale`|The cursor decodes, but another procedure, other arguments, another realm or an incompatible release minted it.|
|`malformed`|The cursor is not a string, it does not decode as a cursor (for example a cursor from a release before 1.3.0 that holds `+`, `/` or `=`), or it names a position that the procedure does not make.|

Both reasons have the same remedy: the client starts again from the first page, without `cursor`. Bondy Connect has no fallback for a refused cursor, as it has for `limit`, because it cannot guess a resume position. Over the Admin HTTP API, the route answers `400` to a refused cursor.

## Changes between pages
Pages are not a snapshot. Bondy Connect reads each page when it receives the call. An entry that is added or removed between two calls can be missing from the pages, or can appear in them. An entry that is present for the whole walk appears exactly once.

The member procedures are the exception:

- `bondy.registration.callee.list`
- `bondy.registration.list_callees`
- `bondy.subscription.list_subscribers`

Each value of a member procedure is `{node, session_id}`. These procedures page the registry's entries and report the sessions of those entries. As a result, the same session can appear on more than one page.

A page of a member procedure can hold fewer than `limit` values, or none, while `has_more` is `true`. A client keeps reading until `has_more` is `false`.

[`bondy.alarm.history`](/connect/reference/wamp_api/alarm) can also return a short or empty page while `has_more` is `true`, because it walks the nodes one at a time. With progressive results, `bondy.alarm.history` streams the whole history and takes no cursor.

## Order
Each procedure has a fixed order, which its reference page states. The order of users, groups, sources and realms follows the storage shards, not the name. This order lets one walk read each entry once. The collections that Bondy Connect holds in memory, such as API specifications, interfaces and cluster members, are in order of their id or name.

## Over HTTP
The Admin HTTP API routes that call a paginated procedure take the query parameters `_limit` and `_cursor`. Bondy Connect passes them to the procedure as `limit` and `cursor`. The response body is the page.

```
GET /realms/com.example/users?_limit=50
GET /realms/com.example/users?_limit=50&_cursor=<cursor>
```

A request without `_limit` gets the default page size. A request without `_cursor` gets the first page. [Admin HTTP API](/connect/reference/http_api/index#paginated-routes) lists the routes.

## Paginated procedures

|Procedure|Order of `values`|
|:---|:---|
|[`bondy.realm.list`](/connect/reference/wamp_api/realm)|Storage shard order.|
|[`bondy.realm.grants`](/connect/reference/wamp_api/grant#list-grants-of-the-realm)|By role, then by resource URI and match policy.|
|[`bondy.user.list`](/connect/reference/wamp_api/user)|Storage shard order.|
|[`bondy.user.grants`](/connect/reference/wamp_api/grant#list-grants-of-the-user)|By resource URI, then match policy.|
|[`bondy.group.list`](/connect/reference/wamp_api/group)|The `anonymous` group first, on the first page only, then storage shard order.|
|[`bondy.group.grants`](/connect/reference/wamp_api/grant#list-grants-of-the-group)|By resource URI, then match policy.|
|[`bondy.source.list`](/connect/reference/wamp_api/source)|Storage shard order.|
|[`bondy.source.match`](/connect/reference/wamp_api/source)|By realm, then storage order.|
|[`bondy.registration.list`](/connect/reference/wamp_api/registration)|Node, then entry.|
|[`bondy.registration.match`](/connect/reference/wamp_api/registration)|Node, then entry.|
|[`bondy.registration.callee.list`](/connect/reference/wamp_api/registration)|Node by node across pages. Within a page, by node, then by session ID. A member procedure.|
|[`bondy.registration.list_callees`](/connect/reference/wamp_api/registration)|Node by node across pages. Within a page, by node, then by session ID. A member procedure.|
|[`bondy.subscription.list`](/connect/reference/wamp_api/subscription)|Node, then entry.|
|[`bondy.subscription.match`](/connect/reference/wamp_api/subscription)|Node, then entry.|
|[`bondy.subscription.list_subscribers`](/connect/reference/wamp_api/subscription)|Node by node across pages. Within a page, by node, then by session ID. A member procedure.|
|[`bondy.http_gateway.api.list`](/connect/reference/wamp_api/api_gateway)|By id.|
|[`bondy.interface.list`](/connect/reference/wamp_api/interface)|By id.|
|[`bondy.mcp.overlay.list`](/connect/reference/wamp_api/mcp)|By id.|
|[`bondy.router.bridge.list`](/connect/reference/wamp_api/bridge_relay)|By name.|
|[`bondy.mail.relay.list`](/connect/reference/wamp_api/mail)|By name.|
|[`bondy.cluster.members`](/connect/reference/wamp_api/cluster)|By node name.|
|[`bondy.cluster.connections`](/connect/reference/wamp_api/cluster)|A fixed order.|
|[`bondy.alarm.list`](/connect/reference/wamp_api/alarm)|By node, then alarm id.|
|[`bondy.alarm.catalogue`](/connect/reference/wamp_api/alarm)|By id pattern.|
|[`bondy.alarm.history`](/connect/reference/wamp_api/alarm)|Node by node, newest first within a node.|
|[`bondy.task.catalogue`](/connect/reference/wamp_api/task)|By task id.|

The `wamp.*` procedures of the WAMP Meta API are not paginated: the WAMP specification fixes their result shapes. Bondy Connect caps each of their enumerations instead. Past the cap, the procedure raises [`bondy.error.too_many_results`](/connect/reference/wamp_api/errors/too_many_results).

<script>
export default {
    data() {
        return {
            page: `{
                "values" : {
                    "description": "The entries of this page, in the procedure's order. The entry type is the procedure's, for example a \`user\` for \`bondy.user.list\`.",
                    "type": "array",
                    "required": true,
                    "mutable": false
                },
                "has_more" : {
                    "description": "Whether more entries follow this page.",
                    "type": "boolean",
                    "required": true,
                    "mutable": false
                },
                "cursor" : {
                    "description": "The opaque cursor to pass as the \`cursor\` keyword argument for the next page. Present only when \`has_more\` is \`true\`.",
                    "type": "string",
                    "required": false,
                    "mutable": false
                }
            }`,
            kwargs: `{
                "limit" : {
                    "description": "The largest number of entries the page holds. An integer, or a string of decimal digits such as \`\\"50\\"\`. Defaults to 100; the maximum is 1000. A value that is out of range or not a number uses the default.",
                    "type": "integer",
                    "required": false,
                    "mutable": false
                },
                "cursor" : {
                    "description": "The \`cursor\` of the previous page, exactly as received. Omit it to read the first page.",
                    "type": "string",
                    "required": false,
                    "mutable": false
                }
            }`
        }
    }
}
</script>
