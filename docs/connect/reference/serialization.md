---
outline: [2,3]
related:
    - text: "What is WAMP"
      type: "Concept"
      link: "/connect/concepts/wamp/what_is_wamp"
      description: "The serializations a WAMP session can negotiate."
    - text: "Error Reference"
      type: "Reference"
      link: "/connect/reference/errors"
      description: "The payload Bondy Connect returns when a request fails."
---

# Serialization

How Bondy Connect encodes and decodes values on the binary serializations, where a
format distinguishes things that Bondy Connect's internal representation does not,
and what Bondy Connect does with a message that does not decode. A client choosing
MessagePack or CBOR needs every rule. A JSON client needs the
[Text and bytes](#text-and-bytes), [Empty arguments](#empty-arguments),
[JSON](#json) and [Payload Passthru Mode](#payload-passthru-mode) sections.

## Text and bytes

MessagePack and CBOR each have two string types: a text string (MessagePack
`str`, CBOR major type 3) and a byte string (MessagePack `bin`, CBOR major
type 2). Bondy Connect holds both as the same thing, a sequence of bytes, so when it
encodes one it chooses the type from the content:

| Value | MessagePack | CBOR | JSON |
|---|---|---|---|
| Valid UTF-8 | `str` | text string | string |
| Not valid UTF-8 | `bin` | byte string | binary string |

JSON has no type for bytes. The binary string is the conversion that the WAMP specification defines for its JSON serialization: a string that starts with the character `\u0000`, followed by the Base64 text of the bytes. Bondy Connect reads a JSON string of that form as the bytes, so a CBOR or MessagePack peer receives a byte string. A JSON string that starts with `\u0000` and is not Base64 stays a string. Bondy Connect writes a value whose first byte is 0 as a binary string, also when the value is valid UTF-8, because a peer reads any string that starts with `\u0000` as bytes.

This applies to every string Bondy Connect writes: URIs, authentication methods,
error messages, map keys, and payload values. The `bondy_connect_sdk` Erlang
client encodes through the same rule.

On decode both types become the same value, so the distinction a client sent
does not survive a round trip through Bondy Connect's decoder. Bondy Connect decodes every
MessagePack message in full, so a MessagePack `bin` whose bytes happen to be
valid UTF-8 reaches the other peer as a `str`. The same holds for a JSON
binary string whose bytes are valid UTF-8: a peer on another serializer
receives it as text. Send binary data that must stay binary in a form that is not valid
UTF-8, or encode it (for example as Base64) inside a string.

## Empty arguments

Bondy Connect does not send on an empty `Arguments` list or an empty `ArgumentsKw`
dictionary, as the WAMP specification recommends. The rule is the same for
every pair of serializers:

| Payload received | Payload sent on |
|---|---|
| `[]` | none |
| `[]` and `{}` | none |
| Arguments and `{}` | The arguments alone |
| `[]` and a dictionary that is not empty | Unchanged. The empty list holds the position of `Arguments`. |

A receiver therefore cannot tell an empty `Arguments` list from no arguments.

## MessagePack

- **`nil`** is Bondy Connect's absent value, the same one a JSON `null` or a CBOR
  `null` decodes to. Bondy Connect writes an absent value as `nil`.
- **A map that repeats a key** keeps the first value.
- **Extension types** (`fixext`, `ext`, including the timestamp extension)
  have no meaning in WAMP and are rejected. So is the reserved type `0xC1`,
  and so is a truncated message or one with bytes after its end. When a
  message does not decode, Bondy Connect aborts the session with
  `wamp.error.protocol_violation`.
- **Integers** use the smallest MessagePack type that holds the value.
  **Floats** are written as 64-bit; a 32-bit float is accepted on decode.

## CBOR

- **`null` and `undefined`** both decode to Bondy Connect's absent value. Bondy Connect
  writes an absent value as `null`.
- **A message that does not decode**, such as a truncated message, one with
  bytes after its end, or an array whose declared length does not match its
  items, aborts the session with `wamp.error.protocol_violation`. Bondy Connect checks
  that the payload of each message decodes when the message arrives, so a
  malformed payload aborts the sender and never reaches a receiver.

## JSON

- **A message that is not one JSON value**, such as truncated text or text
  after the end of the value, aborts the session with
  `wamp.error.protocol_violation`. As for CBOR, Bondy Connect checks that the payload
  of each message decodes when the message arrives.

[WAMP Compliance](/connect/reference/protocols/wamp#protocol-errors) lists the
other messages Bondy Connect refuses, whatever the serialization.

## Payload Passthru Mode

A message carrying `ppt_scheme` has an opaque payload that Bondy Connect routes
without reading. Bondy Connect's own procedures need to read their arguments, so a
`CALL` with `ppt_scheme` to a procedure Bondy Connect implements is refused with
`wamp.error.invalid_argument`.

An `ERROR` that Bondy Connect itself raises in reply to a Payload Passthru request,
such as an authorization refusal, carries no `ppt_*` details: those describe
a payload, and an error Bondy Connect raises has none.
