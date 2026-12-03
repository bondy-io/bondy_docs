---
outline: [2,3]
related:
    - text: Mail
      type: Concept
      link: /connect/concepts/mail
      description: Why relays are operator-owned, why sender identity is derived, and what send_async does not promise.
    - text: Mail Configuration Reference
      type: Configuration Reference
      link: /connect/reference/configuration/mail
      description: Every mail.* key — relays, credentials, TLS, authority, pooling and health.
    - text: Sending Email
      type: How-to Guide
      link: /connect/guides/programming/sending_email
      description: Sending from a WAMP client, and sending on an event.
---

# Mail

Send email from a WAMP session. See [Mail](/connect/concepts/mail) for the model behind
these procedures; this page is the call shapes.

## Description

Every procedure takes the **realm as argument 0**. Bondy Connect supplies it from the
session when it is absent, and refuses a caller who supplies a realm that is
not the session's own. The master realm is the single exception, which is how
an operator acts on another realm's behalf.

So the two shapes below are equivalent for an ordinary session, and the second
is what you write:

```erlang
bondy.mail.send("com.acme.app", Request)   % explicit; the session's own realm
bondy.mail.send(Request)                   % realm taken from the session
```

::: warning Authorization
`bondy.mail.*` is gated by the standard `wamp.call` permission on the procedure
URI, so it is grantable per realm and per group, with prototype inheritance,
using [`bondy.grant`](/connect/reference/wamp_api/grant). No mail-specific permission
exists.

Two further checks happen inside Bondy Connect and are **not** grantable through the
API, because they belong to the operator rather than to the realm: whether the
realm may use the named relay
([`mail.relay.$name.realms`](/connect/reference/configuration/mail#mail.relay.$name.realms)),
and whether it may claim the sender it asked for
([`mail.relay.$name.allowed_from`](/connect/reference/configuration/mail#mail.relay.$name.allowed_from)).
:::

### The request object

<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        'id': {
            'type': 'string',
            'required': false,
            'description': 'Idempotency key. Sending the same key twice reports the first message instead of sending another. The check is cluster-wide, and the window is mail.status.ttl.'
        },
        'relay': {
            'type': 'string',
            'required': false,
            'description': 'Relay name. Defaults to mail.default_relay. Bondy Connect refuses a relay the calling realm may not use.'
        },
        'from': {
            'type': 'string',
            'required': false,
            'description': 'Sender, as a bare address or as a display name and address: no-reply@acme.com or Acme Ltd <no-reply@acme.com>. Defaults to the configured sender of the relay. allowed_from is matched against the ADDRESS, so a display name grants nothing. A name may not contain a control character, a double quote or a backslash.'
        },
        'to': {
            'type': 'list',
            'required': true,
            'description': 'Recipient addresses. Syntax-validated before the request is queued.'
        },
        'cc': {
            'type': 'list',
            'required': false,
            'description': 'Carbon-copy addresses.'
        },
        'bcc': {
            'type': 'list',
            'required': false,
            'description': 'Blind carbon-copy addresses. Delivered to via the envelope and absent from every header.'
        },
        'reply_to': {
            'type': 'string',
            'required': false,
            'description': 'Reply-To, as a bare address or as a display name and address.'
        },
        'subject': {
            'type': 'string',
            'required': true,
            'description': 'Subject line. Non-ASCII is encoded and decoded transparently.'
        },
        'text': {
            'type': 'string',
            'required': false,
            'description': 'Plain-text body. At least one of text or html is required.'
        },
        'html': {
            'type': 'string',
            'required': false,
            'description': 'HTML body. Supplying both produces a multipart/alternative message.'
        },
        'headers': {
            'type': 'map',
            'required': false,
            'description': 'Additional headers. A name or value containing CR, LF or NUL is REJECTED, not sanitised. Envelope and security headers (Bcc, Return-Path, Received, DKIM-Signature, Authentication-Results and similar) are refused.'
        },
        'attachments': {
            'type': 'list',
            'required': false,
            'description': 'A list of objects with filename, content_type and data. data is base64 on the wire and is decoded before the size limit is applied.'
        },
        'priority': {
            'type': 'string',
            'required': false,
            'description': 'normal (default) or low. A low priority message waits behind every normal one queued for the same relay, however long it has been waiting itself.'
        },
        'timeout': {
            'type': 'integer',
            'required': false,
            'description': 'Deadline in milliseconds. Bounded by the timeout of the relay: a caller may ask for less, never more.'
        }
    })"
/>

**Unknown keys are rejected, not ignored.** A misspelled `subjcet` produces
[`bondy.error.invalid_request`](/connect/reference/errors#client-and-request), whose
`details.keys` names the unknown keys, rather than an email with no subject.

## Procedures

#### bondy.mail.send(realm_uri, request) -> [result] {.wamp-procedure}

Send a message and wait until the relay has taken responsibility for it.

#### Call

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'string',
            'required': false,
            'description': 'The realm uri. Supplied from the session when absent. When present, it is the session realm, or the session is in the master realm.'
        },
        1: {
            'type': 'map',
            'required': true,
            'description': 'The request object, described above.'
        }
    })"
