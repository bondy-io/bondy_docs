---
outline: [2,3]
related:
    - text: Data Storage & AAE Configuration Reference
      type: Configuration Reference
      link: /connect/reference/configuration/data_storage#authentication-freshness-fence
      description: The node settings of the fence.
    - text: Network Listeners Reference
      type: Configuration Reference
      link: /connect/reference/configuration/listeners#authentication-fence
      description: The listener setting and its runtime procedures.
    - text: When a Single Node Remains
      type: How-to Guide
      link: /connect/guides/administration/when_a_single_node_remains
      description: What to do when the fence closes on the last node of a cluster.
    - text: Clustering
      type: Concept
      link: /connect/concepts/clustering
      description: How nodes replicate users and grants to each other.
---

# Understanding the Authentication Freshness Fence

A node accepts a new authentication only while it can show that its copy of
users and grants is current. The **authentication freshness fence** is the
check that enforces this rule. This page explains what the fence decides, which
settings control it, and how the node settings and the listener setting combine.

## The problem

Every node of a cluster holds its own copy of users and grants, and the nodes
synchronise those copies in the background. Bondy Connect has no consensus round, so a
copy can be out of date. A node with an out-of-date copy would accept a user
that another node has already revoked.

A node cannot always tell how out of date it is. When it reaches no peer, the
cause is one of two things: its peers stopped, or the network cut it off from
them. The two cases look the same from the inside. In the second case the
peers are still running and can still accept a revocation.

## What the fence decides

The fence decides one thing: whether the node accepts a **new
authentication**. An authentication is what opens a WAMP session or verifies a
token on an HTTP request.

The fence does not touch a session that is already open. It does not change
the readiness of the node either, so a load balancer keeps the node in service
while the fence refuses.

## The three states of a node

At any moment a clustered node is in one of three states.

- **In sync.** The node completed a synchronisation round with a peer within
  `db.oplog.aae.fence.max_lag`.
- **Behind.** The node is connected to a peer, and it has not completed a
  round within that time.
- **Alone.** The node is connected to no peer. It cannot tell whether its
  peers stopped or whether it is cut off from them.

## The node settings

Three settings apply to the whole node.

