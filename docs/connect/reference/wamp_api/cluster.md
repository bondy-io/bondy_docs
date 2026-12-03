---
outline: [2,3]
related:
    - text: Clustering
      type: Concept
      link: /connect/concepts/clustering
      description: Masterless clustering, peer discovery, and state replication.
    - text: Running a Cluster
      type: Guide
      link: /connect/guides/deployment/running_a_cluster
      description: Form and grow a Bondy Connect cluster using automatic peer discovery.
    - text: Cluster Configuration Reference
      type: Reference
      link: /connect/reference/configuration/cluster
      description: Configure cluster formation, peer discovery, and TLS.
---
# Cluster

A cluster forms and grows through Partisan's automatic peer discovery, configured entirely through `bondy.conf` — see [Running a Cluster](/connect/guides/deployment/running_a_cluster) — not through a WAMP procedure. This page covers the procedures and topics that let a session observe cluster membership and connectivity.

**Every procedure on this page is master realm only.** A call from any other realm fails with `wamp.error.not_authorized`. `bondy.cluster.info` answers this node's `node_spec`, which carries its listen addresses and ports.

## Procedures

|Name|URI|
|:---|:---|
|[Retrieve cluster members](#retrieve-cluster-members)|`bondy.cluster.members`|
|[Retrieve cluster info](#retrieve-cluster-info)|`bondy.cluster.info`|
|[List peer connections](#list-peer-connections)|`bondy.cluster.connections`|
|[Remove a node from the cluster](#remove-a-node-from-the-cluster)|`bondy.cluster.leave`|
|[Read the authentication fence](#read-the-authentication-fence)|`bondy.cluster.auth_fence.get`|
|[Set the isolation policy](#set-the-isolation-policy)|`bondy.cluster.auth_fence.set`|

### Retrieve cluster members
##### bondy.cluster.members() -> page(string) {.wamp-procedure}
Master realm only. Returns every node Partisan considers part of the cluster's membership, whether or not this node currently has a live connection to it. Compare against [`bondy.cluster.info`](#retrieve-cluster-info)'s `nodes` field, which lists only nodes this node is presently connected to — during a partition, `members` still lists a partitioned-away node; `info`'s `nodes` does not.

The result is a [page](/connect/reference/wamp_api/pagination). Its `values` are **sorted** by nodename and free of duplicates, so two walks against a settled cluster return identical lists and a client may diff them directly.

The membership is read from a lock-free table rather than asked of the process that maintains it, so this procedure answers even while that process is busy — which is exactly when an operator asks who is in the cluster.

#### Call

##### Positional Args
None.

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000.

#### Result

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'page(string)',
            'description' : 'A page whose `values` are the nodenames of the members of the cluster, e.g. [\'bondy1@127.0.0.1\']. Before 1.3.0, this procedure returned the list itself.'
        }
    })"
/>

##### Keyword Results
None.

#### Errors

| Error | When |
|---|---|
| `wamp.error.not_authorized` | Called from a realm other than the master realm. |
| `wamp.error.invalid_argument` | `cursor` is not a cursor of this procedure. `details.reason` is `stale` or `malformed`. The client restarts from the first page. |

### Retrieve cluster info
##### bondy.cluster.info() -> map() {.wamp-procedure}
Master realm only. Returns this node's own Partisan node specification together with the nodes it currently has a live connection to. The specification names the addresses and ports this node accepts peer connections on, which is why it is not a tenant-visible procedure.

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
            'type': 'object',
            'description': 'This node\'s cluster info.',
            'properties': {
                'node_spec': {
                    'type': 'object',
                    'description': 'This node\'s own Partisan node specification.',
                    'properties': {
                        'name': { 'type': 'string', 'description': 'This node\'s nodename.' },
                        'listen_addrs': {
                            'type': 'array',
                            'description': 'The addresses this node accepts peer connections on.',
                            'items': {
                                'type': 'object',
                                'properties': {
                                    'ip': { 'type': 'string' },
                                    'port': { 'type': 'integer' }
                                }
                            }
                        }
                    }
                },
                'nodes': {
                    'type': 'array',
                    'description': 'The nodenames this node currently has a live Partisan connection to — a subset of bondy.cluster.members during a partition.',
                    'items': { 'type': 'string' }
                }
            }
        }
    })"
/>

##### Keyword Results
None.

#### Errors

