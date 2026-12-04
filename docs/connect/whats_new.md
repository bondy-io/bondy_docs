---
outline: [2,3]
related:
    - text: "Migrating from a Release Candidate"
      type: "Guide"
      link: "/connect/guides/deployment/migrating_from_a_release_candidate"
      description: "Move a 1.0.0 release candidate deployment to this release."
    - text: "Upgrading to 1.0.0"
      type: "Guide"
      link: "/connect/guides/deployment/upgrading_to_1_0_0"
      description: "Move your data from a release candidate to a new cluster."
---

# What's New in 1.3

This page lists the changes between Bondy Connect 1.0.0 and 1.3. It covers releases 1.0.1, 1.0.2, 1.1.0, 1.2.0, 1.2.1 and 1.3.0. Each section starts with the changes that need action from you.

::: tip Coming from a release candidate?
A deployment that runs a 1.0.0 release candidate has more to change: configuration keys, the WAMP and HTTP APIs, and the realm authentication rules. Follow [Migrating from a Release Candidate](/connect/guides/deployment/migrating_from_a_release_candidate). It includes every change on this page.
:::

## 1.3.0

This is a security release. It closes two ways to run commands on a node from the network: through the cluster peer port, and through the Erlang distribution port with a cookie that every installation shared. Upgrade every node.

- **A clustered node requires authenticated peers.** The cluster peer listener accepted a connection from anyone who could reach the port. A node now refuses to start unless that listener admits only authenticated peers.
- **Peer authentication with a shared key.** A cluster can now authenticate its nodes with two lines of configuration and no certificates.
- **No fixed Erlang cookie.** Each node creates a random cookie of its own unless you set one.
- **WebSocket over HTTP/2.** A listener that offers HTTP/2 serves WAMP over WebSocket on it.
- **`cluster.listen_addresses` takes several addresses, and IPv6.**
- **The administration API returns collections a page at a time.** See [Pagination](/connect/reference/wamp_api/pagination).

### Action required

::: warning A `prefix` grant covers more URIs
Review every grant whose `match` is `prefix` and whose URI does not end with a dot, before you upgrade.

A `prefix` grant now matches as WAMP defines prefix matching, the rule that `prefix` registrations and subscriptions follow: the grant covers every URI that starts with its pattern, and the match does not stop at a URI component. A grant on `com.app.order` covered `com.app.order.create` and now also covers `com.app.orders_admin.delete`. Bondy Connect reports nothing when a grant widens.

To keep a grant on the URIs below one component, end its URI with a dot: `com.app.order.`. A grant whose URI ends with a dot covers the same URIs as before. The empty URI still covers every URI.
:::

