# Cluster Configuration Reference
Bondy Connect configuration options controlling cluster formation including automatic peer discovery and performance options.

## Enabling clustering

@[config](cluster.enabled,on|off,on,v1.0.0)

Whether the node clusters. Every part of Bondy Connect that needs to know whether other members exist (compaction, reclamation, origin retirement and the authentication freshness fence) reads this setting rather than counting the members it can currently see.

With `on`, the node starts the cluster peer service and replicates its data to the other members through anti-entropy ([`db.oplog.aae`](/connect/reference/configuration/data_storage)).

With `on`, the node refuses to start unless its peer listener admits only authenticated peers. See [Peer plane security](#peer-plane-security).

With `off`, the node runs on its own:

* it opens no cluster port and runs no [peer discovery](#peer-discovery);
* [`bondy.cluster.members`](/connect/reference/wamp_api/cluster) returns this node only, and `bondy.cluster.leave` answers `bondy.error.cluster_disabled`;
* the authentication freshness fence always certifies the node;
* compaction and reclamation run on the node's own history, since no other member can contradict it.

::: warning A single-node deployment must set `cluster.enabled = off`
A node left on the default `on` with no other member does **not** behave as a single node. Bondy Connect does not persist the cluster membership, so a member that has just restarted lists only itself until it rejoins; with clustering on, a membership of one is treated exactly like that restarted member, and it licenses nothing:

* **authentication is refused.** Under the default [`db.oplog.aae.fence.on_isolation = refuse`](/connect/reference/configuration/data_storage), a node with no reachable peer is never certified fresh, so every authentication attempt, anonymous included, fails with `temporarily_unavailable`;
* **history is never compacted and deleted data is never reclaimed.** Compaction, reclamation and origin retirement hold, and the node logs a rate-limited "GC stalled" warning with reason `no_members`.

Set `cluster.enabled = off` on every node meant to run alone.
:::

::: warning A node that ran with clustering off joins only empty nodes
Two nodes may be joined only while at most one of them has truncated its history, and a node that ran with `off` has. To turn clustering on for it:

1. Restart it with `cluster.enabled = on`. It becomes the first node of the cluster.
2. Join it only with nodes whose data directories are empty, and start those nodes with `cluster.enabled = on` from their very first boot: a node writes at first boot, and with `off` it would truncate those writes.

If two nodes that have each truncated are joined, neither can install the other's data. Both keep serving their own data but never converge, and each logs on every retry:

```text
Refused to install the peer's snapshot: the peer has not seen events this node
truncated. If this persists, the two nodes truncated history separately before
they were joined (for example, each ran with cluster.enabled = off). Empty one
of them and rejoin it.
```

To recover, choose the node whose data to keep, stop the other, empty its `platform_data_dir`, and start it with `cluster.enabled = on` so that it joins empty. **The writes the emptied node accepted on its own are lost.**
:::

::: warning Remove a member from the cluster before turning clustering off
Before restarting a member with `cluster.enabled = off`, remove it with [`bondy.cluster.leave`](/connect/reference/wamp_api/cluster), calling it first with `dry_run`: it refuses unless every remaining member is reachable and ready. Otherwise the remaining members keep counting the node, and the node and the cluster each truncate history the other lacks, so they can never converge again.

[`cluster.automatic_leave`](#cluster.automatic_leave) is read when the node starts, so turning it on just before a shutdown does nothing. To bring the node back into the cluster later, follow the rule above: it has truncated on its own, so it rejoins a cluster with data only after it has been emptied. A node that left through `cluster.automatic_leave` refuses to start with clustering on until it is emptied.
:::

## Listener options

@[config](cluster.listen_addresses,list(string),See&nbsp;below,v1.0.0-rc.4)

Defines a list of `ip_address:port` this node will use to listen for
incoming cluster connections. The value accepts the following input strings:

```text
cluster.listen_addresses = 192.168.50.174:18086
cluster.listen_addresses = [192.168.50.174:18086]
cluster.listen_addresses = 192.168.50.174:18086, 192.168.50.180:18086
cluster.listen_addresses = [192.168.50.174:18086, 192.168.50.180:18086]
```
This option also accepts IP addresses without a port.

```text
cluster.listen_addresses = 192.168.50.174
cluster.listen_addresses = [192.168.50.174]
```

In this cases the port will be the value of the [cluster.peer_port](#cluster.peer_port) option.

An IPv6 address takes the form `[address]:port`. It needs both the brackets and the port. *Since 1.3.0.*

```text
cluster.listen_addresses = [fd00::1]:18086
cluster.listen_addresses = [fd00::1]:18086, 192.168.50.174:18086
```

A value that Bondy Connect cannot read stops the start with a message that names the option. Examples are an address left empty by a stray comma, and an IPv6 address without brackets or without a port.

If this option is provided, Bondy Connect will ignore [cluster.peer_ip](#cluster.peer_ip) and [cluster.peer_port](#cluster.peer_port) but notice that  [cluster.peer_port](#cluster.peer_port) might still be required for some discovery strategies used by [Peer Discovery](#peer-discovery) e.g. `dns` discovery which will only discover the peer IP addresses but not the ports in which they are listening.

#### Default
If this option is missing, the IP Address will defaul to the value of [cluster.peer_ip](#cluster.peer_ip) option, unless is also missing, in which case the nodename's (`BONDY_ERL_NODENAME` environment variable) host part will be used to determine the IP address.

The port will default to the value of [cluster.peer_port](#cluster.peer_port).

:::tip
This option takes several values, so that the node can listen on several interfaces.

However, normally you will use a single network interface. In that case, disable this option (by commenting it out in your `bondy.config` file) and set the `BONDY_ERL_NODENAME` environment variable using a fully-qualified host name e.g. `bondy@bondy1.mycluster.local`.

Notice the [cluster.peer_port](#cluster.peer_port) might still be required for other Bondy Connect features. Check the option documentation.
:::

@[config](cluster.peer_ip,ip_address,See&nbsp;below,v1.0.0-rc.4)

The IP address to use for the peer connection listener when option
[cluster.listen_addresses](#cluster.listen_addresses) has not been defined.

#### Default
If a value is not defined (and [cluster.listen_addresses](#cluster.listen_addresses)) was not used, Bondy Connect will attempt to resolve the IP address using the nodename (`BONDY_ERL_NODENAME` environment variable) by parsing the right the part to the `@` character in the nodename, and will default to `127.0.0.1` if it can't.


@[config](cluster.peer_port,integer,18086,v0.8.5)

The port number to use for the peer connection listener for the cluster TCP/TLS connections.

This value has two main purposes:
1. Define the port in which the node will listen for the cluster named channel connections (TCP or TLS) when option [cluster.listen_addresses](#cluster.listen_addresses) have not been defined.
2. Define the port in which peer nodes will listen when using a [Peer Discovery](#peer-discovery) strategy that does not provide port number e.g. DNS.

:::tip
For production environments, set the `BONDY_ERL_NODENAME` environment variable using a fully-qualified host name e.g. `bondy@bondy1.mycluster.local` and always set the same value for `peer_port` on all peers.

```text
cluster.peer_port = 18086
```

However, if you want to make use of [cluster.listen_addresses](#cluster.listen_addresses) to listen to connections on multiple network interfaces, always set
the same value for `peer_port` on all peers, and have at least one
address in `cluster.listen_addresses` use the same port value.

```text
cluster.listen_addresses = [192.168.50.174:18086]
cluster.peer_port = 18086
```

:::


@[config](cluster.parallelism,integer,1,v0.8.5)

:::danger Deprecated in v1.0.0-rc.1
Use the following options instead:
* [cluster.channels.default.parallelism](#cluster.channels.default.parallelism)
* [cluster.channels.control_plane.parallelism](#cluster.channels.control_plane.parallelism)
* [cluster.channels.data.parallelism](#cluster.channels.data.parallelism)
* [cluster.channels.wamp_relay.parallelism](#cluster.channels.wamp_relay.parallelism)
:::

@[config](cluster.channels.default.parallelism,integer,1,v1.0.0-rc.1)

The default channel's parallelism. This channel is used when the other channels are down.

@[config](cluster.channels.default.compression,on&#124;off&#124;0..9,off,v1.0.0-rc.1)

The default channel's compression option. This channel is used when the other channels are down.

For every channel, `on` compresses each message at the default level of `erlang:term_to_binary/2`. An integer from `0` to `9` sets the compression level. Partisan ignores any other integer and sends the message uncompressed.

@[config](cluster.channels.data.parallelism,integer,2,v1.0.0-rc.1)

The data channel's parallelism.

This channel is used to replicate and synchronise the router's configuration and state data amongst the cluster nodes.

@[config](cluster.channels.data.compression,on&#124;off&#124;0..9,off,v1.0.0-rc.1)

The data channel's compression option.

This channel is used to replicate and synchronise the router's configuration and state data amongst the cluster nodes.

@[config](cluster.channels.control_plane.parallelism,integer,1,v1.0.0-rc.1)

The control plane channel's parallelism.

This channel is used to disseminate cluster membership and control messages.

@[config](cluster.channels.control_plane.compression,on&#124;off&#124;0..9,on,v1.0.0-rc.1)

The control_plane channel's compression options.

This channel is used to disseminate cluster membership and control messages.

@[config](cluster.channels.wamp_relay.parallelism,integer,8,v1.0.0-rc.1)

The wamp_relay channel's parallelism.

This channel is used to route RPC and PubSub requests across the cluster e.g. WAMP.

@[config](cluster.channels.wamp_relay.compression,on&#124;off&#124;0..9,off,v1.0.0-rc.1)

The wamp_relay channel's compression options.

This channel is used to route RPC and PubSub requests across the cluster e.g. WAMP.

## Peer plane security

Cluster nodes talk to each other over the peer plane. The peer listener runs code for every peer it admits, and the peer plane carries replicated security state: users and their credentials, grants, and realm signing keys. Anyone who can connect to a listener that does not authenticate peers can run commands on the node.

Bondy Connect refuses to start a node with [`cluster.enabled = on`](#cluster.enabled), the default, whose peer listener admits peers that have not authenticated, whatever address the listener binds, loopback included. A node started on the default `bondy.conf` therefore refuses to start until one of the settings below is in place.

The listener admits only authenticated peers with either of these settings, or with both:

* **Peer authentication:** [cluster.peer_auth.methods](#cluster.peer_auth.methods) is set and does not contain `anonymous`.
* **Mutual TLS:** [cluster.tls.enabled](#cluster.tls.enabled) is `on`, and [cluster.tls.server.verify](#cluster.tls.server.verify) and [cluster.tls.client.verify](#cluster.tls.client.verify) are both `verify_peer`.

The check runs at node start, before the peer listener opens. A node that fails it logs an error and stops. No setting turns the refusal into a warning. The check reads the configuration of the node it runs on, so set the same methods and keys on every node.

A node with [`cluster.enabled = off`](#cluster.enabled) starts no peer listener and is not checked.

::: warning Keep the peer port on a private network
Authentication decides who may connect. It does not make the peer port safe to publish. Bind the peer listener to a private interface, and do not route the port to a network that other tenants or the internet can reach.
:::

### Peer authentication

*Since 1.3.0.*

@[config](cluster.peer_auth.methods,string,N/A,v1.3.0)

The peer authentication methods this node accepts, strongest first, as a comma-separated list. A peer proves that it holds the key of a method before the node reads any other frame from it. When the option is not set, the node asks for no proof.

|Method|Key|
|---|---|
|`hmac_secret`|One shared key, [cluster.peer_auth.secret](#cluster.peer_auth.secret).|
|`gossip_keyring`|Shared keys that you can rotate, [cluster.peer_auth.keyring](#cluster.peer_auth.keyring).|
|`cryptosign`|An Ed25519 key per node, [cluster.peer_auth.cryptosign.*](#cluster.peer_auth.cryptosign.private_key). Each node lists the nodes it admits and their public keys.|
|`anonymous`|No authentication. A list that contains it admits every peer.|

```text
cluster.peer_auth.methods = hmac_secret
cluster.peer_auth.secret = <64 hexadecimal characters>
```

Set the same methods and keys on every node of the cluster. A node that requires authentication and a node that does not cannot connect.

::: warning Peer authentication does not protect the traffic
Peer authentication does not encrypt or sign the traffic that follows it. Someone on the network path between two nodes can read that traffic and add frames to it. Use peer authentication alone only on a private network. Elsewhere, also set [`cluster.tls.enabled = on`](#cluster.tls.enabled).
:::

@[config](cluster.peer_auth.secret,string,N/A,v1.3.0)

The shared key of the `hmac_secret` method. A key is at least 16 printable ASCII characters with no whitespace. Use 32 random bytes in hexadecimal, for example the output of `openssl rand -hex 32`.

A `bondy.conf` with a shorter key, or with a key and no [cluster.peer_auth.methods](#cluster.peer_auth.methods), stops the start.

@[config](cluster.peer_auth.keyring,string,N/A,v1.3.0)

The shared keys of the `gossip_keyring` method, as a comma-separated list. Each key follows the rules of [cluster.peer_auth.secret](#cluster.peer_auth.secret) and contains no comma. The node signs with the first key and accepts a proof made with any key of the list.

To rotate a key:

1. Add the new key at the end of the list on every node.
2. Move it to the front of the list on every node.
3. Remove the old key on every node.

The node reads `bondy.conf` when it starts, so a change to the list takes effect at the next start of each node.

@[config](cluster.peer_auth.cryptosign.private_key,string,N/A,v1.3.0)

The private Ed25519 key of this node for the `cryptosign` method, as 64 hexadecimal characters. Each node has its own key. The other nodes list its public key under `cluster.peer_auth.cryptosign.trusted_peers`.

@[config](cluster.peer_auth.cryptosign.trusted_peers.$id.node,string,N/A,v1.3.0)

The name of a node this node admits under `cryptosign`, for example `bondy@node2.internal`. `$id` is any label, such as `1` or `2`, that pairs the name with its key.

@[config](cluster.peer_auth.cryptosign.trusted_peers.$id.public_key,string,N/A,v1.3.0)

The public Ed25519 key of the node named in `cluster.peer_auth.cryptosign.trusted_peers.$id.node`, as 64 hexadecimal characters. A node admits a peer under `cryptosign` only when it lists the peer's name with the key the peer proves it holds.

```
cluster.peer_auth.methods = cryptosign
cluster.peer_auth.cryptosign.private_key = <64 hexadecimal characters>
cluster.peer_auth.cryptosign.trusted_peers.1.node = bondy@node2.internal
cluster.peer_auth.cryptosign.trusted_peers.1.public_key = <64 hexadecimal characters>
cluster.peer_auth.cryptosign.trusted_peers.2.node = bondy@node3.internal
cluster.peer_auth.cryptosign.trusted_peers.2.public_key = <64 hexadecimal characters>
```

Make a key pair with OpenSSL and print both halves as 64 hexadecimal characters:

```bash
openssl genpkey -algorithm ed25519 -out node1.pem
openssl pkey -in node1.pem -outform DER | tail -c 32 | xxd -p -c 32          # private key
openssl pkey -in node1.pem -pubout -outform DER | tail -c 32 | xxd -p -c 32  # public key
```

Like the shared-key methods, `cryptosign` does not encrypt or sign the traffic that follows the authentication. Use it alone only on a private network, and add `cluster.tls.enabled = on` elsewhere.

A `bondy.conf` that lists `cryptosign` with no private key or no trusted peer, names a node twice under `trusted_peers`, sets these keys without listing `cryptosign` in [cluster.peer_auth.methods](#cluster.peer_auth.methods), or has a key that is not 64 hexadecimal characters, stops the start.

### TLS

@[config](cluster.tls.enabled,on|off,off,v0.8.5)

If enabled then the cluster connection will be established over TLS (making the remaining TLS options mandatory). Otherwise, it will be established over TCP/IP.
The default value is `off`.

::: tip
Enable this option for production use.
:::

@[configRemoved](cluster.tls.allow_insecure,Set cluster.peer_auth.methods and the key of the method instead,v1.3.0)

The option turned the refusal to start on an unauthenticated peer plane into a warning. A node whose `bondy.conf` sets it does not start. A cluster that used it to run a plaintext peer plane on a private network sets [cluster.peer_auth.methods](#cluster.peer_auth.methods) and [cluster.peer_auth.secret](#cluster.peer_auth.secret) instead. See [Peer plane security](#peer-plane-security).

@[config](cluster.tls.server.verify,verify_peer|verify_none,verify_none,v1.0.0-rc.1)

Whether the server side of the cluster TLS connection verifies the peer's certificate against the configured CA. With `verify_peer` the node also refuses a peer that presents no certificate. Set `verify_peer` on both sides, with a private cluster CA, so that only your own nodes pass verification. Bondy Connect does not check that the CA is private.

@[config](cluster.tls.client.verify,verify_peer|verify_none,verify_none,v1.0.0-rc.1)

The same, for the client side of the cluster TLS connection.

@[config](cluster.tls.server.certfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/server/keycert.pem',v1.0.0-rc.1)

Certificate location for the server side of the cluster TLS connection.

@[config](cluster.tls.server.keyfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/server/key.pem',v1.0.0-rc.1)

Key location for the server side of the cluster TLS connection.

@[config](cluster.tls.server.cacertfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/server/cacert.pem',v1.0.0-rc.1)

CA certificate location for the server side of the cluster TLS connection.

@[config](cluster.tls.server.versions,string,1.3,v1.0.0-rc.1)

Comma-separated TLS protocol version(s) (`1.2` and/or `1.3`) supported by the server side.

@[config](cluster.tls.client.certfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/client/keycert.pem',v1.0.0-rc.1)

Certificate location for the client side of the cluster TLS connection.

@[config](cluster.tls.client.keyfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/client/key.pem',v1.0.0-rc.1)

Key location for the client side of the cluster TLS connection.

@[config](cluster.tls.client.cacertfile,path,'&#123;&#123;platform_etc_dir&#125;&#125;/client/cacert.pem',v1.0.0-rc.1)

CA certificate location for the client side of the cluster TLS connection.

@[config](cluster.tls.client.versions,string,1.3,v1.0.0-rc.1)

Comma-separated TLS protocol version(s) supported by the client side.

## Message Framing

@[config](cluster.max_message_size,bytesize,64MB,v1.0.0)

Upper bound on a single length-prefixed frame accepted on the peer
connection, enforced identically on both the connect and accept paths —
before a peer's identity has been verified. This bounds a
pre-authentication memory-exhaustion / decompression-bomb vector: without a
cap, a frame's declared length could force the receiver to allocate
unbounded memory before the connection is ever rejected. Raise it only if
you have legitimately large control-plane payloads that exceed the default.

## Peer Connection Limits

@[config](cluster.rpc_max_concurrency,integer|infinity,10000,v1.0.0)

The maximum number of inbound inter-node RPC requests that may run concurrently on this node. A request received past this limit fails at once with `{badrpc, overloaded}` instead of being queued. Set to `infinity` to remove the limit.

@[config](cluster.connection_high_watermark,integer|infinity,infinity,v1.0.0)

The maximum number of messages that may be queued to a single peer connection before further sends to it are refused with `{error, overloaded}`. With the default, `infinity`, a sender faster than the peer's socket can grow that queue until the node runs out of memory. Lower it to fail fast instead.

@[config](cluster.tls.handshake_timeout,duration_time_units,5s,v1.0.0)

The time allowed for the server side of the TLS handshake on an inbound peer connection. It stops a stalled or deliberately slow handshake from holding an acceptor indefinitely.

## Cross-node Forwarding

When a client on one node publishes to subscribers or calls a callee on another node, the node relays the WAMP message over the `wamp_relay` channel. The relayed message types are `PUBLISH`, `INVOCATION`, `INTERRUPT`, `RESULT` and `ERROR`. The two keys below set the Partisan delivery options for every relayed message. With both off, relaying is best-effort: a message lost with its connection is not sent again.

@[config](router.forward.ack,on|off,off,v1.0.0-rc.15)

Asks Partisan to acknowledge each relayed message. With `on`, the sending node records each message until the receiving node acknowledges it, and resends the messages still unacknowledged on Partisan's retransmission timer.

@[config](router.forward.retransmission,on|off,off,v1.0.0-rc.15)

Passed to Partisan as its `retransmission` option. Partisan uses that option to mark a message that is itself a resend, and does not record such a message for a later resend. So with `ack = on`, turning this on stops relayed messages from being recorded, and unacknowledged messages are not resent. Leave it `off`.

## Registry Routing (RIB)

Cross-node call and event routing is unconditional — there is nothing to enable. The one setting below tunes observability only; it does not change what the registry replicates. See [Registry Routing (RIB)](/connect/concepts/registry_routing) for the concept.

@[config](registry.rib.check_interval,duration_time_units,5m,v1.0.0)

How often each node compares its summary cells against the registry ground truth per realm, logging a warning naming any divergence found. `0` disables the sweep. Before it compares, the sweep deletes each stub of a departed node whose summary cell is gone. With `0`, a departed node's stubs are never removed. See [When a node leaves](/connect/concepts/registry_routing#when-a-node-leaves).

The summary machinery is instrumented on the Admin API `/metrics` endpoint (`bondy_registry_rib_members`, `bondy_registry_rib_stub_cells`, `bondy_registry_rib_divergences`, `bondy_rpc_rib_completions_total`, `bondy_rpc_rib_retries_total`), and covered by a dedicated **Registry RIB** section in the bundled Grafana dashboard.

::: warning Keep node clocks from stepping backwards
A node's summary cells are stamped from a node-wide hybrid logical clock, and on every replica the highest-stamped reading wins. A node restarted with its wall clock stepped back past the last stamp it issued writes readings that lose to its own older ones, so a peer may keep routing to callees the node no longer has. Keep node clocks synchronised (NTP or equivalent) and never step a clock backwards across a restart. See [Registry Routing (RIB)](/connect/concepts/registry_routing#restarts-and-clocks).
:::

## Peer Discovery

See [Running a Cluster](/connect/guides/deployment/running_a_cluster) for a worked example of forming a cluster with these keys.

@[config](cluster.peer_discovery.enabled,on|off,off,v0.8.6)

Whether Bondy Connect searches for peer nodes using the strategy configured below, and joins every peer a lookup reports. There is no separate join setting.

Discovery only adds members. A member that a later lookup stops reporting (a Kubernetes pod that is not Ready, for example) is not removed: a node leaves the cluster only through [`bondy.cluster.leave`](/connect/reference/wamp_api/cluster) or through its own shutdown when [cluster.automatic_leave](#cluster.automatic_leave) is on.

::: warning A clustered node requires authenticated peers
With or without discovery, a node with `cluster.enabled = on` refuses to start unless the peer listener admits only authenticated peers: through [cluster.peer_auth.methods](#cluster.peer_auth.methods), or through TLS with `verify_peer` on both sides. See [Peer plane security](#peer-plane-security).
:::

@[config](cluster.peer_discovery.type,dns&#124;list,N/A,v0.8.6)

Selects the discovery strategy: `dns` resolves peer addresses from a DNS record (see `cluster.peer_discovery.config.*` below — `record_type`, `query`, `node_basename`), `list` uses a fixed, manually configured address list (`name`, `addresses`). A custom Partisan peer-discovery-agent module name is also accepted directly, for a strategy not built in to Partisan.

@[config](cluster.peer_discovery.initial_delay,duration_time_units,10s,v1.0.0-rc.1)

How long the discovery agent waits after startup before its first lookup.

Bondy Connect keeps no cluster membership across a restart, so a restarted node that finds its peers through discovery reaches none before this delay has passed. Under the default [`db.oplog.aae.fence.on_isolation = refuse`](/connect/reference/configuration/data_storage), the node refuses new authentication until its first sync round with a peer, so this delay adds to the time it refuses.

@[config](cluster.peer_discovery.polling_interval,duration_time_units,10s,v0.8.6)

How long the discovery agent waits between lookups, after the first one.

@[config](cluster.peer_discovery.timeout,duration_time_units,5s,v0.8.6)

How long the discovery agent waits for a response to a single lookup before treating it as failed.

@[config](cluster.peer_discovery.config.$name,string,N/A,v0.8.6)

Configuration for the selected `cluster.peer_discovery.type` strategy — refer to that strategy's own configuration keys (linked above) for the values of `$name`. For example, the `dns` strategy expects:

```text
cluster.peer_discovery.config.record_type = a
cluster.peer_discovery.config.query = bondy-cluster.internal
cluster.peer_discovery.config.node_basename = bondy
```

@[config](cluster.peer_discovery.config.$name.$item,string,N/A,v1.0.0-rc.1)

The array form of the same mechanism, for a strategy parameter that takes a list rather than a single value — for example, the `list` strategy's `addresses`. Each address is a full node name with a port, `name@host:port`; a bare `host:port` makes the strategy fail with `badarg`:

```text
cluster.peer_discovery.config.addresses.1 = bondy1@10.0.0.1:18086
cluster.peer_discovery.config.addresses.2 = bondy2@10.0.0.2:18086
```

Give each item a name of its own, such as `1` and `2`. Two lines with the same name are one key, and Bondy Connect then reads only the last of them.

```text
# Wrong: Bondy reads only the second address.
cluster.peer_discovery.config.addresses._ = bondy1@10.0.0.1:18086
cluster.peer_discovery.config.addresses._ = bondy2@10.0.0.2:18086
```

## Topology

@[config](cluster.overlay.topology,fullmesh|p2p,fullmesh,v1.0.0-rc.1)

::: warning
At the moment the only option is `fullmesh`.
:::

## Membership View Sync

@[config](cluster.lazy_tick_period,duration_time_units,1s,v1.0.0-rc.1)

The interval between flushes of a Partisan broadcast group's outstanding lazy pushes. Partisan sends each flush as an `i_have` announcement. A peer that lacks an announced message requests it. A longer period sends fewer announcements and leaves a missed message missing for longer.

@[config](cluster.exchange_tick_period,duration_time_units,10s,v1.0.0-rc.1)

The interval between anti-entropy exchange attempts in a Partisan broadcast group.


## Automatic leave


@[config](cluster.automatic_leave,on|off,off,v1.0.0-rc.1)

Defines whether a Bondy Connect node leaves the cluster when it shuts down gracefully. The value is read when the node starts.

After a node leaves, the other members reclaim history without it. If the node came back with the data it left with, the node and the cluster could refuse each other's snapshots for good. Bondy Connect therefore prevents that return:

- Before it leaves, a node that has another member writes the file `left_cluster` in `platform_data_dir`. If it cannot write the file, it does not leave and stays a member.
- A node that finds `left_cluster` at start refuses to start while `cluster.enabled = on`, and logs:

  ```text
  Refusing to start: this node left the cluster, or stopped while leaving, and
  still holds its data.
  ```

- The last member of a cluster writes no file, because it leaves nobody behind. It restarts with its data.
- A node with `cluster.enabled = off` starts on its data whether the file is there or not. The file stays, and the node refuses again when clustering is turned back on.

To bring a refused node back, empty its `platform_data_dir` while another member runs, and start it. It joins as a new node and installs a snapshot from that member.

If every node refuses, the whole cluster stopped together and each node wrote the file. Choose the node whose data to keep, delete `left_cluster` on it, and start it. Then empty and start the other nodes. **Writes that only the emptied nodes held are lost.**

::: warning
A node started with `automatic_leave = on` leaves the cluster on **every** graceful shutdown, including a routine restart. It does so without the check that [`bondy.cluster.leave`](/connect/reference/wamp_api/cluster) performs, that every remaining member is reachable and ready.

Keep it `off` for a Kubernetes StatefulSet, or any node that restarts with its data directory. With `on`, every routine restart ends in a refused start. Turn it on only for a node you are decommissioning.

A node that another node removes with `bondy.cluster.leave` is not told of the removal and writes no file. Empty such a node before you start it again with `cluster.enabled = on`.
:::