| Error | When |
|---|---|
| `wamp.error.not_authorized` | Called from a realm other than the master realm. |

## Topics

Bondy Connect republishes Partisan's own connection-level events as WAMP events on the Master Realm, so a session can observe connectivity changes in real time rather than polling [`bondy.cluster.info`](#retrieve-cluster-info).

##### bondy.cluster.connection.up{.wamp-topic}
Published whenever this node's Partisan connection to a peer comes up — including the first connection to a newly joined node, and a reconnection after a transient network issue.

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'string',
            'description' : 'This node\'s own nodename.'
        },
        '1':{
            'type': 'string',
            'description' : 'The peer node the connection came up with.'
        }
    })"
/>

##### Keyword Results
None.

##### bondy.cluster.connection.down{.wamp-topic}
Published whenever this node's Partisan connection to a peer goes down — a graceful departure or an unreachable peer look identical from this event alone; check [`bondy.cluster.members`](#retrieve-cluster-members) to tell a temporarily unreachable member from one that has actually left.

##### Positional Results
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        '0':{
            'type': 'string',
            'description' : 'This node\'s own nodename.'
        },
        '1':{
            'type': 'string',
            'description' : 'The peer node the connection went down with.'
        }
    })"
/>

##### Keyword Results
None.

### List peer connections
##### bondy.cluster.connections() -> page {.wamp-procedure}

The peer-plane connections this node currently holds, as a [page](/connect/reference/wamp_api/pagination). Master realm only.

| Key | Type | Meaning |
|---|---|---|
| `values` | list | One entry per open connection: `node`, `channel`, and `listen_addr` as `{ip, port}`, in a fixed order. |
| `has_more` | boolean | Whether more connections follow this page. |
| `cursor` | string | The cursor of the next page. Present only when `has_more` is `true`. |
| `node` | string | The node answering, on every page. Connections are per node, so this call is not a cluster view. |

Takes the `limit` and `cursor` keyword arguments (default 100, maximum 1000). Before 1.3.0, this procedure returned the list under `connections`. The list is now `values`. The procedure refuses a cursor with `wamp.error.invalid_argument`, as `bondy.cluster.members` does.

A node may hold several connections to one peer — one per Partisan channel —
so a peer appears once per channel.

### Read the authentication fence
##### bondy.cluster.auth_fence.get() -> map() {.wamp-procedure}

The state of the [authentication freshness fence](/connect/concepts/authentication_freshness_fence) on the node that answers. Master realm only.

