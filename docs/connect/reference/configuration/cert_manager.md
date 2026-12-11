# Certificate Manager Configuration Reference

Configure the central TLS certificate manager that handles CA trust, server certificates, and mTLS for all Bondy Connect network connections.

## CA Trust Store

@[config](cert_manager.cacertfile,path,N/A,v1.0.0-rc.54)

Path to a PEM file containing additional trusted CA certificates for outbound TLS connections (OIDC providers, HTTP Connector backends, etc.).

These certificates are merged with the [certifi](https://hex.pm/packages/certifi) Mozilla CA bundle and (when available) the OS trust store. The merged, deduplicated set is used by all outbound HTTPS connections that Bondy Connect initiates. If not set, only those two sources are used — a listener's own `listeners.$name.tls.cacertfile` is **not** consulted, because that anchors verification of inbound clients on one socket, not Bondy Connect's own outbound trust.

::: tip
Use this option when Bondy Connect needs to trust certificates signed by an internal CA or a development CA like [mkcert](https://github.com/FiloSottile/mkcert). The configured PEM file is read at startup and can be reloaded at runtime via the `bondy.cert_manager.reload_cacerts` [WAMP procedure](/connect/reference/wamp_api/cert_manager#reload-ca-certificates).
:::


## Listener mTLS

Mutual TLS (client certificate verification) is configured **per
listener**, in the listener's own TLS block — see
[TLS material](/connect/reference/configuration/listeners#tls-material) in
the Network Listeners reference:

```
listeners.public_wamp_tls.tls.verify               = verify_peer
listeners.public_wamp_tls.tls.cacertfile           = /path/to/cacert.pem
listeners.public_wamp_tls.tls.fail_if_no_peer_cert = on
```

`verify = verify_peer` requires a client certificate issued by a CA in
`cacertfile`. `fail_if_no_peer_cert` defaults to `on` with `verify_peer`;
`off` lets a client presenting no certificate connect.

The `bondy.cert_manager.set_client_auth`
[WAMP procedure](/connect/reference/wamp_api/cert_manager#set-client-auth)
replaces these options at runtime, for new connections, until the node
restarts.

@[configDeprecated](api_gateway.https.verify,listeners.$name.tls.verify,v1.0.0,/connect/reference/configuration/listeners)

@[configDeprecated](admin_api.https.verify,listeners.$name.tls.verify,v1.0.0,/connect/reference/configuration/listeners)

@[configDeprecated](wamp.tls.verify,listeners.$name.tls.verify,v1.0.0,/connect/reference/configuration/listeners)

@[configDeprecated](wamp.tls.fail_if_no_peer_cert,listeners.$name.tls.fail_if_no_peer_cert,v1.0.0,/connect/reference/configuration/listeners)

The removed per-scheme spellings (`api_gateway.https.*`,
`admin_api.https.*`, `wamp.tls.*`) are no longer read — see
[Migrating from the pre-1.0 keys](/connect/reference/configuration/listeners#migrating-from-the-pre-1-0-keys).
