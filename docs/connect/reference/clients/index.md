---
outline: [2,3]
---
# WAMP Client Libraries
A component reaches Bondy Connect through a WAMP client library. This page lists the libraries known to work with Bondy Connect, by language.

Any library that implements the WAMP specification can connect to Bondy Connect, as long as it supports a transport, a serializer and an authentication method that Bondy Connect offers. [WAMP Compliance](/connect/reference/protocols/wamp) lists those. The WAMP project keeps a [list of implementations](https://wamp-proto.org/implementations.html#libraries) for languages not listed here.

## Bondy Connect SDK

The Bondy Connect SDK is Bondy Connect's own client library, with one SDK for each language. [Bondy Connect SDKs](/connect/sdk/index) lists them.

## Community libraries

Other projects maintain these libraries. Check each one against the features your component needs.

|Language|Library|Notes|
|:---|:---|:---|
|Dart and Flutter|[Connectanum](https://pub.dev/packages/connectanum)||
|Erlang|[wamp_client](https://github.com/leapsight/wamp_client)|Superseded by the Bondy Connect SDK.|
|Go|[Nexus](https://github.com/gammazero/nexus)||
|Java|[Autobahn\|Java](https://github.com/crossbario/autobahn-java)|For Android and Java 8 or later.|
|JavaScript|[Autobahn\|JS](https://github.com/crossbario/autobahn-js)|Browser and Node.js.|
|JavaScript|[Wampy.js](https://github.com/KSDaemon/wampy.js)|Browser and Node.js. See the [Wampy tutorial](/connect/tutorials/wamp/wampy).|
|Python|[Autobahn\|Python](https://github.com/crossbario/autobahn-python)|Requires Python 3.11 or later.|
|Ruby|[ruby_wamp_client](https://github.com/ericchapman/ruby_wamp_client)||

## Command-line client

[Wick](https://github.com/asimfarooq5/wamp-cli) calls procedures, publishes events and subscribes to topics from a shell. The examples in the WAMP API reference use it.