| Key | Type | Meaning |
|---|---|---|
| `node` | string | The node answering. The fence is per node, so this call is not a cluster view. |
| `admits` | boolean | Whether the fence admits now under the policy of the node. A listener with the fence off admits whatever this value is; see `listeners`. |
| `on_isolation` | string | The node's isolation policy: `refuse`, `proceed` or `quorum`. |
| `listeners` | map | One entry per enabled listener, with its [fence state](/connect/reference/configuration/listeners#authentication-fence): `listener`, `mode` and `admits`. Mode `master_realm` fences every authentication except one into the master realm. |

```json
{
  "node": "bondy1@10.0.0.4",
  "admits": false,
  "on_isolation": "refuse",
  "listeners": {
    "admin": {"listener": "admin", "mode": "master_realm", "admits": false},
    "wamp_tcp": {"listener": "wamp_tcp", "mode": "on", "admits": false}
  }
}
```

| Error | When |
|---|---|
| `wamp.error.not_authorized` | Called from a realm other than the master realm. |

### Set the isolation policy
##### bondy.cluster.auth_fence.set(policy) -> map() {.wamp-procedure}

Sets [`db.oplog.aae.fence.on_isolation`](/connect/reference/configuration/data_storage#db.oplog.aae.fence.on_isolation) on the node that answers. The policy applies on every listener that has the fence on. To turn the fence on or off on one listener, use [`bondy.listener.auth_fence.set`](/connect/reference/configuration/listeners#authentication-fence). Master realm only. `policy` is `refuse`, `proceed` or `quorum`. The result is the same map as [`bondy.cluster.auth_fence.get`](#read-the-authentication-fence), read after the change.

- The next authentication on the node reads the new policy.
- The change applies to this node only. Call each node you want to change.
- The change is not written to `bondy.conf`. A restart returns the node to the configured value.
- The node logs the change at `notice` level.

The procedure is a [task](/connect/reference/wamp_api/task) graded `recoverable`: a call with the previous policy restores the node. A second call with the same policy changes nothing.

| Error | When |
|---|---|
| `wamp.error.not_authorized` | Called from a realm other than the master realm. |
| `bondy.error.cluster_disabled` | The node runs with `cluster.enabled = off`. Such a node always authenticates, so the policy has no effect and is not changed. |
| `bondy.error.invalid_value` | `policy` is not one of the three policies. Nothing is changed. |

For when to use it, see [When a Single Node Remains](/connect/guides/administration/when_a_single_node_remains).

### Remove a node from the cluster
##### bondy.cluster.leave(node) -> map() {.wamp-procedure}

Removes `node` from the Partisan membership. Master realm only, and the only
[task](/connect/reference/wamp_api/task) graded `destructive`.

`node` is the name as it appears in `bondy.cluster.members`. The caller gives
`node` also to remove the node that serves the call: naming the target is the
point of the procedure.

Supports `dry_run: true`, which runs the survey below and reports without
removing anything.

::: danger Leaving is a decommission, not a pause
Membership is what the storage layer counts for reclamation: a node in the
membership is one the rest of the cluster waits on, and removing it is what
releases them. The same removal makes the node's origins unclaimed, so the
retirement pass may reap them — and a node rejoining under the same name is
handed a **new** origin, with its former history foreign and its frontier
entries gone.

There is no procedure that undoes this. Run the dry run first.
:::

**The survey.** Before removing anything, Bondy Connect asks every member that will
remain whether it is ready, and refuses the removal when any of them is
**silent** or reports itself **not ready**. Both are the same hazard: the
retirement pass that follows reaps origins no live member claims, is
fail-closed on a member it cannot ask, and cannot tell a member that is up but
not fully started from one that has genuinely relinquished its origins.

The reply carries the survey either way:

| Key | Type | Meaning |
|---|---|---|
| `node` | string | The node named for removal. |
| `safe` | boolean | Whether the survey permits the removal. |
| `members` | list | Each remaining member's `node`, `ready` flag and `oplog_instances` count. |
| `silent` | list of string | Members that did not answer within the survey's budget. |
| `not_ready` | list of string | Members that answered and are not ready. |

**The survey is bounded in time.** It waits 5 seconds for the members it asks,
and `CALL.Options._deadline` (milliseconds from now) caps that — a caller can
shorten the wait, never lengthen it. A caller whose deadline is already spent
gets the fail-closed reading: every remaining member is reported `silent` and
`safe` is `false`. A survey that ran out of time never gives the verdict of a
survey that every member answered.

`oplog_instances` is **reported, not enforced**. A member with fewer
registered instances than its peers is the under-advertising case the survey
cannot rule out by itself, and a cluster may be heterogeneous by design — so
the count is put in front of the operator rather than turned into a refusal
Bondy Connect would be guessing at.

#### Errors

| Error | When |
|---|---|
| `bondy.error.not_found` | `node` is not in the current membership. Call `bondy.cluster.members` to check the name. Bondy Connect resolves the name without creating an atom, so it refuses an unknown name and does not intern it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`. |
| `bondy.error.unavailable` | The survey found a member that did not answer or that is not ready. `details.reason` is `members_silent` or `members_not_ready`, and `details.members` names the members. The error is transient: call again when every member is ready. Call with `dry_run: true` to read the survey. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`. |
| `bondy.error.invalid_value` | `node` is not a string. |
| `bondy.error.cluster_disabled` | The node runs with [`cluster.enabled = off`](/connect/reference/configuration/cluster#cluster.enabled), so it has no cluster to change. Nothing is changed. |
| `wamp.error.not_authorized` | Called from a realm other than the master realm. |

## Not implemented

`bondy.cluster.join` is a reserved URI and raises
`wamp.error.no_such_procedure`. Joining needs a full Partisan node
specification — name, listen addresses and channels — which a procedure
argument conveys poorly, and the peer-discovery configuration in
[Running a Cluster](/connect/guides/deployment/running_a_cluster) already forms
and grows clusters.

## See also

- [Clustering](/connect/concepts/clustering) — masterless clustering, peer discovery, and replication.
- [Running a Cluster](/connect/guides/deployment/running_a_cluster) — forming a cluster with automatic peer discovery.
- [Cluster Configuration Reference](/connect/reference/configuration/cluster) — `cluster.peer_discovery.*` and the TLS peer-plane settings.
