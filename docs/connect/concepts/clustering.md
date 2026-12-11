---
related:
    - text: Architecture
      type: concepts
      link: /connect/concepts/architecture
      description: Learn about Bondy Connect's distributed architecture and design principles.
    - text: Registry Routing (RIB)
      type: concepts
      link: /connect/concepts/registry_routing
      description: How calls and events cross nodes without replicating every registration to every node.
    - text: Deletion and Reclamation
      type: concepts
      link: /connect/concepts/deletion_and_reclamation
      description: How Bondy Connect safely reclaims space for deleted replicated data.
    - text: Cluster Configuration
      type: reference
      link: /connect/reference/configuration/cluster
      description: Configure cluster formation, peer discovery, and cluster parameters.
    - text: Running a Cluster
      type: guide
      link: /connect/guides/deployment/running_a_cluster
      description: Step-by-step guide to deploying and operating a Bondy Connect cluster.
---
# Clustering

Bondy Connect is designed from the ground up as a distributed system that forms clusters automatically, providing scalability, high availability, and fault tolerance for your application network.

## Overview

A Bondy Connect cluster is a group of Bondy Connect nodes that work together as a single logical unit to:
- **Scale horizontally** - Handle more concurrent connections and throughput by adding nodes
- **Provide high availability** - Continue operating even when nodes fail or are taken offline
- **Distribute load** - Balance client connections and message routing across multiple nodes
- **Replicate state** - Synchronize Realm configuration, user data, and routing information across all nodes

::: definition Cluster
A Bondy Connect cluster is a collection of interconnected Bondy Connect nodes that share state and collaboratively route WAMP messages, appearing to clients as a single, unified WAMP Router.
:::

## Architecture

### Masterless Design

Bondy Connect uses a **masterless (peer-to-peer) architecture** where all nodes are equal. There are no master or slave nodes, which provides several advantages:

- **No single point of failure** - Any node can fail without losing cluster functionality
- **Simpler operations** - No need to elect or promote masters during failures
- **Symmetric scaling** - All nodes contribute equally to cluster capacity
- **Uniform client experience** - Clients can connect to any node with identical functionality

### Full Mesh Topology

Nodes in a Bondy Connect cluster form a **full mesh network**, meaning:
- Every node maintains direct connections to every other node
- Cluster coordination and state replication happen directly between all peers
- No reliance on external coordination services (like ZooKeeper or etcd)

::: info Cluster Size
While Bondy Connect supports clusters of hundreds of nodes, most production deployments run 3-7 nodes for optimal balance between fault tolerance and coordination overhead. Larger clusters are possible but require careful network and resource planning.
:::

## State Replication

### Control Plane State

Bondy Connect replicates control plane data across cluster nodes as **per-table CRDTs** (Conflict-free Replicated Data Types), converging via a pull-based anti-entropy protocol rather than a gossip broadcast: peers compare Merkle Search Tree root hashes and exchange only the pages that actually differ. See [Architecture](/connect/concepts/architecture) for how the storage layer (`bondy_db`/`bondy_oplog`) fits together. This covers:

- **Realm definitions** - URIs, security settings, SSO configuration
- **User accounts** - Identities, credentials, group memberships
- **Access control rules** - Permissions, role assignments, source definitions
- **API Gateway specifications** - HTTP routing rules and transformations

Deleting a value here is itself a replicated operation, and the space it occupied is only physically reclaimed once every node has provably seen the deletion — see [Deletion and Reclamation](/connect/concepts/deletion_and_reclamation) for why that distinction is necessary and how Bondy Connect makes it safe.

### Eventual Consistency

Bondy Connect's replication follows the **AP** model from the CAP theorem:
- **Available** - Nodes remain operational during network partitions
- **Partition-tolerant** - Cluster continues functioning when nodes can't communicate
- **Eventually consistent** - State converges when connectivity is restored

This means:
- Updates are accepted on any node without requiring consensus
- State may temporarily diverge during partitions
- The system automatically reconciles conflicts when healed

