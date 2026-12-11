---
outline: [2,3]
---
# Certificate Manager

The Certificate Manager provides WAMP procedures for managing TLS certificates at runtime without restarting Bondy Connect.

## Description

Bondy Connect's certificate manager (`bondy_cert_manager`) centralises all TLS certificate operations:

- **CA trust store** -- merges CA certificates from the `certifi` Mozilla bundle, a user-configured PEM file (`cert_manager.cacertfile`), and the OS trust store. Used for all outbound TLS connections (OIDC providers, HTTP Connector backends, etc.).
- **Server certificates** -- loads and checks the certificate and key of each TLS listener. The listener serves this certificate to every client, with or without SNI.
- **mTLS** -- per-listener client CA pools, `verify` mode, and `fail_if_no_peer_cert` settings for mutual TLS authentication.

### Live Certificate Rotation

When you rotate a server certificate or set client auth, the change applies to **new** TLS connections when the call returns. To apply it, the listener reopens its listening socket. Open connections are kept, and keep the certificate of their handshake. New connections are refused while the socket reopens.

A listener does not read its certificate files again on its own. The typical workflow for certificate renewal:

1. An external process (certbot, internal CA, cron job) writes new certificate files to disk.
2. Call `bondy.cert_manager.rotate_listener` or `bondy.cert_manager.rotate_all`.
3. New connections use the new certificate.

Bondy Connect checks the new settings before it changes anything: it opens a socket with them on a spare port. Settings the listener cannot open with are refused, and the listener keeps its previous settings. If the listener's socket then cannot reopen for another reason, such as its port taken by another process, the call answers [`bondy.error.unavailable`](/connect/reference/wamp_api/errors/unavailable). The listener keeps the new settings and stays suspended until you call [`bondy.listener.resume`](/connect/reference/wamp_api/#listener-procedures).

A change to a listener that is not running is stored, and the listener uses it when it starts. A change lasts until the node restarts, or until the listener's supervisor gives up and restarts it with its configured settings.

### Authority

::: warning Master realm only
Every procedure on this page requires a session on the **master realm**
(`com.leapsight.bondy`), and answers `wamp.error.not_authorized` anywhere else.

None of them takes a realm argument, because none of them is a per-realm
decision: the CA trust store and a listener's certificate are **node** state,
shared by every realm the node serves. A tenant reloading them would reach every
other tenant on that node.

The ordinary `wamp.call` permission applies on top, so these procedures are
grantable and revocable like any other — but a grant alone is not enough, and a
realm with security disabled does not become an exception.
:::


## Procedures