- **Authenticate the peers of every clustered node.** A node refuses to start when its cluster peer listener admits peers that have not authenticated, and one of these holds: the listener binds an address that is not loopback, or [`cluster.peer_discovery.enabled`](/connect/reference/configuration/cluster#cluster.peer_discovery.enabled) is `on`. Before, the listener accepted a connection from anyone who could reach the port, and such a connection could run commands on the node and join the cluster. Before, a node refused to start only when peer discovery was on and cluster TLS did not verify peers. Choose one of these, on every node:
  - **Peer authentication**, new in this release. Set [`cluster.peer_auth.methods = hmac_secret`](/connect/reference/configuration/cluster#cluster.peer_auth.methods) and the same [`cluster.peer_auth.secret`](/connect/reference/configuration/cluster#cluster.peer_auth.secret), for example the output of `openssl rand -hex 32`. A peer proves that it holds the key before the node reads any other frame from it. Peer authentication does not encrypt or sign the traffic that follows: someone on the network path between two nodes can read that traffic and add frames to it. Use it alone only on a private network, and add `cluster.tls.enabled = on` elsewhere.
  - **Mutual TLS.** Set `cluster.tls.enabled = on` with `cluster.tls.server.verify = verify_peer` and `cluster.tls.client.verify = verify_peer`, and use a private cluster CA. See [Running a Cluster](/connect/guides/deployment/running_a_cluster#_2-secure-the-peer-plane).
  - **`cluster.enabled = off`** on a node that runs alone. Such a node starts no peer listener.

  Stop the whole cluster and start it with the new configuration: a node that requires authentication and a node that does not cannot connect. See [Peer plane security](/connect/reference/configuration/cluster#peer-plane-security).
- **Turn `cluster.automatic_leave` off on every node that restarts with its data.** A node that left the cluster under [`cluster.automatic_leave = on`](/connect/reference/configuration/cluster#cluster.automatic_leave) now refuses to start with the data it left with. Before, it started and rejoined, and the node and the cluster could then refuse each other's snapshots for good. With `on`, a Kubernetes pod that keeps its volume now refuses to start after every restart. To bring a refused node back, empty its `platform_data_dir` while another member runs.
- **Remove `cluster.tls.allow_insecure`.** The option is gone, and a node whose `bondy.conf` sets it refuses to start. A cluster that used it to run a plaintext peer plane on a private network sets `cluster.peer_auth.methods` and `cluster.peer_auth.secret` instead.
- **Check every tool that attaches to a node with the cookie `bondy`.** No release sets the Erlang distribution cookie to a fixed value any more. The Docker images and the `prod_named` release set it to `bondy`. A node now reads its cookie from `$HOME/.erlang.cookie` (`/bondy/.erlang.cookie` in the images), and writes a random cookie there at its first start unless you set `BONDY_ERL_DISTRIBUTED_COOKIE`. Bondy Connect uses the cookie only for the `bondy-connect` commands that attach to the running node: `remote_console`, `ping` and `stop`. These commands work as before when the same user runs them on the node's host or inside its container. A tool that connects from elsewhere with the cookie `bondy` no longer connects: set `BONDY_ERL_DISTRIBUTED_COOKIE` to a secret value of your own on the node and use that value in the tool. See [distributed_cookie](/connect/reference/configuration/node#distributed_cookie).
- **Make the home directory of the Bondy Connect user writable at the first start**, or give it a cookie file that only that user can read. A container with a read-only root filesystem needs one of the two for `/bondy`.
- **Read the administration collections a page at a time.** Every `bondy.*` procedure that returns a collection, such as `bondy.user.list`, `bondy.realm.grants` or `bondy.alarm.list`, now returns one page of it. The Admin HTTP API route that calls the procedure returns the same page. A call without `limit` gets the first page, at most 100 entries, never the whole collection. The result's only argument is the page: `values`, `has_more`, and `cursor` when `has_more` is `true`. Call again with the same arguments and the `cursor` keyword argument to read the next page. Over HTTP, the query parameters are `_limit` and `_cursor`. `bondy.registration.list_callees` and `bondy.subscription.list_subscribers` now return `{node, session_id}` values. A cursor is now base64url text. Bondy Connect refuses a cursor from an earlier release that holds `+`, `/` or `=`. Load version 1.1.0 of the `bondy_sre_read` MCP overlay, whose tools declare `limit` and `cursor`. An API Gateway specification can pass optional query parameters under other names with the new [`rename`](/connect/reference/api_gateway/expressions#rename) function. See [Pagination](/connect/reference/wamp_api/pagination).
- **Check the header size of HTTP/2 clients.** Bondy Connect now uses Cowboy 2.21, which refuses an HTTP/2 request whose header list exceeds 32768 bytes. Each field counts as its name length plus its value length plus 32. Cowboy resets the stream, and the client gets no HTTP response. If clients send large bearer tokens or cookies over HTTP/2, raise the limit for their listener with the new [`listeners.$name.http.max_header_list_size`](/connect/reference/configuration/listeners#listeners.$name.http.max_header_list_size). Cowboy 2.21 also parses HTTP/1.1 header fields and chunked request bodies more strictly, and refuses some malformed requests that 1.2 accepted.
- **Do not publish the Erlang distribution port** (`ERL_DIST_PORT`, `27780` in the images). The cookie is its only credential, and whoever holds the cookie can run commands on the node. The port still listens on every interface.

### Fixes

- **One rule for prefix matching.** A `prefix` pattern matched in three ways: by string on the node of the callee or subscriber, on a URI component boundary for a callee or subscriber on another node, and on a component boundary for a grant. A call or an event could therefore match on one node and not on another. All three now follow the WAMP rule: a URI matches when it starts with the pattern. See [Prefix patterns](/connect/reference/protocols/wamp#prefix-patterns).
- **`cluster.listen_addresses` accepts more than one address.** A node whose [`cluster.listen_addresses`](/connect/reference/configuration/cluster#cluster.listen_addresses) named more than one address did not start. Every form the option documents now works: one address or several, with or without the surrounding brackets. The option also takes IPv6 addresses, written as `[address]:port` (for example `[fd00::1]:18086`); before, no IPv6 form worked. A value that Bondy Connect cannot read stops the start with a message that names the option.
- **A listener that offers HTTP/2 serves WebSocket on it.** Such a listener refused a WebSocket on an HTTP/2 connection, so WAMP over WebSocket worked only on HTTP/1.1 unless you set Cowboy's `enable_connect_protocol` for the listener in `advanced.config`. A listener that offers HTTP/2 and has a WebSocket service now serves it on both HTTP versions with no further setting. One HTTP/2 connection can carry up to [`listeners.$name.http.max_concurrent_streams`](/connect/reference/configuration/listeners#listeners.$name.http.max_concurrent_streams) WebSockets (default `100`), each a WAMP session of its own. On such a listener `listeners.$name.max_connections` limits connections and not sessions.
- **The router follows the client's order of authentication methods.** A client that announced several methods in `HELLO.authmethods` got a challenge for the method that sorted first by name among those it could use. Bondy Connect now challenges the first method in the client's list that the user can use. See [Authenticating clients](/connect/guides/security/authenticating_clients).
- **`GET /realms/:realm_uri/callees` lists the realm's callees.** The route called a procedure that does not exist and answered `500`. It now calls [`bondy.registration.callee.list`](/connect/reference/wamp_api/registration#list-callees) and answers a page. 1.3.0 removes `GET /realms/:realm_uri/callees/:session_id`, which also called a procedure that does not exist.
- **The start-up output no longer prints the Erlang cookie.**
- **The configuration migration tool explains two more WAMP feature keys.** `wamp.broker.subscription_meta_api` was reported with a reason that said Bondy Connect does not implement the feature, which it does. `wamp.dealer.progressive_call_invocations` was reported with no reason.

## 1.2.1

This release makes a cluster recover faster when one of its nodes restarts while the cluster carries traffic. It changes nothing in the routing of a healthy cluster, or on a single node.

- **A node that restarts routes correctly sooner.** A node rebuilds its routing table from its peers after a restart. Under load that step could take minutes, and for that time calls through the node to procedures on other nodes failed with `wamp.error.no_such_procedure`. The node now rebuilds the table as its first work.
- **A restart costs the other nodes less.** A node that restarted repeated the rebuild many times and replicated the result each time, which kept every node busy for minutes. The node now does that work once.
- **A planned restart is shorter.** A node that stops no longer waits for the whole grace period when its clients have already left.
- **Several nodes can recover at once.** Each node limits the recovery work it does for its peers at one time, so recovering nodes do not all load the same node.
- **Two metrics report the real value.** The count of timed-out calls and the load gauge of the anti-entropy scheduler were misleading.

This release needs no action from you. It adds two configuration options, and both have defaults. The fixes below give the detail.

### Fixes

- **A node that restarts while its peers are busy rebuilds its routing table without delay.** Such a node could take minutes, and for that time it reported ready and answered calls to procedures registered on other nodes with `wamp.error.no_such_procedure`. The bootstraps that rebuild the table had to fit under [`db.oplog.aae.max_concurrency`](/connect/reference/configuration/data_storage#db.oplog.aae.max_concurrency), and live sync sessions kept that limit full. Bootstraps now have their own limit, the new option [`db.oplog.aae.bootstrap.max_concurrency`](/connect/reference/configuration/data_storage#db.oplog.aae.bootstrap.max_concurrency) (default `4`). A node that recovers can therefore run up to that many sync sessions above `db.oplog.aae.max_concurrency`. The `[bondy_oplog, sync_scheduler, bootstrap_capped]` telemetry event no longer carries the `node_current` and `node_cap` measurements.
- **A node that restarts rebuilds its routing table once per shard.** It rebuilt the table once for every batch of 64 entries it received, and on each pass it wrote again every routing entry it owns. Those writes replicated to the other nodes, and the node applied routing changes from its peers late for as long as the passes lasted. A bootstrap now announces each table once, when the whole transfer for a shard is written.
- **Load yielding no longer stops bootstraps.** With [`db.oplog.aae.load_adaptive`](/connect/reference/configuration/data_storage#db.oplog.aae.load_adaptive) on, a node whose load was at or above the threshold started no bootstrap, so a node that restarted while busy rebuilt no routing table for as long as the load lasted. The setting no longer defers bootstraps. The `[bondy_oplog, sync_scheduler, bootstrap_load_deferred]` telemetry event and the `bootstrap_load_deferred` value of `bondy_oplog_sync_scheduler_events_total` are gone.
- **A node limits the bootstraps it serves.** A node served every bootstrap its peers asked for, so many nodes that recovered at once could all load the same node. A node now serves at most [`db.oplog.aae.bootstrap.serve.max_concurrency`](/connect/reference/configuration/data_storage#db.oplog.aae.bootstrap.serve.max_concurrency) at a time (new option, default `8`). It refuses the next one, and the asking node asks again after its retry backoff. The new metric [`bondy_oplog_bootstrap_serve_refused_total`](/connect/reference/metrics#anti-entropy-sync-bootstrap-frontier-convergence) counts the refusals. A node whose bootstrap fails now tells the serving node at once, so the serving node no longer keeps that bootstrap open for 60 seconds.
- **A graceful stop ends when the clients have left.** A node waited for the whole of [`shutdown.grace_period`](/connect/reference/configuration/startup_shutdown#shutdown.grace_period) (default `30s`), also when it had no client connected. The node now ends the wait when the last client connection closes and, in a cluster, the nodes it is connected to hold the removal of its registrations and subscriptions. `shutdown.grace_period` is the longest it waits. See [Shutdown](/connect/concepts/node_lifecycle#shutdown).
- **`bondy_rpc_promise_timeouts_total` counts only the calls that end with `wamp.error.timeout`.** It also counted every expiry that Bondy Connect answers with a new attempt for a call that set `_retries`, and each wait of such a call that found no callee. On a workload that uses `_retries`, the counter was higher than the number of timeouts callers received.
- **`bondy_oplog_sync_scheduler_load` reports the load with load yielding off.** The gauge read `0` while `db.oplog.aae.load_adaptive` was off, which is the default. The scheduler now samples the load on every tick, so the gauge shows how close a node runs to [`db.oplog.aae.load_run_queue_threshold`](/connect/reference/configuration/data_storage#db.oplog.aae.load_run_queue_threshold) before you turn the setting on.

### Known limitation

Every shard that a Bondy Connect node starts backs the authentication freshness fence, and the scheduler does not throttle, defer or cap the live syncs of such a shard. On a Bondy Connect node `db.oplog.aae.live_sync`, `db.oplog.aae.live_sync.max` and `db.oplog.aae.load_adaptive` therefore have no effect. `db.oplog.aae.max_concurrency` does not limit how many live syncs run; it only sets the size of the batch each session pulls. The bootstrap limits and `db.oplog.aae.max_pages_in_flight` apply as described.

## 1.2.0

### Action required

- **A node that runs 1.2 cannot go back to an earlier release.** 1.2 upgrades the storage engine, and from its first start a node writes stored data in a format that earlier releases cannot read. Before you upgrade, take a [logical export](/connect/guides/administration/backup_and_restore#export-the-database). To go back, deploy a new cluster on the earlier release and [import the export](/connect/guides/administration/backup_and_restore#import-an-export); it holds nothing written after you took it.

### Fixes

- **A RawSocket client gets no message longer than the length it announces.** Bondy Connect ignored this length, and a client that enforces it closed the connection. Bondy Connect now drops an `EVENT` for that subscriber only, and counts the drop in `bondy_wamp_dropped_total`. A caller gets `ERROR` with `wamp.error.payload_size_exceeded` when its `RESULT` is too long for it, or its `INVOCATION` too long for the callee. A progressive call ends, and Bondy Connect interrupts its callee. WebSocket and HTTP clients announce no length, so nothing changes for them. See [RawSocket message length](/connect/reference/protocols/wamp#rawsocket-message-length).
- **A URI that ends in a newline is refused.** Bondy Connect accepted `com.example.thing` followed by a newline under both [`wamp.uri.strictness`](/connect/reference/configuration/wamp#wamp.uri.strictness) settings, so a topic, procedure, realm or grant could carry one and differ from the same URI without it. Bondy Connect now refuses it, as it refuses a URI with any other control character. URI validation is also several times faster.
- **A refused `bondy.*` call names the realm it received.** A call whose realm argument was not the session's realm got `wamp.error.not_authorized`, and the description named the session's realm instead. A realm sent as an Erlang charlist (`"com.example"`) rather than a binary therefore looked like a correct call. The description now shows the realm received as an Erlang term, so its type is visible, and the error's `details` carry it as `requested_realm_uri`.
- **A missing or malformed bearer token gets `bondy.error.token_invalid`.** On the Admin API and on API Gateway `oauth2` paths, a request without an `Authorization: Bearer` header, or with a bearer value that is not a JWT, got `401` with an `internal_error` body. The body now names the refusal. See [OAuth2 Authentication](/connect/reference/api_gateway/specification#oauth2-authentication).
- **The `WWW-Authenticate: Bearer` challenge follows RFC 6750.** This covers the Admin API, API Gateway `oauth2` paths, the credential-verification endpoints and the MCP endpoint. A request with no bearer token gets `Bearer realm="<realm>"`, and a refused token adds `error="invalid_token"`. Before, the API Gateway sent Bondy Connect's own error code and extra parameters, and the MCP endpoint sent a bare `Bearer`. A client that read Bondy Connect's error code from the header reads it from the response body instead. The `Cookie`, `Basic` and `ApiKey` challenges do not change.

## 1.1.0

### Action required

- **A node refuses to start on a key that it does not read.** This covers a renamed key, a removed key and a typo. The error names each such key and up to three similar keys that the release knows. The node also refuses to start on a value that it cannot parse. Earlier releases ignored such a key, so its setting stayed at the default without a message. Run `scripts/migrate_conf.escript check <path>/bondy.conf` before you upgrade.
- **The `db.*` keys are grouped by the component they configure.** Most of them have a new name. For example, `db.aae.*` is `db.oplog.aae.*` and `db.wal.*` is `db.oplog.wal.*`. Values, units and defaults do not change. `scripts/migrate_conf.escript migrate` writes the converted file. [Storage and anti-entropy keys](/connect/guides/deployment/migrating_from_a_release_candidate#storage-and-anti-entropy-keys) lists every rename.

### New features

- **Pack collection settings.** `db.oplog.pack.gc.interval`, `db.oplog.pack.gc.growth_factor` and `db.oplog.pack.gc.min_records` tune the reclamation of a durable table's anti-entropy tree. See [Pack Collection](/connect/reference/configuration/data_storage#pack-collection).

## 1.0.2

### Fixes

- **Anti-entropy tree pages are reclaimed as writes grow.** Release 1.0.1 reclaimed them at most once an hour, and never in a node's first hour. A burst of writes, such as a restore, could fill the data volume first. Reclamation now also runs when the sealed records of a shard's tree reach twice the count that the last run left, counted from at least 10,000 records. See [Pack Collection](/connect/reference/configuration/data_storage#pack-collection).

## 1.0.1

### Action required

- **The Admin HTTP API needs a bearer token.** Every listener that carries `admin_api` needs an OAuth2 access token from the master realm on each request other than `OPTIONS`. A request without one gets `401`. The internal socket needs no token. See [Authenticating to the Admin API](/connect/reference/configuration/listeners#authenticating-to-the-admin-api).
- **Update procedures refuse credentials.** `bondy.user.update`, `bondy.oauth2.client.update` and `bondy.oauth2.resource_owner.update`, and their `PUT` routes, refuse a `password`. The client procedure and route also refuse a `client_secret`. Use [`bondy.user.change_password`](/connect/reference/wamp_api/user#change-the-user-password).
- **`cookie` and `oidcrp` are separate methods.** `cookie` admits a credential that arrives in a cookie. `oidcrp` admits a ticket from the OIDC login flow. A realm that uses OIDC needs both in its `authmethods`, each with a source that allows it.
- **Sources apply to OIDC users without a user record.** Add sources assigned to `all` for `oidcrp` and `cookie`, for the networks your users connect from.
- **The verify route applies the realm's methods and sources.** See [Verify route](/connect/reference/api_gateway/specification#verify-route).
- **`oauth2.refresh_token.limit` is a whole number of tokens.** A value with a unit suffix, or `0`, stops the node at boot.
- **Three OIDC keys are removed.** Delete `security.oidc.providers.enabled`, `security.oidc.providers.<id>.login_path` and `security.oidc.providers.<id>.redirect_path`. No code read them.
- **MCP matches sources against the forwarded client address** when the request comes from a trusted proxy.

[Update realm authentication settings](/connect/guides/deployment/migrating_from_a_release_candidate#_5-update-realm-authentication-settings) describes each authentication change.

### New features

- **OIDC on the Admin API and API Gateway.** The Admin API accepts the master realm's OIDC ticket cookie. An API Gateway path with the `oidc` scheme authenticates with the realm's ticket cookie.
- **Dry-run imports.** `bondy.export.import` takes `dry_run`, and `bondy.export.status` adds an import report. See [Backup and Restore](/connect/guides/administration/backup_and_restore#_4-check-the-file-with-a-dry-run) and the [import report](/connect/reference/wamp_api/export#import-report).
- **The `bondy_auth_fence_closed` alarm.** Bondy Connect raises it when the authentication freshness fence refuses every new authentication for too long. See [Alarms](/connect/reference/alarms#bondy-auth-fence-closed).
- **Alpine images.** Images with the `-alpine` suffix are published again for `linux/amd64` and `linux/arm64`. See [Install using Docker](/connect/guides/install/docker).

### Fixes

The fixes that change a result your clients can see:

- `bondy.user.enable` and `bondy.user.disable` answer `wamp.error.no_such_principal` for an unknown user.
- A reserved user or group name, such as `all` or `anonymous`, gets `bondy.error.invalid_value`.
- `bondy.user.remove_group`, `bondy.group.add_group`, `bondy.group.add_groups` and `bondy.group.remove_group` answer an empty result, not `bondy.error.internal_error`.
- `bondy.user.remove_alias` removes only an alias that the user holds.
- An API Gateway path with the `basic` or `api_key` scheme answers `401`, not `500`.
- A bearer value that is not a JWT gets `401`, not `400`.
- With `security.rate_limit` on, Bondy Connect charges API Gateway, Admin API and OAuth2 token-endpoint requests before authentication, so a flood of refused requests gets `429`. See [Rate Limiting](/connect/reference/configuration/security#rate-limiting).