/>

##### Keyword Args
None. The request is positional: the realm occupies argument 0, so a shape
admitting both would make the first positional argument mean two different
things.

#### Result

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'map',
            'required': true,
            'description': 'An object with id (the message id), status (sent), receipt (the acknowledgement from the relay) and attempts (how many tries it took). A request whose idempotency key was already used answers with duplicate: true and reports the first message instead.'
        }
    })"
/>

::: info A receipt is not a delivery guarantee
It means the relay accepted the message. What happens after that is between the
relay and the recipient; Bondy Connect does not process bounces.
:::

##### Keyword Args
None.

#### bondy.mail.send_async(realm_uri, request) -> [result] {.wamp-procedure}

Queue a message and return without waiting.

#### Call

##### Positional Args
Identical to `bondy.mail.send`.

##### Keyword Args
None.

#### Result

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'map',
            'required': true,
            'description': 'An object with id (the message id, which bondy.mail.status.get takes) and status (queued).'
        }
    })"
/>

::: warning What a successful return does not mean
It does not mean the relay accepted the message, or saw it. It does not mean
the message will be delivered. And it does not survive a restart: the queue is
in memory, so a node that stops loses whatever it was holding.

What it does mean is that the message passed validation and authority and was
accepted into a bounded queue on this node.
:::

##### Keyword Args
None.

#### bondy.mail.status.get(realm_uri, id) -> [result] {.wamp-procedure}

Report what is known about a message.

#### Call

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'string',
            'required': false,
            'description': 'The realm uri. Supplied from the session when absent.'
        },
        1: {
            'type': 'string',
            'required': true,
            'description': 'The message id returned by send or send_async.'
        }
    })"
/>

##### Keyword Args
None.

#### Result

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'map',
            'required': true,
            'description': 'An object with status (queued, sent, failed, shed or unknown), and where known: relay, attempts, nature (permanent or transient) and error_class.'
        }
    })"
/>

| `status` | Meaning |
| --- | --- |
| `queued` | Accepted into a relay's queue on the owning node. |
| `sent` | A relay took responsibility for the message. Not a delivery guarantee. |
| `failed` | A relay was shown the message and it will not be delivered. |
| `shed` | It was dropped from the queue before any relay saw it: it outlived `mail.relay.$name.queue.ttl`, or the worker holding it stopped. `error_class` says which. |
| `unknown` | See below. |

::: tip A shed message may be retried with the same idempotency key
`failed` and `shed` differ in one way that matters to a client: an idempotency
key whose message `failed` is spent, and sending it again reports the failure
rather than sending anything. A key whose message was `shed` may be used again,
and doing so sends.

The rule behind both is the same — a key is consumed once a relay has been shown
the message. Bondy Connect cannot tell a relay that never saw a message from one that
accepted it and dropped the connection, so a failure is not licence to send
twice. A shed message was never offered to a relay at all.
:::

::: info unknown means four different things, on purpose
An id that never existed, a record that has aged out of `mail.status.ttl`, a
message belonging to another realm, and a message whose owning node is
unreachable all answer `unknown`.

Answering the same way for all four is deliberate: a caller cannot use this to
discover whether another realm's message exists, and an unreachable node
genuinely has an unknown answer because its queue was in memory.
:::

##### Keyword Args
None.

#### bondy.mail.relay.list(realm_uri) -> [page] {.wamp-procedure}

Lists the relays the calling realm may use, one [page](/connect/reference/wamp_api/pagination) at a time, ordered by relay name.

#### Call

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'string',
            'required': false,
            'description': 'The realm uri. Supplied from the session when absent.'
        }
    })"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000. A cursor is valid only for the realm that returned it.