|Name|URI|
|:---|:---|
|[Reload CA certificates](#reload-ca-certificates)|`bondy.cert_manager.reload_cacerts`|
|[Rotate listener certificate](#rotate-listener-certificate)|`bondy.cert_manager.rotate_listener`|
|[Rotate all certificates](#rotate-all-certificates)|`bondy.cert_manager.rotate_all`|
|[Get server certificate info](#get-server-certificate-info)|`bondy.cert_manager.get_server_cert_info`|
|[Set client auth](#set-client-auth)|`bondy.cert_manager.set_client_auth`|
|[Get client auth](#get-client-auth)|`bondy.cert_manager.get_client_auth`|


### Reload CA certificates

#### bondy.cert_manager.reload_cacerts() -> result() {.wamp-procedure}

Re-reads CA certificates from all configured sources (certifi bundle, user PEM file, OS trust store), deduplicates them, and updates the in-memory trust store. New outbound TLS connections will use the updated CA certificates.

#### Call

##### Positional Args
None.

##### Keyword Args
None.

#### Result

##### Positional Results
None.

##### Keyword Results
None.


---


### Rotate listener certificate

#### bondy.cert_manager.rotate_listener(listener) -> result() {.wamp-procedure}

Re-reads the certificate and key files of the listener and applies them (see [Live Certificate Rotation](#live-certificate-rotation)). When the call returns, new connections get the new certificate, with or without SNI.

#### Call

##### Positional Args

<DataTreeView :maxDepth="10" :data="listener_arg"/>

##### Keyword Args
None.

#### Result

##### Positional Results
None.

##### Keyword Results
None.

#### Errors
- [`bondy.error.not_found`](/connect/reference/wamp_api/errors/not_found) -- the name is not a listener of this node.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) -- the listener does not use TLS; or it has no certificate file or no key file; or its certificate or key file cannot be read or decoded, the key is encrypted or of a type Bondy Connect does not serve (RSA, RSA-PSS, EC and EdDSA are served), or the key does not belong to the certificate, or the key is RSA and the listener's `ciphers` include an RSA key-exchange suite (`details.key` is `ciphers`); or the listener cannot open a socket with the new settings (`details.key` is `socket_opts`). The listener keeps its previous certificate. `details.key` names the file (`certfile` or `keyfile`) and `details.value` its path.
- [`bondy.error.unavailable`](/connect/reference/wamp_api/errors/unavailable) -- the listener holds the new certificate but its socket could not reopen, so it is suspended. `details.listeners` names it with the reason. Resolve the reason and call `bondy.listener.resume`.


---


### Rotate all certificates

#### bondy.cert_manager.rotate_all() -> result() {.wamp-procedure}

Rotates the certificate of every enabled listener whose [`listeners.$name.transport`](/connect/reference/configuration/listeners) is `tls`, as `rotate_listener` does.

When Bondy Connect cannot rotate the certificate of a listener, it logs a warning and continues with the next listener. The call then answers an error that names every listener that failed.

#### Call

##### Positional Args
None.

##### Keyword Args
None.

#### Result

##### Positional Results
None.

##### Keyword Results
None.

#### Errors
- [`bondy.error.unavailable`](/connect/reference/wamp_api/errors/unavailable) -- at least one listener holds its new certificate but could not reopen its socket, so it is suspended. `details.listeners` names those listeners with their reasons. Resolve each reason and call `bondy.listener.resume`.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) -- no listener was left suspended, and at least one listener's certificate was refused, for a reason `rotate_listener` gives. `details.listeners` names those listeners with their reasons. Each keeps its previous certificate.


---


### Get server certificate info

#### bondy.cert_manager.get_server_cert_info(listener) -> result(cert_info) {.wamp-procedure}

Returns metadata about the currently loaded server certificate for a listener. The private key is never exposed.

#### Call

##### Positional Args

<DataTreeView :maxDepth="10" :data="listener_arg"/>

##### Keyword Args
None.

#### Result

##### Positional Results

<DataTreeView :maxDepth="10" :data="cert_info"/>

##### Keyword Results
None.

#### Errors
- [`bondy.error.not_found`](/connect/reference/wamp_api/errors/not_found) -- the name is not a listener of this node; or no certificate is loaded for the listener. Bondy Connect loads the certificate of an enabled listener at boot; a disabled listener has none until `rotate_listener` loads it.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) -- the listener does not use TLS.


---


### Set client auth

#### bondy.cert_manager.set_client_auth(listener, options) -> result() {.wamp-procedure}

Sets the client certificate verification configuration for a listener. This enables or disables mutual TLS (mTLS) at runtime.

When the call returns, new connections are checked with the new configuration (see [Live Certificate Rotation](#live-certificate-rotation)). Existing connections are not affected.

The options replace the current mTLS configuration of the listener. They are not merged into it, so an option you omit takes its default. Bondy Connect checks the options before it stores them, and keeps the previous configuration when it refuses them.

#### Call

##### Positional Args

<DataTreeView :maxDepth="10" :data="set_client_auth_args"/>

##### Keyword Args
None.

#### Result

##### Positional Results
None.

##### Keyword Results
None.

#### Errors
- [`bondy.error.not_found`](/connect/reference/wamp_api/errors/not_found) -- the name is not a listener of this node.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) -- the listener does not use TLS; the options are not a map, or hold a key or value other than the ones below (`details.key` and `details.value` name it); or `cacertfile` cannot be read, holds no certificate, or holds a certificate that cannot be decoded.
- [`bondy.error.inconsistency_error`](/connect/reference/wamp_api/errors/inconsistency_error) -- `fail_if_no_peer_cert` is `true` and `verify` is not `verify_peer`; or `verify` is `verify_peer` and no `cacertfile` is given. `details.keys` names the options.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) with `details.key` `socket_opts` -- the listener cannot open a socket with the new configuration. Nothing changes.
- [`bondy.error.unavailable`](/connect/reference/wamp_api/errors/unavailable) -- the listener holds the new configuration but its socket could not reopen, so it is suspended. `details.listeners` names it with the reason. Resolve the reason and call `bondy.listener.resume`.


---


### Get client auth

#### bondy.cert_manager.get_client_auth(listener) -> result(mtls_config) {.wamp-procedure}

Returns the current mTLS configuration for a listener.

#### Call

##### Positional Args

<DataTreeView :maxDepth="10" :data="listener_arg"/>

##### Keyword Args
None.

#### Result

##### Positional Results

<DataTreeView :maxDepth="10" :data="mtls_config"/>

##### Keyword Results
None.

#### Errors
- [`bondy.error.not_found`](/connect/reference/wamp_api/errors/not_found) -- the name is not a listener of this node; or no mTLS configuration exists for the listener. Bondy Connect loads the configuration of an enabled listener that sets `tls.verify` at boot; a disabled listener has none until `set_client_auth` sets it.
- [`bondy.error.invalid_value`](/connect/reference/wamp_api/errors/invalid_value) -- the listener does not use TLS.


<script>
const listener_arg = {
    0: {
        type: "string",
        required: true,
        description: "The listener name: the `$name` of a `listeners.$name.*` block in the node configuration."
    }
};

const cert_info_data = {
    0: {
        type: "object",
        required: true,
        description: "Certificate metadata.",
        properties: {
            subject: {
                type: "string",
                required: true,
                description: "The Common Name (CN) of the certificate subject."
            },
            issuer: {
                type: "string",
                required: true,
                description: "The Common Name (CN) of the certificate issuer."
            },
            not_before: {
                type: "string",
                required: true,
                description: "The certificate validity start time (ASN.1 time format)."
            },
            not_after: {
                type: "string",
                required: true,
                description: "The certificate validity end time (ASN.1 time format)."
            },
            serial: {
                type: "string",
                required: true,
                description: "The certificate serial number."
            }
        }
    }
};

const set_client_auth_args_data = {
    0: {
        type: "string",
        required: true,
        description: "The listener name: the `$name` of a `listeners.$name.*` block in the node configuration."
    },
    1: {
        type: "object",
        required: true,
        description: "The mTLS configuration options.",
        properties: {
            verify: {
                type: "string",
                required: false,
                description: "The verification mode: verify_peer (request and verify a client certificate) or verify_none. Defaults to verify_none."
            },
            fail_if_no_peer_cert: {
                type: "boolean",
                required: false,
                description: "Whether to refuse a client that presents no certificate. Requires verify_peer. Defaults to true when verify is verify_peer, and to false otherwise."
            },
            cacertfile: {
                type: "string",
                required: false,
                description: "Path to a PEM file holding the CA certificates that client certificates are verified against. Required when verify is verify_peer."
            }
        }
    }
};

const mtls_config_data = {
    0: {
        type: "object",
        required: true,
        description: "The current mTLS configuration for the listener.",
        properties: {
            verify: {
                type: "string",
                required: true,
                description: "The verification mode: verify_peer or verify_none."
            },
            fail_if_no_peer_cert: {
                type: "boolean",
                required: true,
                description: "Whether a client that presents no certificate is refused."
            },
            cacerts: {
                type: "array",
                required: true,
                description: "The trusted client CA certificates (DER-encoded). Empty when no client CA file is configured.",
                items: {
                    type: "string"
                }
            }
        }
    }
};

export default {
    data() {
        return {
            listener_arg: JSON.stringify(listener_arg),
            cert_info: JSON.stringify(cert_info_data),
            set_client_auth_args: JSON.stringify(set_client_auth_args_data),
            mtls_config: JSON.stringify(mtls_config_data),
        }
    }
};
</script>