| Setting | Default | What it does |
|---|---|---|
| [`db.oplog.aae.fence.max_lag`](/connect/reference/configuration/data_storage#db.oplog.aae.fence.max_lag) | `60s` | How old the last completed round can be before the node counts as behind. |
| [`db.oplog.aae.fence.on_isolation`](/connect/reference/configuration/data_storage#db.oplog.aae.fence.on_isolation) | `refuse` | The **policy**: in which states the node accepts an authentication. |
| [`db.oplog.aae.fence.alarm`](/connect/reference/configuration/data_storage#db.oplog.aae.fence.alarm) | `5m` | How long the fence can refuse before the node raises an alarm. |

The policy maps each state to a decision.

| Policy | In sync | Behind | Alone |
|---|---|---|---|
| `refuse` | accepts | refuses | refuses |
| `proceed` | accepts | refuses | accepts |
| `quorum` | accepts if connected to a majority | refuses | refuses |

Two other node settings switch the fence off for the whole node.

- [`cluster.enabled = off`](/connect/reference/configuration/cluster#cluster.enabled):
  the node has no peer by design, so it always accepts.
- [`db.oplog.aae = off`](/connect/reference/configuration/data_storage#db.oplog.aae):
  the node has no synchronisation to check, so it always accepts.

## The listener setting

One setting applies to each listener:
[`listeners.<name>.auth_fence`](/connect/reference/configuration/listeners#listeners.$name.auth_fence),
with the values `on` and `off`.

- **`on`.** An authentication on this listener is subject to the policy of the
  node.
- **`off`.** The node always accepts an authentication on this listener. It
  does not consult the policy.
- **Not set.** The same as `on`, with one exception for a listener that serves
  the Admin API. On such a listener the node always accepts an authentication
  into the master realm.

A listener has no policy and no `max_lag` of its own. It can only opt in or
out of the policy of the node.

The exception exists so that an operator can always reach the node. Without
it, a node whose fence refuses would also refuse the operator who came to
repair it.

## How the settings combine

For each new authentication the node checks the following conditions in order.
It stops at the first condition that applies.

1. The listener has `auth_fence = off`: the node **accepts**.
2. The listener serves the Admin API, has no `auth_fence` value, and the
   authentication is into the master realm: the node **accepts**.
3. `cluster.enabled = off` or `db.oplog.aae = off`: the node **accepts**.
4. Otherwise the node applies its policy to its current state.

The listener setting is a gate in front of the policy. The policy says how
strict the node is. The listener setting says whether that strictness applies
to an authentication that arrives on the listener.

### The default configuration

The table shows the result for the listeners of the default configuration in a
three-node cluster.

| Listener | `auth_fence` | In sync | Behind | Alone |
|---|---|---|---|---|
| `wamp_tcp` (18082) | not set | accepts | refuses | refuses |
| `api_gateway_http` (18080) | not set | accepts | refuses | refuses |
| `admin` (18081), master realm | not set | accepts | accepts | accepts |
| `admin` (18081), any other realm | not set | accepts | refuses | refuses |
| a listener with `auth_fence = off` | `off` | accepts | accepts | accepts |

## What each choice costs

The fence trades availability for the assurance that a revocation takes
effect. Each setting moves the trade in one direction.

**`refuse` is the strict choice.** The node accepts only when it knows that
its copy is current. The cost appears when the node is alone: it refuses even
if its peers stopped and it is the only node left.

**`proceed` is a choice for availability, not for safety.** It refuses in the
state where waiting helps, because a node that is behind completes a round
soon. It accepts in the state where waiting might never end. That state is
also the one with the highest risk: a node that is alone because of a network
partition accepts against a copy that its peers have moved past. As a standing
setting, `proceed` is a bet that a node without peers has peers that stopped.

**`quorum` refuses on the smaller side of a partition.** A node accepts only
while it is in sync and connected to a majority of the cluster. In a
three-node cluster a node in sync with one peer accepts, and a node alone
refuses.

**`auth_fence = off` removes the check from a listener.** The node accepts
there in every state, including when it is behind a peer that it can reach.

A node cannot make the decision that matters when it is alone, because only a
person can know whether the other nodes stopped or are cut off. For that
reason the fence gives the operator a way to change the settings on a running
node.

## Changing the settings on a running node

| What | WAMP procedure | Admin HTTP API |
|---|---|---|
| The policy of the node | [`bondy.cluster.auth_fence.set`](/connect/reference/wamp_api/cluster#set-the-isolation-policy) | `PUT /cluster/auth_fence` |
| One listener, on or off | [`bondy.listener.auth_fence.set`](/connect/reference/configuration/listeners#authentication-fence) | `PUT /listeners/:name/auth_fence` |
| Read the state of the node | [`bondy.cluster.auth_fence.get`](/connect/reference/wamp_api/cluster#read-the-authentication-fence) | `GET /cluster/auth_fence` |

- A change applies only to the node that answers the call.
- The node reads the change at the next authentication.
- The node does not write the change to `bondy.conf`. A restart returns the
  node to its configured values.
- `max_lag` and the alarm threshold have no runtime procedure.

## The last node of a cluster

Two nodes of a three-node cluster stop and one remains. The remaining node is
alone. Under `refuse` it stops accepting authentications once its last round
is older than `max_lag`. It still accepts an operator on the admin listener.

The node cannot know whether the other nodes stopped or are cut off, so a
person decides. If they stopped, the operator turns the fence off on the
listeners that clients use, and turns it on again when the peers return. A
change of the policy to `proceed` gives the same result on every fenced
listener at once. It has the cost described above for as long as it stays set.

[When a Single Node Remains](/connect/guides/administration/when_a_single_node_remains)
gives the procedure.
