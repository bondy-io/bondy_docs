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
- **Operators can log in on the Admin API listener while a node is isolated.** The authentication fence is now set for each listener.
- **Rate limits hold.** Several defects let requests through uncounted, or kept an old limit after a change.
- **A message that a client cannot receive no longer closes its connection.**
- **A cluster can roll back to 1.0.0-rc.65 with the data it holds.**

### Action required

::: warning A `prefix` grant covers more URIs
Review every grant whose `match` is `prefix` and whose URI does not end with a dot, before you upgrade.

A `prefix` grant now matches as WAMP defines prefix matching, the rule that `prefix` registrations and subscriptions follow: the grant covers every URI that starts with its pattern, and the match does not stop at a URI component. A grant on `com.app.order` covered `com.app.order.create` and now also covers `com.app.orders_admin.delete`. Bondy Connect reports nothing when a grant widens.

To keep a grant on the URIs below one component, end its URI with a dot: `com.app.order.`. A grant whose URI ends with a dot covers the same URIs as before. The empty URI still covers every URI.
:::

- **Authenticate the peers of every clustered node.** A node with [`cluster.enabled = on`](/connect/reference/configuration/cluster#cluster.enabled), the default, refuses to start when its cluster peer listener admits peers that have not authenticated, whatever address the listener binds, loopback included. Until now the listener accepted a connection from anyone who could reach the port, and such a connection could run commands on the node and join the cluster, and a node refused to start only when peer discovery was on and cluster TLS did not verify peers. Choose one of these, on every node:
  - **Peer authentication**, new in this release. Set [`cluster.peer_auth.methods = hmac_secret`](/connect/reference/configuration/cluster#cluster.peer_auth.methods) and the same [`cluster.peer_auth.secret`](/connect/reference/configuration/cluster#cluster.peer_auth.secret), for example the output of `openssl rand -hex 32`. A peer proves that it holds the key before the node reads any other frame from it. Peer authentication does not encrypt or sign the traffic that follows: someone on the network path between two nodes can read that traffic and add frames to it. Use it alone only on a private network, and add `cluster.tls.enabled = on` elsewhere.
  - **Peer authentication with a key per node.** Set `cluster.peer_auth.methods = cryptosign`, the node's own Ed25519 key in [`cluster.peer_auth.cryptosign.private_key`](/connect/reference/configuration/cluster#cluster.peer_auth.cryptosign.private_key), and the name and public key of each node it admits under `cluster.peer_auth.cryptosign.trusted_peers`. Like the shared key, it does not encrypt or sign the traffic that follows.
  - **Mutual TLS.** Set `cluster.tls.enabled = on` with `cluster.tls.server.verify = verify_peer` and `cluster.tls.client.verify = verify_peer`, and use a private cluster CA. See [Running a Cluster](/connect/guides/deployment/running_a_cluster#_2-secure-the-peer-plane).
  - **`cluster.enabled = off`** on a node that runs alone. Such a node starts no peer listener.

  Stop the whole cluster and start it with the new configuration: a node that requires authentication and a node that does not cannot connect. See [Peer plane security](/connect/reference/configuration/cluster#peer-plane-security).

  This fixes [GHSA-4qv2-fp5r-6q6p](https://github.com/bondy-io/bondy-connect/security/advisories/GHSA-4qv2-fp5r-6q6p). See [Security Advisories](/connect/reference/security_advisories). Reported by Ozgun Kultekin (Wakefield, [wakefield.co](https://wakefield.co)).
- **Turn `cluster.automatic_leave` off on every node that restarts with its data.** A node that left the cluster under [`cluster.automatic_leave = on`](/connect/reference/configuration/cluster#cluster.automatic_leave) now refuses to start with the data it left with. Before, it started and rejoined, and the node and the cluster could then refuse each other's snapshots for good. With `on`, a Kubernetes pod that keeps its volume now refuses to start after every restart. To bring a refused node back, empty its `platform_data_dir` while another member runs.
- **Remove `cluster.tls.allow_insecure`.** The option is gone, and a node whose `bondy.conf` sets it refuses to start. A cluster that used it to run a plaintext peer plane on a private network sets `cluster.peer_auth.methods` and `cluster.peer_auth.secret` instead.
- **Replace grants on the resource `any`.** Bondy Connect now refuses such a grant with `bondy.error.invalid_value`. It was accepted but authorized nothing. The grant that covers every URI is the empty URI with `match` set to `prefix`. A realm configuration file that grants on `any` stops the node at start: replace the resource with `{"uri": "", "match": "prefix"}` only if the role should get every URI. Grants on `any` already stored stay without effect and are no longer listed. To find them, call `bondy.realm.grants` before you upgrade and look for `"match": "any"`.
- **Delete the API Gateway groups left under a realm that did not exist yet.** An API Gateway specification loaded on 1.2 before its realm existed left the groups `resource_owners` and `api_clients` under that realm's URI. `bondy.realm.create` for that realm now answers `bondy.error.conflict`. Delete both groups with `bondy.group.delete` first; every realm has them built in. To give either group parents or metadata, add it with `bondy.group.add`; `bondy.group.update` answers `unknown_group` until then. A copy stored in a child realm at 1.2 still hides the built-in group. Deleting the copy removes every user's membership in it and removes it from the parents of every group in that realm, so add the memberships and parent links back afterwards.
- **Check the certificate material of every TLS listener.** A node now refuses to start when an enabled TLS listener has a certificate and key that do not belong together, a key of a type other than RSA, RSA-PSS, EC or EdDSA, an encrypted key, or, with `tls.verify` set, a client CA file with a certificate that cannot be decoded. Before, such a listener started and failed every handshake, served an encrypted key, or skipped the undecodable CA certificate. A listener that allows only TLS 1.2 and has an Ed25519 key no longer starts. See [TLS material](/connect/reference/configuration/listeners#tls-material).
- **Remove RSA key-exchange suites from `ciphers`.** A node refuses to start, and `bondy.cert_manager.rotate_listener` refuses, a TLS listener with an RSA key whose `ciphers` (set through `advanced.config`) include an RSA key-exchange suite such as `AES128-SHA`, or are given as binary suite codes. These suites have no forward secrecy and are not among the OTP `ssl` defaults.
- **Call `rotate_listener` after you replace certificate files.** A TLS listener serves the certificate loaded at boot or by [`bondy.cert_manager.rotate_listener`](/connect/reference/wamp_api/cert_manager#rotate-listener-certificate) to every client. Clients that send no server name (SNI) no longer pick up replaced files within about two minutes. `bondy.cert_manager.rotate_all` and `bondy.listener.resume` now answer an error that names the listeners that failed, instead of `ok`. `rotate_listener`, `get_server_cert_info` and `get_client_auth` answer `bondy.error.invalid_value` for a listener that is not TLS, and the last two answer `bondy.error.not_found` for a disabled TLS listener.
- **Check every tool that attaches to a node with the cookie `bondy`.** No release sets the Erlang distribution cookie to a fixed value any more. The Docker images and the `prod_named` release set it to `bondy`. A node now reads its cookie from `$HOME/.erlang.cookie` (`/bondy/.erlang.cookie` in the images), and writes a random cookie there at its first start unless you set `BONDY_ERL_DISTRIBUTED_COOKIE`. Bondy Connect uses the cookie only for the `bondy-connect` commands that attach to the running node: `remote_console`, `ping` and `stop`. These commands work as before when the same user runs them on the node's host or inside its container. A tool that connects from elsewhere with the cookie `bondy` no longer connects: set `BONDY_ERL_DISTRIBUTED_COOKIE` to a secret value of your own on the node and use that value in the tool. See [distributed_cookie](/connect/reference/configuration/node#distributed_cookie).
- **Make the home directory of the Bondy Connect user writable at the first start**, or give it a cookie file that only that user can read. A container with a read-only root filesystem needs one of the two for `/bondy`.
- **Read the administration collections a page at a time.** Every `bondy.*` procedure that returns a collection, such as `bondy.user.list`, `bondy.realm.grants` or `bondy.alarm.list`, now returns one page of it. The Admin HTTP API route that calls the procedure returns the same page. A call without `limit` gets the first page, at most 100 entries, never the whole collection. The result's only argument is the page: `values`, `has_more`, and `cursor` when `has_more` is `true`. Call again with the same arguments and the `cursor` keyword argument to read the next page. Over HTTP, the query parameters are `_limit` and `_cursor`. `bondy.registration.list_callees` and `bondy.subscription.list_subscribers` now return `{node, session_id}` values. A cursor is now base64url text. Bondy Connect refuses a cursor from an earlier release that holds `+`, `/` or `=`. Load version 1.1.0 of the `bondy_sre_read` MCP overlay, whose tools declare `limit` and `cursor`. An API Gateway specification can pass optional query parameters under other names with the new [`rename`](/connect/reference/api_gateway/expressions#rename) function. See [Pagination](/connect/reference/wamp_api/pagination).
- **Check the header size of HTTP/2 clients.** Bondy Connect now uses Cowboy 2.21, which refuses an HTTP/2 request whose header list exceeds 32768 bytes. Each field counts as its name length plus its value length plus 32. Cowboy resets the stream, and the client gets no HTTP response. If clients send large bearer tokens or cookies over HTTP/2, raise the limit for their listener with the new [`listeners.$name.http.max_header_list_size`](/connect/reference/configuration/listeners#listeners.$name.http.max_header_list_size). Cowboy 2.21 also parses HTTP/1.1 header fields and chunked request bodies more strictly, and refuses some malformed requests that 1.2 accepted.
- **Do not publish the Erlang distribution port** (`ERL_DIST_PORT`, `27780` in the images). The cookie is its only credential, and whoever holds the cookie can run commands on the node. The port still listens on every interface.
- **Check the rate limits in `bondy.conf`.** A node refuses to start when the `rate` or `capacity` of a `security.rate_limit.*` or `listeners.$name.rate_limit.*` class is out of range, even when that limit is off. A `rate` is an integer from 1 to 1,000,000 tokens a second. A `capacity` is an integer from 1 to 4,611,686,018. Before, Bondy Connect accepted such a value, and once the limit was on, every request that it covered failed. A `listeners.$name.rate_limit.<class>` block in force now has to set both `rate` and `capacity`. A block with `enabled = off` needs neither. See [Rate Limiting](/connect/reference/configuration/security#rate-limiting).
- **Expect `429` from the credential verification and OIDC endpoints.** With `security.rate_limit` on, `/oauth/verify` and `/oidc/verify` now draw from the `http` class. `/oidc/login`, the provider callback and `/oidc/logout` draw from the `auth` class, as the OAuth2 endpoints do. A CORS preflight (`OPTIONS`) draws from `http` on every route. Before, none of these requests was throttled. NGINX `auth_request` shows a `429` from a verification endpoint to the end user as a `500`. If NGINX calls these endpoints, configure the listener to trust the client address that NGINX forwards, or every user behind NGINX shares one bucket. See [Rate limiting inbound traffic](/connect/guides/administration/load_regulation_and_rate_limiting#rate-limiting-inbound-traffic).
- **Decide whether the Admin API listener is fenced.** The authentication freshness fence is now set for each listener with [`listeners.$name.auth_fence`](/connect/reference/configuration/listeners#authentication-fence). Without a value, a listener is fenced, except a listener whose services include `admin_api`: there an authentication into the master realm is not fenced. Before, a node that could not confirm its users and grants with a peer refused every new authentication, the operator's included, and only the local admin socket reached it. On a listener without the fence, an administrator whose access was revoked on another node can log in until the nodes synchronise. Set `listeners.admin.auth_fence = on` to keep the previous behaviour.
- **Remove `serializers.json.float_format`.** The option is gone, and a node whose `bondy.conf` sets it refuses to start. `scripts/migrate_conf.escript` drops it. In `sys.config` or `advanced.config`, the option stops the start with `{removed_option, float_format}`. Bondy Connect now writes each JSON float in the shortest form that reads back as the same number. See [Serialization](/connect/reference/serialization#json).
- **Rename the `x_` extension keys in your clients.** WAMP requires an implementation-specific key to start with an underscore, and Bondy Connect now uses that form only. It ignores a key in the old form, with no error:

  | Removed | Use | Where |
  |---|---|---|
  | `x_authroles` | `_authroles` | `HELLO.Details`, sent by the client to name the groups that the session takes |
  | `x_disclose_session_info` | `_disclose_session_info` | `REGISTER.Options`, sent by the client |
  | `x_session_info` | `_session_info` | `INVOCATION.Details`, read by the callee |
  | `x_authroles`, `x_meta` | `_authroles`, `_meta` | Inside the session information of an `INVOCATION`, and in the result of `bondy.session.self` |
  | `x_publisher_guid` | `_publisher_guid` | `EVENT.Details`, read by the subscriber |
  | `x_concurrency` | `_concurrency` | `REGISTER.Options`. Bondy Connect accepts the option and does not act on it. |

  Take care with `x_authroles` in `HELLO`. Before this release Bondy Connect read only that form, and `_authroles` had no effect. A client that still sends `x_authroles` now gets a session with every group of its user, not the subset that it asked for.
- **Check the `prefix` of each MCP upstream.** A node refuses to start when the prefix is a reserved namespace or lies under one, such as `bondy` or `com.bondy.tools`. Before, the node accepted such a prefix, and the tools under it could not be called. The reserved namespaces are `wamp`, `bondy`, `com.bondy` and `com.leapsight.bondy`.
- **Erlang SDK: multiply `handler.rate` by 1000.** The `rate` of a `bondy_connect_sdk` connection's `handler.rate` option is now in tokens a second, the unit of every other rate limit. It was in tokens a millisecond. A `handler.rate` without `rate` keeps its default of 5 a second.
- **Erlang SDK: expect a malformed request to raise in the caller.** `call/*`, `call_async/*`, `call_stream/*`, `publish/*`, `publish_ack/*`, `register/*` and `subscribe/*` build their WAMP message in the calling process. An option of the wrong type raises `{validation_failed, _}`, an invalid URI raises `{invalid_uri, _}`, and arguments that are not a list raise `function_clause`. Before, such a request took the connection down, with every call in flight on it.

### New features

- **Read and change the authentication fence on a running node.** [`bondy.cluster.auth_fence.get`](/connect/reference/wamp_api/cluster#read-the-authentication-fence) and `bondy.cluster.auth_fence.set` read and set the node's isolation policy. `bondy.listener.auth_fence.get` and `bondy.listener.auth_fence.set` read and set the fence of one listener. The Admin API serves them as `GET` and `PUT` on `/cluster/auth_fence` and `/listeners/:name/auth_fence`. A change applies to the node that answers, from its next authentication. Bondy Connect does not write the change to `bondy.conf`, so a restart returns the node to its configured values.
- **Roll back to 1.0.0-rc.65 with the data that the cluster holds.** `scripts/export_to_legacy.escript` converts a file written by `bondy.export.create` into a backup that `bondy.backup.restore` restores on a new rc.65 cluster. The backup holds realms and their keys, users, aliases, groups, grants, sources, API Gateway specifications, bridge relays, retained messages and unexpired OAuth2 refresh tokens, so clients keep their sessions. rc.65 keeps a restored refresh token valid after use and after revocation until it expires, and keeps one session per user through refresh: a user's other clients log in again at their second refresh. The backup does not hold the ticket store. While `security.ticket.allow_not_found` is `on`, its default, rc.65 accepts every correctly signed ticket issued before the rollback, revoked tickets included. The converter writes the backup only when the conversion completes, and makes it readable by its owner only, because it holds private keys, password hashes and refresh tokens. Before, the only way back was a backup taken on rc.65 before the upgrade. See [Rolling Back to 1.0.0-rc.65](/connect/guides/deployment/rollback_to_rc65).
- **`rename` in API Gateway expressions.** [`rename(Old, New)`](/connect/reference/api_gateway/expressions#rename) moves the value under the key `Old` of a map to the key `New`. With `with`, it forwards optional query parameters under other names.

### Fixes

- **One rule for prefix matching.** A `prefix` pattern matched in three ways: by string on the node of the callee or subscriber, on a URI component boundary for a callee or subscriber on another node, and on a component boundary for a grant. A call or an event could therefore match on one node and not on another. All three now follow the WAMP rule: a URI matches when it starts with the pattern. See [Prefix patterns](/connect/reference/protocols/wamp#prefix-patterns).
- **`cluster.listen_addresses` accepts more than one address.** A node whose [`cluster.listen_addresses`](/connect/reference/configuration/cluster#cluster.listen_addresses) named more than one address did not start. Every form the option documents now works: one address or several, with or without the surrounding brackets. The option also takes IPv6 addresses, written as `[address]:port` (for example `[fd00::1]:18086`); before, no IPv6 form worked. A value that Bondy Connect cannot read stops the start with a message that names the option.
- **A listener that offers HTTP/2 serves WebSocket on it.** Such a listener refused a WebSocket on an HTTP/2 connection, so WAMP over WebSocket worked only on HTTP/1.1 unless you set Cowboy's `enable_connect_protocol` for the listener in `advanced.config`. A listener that offers HTTP/2 and has a WebSocket service now serves it on both HTTP versions with no further setting. One HTTP/2 connection can carry up to [`listeners.$name.http.max_concurrent_streams`](/connect/reference/configuration/listeners#listeners.$name.http.max_concurrent_streams) WebSockets (default `100`), each a WAMP session of its own. On such a listener `listeners.$name.max_connections` limits connections and not sessions.
- **The router follows the client's order of authentication methods.** A client that announced several methods in `HELLO.authmethods` got a challenge for the method that sorted first by name among those it could use. Bondy Connect now challenges the first method in the client's list that the user can use. See [Authenticating clients](/connect/guides/security/authenticating_clients).
- **`GET /realms/:realm_uri/callees` lists the realm's callees.** The route called a procedure that does not exist and answered `500`. It now calls [`bondy.registration.callee.list`](/connect/reference/wamp_api/registration#list-callees) and answers a page. 1.3.0 removes `GET /realms/:realm_uri/callees/:session_id`, which also called a procedure that does not exist.
- **The start-up output no longer prints the Erlang cookie.**
- **The configuration migration tool explains two more WAMP feature keys.** `wamp.broker.subscription_meta_api` was reported with a reason that said Bondy Connect does not implement the feature, which it does. `wamp.dealer.progressive_call_invocations` was reported with no reason.
- **Partisan 6.4.0.** Bondy Connect uses Partisan 6.4.0, from 6.3.3. It adds the peer authentication that a clustered node now requires.

#### Security

- **Rate limits hold under concurrent requests, changes and restarts.** Each of these let a client exceed its limit:
  - Requests that arrived together from a client with no bucket yet could pass without being counted.
  - A changed limit did not apply to a client that already had a bucket, until the bucket had been idle for 10 minutes. This held for `security.rate_limit` and for a realm's `rate_limit` property.
  - A step of the system clock, or a crash of the load or memory sampler, refilled every shared bucket.

  A changed limit now applies from the client's next request. A WAMP session's `message` limit follows a change within about 5 seconds. The `bondy_rate_limiter_buckets` series with `table="bondy_regulator_rate_limit"` is removed, and the series with `table="bondy_rate_limiter"` counts every bucket.
- **A realm rate-limit budget beyond the bounds no longer fails every request.** 1.2 accepted a `rate` up to 1,000,000,000 a second. Bondy Connect now reads a stored `rate` over 1,000,000, or a `capacity` over 4,611,686,018, as the bound, and the next update of the realm stores the bound. The realm API refuses a budget that a token bucket cannot hold, and names the reason.
- **A mail relay's rate limit applies in messages a second.** A relay admitted 1000 times its configured [`rate`](/connect/reference/configuration/mail). A relay whose rate the limiter cannot hold is now disabled at start, with a log line that gives the reason.
- **A `wampcra` `HELLO` for an unknown user gets a `CHALLENGE`.** Such a `HELLO` got no reply, and its connection kept one scheduler busy until the node stopped. The same held for a user that is disabled, does not hold the requested `authrole`, or has no source for the method. The `AUTHENTICATE` that follows now gets the `ABORT` that a wrong password gets. The challenge string names the requested role whether or not the user holds it.
- **A session removes only its own subscriptions and registrations.** An `UNSUBSCRIBE` that named another session's subscription removed it when the session had the `wamp.unsubscribe` grant on the topic. It now gets `ERROR` with `wamp.error.no_such_subscription`. An `UNREGISTER` that named another session's registration got `UNREGISTERED` and removed nothing. It now gets `ERROR` with `wamp.error.no_such_registration`.
- **A session can always remove its own subscriptions and registrations.** `UNSUBSCRIBE` and `UNREGISTER` needed the `wamp.unsubscribe` or `wamp.unregister` grant, so a session whose grant was revoked kept what it held and could not remove it. Bondy Connect no longer checks these two grants. Grants that name them stay valid.
- **A connection without a session is closed.** A client that never sent `HELLO`, or never answered the `CHALLENGE`, kept its connection until the idle timeout, 8 hours by default. [`listeners.$name.auth_timeout`](/connect/reference/configuration/listeners#listeners.$name.auth_timeout) now applies to every WAMP listener, with a default of `30s`. When it runs out, the client gets `ABORT` with `wamp.error.timeout` and the connection closes. Set `infinity` to keep the old behaviour.
- **A `HELLO` whose `authid` or `authrole` is not valid UTF-8 gets an `ABORT`** with `wamp.error.protocol_violation`. Before, it raised an error in the connection process before authentication.
- **Client certificates are checked against the configured client CAs only.** On a TLS listener whose certificate file holds a chain, a handshake with a server name (SNI) checked client certificates against the server's own chain instead of [`tls.cacertfile`](/connect/reference/configuration/listeners#listeners.$name.tls.cacertfile).

#### WAMP protocol

- **A protocol violation ends the session with `ABORT`** and `wamp.error.protocol_violation`. These closed the connection with no `ABORT`, or, for the last one, sent `GOODBYE`:
  - a `HELLO` whose realm is not a valid URI;
  - an `ABORT`, `GOODBYE` or `ERROR` whose reason or error URI is not valid;
  - a message that only a router sends, such as `EVENT` or `RESULT`, from a client;
  - a progressive `YIELD` for a call that did not ask for progressive results.
- **A URI has to be valid UTF-8.** A request whose URI is not UTF-8 gets `ERROR` with `wamp.error.invalid_uri`. A message without a request ID, such as `HELLO`, gets `ABORT` with `wamp.error.protocol_violation`.
- **An `UNSUBSCRIBE` or `UNREGISTER` for an unknown ID gets an `ERROR`.** For an ID above 255 the connection closed instead.
- **A RawSocket frame that sets a reserved bit closes the connection.** Bondy Connect stored such a frame and everything after it, with no limit, and answered nothing until the ping timeout. It now sends the RawSocket error for reserved bits and closes the connection. A frame of a reserved type now also closes the connection.
- **`SUBSCRIBED` comes before the first `EVENT`, and `REGISTERED` before the first `INVOCATION`,** also when another session publishes or calls at the same moment.
- **A call that matches several wildcard registrations goes to the one that WAMP names.** See [Calls that match several registrations](/connect/reference/protocols/wamp#calls-that-match-several-registrations).
- **A callee gets at most one `INTERRUPT` for an invocation.** Each repeated `CANCEL` sent another one.
- **An `INVOCATION` carries the caller's cluster-wide session ID** as `_caller_guid`.
- **A `wamp-scram` `WELCOME` carries the server signature** in `authextra.verifier`, so the client can authenticate the router.
- **A user in no group gets a session with no role.** The session reported its role as the string `undefined`. The `authrole` key is now absent from `WELCOME`, `INVOCATION` and `EVENT`, and null in the session information.
- **`WELCOME` no longer lists `acknowledge_event_received` and `acknowledge_subscriber_received`.** They are not WAMP features, and their value was always `false`.
- **A namespace is reserved by URI component.** A `REGISTER` of `wampire.x` or `bondyx.foo` was refused. Bondy Connect now refuses a URI that is `wamp`, `bondy`, `com.bondy` or `com.leapsight.bondy`, or that continues one of them with a dot. `com.bondy` is new: Bondy Connect answers every call under `com.bondy.` itself, so a procedure registered there was never called.
- **A retained event follows the `exclude`, `eligible` and `exclude_me` options of its publication.** It reaches only a session that the publication itself would have reached.
- **HTTP long-poll and SSE deliver the `ABORT` or `GOODBYE` that ends a session** when the client has no receive request or stream open at that moment. Before, the client's next request got `404` with `transport_not_found`.
- **Errors name their cause.** A `bondy.*` procedure that refuses a call for lack of authorisation now returns the `wamp.error.not_authorized` payload, with `nature` `permanent`. Several administration refusals answered `bondy.error.internal_error`, and now answer `wamp.error.no_such_role`, `wamp.error.no_such_principal`, `bondy.error.invalid_value`, `bondy.error.invalid_credentials`, `bondy.error.conflict`, `bondy.error.not_found`, `bondy.error.unavailable` or `wamp.error.invalid_argument`. See [Errors](/connect/reference/errors).

#### Serialization

- **Binary data reaches JSON clients.** A payload with bytes that are not UTF-8, from a CBOR or MessagePack client, raised an error in the connection process of each JSON client it reached. Bondy Connect now applies the WAMP conversion of binary data for JSON, in both directions. See [Text and bytes](/connect/reference/serialization#text-and-bytes).
- **A message that a client cannot receive no longer closes its connection.** This covers WebSocket and RawSocket clients. A message holding a value the client's serializer cannot write gets the handling of a message that is too long: an `EVENT` is dropped for that subscriber, and a caller gets `ERROR` with `wamp.error.invalid_payload`. See [Values a serializer cannot write](/connect/reference/serialization#values-a-serializer-cannot-write).
- **JSON floats are exact.** Bondy Connect raised an error on a float of 1.0e238 or more, which closed the connection of the JSON peer that would receive it, and wrote a small float as `0.0`. The fix covers every JSON document that Bondy Connect writes, including the HTTP connector, MCP and signed JWTs.
- **Payload Passthru Mode is checked for every serializer.** A JSON or CBOR message whose payload is not one binary argument disconnected receivers that use another serializer. It now aborts the sender's session, as it did for MessagePack. An `INVOCATION` or `EVENT` takes its `ppt_*` details only from its `CALL` or `PUBLISH`. See [Payload Passthru Mode](/connect/reference/serialization#payload-passthru-mode).
- **A malformed relayed payload no longer closes the bridge relay connection.** Bondy Connect checks a payload from a bridge relay or a retained message as it checks one from a client, and drops a malformed message with a warning. See [Relayed and retained payloads](/connect/reference/serialization#relayed-and-retained-payloads).
- **Empty arguments are left out for every pair of serializers.** An empty `Arguments` list or `ArgumentsKw` dictionary reached the receiver only when both peers used JSON, or both CBOR. See [Empty arguments](/connect/reference/serialization#empty-arguments).
- **A CBOR message forwarded without decoding its payload writes its strings as text strings.** The same message arrived in two forms, depending on whether Bondy Connect had decoded its payload.
- **The alarm procedures no longer close a JSON client's connection.** The `bondy_oplog_frontier_hole` and `bondy_oplog_frontier_receipt_derived` alarms named origins by raw bytes, which a JSON client cannot receive. Both now name each origin by 32 lowercase hexadecimal digits.
- **`bondy_wamp_dropped_total` counts every message refused for its size.** `reason="payload_size_exceeded"` also counts refused `RESULT`, `ERROR` and `INVOCATION` messages, not only `EVENT`s. See [Metrics](/connect/reference/metrics#wamp-messaging-rpc).

#### Cluster and storage

- **A node keeps receiving storage change notifications after their dispatcher restarts.** After such a restart, the node no longer learned of realm deletions, grant changes, registrations, subscriptions and API Gateway specifications from other nodes until the node restarted.
- **A node that needs a copy of a table no longer waits on one peer.** With the default bootstrap peer strategy, the node now asks the next peer after a refusal. It keeps a request for a fresh copy until an install answers it. One busy table no longer stops replication of every table on the node.
- **`db.oplog.aae.fence.on_isolation = proceed` admits only while the node reaches no peer.** Before, a node went on authenticating for up to `db.oplog.aae.fence.max_lag` after it reached a peer again, without having synchronised. `quorum` now requires the majority at the time of each authentication. See [`db.oplog.aae.fence.on_isolation`](/connect/reference/configuration/data_storage#db.oplog.aae.fence.on_isolation).
- **The `bondy_auth_fence_closed` alarm measures how long the fence has refused.** A node whose every listener has the fence off no longer raises it.

#### Other fixes

- **Sources rank as documented.** The user's own sources come before the sources that name `all`, and within each group the narrowest CIDR comes first.
- **A CORS preflight to the OIDC endpoints no longer crashes the request process.**
- **Refused requests are no longer logged.** Each request that a rate limit refused wrote an INFO line. `bondy_rate_limited_total` counts them.
- **Erlang SDK: a request or reply that cannot be sent no longer takes the connection down.** A request that the serializer cannot write is refused with `{unencodable, Serializer}`. A callee reply that the serializer cannot write, or that is too large, answers the call with the SDK's internal error. A `register/*` or `subscribe/*` is recorded only when the router confirms it, so an error means that nothing was declared.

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
