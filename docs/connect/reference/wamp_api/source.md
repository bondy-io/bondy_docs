---
outline: [2,3]
---
# Source
Source is an access control rule used to restrict access based for a user based on the combination of the incoming IP address (CIDR masks) and the authentication method being used.

## Description
While user management enables you to control authorization with regard to users, security sources provide you with an interface for managing means of authentication. If you create users and grant them access to some or all of Bondy Connect's functionality, you will then need to define security sources required for authentication.

Sources are used to define authentication mechanisms. A user cannot be authenticated to Bondy Connect until one or more sources are assigned to it.

Bondy Connect security sources may be applied to a specific user, multiple users, or all users (using the keyword `all`).

<RbacDiagram />

### Authentication Methods
Bondy Connect provides various methods of authentication (called `authmethods` in WAMP).

#### anonymous
Anonymous authentication allows establishing a session without prompting the user for a username or credentials.

#### cryptosign
WAMP-Cryptosign is a WAMP authentication method based on public-private key cryptography. Specifically, it is based on Ed25519 digital signatures as described in [RFC8032](https://www.rfc-editor.org/info/rfc8032).

::: info Cryptosign vs. Passkey
WAMP-Cryptosign is a passwordless authentication method which is very similar to the new [Passkey](https://en.wikipedia.org/wiki/Passkey_(credential)) standard. It uses the same underlying crypto algorithm and principles.

WAMP-cryptosign was defined in the WAMP Protocol Specification way before Passkey was proposed and adopted by key industry players like Apple and Google.
:::

#### wampcra
WAMP Challenge-Response ("WAMP-CRA") authentication is a simple, secure authentication mechanism using a shared secret i.e. a password. The client and the router share a secret. The secret never travels the wire, hence WAMP-CRA can be used via non-TLS connections.

<!-- #### wamp-scram
The WAMP Salted Challenge Response Authentication Mechanism ("WAMP-SCRAM"), is a password-based authentication method where the shared secret is neither transmitted nor stored as cleartext. WAMP-SCRAM is based on RFC5802 (Salted Challenge Response Authentication Mechanism) and RFC7677 (SCRAM-SHA-256 and SCRAM-SHA-256-PLUS). -->

#### ticket
With Ticket-based authentication, the client needs to present the router an authentication "ticket". See the [Ticket](/connect/reference/wamp_api/ticket) documentation page for more details.

::: warning Important
A ticket is issued to a session that has already authenticated, using one of the methods listed in [`security.ticket.authmethods`](/connect/reference/configuration/security#security.ticket.authmethods). A user who obtains tickets therefore needs two sources: one for `ticket`, and one for the method the user authenticates with to obtain it.
:::

#### oauth2
With OAuth2-based authentication, the client needs to present the router an authentication "token". See the [OAuth2](/connect/reference/wamp_api/oauth2_token) documentation page for more details.

::: warning Important
A token request authenticates the resource owner, and the API client, with the `password` method. A user who obtains OAuth2 tokens therefore needs two sources: one for `password` and one for `oauth2`. See [Protecting an HTTP API with OAuth2](/connect/guides/security/protecting_an_http_api).

Obtaining an OAuth2 token requires the use of HTTP (Bondy Connect HTTP Gateway). If you are using WAMP mainly, just use [`ticket`](#ticket)
:::

#### cookie
With cookie-based authentication, the client presents the ticket cookie that the [OIDC](/connect/concepts/oidc_authentication) authorization code flow sets. No challenge is issued.

::: warning Important
Sources apply to an OIDC user whether or not Bondy Connect holds a user record for them. A user without a record, because the provider does not set `auto_provision`, is matched only by sources assigned to `all` and by the prototype realm's `all` sources. A source that names users requires those users to exist.
:::


### How sources are applied

As mentioned before, when managing security sources you always have the option of applying a source to either a single user, multiple users, or all users. If specific users and `all` have no sources in common, this presents no difficulty.

When several sources match a user connecting from an address, **every matching source counts**: a user-specific source does not hide a source assigned to `all`. Bondy Connect takes the methods named by all matching sources, keeps those the realm allows, and drops any the user cannot satisfy (for example `cryptosign` for a user with no `authorized_keys`). The client may use any method left. Take this example, in which a `cryptosign` source is assigned to `all` and a `wampcra` source is assigned to `alice`:

```json
{
	"usernames": "all",
	"cidr": "127.0.0.1/32",
	"authmethod": "cryptosign"
}
```

```json
{
	"usernames": ["alice"],
	"cidr": "127.0.0.1/32",
	"authmethod": "wampcra"
}
```

When `alice` connects from an address in `127.0.0.1/32`, she may authenticate with `wampcra`, and also with `cryptosign` if the realm allows it and her user record has `authorized_keys`. To restrict a user to one method, make sure no broader source matching that user and address names another method.

## Types
### input_data(){.datatype}
The object used to create or update a source.

The object represents an overview of all the source properties; the available properties are detailed for each particular operation.

<DataTreeView :data="inputCreateData" :maxDepth="10" />

### source(){.datatype}
The representation of the source returned by the read or write operations e.g. `get`, `list` or `add`.

<DataTreeView :data="source" :maxDepth="10" />

## Procedures

|Name|URI|
|:---|:---|
|[Add a source to a realm](#add-a-source-to-a-realm)|`bondy.source.add`|
|[Remove a source from a realm](#remove-a-source-from-a-realm)|`bondy.source.delete`|
|[Retrieve a source from a realm](#retrieve-a-source-from-a-realm) (deprecated)|`bondy.source.get`|
|[List all sources from a realm](#list-all-sources-from-a-realm)|`bondy.source.list`|
|[Find sources from a realm](#find-sources-from-a-realm)|`bondy.source.match`|

Bondy Connect does not publish an event when a source is added or removed.

## Creating and removing

### Add a source to a realm
#### bondy.source.add(realm_uri(), input_data()) -> source() {.wamp-procedure}
Creates a new source and adds it to the provided realm uri. This operation is **idempotent** and also works as an update.

#### Call

##### Positional Args
<DataTreeView :data="createArgs" :maxDepth="10" />

##### Keyword Args
None.

#### Result

##### Positional Results
<DataTreeView :data="createResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [wamp.error.no_such_realm](/connect/reference/wamp_api/errors/wamp_no_such_realm): when the realm does not exist.
* [bondy.error.missing_required_value](/connect/reference/wamp_api/errors/missing_required_value): when a required value is not provided
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value) with `code` `invalid_datatype`: when the data type is invalid. See [invalid_datatype](/connect/reference/wamp_api/errors/invalid_datatype).
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when the data value is invalid
* [bondy.error.invalid_data](/connect/reference/wamp_api/errors/invalid_data): when the data values are invalid.
* [wamp.error.no_such_principal](/connect/reference/wamp_api/errors/wamp_no_such_principal): when a username in `usernames` does not exist. `details.usernames` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.source.add \
"com.leapsight.test_creation_1" \
'{
	"usernames":["user_1"],
	"authmethod":"password",
	"cidr":"0.0.0.0/0"
}' | jq
```
- Response:
```json
{
  "authmethod": "password",
  "cidr": "0.0.0.0/0",
  "meta": {},
  "type": "source",
  "version": "1.1"
}
```
:::

### Remove a source from a realm
#### bondy.source.delete(realm_uri(), [username()] | all | anonymous, cidr()) {.wamp-procedure}
Removes an existing source from the provided realm uri.

#### Call

##### Positional Args
The operation supports 3 positional arguments with some reserved keys for the second arg (usernames):

<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to remove the source.'
		},
		'1':{
			'type': 'array',
			'required': true,
			'description' : 'The list of usernames of the source you want to remove.',
			'items': {
				'type': 'string'
			}
		},
		'2':{
			'type': 'string',
			'required': true,
			'description' : 'The cidr of the source you want to remove.'
		}
	})"
/>

##### Keyword Args
None.

#### Result

##### Positional Results
None.

##### Keyword Results
None.

#### Errors

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when the 3 required parameters are not provided.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.source.delete \
"com.leapsight.test_creation_1" '["user_1"]' "0.0.0.0/0"
```
:::

## Querying

### Retrieve a source from a realm
#### bondy.source.get(realm_uri, username, cidr) -> source() {.wamp-procedure}

::: warning Deprecated
Bondy Connect does not serve this procedure. A call to it, or to its legacy alias `bondy.security.find_source`, fails with [`bondy.error.deprecated_procedure`](/connect/reference/wamp_api/errors/deprecated_procedure).

Use [bondy.source.match](#find-sources-from-a-realm) to get the sources that apply to a user, or [bondy.source.list](#list-all-sources-from-a-realm) to get every source of a realm.
:::

### List all sources from a realm
#### bondy.source.list(realm_uri()) -> page(source()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the sources of the realm. A client reads every source by calling again with the `cursor` of each page, until `has_more` is `false`.

Sources are in the order of the storage shards. This order lets the walk read each source once.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the sources.'
		}
	})"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000.

#### Result

##### Positional Results
The call result is a single positional argument: the page. Before 1.3.0, the result was the list of every source.

<DataTreeView :data="listResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors
* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): `cursor` is not a cursor of this procedure for this realm. `details.reason` is `stale` or `malformed`. The client restarts from the first page.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.source.list \
"com.leapsight.test_creation_1" | jq
```
- Response:
```json
{
  "has_more": false,
  "values": [
    {
      "authmethod": "password",
      "cidr": "0.0.0.0/0",
      "meta": {},
      "type": "source",
      "username": "user_1",
      "version": "1.1"
    }
  ]
}
```
:::

### Find sources from a realm
#### bondy.source.match(realm_uri(), username()[, ip_address()]) -> page(source()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the sources that apply to `username` in the realm: the user's own sources, the realm's `all` sources, and those the realm inherits from its prototype.

Each source appears once. Sources are ordered by realm, then in storage order. Before 1.3.0, the result listed the prototype realm's `all` sources twice for a named user.

#### Call

##### Positional Args
The procedure takes the realm URI, a username and an optional IP address. The realm URI is required. Bondy Connect does not default it to the caller's realm, because the procedure also takes an optional trailing argument. A session outside the master realm can match only in its own realm.

<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The username, or `all` or `anonymous`.'
		},
		'2':{
			'type': 'ip_address',
			'required': false,
			'description' : 'The connecting client\'s IP address. See the warning below.'
		}
	})"
/>

::: warning A connection address cannot be passed over WAMP
The procedure accepts the connecting client's IP address only as an Erlang IP address tuple, which a WAMP client cannot send. Do not pass a third argument.
:::

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. A cursor is valid only for the realm and username that returned it.

#### Result

##### Positional Results
The call result is a single positional argument: the page.

<DataTreeView :data="listResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors
* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when the required parameters are not provided, or when `cursor` is not a cursor of this procedure for this realm and username. For a refused cursor, `details.reason` is `stale` or `malformed`, and the client restarts from the first page.

#### Examples

::: details Success Call matching the `all` sources
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.source.match "com.leapsight.test_creation_1" "all" | jq
```
- Response
```json
{
  "has_more": false,
  "values": [
    {
      "authmethod": "cryptosign",
      "cidr": "0.0.0.0/0",
      "meta": {
        "description": "Allows all users from any network authenticate using password credentials."
      },
      "type": "source",
      "username": "all",
      "version": "1.1"
    },
    {
      "authmethod": "password",
      "cidr": "0.0.0.0/0",
      "meta": {
        "description": "Allows all users from any network authenticate using password credentials. This should ideally be restricted to your local administrative or DMZ network."
      },
      "type": "source",
      "username": "all",
      "version": "1.1"
    },
    {
      "authmethod": "wampcra",
      "cidr": "0.0.0.0/0",
      "meta": {
        "description": "Allows all users from any network authenticate using password credentials."
      },
      "type": "source",
      "username": "all",
      "version": "1.1"
    }
  ]
}
```
:::
::: details Success Call realm and username matching
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.source.match "com.leapsight.test_creation_1" "user_1" | jq
```
- Response
```json
{
  "has_more": false,
  "values": [
    {
      "authmethod": "password",
      "cidr": "0.0.0.0/0",
      "meta": {},
      "type": "source",
      "username": "user_1",
      "version": "1.1"
    }
  ]
}
```
:::

<script>
const sourceData = {
	"usernames": {
		"type": "array",
		"required": true,
		"mutable": false,
		"description": "The string 'all' or a list of usernames.",
        "items": {
			"type": "string"
		}
	},
    "cidr": {
		"type": "string",
		"required": true,
		"mutable": true,
		"description": "A restricted IP/mask",
        "default": "0.0.0.0/0"
	},
	"authmethod" :  {
		"type": "string",
		"required": true,
		"mutable": true,
		"description": "The allowed authentication method."
	},
	"meta": {
        "type": "map",
        "required": true,
		"mutable": true,
		"description": "Source metadata.",
        "default": "`{}`"
    }
};

const inputCreateData = {...sourceData};
const inputUpdateData = {...sourceData};

const source = {...sourceData};

export default {
	data() {
        return {
			inputCreateData: JSON.stringify(inputCreateData),
            source: JSON.stringify(source),
			createArgs: JSON.stringify({
				0: {
					"type": "string",
					"required": true,
					"description": "The URI of the realm you want to add the source to."
				},
				1: {
					"type": "object",
					"description": "The source configuration data",
					"mutable": true,
					"properties" : inputCreateData
				}
			}),
			createResult: JSON.stringify({
				0: {
					"type": "object",
					"description": "The created source.",
					"mutable": true,
					"properties" : source
				}
			}),
            inputUpdateData: JSON.stringify(inputUpdateData),
			listResult: JSON.stringify({
				0: {
					"type": "object",
					"description": "The page.",
					"properties": {
						"values": {
							"type": "array",
							"description": "The sources of this page.",
							"items" : {
								"type": "object",
								"description": "The source.",
								"properties": source
							}
						},
						"has_more": {
							"type": "boolean",
							"description": "Whether more sources follow this page."
						},
						"cursor": {
							"type": "string",
							"description": "The cursor of the next page. Present only when `has_more` is `true`."
						}
					}
				}
			})
		}
	}
};
</script>