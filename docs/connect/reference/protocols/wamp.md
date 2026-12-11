# WAMP Compliance

Which parts of the [WAMP specification](https://wamp-proto.org/wamp_latest_ietf.html) Bondy Connect implements, and where it departs from it.

Each table has two status columns. **Announced** is what Bondy Connect states in the `roles` of its `WELCOME` message, which is what a client library reads to decide which features to use. **Implemented** is what the router actually does. The two disagree in a few places; the notes say which.

## Basic Profile

### Transports and serialization

|Feature|Implemented|Notes|
|---|---|---|
|WebSocket transport|Yes||
|RawSocket transport (TCP and TLS)|Yes|Also over a Unix domain socket listener. See [RawSocket message length](#rawsocket-message-length).|
|HTTP long-poll transport|Yes|JSON only. See [WAMP HTTP Transports](/connect/concepts/http_transports).|
|HTTP Server-Sent Events transport|Yes|JSON only. Bondy Connect-specific; not part of the specification.|
|Batched WebSocket transport|No|Bondy Connect does not select a batched subprotocol (`wamp.2.json.batched` and others). When the client also offers a subprotocol that is not batched, Bondy Connect selects that one. When the client offers batched subprotocols only, Bondy Connect refuses the upgrade with HTTP 400.|
|JSON serialization|Yes|WebSocket subprotocol `wamp.2.json`; RawSocket serializer 1.|
|MessagePack serialization|Yes|WebSocket subprotocol `wamp.2.msgpack`; RawSocket serializer 2.|
|CBOR serialization|Yes|WebSocket subprotocol `wamp.2.cbor`; RawSocket serializer 3.|
|Erlang term serialization|Yes|Bondy Connect-specific. WebSocket subprotocol `wamp.2.erl`; RawSocket serializer set by [`wamp.serializers.erl`](/connect/reference/configuration/wamp#wamp.serializers.erl).|
|BERT serialization|No|Refused on every transport, because its decoder can create atoms before the session authenticates.|

See [Serialization](/connect/reference/serialization) for how each serializer maps WAMP types.

### RawSocket message length

In the RawSocket handshake, each peer announces the largest message it accepts. This length is 2<sup>9+N</sup> octets, from 512 octets to 16 MiB. It applies to the TCP, TLS and Unix domain socket listeners. WebSocket and HTTP clients announce no length.

The specification requires the third and fourth octets of the handshake to be zero. Bondy Connect does not check them: a handshake with other values in those octets succeeds. Its own reply sets them to zero.

Bondy Connect replies with the client's length as its own limit, capped at 4 MiB, the limit of the other transports. When a client sends a message longer than that limit, Bondy Connect closes the connection without an `ABORT`.

Bondy Connect never sends a client a message longer than the length the client announced. Bondy Connect measures each message after it serializes it, so the limit applies to the size in the client's serializer. When an outgoing message is too long, Bondy Connect does the following, and the connection stays open:

|Message|What Bondy Connect does|
|---|---|
|`EVENT`|Drops the event for that subscriber only. Other subscribers receive it.|
|`RESULT`, or a callee's `ERROR`|Sends the caller `ERROR` with `wamp.error.payload_size_exceeded` for the call instead.|
|Progressive `RESULT`|Ends the call. The caller receives the results before it, then `ERROR` with `wamp.error.payload_size_exceeded`, and nothing after it. Bondy Connect interrupts the callee.|
|`INVOCATION`|Does not send it. The caller receives `ERROR` with `wamp.error.payload_size_exceeded`. When the callee already has earlier input of a progressive call, Bondy Connect interrupts it, and the callee receives none of the later input.|

Each refusal counts in [`bondy_wamp_dropped_total`](/connect/reference/metrics#wamp-messaging-rpc) with `reason="payload_size_exceeded"`. The `family` label is the type of the refused message: `event`, `result`, `error` or `invocation`. A message that holds a value the client's serializer cannot write gets the same handling, with `wamp.error.invalid_payload`. See [Values a serializer cannot write](/connect/reference/serialization#values-a-serializer-cannot-write).

The specification forbids the router to send such a message, and leaves the handling to the router. Bondy Connect drops an event rather than refusing the publication, because one subscriber's limit then does not stop delivery to the others.

### Sessions and messages

|Feature|Implemented|Notes|
|---|---|---|
|One session per transport connection|Yes|`wamp.connection_lifetime` accepts only `session`.|
|Closing the session and connection on a protocol error|Yes|See [Protocol errors](#protocol-errors).|
|Validation of URIs and custom attribute keys|Yes||
|Agent identification|Yes||
|`WELCOME` details|Yes|Among other keys, `WELCOME.Details` carries `realm`, `authid`, `authrole`, `authmethod`, `authprovider` (`com.leapsight.bondy`), `agent`, `roles`, and `authextra` with `session_guid` (the session's identifier that is unique in the cluster) and `node`. The `authid` of an anonymous session is a random UUID (version 4), different for each session.|
|Request IDs in sequence|Partial|Bondy Connect checks that the request IDs of a session increase by one only for a caller that announced `progressive_call_invocations`. For any other session, Bondy Connect routes a request whatever its ID.|

### Publish/Subscribe

|Feature|Implemented|Notes|
|---|---|---|
|Event ordering between a publisher and a subscriber|Partial|See [NC1](#nc1).|
|`SUBSCRIBED` before the first `EVENT` of the subscription|Yes|On every transport.|
|One subscription, and one subscription ID, shared by every subscriber to a topic|No|See [NC2](#nc2).|

### Routed RPC

|Feature|Implemented|Notes|
|---|---|---|
|Invocation ordering between a caller and a callee|Yes|The request IDs of the invocations that one caller causes on one callee increase. The request IDs that two callers cause on one callee can interleave.|
|`REGISTERED` before the first `INVOCATION` of the registration|Yes|On every transport.|
|One registration, and one registration ID, shared by every callee of a procedure|No|See [NC3](#nc3).|

## Advanced Profile

### Authentication

|Authentication method|Implemented|Notes|
|---|---|---|
|`anonymous`|Yes|Controlled by [`security.allow_anonymous_user`](/connect/reference/configuration/security#security.allow_anonymous_user). A `HELLO` with no `authid` requests an anonymous session, whatever its `authmethods` lists. When the realm does not allow `anonymous`, the reply is `ABORT` with `wamp.error.authentication_failed`.|
|`ticket`|Yes|A ticket issued by Bondy Connect. Supports [Single Sign-on](/connect/concepts/single_sign_on) across realms. Bondy Connect answers `HELLO` with a `CHALLENGE` whose `Extra` is empty, and the client puts the ticket in the `AUTHENTICATE` signature.|
|`wampcra`|Yes||
|`wamp-scram`|Yes|The router authenticates itself: `WELCOME.Details.authextra.verifier` carries `v=` followed by the Base64 text of the server signature. No channel binding.|
|`cryptosign`|Yes|Bondy Connect authenticates the client. Bondy Connect does not authenticate itself to the client: the `CHALLENGE` carries no router signature and no router public key. The `AUTHENTICATE` signature, hex-encoded, may be the 64-byte Ed25519 signature alone, or 96 bytes: the signature followed by the 32-byte challenge, as some client libraries send it. Bondy Connect accepts both and refuses any other length.|
|`cookie`|Yes|Transport-level, for the HTTP transports.|
|`trust`|Yes|Bondy Connect-specific. Accepts an existing `authid` without credentials; restrict it with sources.|
|`password`|Yes|Bondy Connect-specific. Bondy Connect answers `HELLO` with a `CHALLENGE` whose `Extra` is empty, and the client puts the password, in clear text, in the `AUTHENTICATE` signature. Use it only over TLS.|
|`oauth2`|Yes|Bondy Connect-specific.|
|`tls`|No|Listed by Bondy Connect, but has no implementation; a session that requests it is refused.|

### Publish/Subscribe

|Feature|Announced|Implemented|Notes|
|---|---|---|---|
|Subscriber black- and whitelisting|Yes|Yes|Bondy Connect filters on `exclude` and `eligible` (session IDs), and on `exclude_authid`, `exclude_authrole`, `eligible_authid` and `eligible_authrole`, for every subscription match policy and for retained events. An empty `eligible` list delivers the event to no subscriber.|
|Publisher exclusion|Yes|Yes|`exclude_me` defaults to `true`.|
|Publisher identification|Yes|Yes|`disclose_me` defaults to `true`, so the publisher's session ID is disclosed unless it opts out. Bondy Connect adds `_publisher_guid`, the publisher's session identifier that is unique in the cluster. `publisher_authrole` is absent when the publisher's session has no role.|
|Pattern-based subscription|Yes|Yes|Bondy Connect accepts the `match` option from a subscriber that did not announce the feature. See [Prefix patterns](#prefix-patterns).|
|Event retention|Yes|Yes|See [message retention](/connect/reference/configuration/wamp).|
|Payload passthru mode|Yes|Yes|Bondy Connect forwards the `ppt_*` options and does not check them against the features that the peers announced.|
|Session meta API|Yes|Partial|See [Session meta API](#session-meta-api).|
|Subscription meta API|Yes|Partial|Bondy Connect implements the `wamp.subscription.*` procedures and publishes the `on_subscribe` and `on_unsubscribe` events. Bondy Connect does not publish `on_create` or `on_delete`; see [NC4](#nc4).|
|Topic reflection|Yes|Yes|The `wamp.reflection.topic.*` procedures.|
|Publication trust levels|No|No||
|Sharded subscription|No|No||
|Event history|No|No||
|Subscription revocation|No|No||

### Routed RPC

|Feature|Announced|Implemented|Notes|
|---|---|---|---|
|Call timeout|Yes|Yes||
|Call canceling|Yes|Yes|Granted only to a session that announces it. Bondy Connect sends `INTERRUPT` only to a callee that announced `call_canceling`; for any other callee, `kill` and `killnowait` act as `skip`.|
|Caller identification|Yes|Yes|The caller's session ID is disclosed unless both the callee's `disclose_caller` and the caller's `disclose_me` are `false`. Bondy Connect adds `_caller_guid`, the caller's session identifier that is unique in the cluster. `caller_authrole` is absent when the caller's session has no role.|
|Pattern-based registration|Yes|Yes|See [Prefix patterns](#prefix-patterns) and [Calls that match several registrations](#calls-that-match-several-registrations).|
|Shared registration|Yes|Yes|Invocation policies `single`, `roundrobin`, `random`, `first` and `last`. When sessions on one node register a procedure with `single` concurrently, exactly one registration succeeds.|
|Progressive call results|Yes|Yes|Granted only to a session that announces it. Bondy Connect asks a callee for progressive results only when the callee also announced `call_canceling`; any other callee settles the call with one final `YIELD`. See [Dealer](/connect/reference/configuration/wamp#dealer).|
|Progressive calls|Yes|Yes|Granted only to a session that announces it. Bondy Connect routes a progressive call only to a callee that announced both `progressive_call_invocations` and `call_canceling`.|
|Payload passthru mode|Yes|Yes|Bondy Connect forwards the `ppt_*` options and does not check them against the features that the peers announced.|
|Registration meta API|Yes|Partial|Bondy Connect publishes `on_register` and `on_unregister`, but not `on_create` or `on_delete`. See [NC4](#nc4).|
|Session meta API|Yes|Partial|See [Session meta API](#session-meta-api).|
|Procedure reflection|Yes|Yes|The `wamp.reflection.procedure.*` and `wamp.reflection.error.*` procedures.|
|Call trust levels|No|No||
|Call reroute|No|No||
|Sharded registration|No|No||
|Registration revocation|No|No||
|Testament meta API|No|No||

### Prefix patterns

Bondy Connect matches a `prefix` registration or subscription as the specification does: the pattern matches every URI that starts with it. The match does not stop at a URI component. The pattern `com.app.order` matches `com.app.order.create` and also `com.app.orders_admin.delete`, as the pattern `com.myapp.myobject1` matches `com.myapp.myobject1-mysubobject1` in the specification. A pattern that ends with a dot, such as `com.app.order.`, matches the URIs below that component only.

A grant with `match` set to `prefix` follows the same rule, so a permission covers exactly the URIs that a registration or a subscription with the same pattern matches. A grant on `com.app.order` covers `com.app.orders_admin.delete`. To grant the URIs below one component only, end the pattern with a dot: `com.app.order.`. See [Grant](/connect/reference/wamp_api/grant).

*Changed in 1.3.0.* From 1.0.0 to 1.2.1 a `prefix` grant matched on a URI component boundary, and a cluster node matched the registrations and subscriptions of its peers the same way. See [What's New](/connect/whats_new#_1-2-2).

### Calls that match several registrations

When a call matches more than one registration, Bondy Connect routes it to one, in the order the specification gives:

1. The registration with the `exact` policy.
2. The `prefix` registration with the longest pattern.
3. The `wildcard` registration with the longest portion of URI components before each wildcard. Bondy Connect compares the first portion, then the second, and so on. For a call to `a1.b2.c88.d4.e5.f6.g7`, the pattern `a1.b2..d4.e5..g7` wins over `a1.b2..d4..f6.g7`.

A `prefix` registration that matches wins over every `wildcard` registration. The pattern `a1.b2.c3` matches a call to `a1.b2.c33.d4.e5`, so Bondy Connect routes that call to the `prefix` registration. The ranking example in the specification reports no prefix match for that call and selects a wildcard registration, which does not agree with the specification's own rule for prefix matching.

### Session meta API

Bondy Connect announces the session meta API on both the broker and dealer roles, and implements part of it:

- `wamp.session.get` is implemented.
- The `wamp.session.on_join` and `wamp.session.on_leave` events are published.
- `wamp.session.count`, `wamp.session.list`, `wamp.session.kill`, `wamp.session.kill_all`, `wamp.session.kill_by_authid` and `wamp.session.kill_by_authrole` are not implemented, and fail with `wamp.error.no_such_procedure`.

## Protocol errors

The table lists how the router replies to a message that it cannot accept. An `ABORT` closes the session and the connection.

|Message|Reply|
|---|---|
|A frame that does not decode: invalid JSON, malformed CBOR or MessagePack, a truncated frame, or bytes after the end of the message|`ABORT` with reason `wamp.error.protocol_violation`|
|A frame whose payload (`Arguments` or `ArgumentsKw`) does not decode, or does not complete the message|`ABORT` with reason `wamp.error.protocol_violation`|
|A frame that is not a WAMP array, or whose shape matches no WAMP message|`ABORT` with reason `wamp.error.protocol_violation`|
|A request or session ID that is not an integer from 0 to 2^53|`ABORT` with reason `wamp.error.protocol_violation`|
|A field of the wrong WAMP type, such as a `Details` or `Options` that is not a dictionary, or a URI that is not a string|`ABORT` with reason `wamp.error.protocol_violation`|
|An option or detail with an invalid value, such as a `HELLO` with no roles|`ABORT` with reason `wamp.error.protocol_violation`|
|Over the `erl` serialization, a term outside the WAMP data model, such as a tuple or an improper list|`ABORT` with reason `wamp.error.protocol_violation`|
|In a request, a URI that is not valid under [`wamp.uri.strictness`](/connect/reference/configuration/wamp#wamp.uri.strictness), or that is not UTF-8|`ERROR` with `wamp.error.invalid_uri`. The session stays open.|
|A `REGISTER` of a URI in a reserved namespace: the URI is `wamp`, `bondy`, `com.bondy` or `com.leapsight.bondy`, or continues one of them with a dot. `wampire.x` is in none.|`ERROR` with `wamp.error.not_authorized`. Bondy Connect serves the procedures of these namespaces itself.|
|In a `HELLO`, an `ABORT` or a `GOODBYE`, which have no request ID, such a URI|`ABORT` with reason `wamp.error.protocol_violation`. The `ABORT` does not repeat the URI.|
|No session when the listener's [`auth_timeout`](/connect/reference/configuration/listeners#listeners.$name.auth_timeout) runs out (default `30s`): no `HELLO`, or no `AUTHENTICATE` after the `CHALLENGE`|`ABORT` with reason `wamp.error.timeout`. Bondy Connect closes the connection. A RawSocket client that has not sent its handshake gets no `ABORT`, only the close.|
|A `HELLO` whose `authid` or `authrole` is not UTF-8|`ABORT` with reason `wamp.error.protocol_violation`|
|A message that only a router sends, such as `WELCOME`, `EVENT`, `RESULT` or `INVOCATION`|`ABORT` with reason `wamp.error.protocol_violation`|
|A `CANCEL` whose `mode` is not `skip`, `kill` or `killnowait`|`ABORT` with reason `wamp.error.protocol_violation`. The `ABORT` details name the option: `key` is `mode` and `code` is `invalid_datatype`.|
|A `YIELD`, or an `ERROR` for an `INVOCATION`, whose request ID names no pending invocation of the session: an ID Bondy Connect never sent, or one whose call has ended (answered, canceled or timed out)|Nothing. Bondy Connect drops the message, and the session stays open.|
|A progressive `YIELD` for a call that did not set `receive_progress`|`ABORT` with reason `wamp.error.protocol_violation`. The caller receives `ERROR`.|
|Over RawSocket, a frame header with a reserved bit set, or a frame of a reserved type (3 to 7)|The RawSocket error octets for use of reserved bits (`0x7F 0x30 0x00 0x00`). Bondy Connect closes the connection.|
|Over RawSocket, a message longer than the limit in Bondy Connect's handshake reply|No reply. Bondy Connect closes the connection. See [RawSocket message length](#rawsocket-message-length).|

Bondy Connect checks that the payload of every JSON and CBOR message decodes when the message arrives. A malformed payload therefore aborts the sender's session and never reaches a receiver.

## Non-compliance cases

Bondy Connect is a distributed router built for continuous availability. Its nodes do not coordinate through consensus. The cases below are where the specification assumes a single router, or coordination between routers, that Bondy Connect does not provide.

### NC1

**Requirement — ordering of events.** If a subscriber is subscribed to two topics and a publisher publishes one event to each, the subscriber receives them in publication order. A `SUBSCRIBED` reply reaches the subscriber before any `EVENT` for that subscription.

**Behaviour.** When the publisher and the subscriber are connected to the same node, Bondy Connect delivers events in order. When they are connected to different nodes, Bondy Connect does not guarantee the order. On every transport, the `SUBSCRIBED` reply reaches the subscriber before any `EVENT` for that subscription.

### NC2

**Requirement — shared subscriptions.** A subscription is created when the first client subscribes to a topic, and every later subscriber to the same topic receives the **same** subscription ID.

**Behaviour.** Each subscriber gets its own subscription, with its own ID, even for the same topic. Sharing one subscription between subscribers on different nodes would require the nodes to agree on it, which needs coordination Bondy Connect does not use.

### NC3

**Requirement — shared registrations.** A registration is created when the first callee registers a procedure, and every later callee of the same procedure receives the **same** registration ID.

**Behaviour.** Each callee gets its own registration, with its own ID, even for the same procedure. The reason is the same as for NC2.

### NC4

**Requirement — creation and deletion meta events.** The router publishes `wamp.registration.on_create` when a procedure gets its first registration, and `wamp.registration.on_delete` when it loses its last. The subscription meta API defines `wamp.subscription.on_create` and `wamp.subscription.on_delete` in the same way.

**Behaviour.** Bondy Connect does not publish these four events. A cluster cannot decide which registration or subscription is the first or the last for a URI without coordinating its nodes. Each node would announce its own, and a subscriber would see a URI deleted while other nodes still serve it. Bondy Connect publishes `on_register`, `on_unregister`, `on_subscribe` and `on_unsubscribe` for each registration and subscription instead. A client that needs to know whether a URI has registrations or subscriptions calls the `wamp.registration.*` or `wamp.subscription.*` meta procedures.
