---
outline: [2,3]
related:
    - text: Understanding the Authentication Freshness Fence
      type: Concept
      link: /connect/concepts/authentication_freshness_fence
      description: What the fence decides and how its settings combine.
    - text: Network Listeners Reference
      type: Configuration Reference
      link: /connect/reference/configuration/listeners#authentication-fence
      description: The listener setting and its runtime procedures.
    - text: Cluster API
      type: API Reference
      link: /connect/reference/wamp_api/cluster
      description: Reading the fence and setting the policy of a node.
    - text: Alarm Catalogue
      type: Reference
      link: /connect/reference/alarms#bondy-auth-fence-closed
      description: The alarm that a refusing fence raises.
---

# When a Single Node Remains

Keep a cluster in service when every node but one has stopped, and restore the
normal settings when the other nodes return.

Use this guide when clients cannot open new sessions on the last node of a
cluster although the node is up. The
[authentication freshness fence](/connect/concepts/authentication_freshness_fence)
of the node refuses them, because the node reaches no peer. Sessions that are
already open continue to work.

**Prerequisites**

- Shell access to the node, or a master-realm token for its `admin` listener.
- A way to check whether the other nodes are running: your orchestrator, or
  access to their hosts.

The commands below use the internal admin socket, which needs no credentials.
From another host, send the same requests to `http://<node>:18081` with the
header `Authorization: Bearer <token>`. Each request has a WAMP procedure of
the same name; the [Cluster API](/connect/reference/wamp_api/cluster) and the
[listener reference](/connect/reference/configuration/listeners#authentication-fence)
describe them.

## Steps

### 1. Confirm that the fence refuses

A refused client sees one of two results:

- A WAMP client receives `ABORT` with the message `Authentication is
  temporarily unavailable on this node. Please retry.`
- A request to the OAuth2 token endpoint receives status `503`.

Read the state of the fence on the node:

```bash
curl --unix-socket <platform_runtime_dir>/bondy_admin.sock \
  http://localhost/cluster/auth_fence
```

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

Find the listener that your clients use. If its `admits` is `true`, the fence
is not the cause, and this guide does not apply.

### 2. Establish that the other nodes are stopped

Check each of the other nodes with your orchestrator or on its host.

Continue only if every other node is stopped: scaled down, drained, or crashed
and not running.

If another node is running and only the network between the nodes is broken,
stop here and repair the network. That node can still accept a change to a
user or a grant. This node would then accept a user that the other node has
revoked.

[`bondy.cluster.connections`](/connect/reference/wamp_api/cluster#list-peer-connections)
shows which peers this node is connected to. It does not show whether a peer
that is not connected is running.

### 3. Turn the fence off on the client listeners

Send one request for each listener that your clients use:

```bash
curl --unix-socket <platform_runtime_dir>/bondy_admin.sock \
  -X PUT -H "Content-Type: application/json" \
  -d '{"enabled": false}' \
  http://localhost/listeners/wamp_tcp/auth_fence
```

The reply shows the listener with mode `off` and `admits` set to `true`. The
node accepts the next authentication on that listener.

The node does not write the change to `bondy.conf`. If the node restarts
before its peers return, repeat this step.

To open every fenced listener with one request, set the policy of the node to
`proceed` instead:

```bash
curl --unix-socket <platform_runtime_dir>/bondy_admin.sock \
  -X PUT -H "Content-Type: application/json" \
  -d '{"on_isolation": "proceed"}' \
  http://localhost/cluster/auth_fence
```

### 4. Restore the settings when the other nodes return

Wait until a peer is connected and the fence admits under the policy of the
node. Read the fence as in step 1 and check that the top-level `admits` is
`true`.

Return each listener that you changed to its configured setting:

```bash
curl --unix-socket <platform_runtime_dir>/bondy_admin.sock \
  -X PUT -H "Content-Type: application/json" \
  -d '{"enabled": null}' \
  http://localhost/listeners/wamp_tcp/auth_fence
```

If you changed the policy of the node, set it to the value in your
`bondy.conf`:

```bash
curl --unix-socket <platform_runtime_dir>/bondy_admin.sock \
  -X PUT -H "Content-Type: application/json" \
  -d '{"on_isolation": "refuse"}' \
  http://localhost/cluster/auth_fence
```

## Result

The last node accepted new sessions while it was alone, and the node now
applies its configured settings again. Read the fence once more to confirm:
each listener shows its configured `mode`, `on_isolation` has the value in
`bondy.conf`, and `admits` is `true`.

## If the outage is planned

For a short, planned stop of the other nodes, you can avoid the operator steps.
Raise `db.oplog.aae.fence.max_lag` in `bondy.conf` to the longest time that the
node stays alone. The same value applies at all times: it is also how long a
node that a partition cuts off continues to accept authentications.

To run one node permanently, set `cluster.enabled = off` on it. See
[Enabling clustering](/connect/reference/configuration/cluster#enabling-clustering).