#### Result

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'page',
            'required': true,
            'description': 'The page. Each entry of `values` is one relay, with name, transport, status (up or down) and from, never the host, the username or the credential. `has_more` tells whether more relays follow, and `cursor`, present only when `has_more` is `true`, is the cursor of the next page. Before 1.3.0, the result was the list of every relay.'
        }
    })"
/>

The list is **filtered, not annotated**: a realm is not shown a relay it would
be refused. A list of things you cannot have is an invitation to try them.

##### Keyword Args
None.

#### bondy.mail.test(realm_uri, address) -> [result] {.wamp-procedure}

Send a fixed test message, to prove a relay works.

::: warning Master realm only
This is an operator's check. It names a recipient directly and is refused for
any other realm.
:::

#### Call

##### Positional Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        0: {
            'type': 'string',
            'required': false,
            'description': 'The realm uri to send as. Supplied from the session when absent.'
        },
        1: {
            'type': 'string',
            'required': true,
            'description': 'The address to send the test message to.'
        }
    })"
/>

##### Keyword Args
<DataTreeView
    :maxDepth="10"
    :data="JSON.stringify({
        'relay': {
            'type': 'string',
            'required': false,
            'description': 'Which relay to test. Defaults to mail.default_relay.'
        }
    })"
/>

#### Result

##### Positional Args
As `bondy.mail.send`.

##### Keyword Args
None.

## Errors

|URI|Nature|Raised when|
|:---|:---|:---|
|[`bondy.error.mail_not_configured`](/connect/reference/wamp_api/errors/mail_not_configured)|Permanent|No relay is configured, or the named one cannot be used as configured.|
|[`bondy.error.no_such_relay`](/connect/reference/wamp_api/errors/no_such_relay)|Permanent|The named relay does not exist.|
|[`bondy.error.relay_not_permitted`](/connect/reference/wamp_api/errors/relay_not_permitted)|Permanent|The relay exists, but this realm may not use it.|
|[`bondy.error.sender_not_permitted`](/connect/reference/wamp_api/errors/sender_not_permitted)|Permanent|The requested `from` is outside the relay's `allowed_from`.|
|[`bondy.error.invalid_recipient`](/connect/reference/wamp_api/errors/invalid_recipient)|Permanent|An address is not a valid address.|
|[`bondy.error.mail_rejected`](/connect/reference/wamp_api/errors/mail_rejected)|Permanent|The relay refused the message with a `5xx`.|
|[`bondy.error.mail_delivery_failed`](/connect/reference/wamp_api/errors/mail_delivery_failed)|Transient|Delivery failed after exhausting its retries or its deadline.|
|[`bondy.error.relay_unavailable`](/connect/reference/wamp_api/errors/relay_unavailable)|Transient|The relay could not be reached.|
|[`bondy.error.mail_queue_full`](/connect/reference/wamp_api/errors/mail_queue_full)|Transient|The relay's queue is at its bound.|
|[`wamp.error.invalid_argument`](/connect/reference/wamp_api/errors/wamp_invalid_argument)|Permanent|`bondy.mail.relay.list` refused its `cursor`. `details.reason` is `stale` or `malformed`. The client restarts from the first page.|

Other errors a mail call can raise, all of them in the
[Error Reference](/connect/reference/errors):

- [`bondy.error.invalid_request`](/connect/reference/errors#client-and-request) —
  a malformed request, a refused header, or a key the request contract does
  not recognise. Permanent.
- `bondy.error.too_large_payload` — the message, or its recipient count,
  exceeds what the relay accepts. Permanent.
- `bondy.error.rate_limit_exceeded` — the relay's rate limit refused it.
  Transient.
- `bondy.error.request_timeout` — a synchronous `send` reached its deadline
  before the relay answered. Transient, and it says nothing about whether the
  message was delivered: use `status.get` with the id.
- [`bondy.error.unavailable`](/connect/reference/wamp_api/errors/unavailable) — the
  node that owns this idempotency key could not be reached. Transient, and no
  message was sent.

**No relay hostname, credential or SMTP banner ever appears in an error.** A
relay's rejection text is written by someone other than Bondy Connect, so only the
three-digit reply code survives — that is the part a caller can act on.

## See also
- [Mail](/connect/concepts/mail) — the model behind these procedures.
- [Sending Email](/connect/guides/programming/sending_email) — worked client examples.
- [Mail Configuration Reference](/connect/reference/configuration/mail) — the relays these calls name.