::: tip Active Anti-Entropy
Bondy Connect uses **Active Anti-Entropy (AAE)** to proactively detect and repair state divergence. AAE periodically compares each shard's Merkle Search Tree against a peer's and pulls only the divergent pages, ensuring convergence even after prolonged partitions. See [Convergence](/connect/concepts/convergence) for what a sync round does and how a replica that is genuinely behind is detected and repaired, and the [Data Storage & Active Anti-entropy Configuration Reference](/connect/reference/configuration/data_storage#active-anti-entropy) for its tunables, including the authentication freshness fence that refuses to authenticate against provably stale security state.
:::

### Message Routing

Unlike control plane state, **WAMP messages are routed in real-time** without replicating every registration or subscription cluster-wide. Instead, each node publishes a compact routing summary of what it can serve — see [Registry Routing (RIB)](/connect/concepts/registry_routing) — and cross-node routing is decided from the merged summaries:

- **RPC calls** - Routed to Callees on any node in the cluster, node-addressed via the RIB
- **PubSub events** - Relayed to the nodes hosting interested Subscribers, then delivered locally on each
- **Registration/Subscription routing** - Dynamically maintained across the cluster via the RIB's summary cells, not full-entry replication

Bondy Connect tracks which node hosts each client session and routes messages accordingly. If a node fails, clients on that node disconnect, but other clients continue operating normally.

## Clustering on or off

Whether a node clusters is decided by one setting, [`cluster.enabled`](/connect/reference/configuration/cluster#cluster.enabled), `on` by default. A node with `off` runs on its own: it opens no cluster port, and it compacts its history and reclaims deleted data without waiting for anyone.

A node with `on` waits for its members before it forgets anything, and it cannot tell "I am alone" from "I have just restarted and not yet rejoined", because Bondy Connect does not persist the cluster membership. It therefore treats a membership of one as a member that has not rejoined yet.

::: warning Run a single node with `cluster.enabled = off`
A single node left on the default `on` refuses to start unless its peer listener authenticates peers. With authentication set, it refuses every authentication under the default fence policy and never compacts its history. See [Enabling clustering](/connect/reference/configuration/cluster#enabling-clustering) for this and for the rules on turning clustering on or off for a node that already holds data.
:::

## Cluster Formation

### Automatic Discovery

Bondy Connect supports two peer discovery strategies, configured via `cluster.peer_discovery.type`:

1. **DNS-based** — query a DNS record that resolves to every peer's address. This is the recommended approach for production, works in any cloud or on-premise environment, and is also how a Kubernetes deployment clusters — point it at a headless Service's DNS name.
2. **Static list** — a manually configured, fixed list of peer addresses. Simpler for a small cluster whose membership doesn't change, at the cost of needing every node's config updated when it does.

See [Running a Cluster](/connect/guides/deployment/running_a_cluster) for the configuration steps, and [Cluster Configuration Reference](/connect/reference/configuration/cluster) for every `cluster.peer_discovery.*` key.

### Join Process

When a new node starts:

1. **Discovery** - Node queries configured discovery mechanism for peers
2. **Connection** - Node establishes connections to discovered peers and joins their membership
3. **State Sync** - Anti-entropy pulls the replicated state the new node does not hold from its peers

The node accepts client connections as soon as its own boot finishes; it does not wait for state sync to complete. See [Node Lifecycle](/connect/concepts/node_lifecycle#what-ready-means). Under the default policy of the [authentication freshness fence](/connect/reference/configuration/data_storage#active-anti-entropy) (`db.oplog.aae.fence.on_isolation = refuse`), the new node refuses authentication until its first sync round with a peer completes.

::: warning Version Compatibility
All nodes in a cluster must run the same Bondy Connect release. Rolling upgrades are not supported: upgrade a cluster by stopping every node and starting them all on the new release. See [Upgrading to 1.0.0](/connect/guides/deployment/upgrading_to_1_0_0).
:::

::: warning Peer plane security
The peer plane is the set of connections that nodes use to cluster. A node runs code for every peer it admits, and the peer plane carries replicated credentials and realm signing keys. Bondy Connect therefore refuses to start a clustered node unless its peer listener admits only authenticated peers, whatever address the listener binds. A node authenticates its peers with a shared key, with a key per node (`cryptosign`), with mutual TLS, or with a key and TLS together. Without TLS the traffic between nodes is not encrypted, so keep the peer port on a private network. See [Peer plane security](/connect/reference/configuration/cluster#peer-plane-security).
:::

## Fault Tolerance

### Node Failures

When a node fails or becomes unreachable:

- **Clients disconnect** - Sessions on the failed node are terminated
- **Cluster continues** - Remaining nodes operate normally
- **State remains available** - Control plane data is still on remaining nodes
- **Routing adapts** - Calls/events route to active nodes only

Clients should implement **automatic reconnection** with exponential backoff to connect to surviving nodes.

### Network Partitions

During a network partition (split-brain):

- **Both sides remain available** - Each partition continues accepting updates
- **State diverges** - Updates on each side aren't immediately visible to the other
- **Clients stay connected** - Sessions remain active on their partition
- **Healing** - When connectivity restores, AAE repairs state divergence

::: tip Partition Handling
Bondy Connect prioritizes availability during partitions. For scenarios requiring strict consistency, implement application-level coordination (e.g., distributed locks via procedures that check quorum).
:::

### Recovery

After failures or partitions:

1. **Reconnection** - Nodes automatically reconnect when available
2. **State synchronization** - AAE detects and repairs divergence
3. **Membership updates** - Cluster membership list is reconciled
4. **Normal operation** - Cluster returns to fully consistent state

Recovery is not instantaneous, and how long it takes depends on what failed.
Ordinary lag closes on the next anti-entropy tick. A replica whose history a
peer has already compacted past cannot be repaired by syncing at all, and needs
a catalogue re-bootstrap — which Bondy Connect schedules only after the gap has been
observed twice, because the remedy transfers a whole projection. So a node that
has just returned and is still missing data is normally inside the detection
window rather than faulty.

[Convergence](/connect/concepts/convergence) explains those mechanisms, and
[Verifying Cluster
Convergence](/connect/guides/administration/verifying_cluster_convergence) is the
procedure for telling the two cases apart on a running cluster.

## Scaling

### Horizontal Scaling

Add capacity by adding nodes. A new node configured with the same peer discovery settings as the rest of the cluster finds the existing nodes and joins them; there is no join command to run. See [Running a Cluster](/connect/guides/deployment/running_a_cluster).

Benefits:
- **More client connections** - Each node can handle millions of connections
- **Higher message throughput** - Message routing distributes across all nodes
- **Increased fault tolerance** - More nodes means higher redundancy

### Load Distribution

Bondy Connect distributes load across nodes through:

- **Client distribution** - Use DNS round-robin or load balancer to spread connections
- **RPC load balancing** - Router distributes calls across available Callees
- **PubSub fan-out** - Events are published to local subscribers and relayed to remote nodes

::: info Session Affinity
For optimal performance, use **session affinity** (sticky sessions) at your load balancer. This minimizes inter-node routing overhead by keeping a client's messages local to one node when possible.
:::

## Operational Considerations

### Monitoring

Key metrics to monitor:

- **Cluster membership** - Members and connected peers (`bondy_cluster_members`, `bondy_cluster_connected_peers`, `bondy_cluster_all_members_connected`)
- **Anti-entropy recency** - Time since the last completed sync with each peer (`bondy_oplog_peer_last_sync_age_seconds`)
- **State divergence** - The applied frontier on each node (`bondy_oplog_instance_frontier_hash`) and the gaps that sync rounds detect (`bondy_oplog_frontier_gap_verdicts_total`)

See the [Metrics Reference](/connect/reference/metrics) for the labels of each series.

### Best Practices

1. **Use odd-numbered clusters with the `quorum` fence policy** - Bondy Connect resolves conflicts by CRDT merge, not by majority vote. A majority matters only when `db.oplog.aae.fence.on_isolation = quorum`, where a node authenticates only while it reaches a majority of the membership
2. **Co-locate with clients** - Deploy nodes in same regions as your applications
3. **Size appropriately** - Start with 3-5 nodes, scale based on actual load
4. **Monitor network health** - Low latency and high bandwidth between nodes is critical
5. **Plan for failures** - Test failure scenarios before production
6. **Use DNS discovery** - Most flexible and works across all environments

### Common Topologies

**Development** (a single node, `cluster.enabled = off`)
```
bondy@localhost
```

**Small Production** (3-node cluster)
<ClusterSmallDiagram />

**Multi-Region** (5-node cluster)
<ClusterMultiRegionDiagram />

## See Also

- [Architecture](/connect/concepts/architecture) - Deep dive into Bondy Connect's distributed design
- [Registry Routing (RIB)](/connect/concepts/registry_routing) - How calls and events cross nodes at scale
- [Deletion and Reclamation](/connect/concepts/deletion_and_reclamation) - How deleted replicated data is safely reclaimed
- [Running a Cluster](/connect/guides/deployment/running_a_cluster) - Deployment guide
- [Cluster Configuration](/connect/reference/configuration/cluster) - Configuration reference
- [Data Storage & Active Anti-entropy](/connect/reference/configuration/data_storage) - AAE configuration and tuning
