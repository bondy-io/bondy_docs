---
outline: [2,3]
---
# Grant
A Grant specifies the permissions assigned to a user, group, or role over a particular resource. It is essentially a directive that determines what actions can be performed by which entities on specific resources. This object helps enforce access control policies by defining who can access what and in what manner.

## Description
The Grant object serves to manage and enforce permissions within an RBAC system. It allows administrators to specify which roles or users have the authority to perform particular actions on resources.

It is an essential element in RBAC systems for defining and managing permissions, ensuring that access to resources is controlled, and aligning with organizational security policies.

To check what a grant actually allows — without performing the action it would gate — see [`bondy.rbac.authorize`](/connect/reference/wamp_api/rbac#check-an-authorization).

<RbacDiagram />

## Types
### grant(){.datatype}
The object used to create a new grant.
The representation of the grant is also returned by the read operations.

The object represents an overview of all the grant properties; the available properties are detailed for each particular operation.

<DataTreeView :data="grant" :maxDepth="10" />

#### Actions
Below the actions (WAMP Permissions) which can be configured on the resources:
- `wamp.register`
- `wamp.unregister`
- `wamp.call`
- `wamp.cancel`
- `wamp.subscribe`
- `wamp.unsubscribe`
- `wamp.publish`
- `wamp.disclose_caller`
- `wamp.disclose_publisher`

A grant may name `wamp.unregister` and `wamp.unsubscribe`, but Bondy Connect does not check them. A session removes its own registration or subscription without a grant, and cannot remove another session's, with or without one. Revoking a grant does not remove the registrations and subscriptions a session already holds.

## Procedures
These procedures facilitate the management of permissions in an RBAC system by allowing administrators to create, revoke, and review access rights for users, groups, and roles.

- Granting permissions (role, resource, permission): creates a grant to allow the specified role to access the specified resource with the given permission.
- Revoking permissions (role, resource, permission): removes a grant that allows the specified role to access the specified resource with the given permission.
- Listing permissions (realm|role): retrieves a list of permissions granted to the specified role (user or group) or even to the realm.

|Name|URI|
|:---|:---|
|[Create a new grant](#create-a-new-grant)|`bondy.grant.create`|
|[Revoke an existing grant](#revoke-an-existing-grant)|`bondy.grant.revoke`|
|[List the realm grants](#list-grants-of-the-realm)|`bondy.realm.grants`|
|[List the group grants](#list-grants-of-the-group)|`bondy.group.grants`|
|[List the user grants](#list-grants-of-the-user)|`bondy.user.grants`|

## Creating and revoking

### Create a new grant
#### bondy.grant.create(realm_uri(), input_data()) {.wamp-procedure}
This procedure is used to create a new grant, which assigns specific permissions to a user, group, or role for a particular resource. By invoking `bondy.grant.create`, administrators can specify who (the principal) is being granted access, what resources they can access, and what actions they are permitted to perform.

It creates a new grant and adds it to the given realm uri.

Use cases:
- grant **permissions** on {**resource**, `exact` | `prefix` | `wildcard`} to `all` | {**user** | **group** [,...]}

A resource with `match` set to `prefix` covers every URI that starts with its `uri`, as a `prefix` registration or subscription matches one. The match does not stop at a URI component: a grant on `com.app.order` covers `com.app.orders_admin.delete`. To grant the URIs below one component only, end the `uri` with a dot: `com.app.order.`. The empty `uri` covers every URI. See [Prefix patterns](/connect/reference/protocols/wamp#prefix-patterns).

##### Positional Args
<DataTreeView :data="inputArgs" :maxDepth="10" />

##### Keyword Args
None.

#### Result

##### Positional Results
None

##### Keyword Results
None.

#### Errors

* [wamp.error.no_such_realm](/connect/reference/wamp_api/errors/wamp_no_such_realm): when the given realm uri does not exist.
* `wamp.error.no_such_role`: when a given role is neither a user nor a group of the realm. `details.roles` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* [bondy.error.invalid_data](/connect/reference/wamp_api/errors/invalid_data): when there are validation failures on the given data.
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when a resource names the `uri` `any` (`details.key` is `uri`). `any` is not a resource: the empty `uri` with `match` set to `prefix` covers every URI. Before 1.3.0, Bondy Connect accepted such a grant, and it authorized nothing.

#### Examples

::: code-group
```javascript [Using Wampy.js]
wampy.call('bondy.grant.create', [
   'com.leapsight.test',
   {
        'permissions': [
            'wamp.subscribe',
            'wamp.unsubscribe',
            'wamp.call',
            'wamp.cancel'
        ],
        'resources': [
            {
                'uri': 'com.leapsight.example.',
                'match': 'prefix'
            },
            {
                'uri': 'com.leapsight.test.echo',
                'match': 'exact'
            }
        ],
        'roles': [
            'client'
        ]
    }
], {
    onSuccess: function(result) {
        console.log('Grant created successfully');
    },
    onError: function(error) {
        console.error('Failed to create grant:', error);
    }
});
```
```bash [Using wick]
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.grant.create \
"com.leapsight.test" \
'{
    "permissions": [
        "wamp.subscribe",
        "wamp.unsubscribe",
        "wamp.call",
        "wamp.cancel"
    ],
    "resources": [
        {
            "uri": "com.leapsight.example.",
            "match": "prefix"
        },
        {
            "uri": "com.leapsight.test.echo",
            "match": "exact"
        }
    ],
    "roles": [
        "client"
    ]
}' | jq
```
:::

### Revoke an existing grant
#### bondy.grant.revoke(realm_uri(), input_data()) {.wamp-procedure}
This procedure is used to remove an existing grant. When `bondy.grant.revoke` is called, it removes the permissions previously granted to a user, group, or role for a specific resource. This helps in managing and adjusting access control by revoking rights that are no longer needed or are being altered.

##### Positional Args
<DataTreeView :data="inputArgs" :maxDepth="10" />

##### Keyword Args
None.

#### Result

##### Positional Results
None

##### Keyword Results
None.

#### Errors

* `wamp.error.no_such_role`: when a given role is neither a user nor a group of the realm. `details.roles` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* [bondy.error.invalid_data](/connect/reference/wamp_api/errors/invalid_data): when there are validation failures on the given data.
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when a resource names the `uri` `any` (`details.key` is `uri`). `any` is not a resource: the empty `uri` with `match` set to `prefix` covers every URI. Before 1.3.0, Bondy Connect accepted such a grant, and it authorized nothing.

#### Examples

::: code-group
```javascript [Using Wampy.js]
wampy.call('bondy.grant.revoke', [
   'com.leapsight.test',
   {
        'permissions': [
            'wamp.subscribe',
            'wamp.unsubscribe'
        ],
        'resources': [
            {
                'uri': 'com.leapsight.example.',
                'match': 'prefix'
            }
        ],
        'roles': [
            'client'
        ]
    }
], {
    onSuccess: function(result) {
        console.log('Grant revoked successfully');
    },
    onError: function(error) {
        console.error('Failed to revoke grant:', error);
    }
});
```
```bash [Using wick]
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.grant.revoke \
"com.leapsight.test" \
'{
    "permissions": [
        "wamp.subscribe",
        "wamp.unsubscribe"
    ],
    "resources": [
        {
            "uri": "com.leapsight.example.",
            "match": "prefix"
        }
    ],
    "roles": [
        "client"
    ]
}' | jq
```
:::

## Querying

### List grants of the realm
#### bondy.realm.grants(realm_uri()) -> page(grant()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the grants of the realm: every permission granted in the realm, to each user, group and role, on each resource. Each grant names one role in `roles`. The grants are ordered by role, then by resource URI and match policy.

::: warning AUTHORIZATION
This call is only available to sessions attached to the **Master Realm**.
:::

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the grants.'
		}
	})"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000. A cursor is valid only for the procedure and the arguments that returned it.

#### Result

##### Positional Results
The call result is a single positional argument: the page. Before 1.3.0, the result was the list of every grant.

<DataTreeView :data="listResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the given realm uri does not exist.
* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): `cursor` is not a cursor of this procedure for these arguments. `details.reason` is `stale` or `malformed`. The client restarts from the first page.

#### Examples

::: code-group
```javascript [Using Wampy.js]
wampy.call('bondy.realm.grants', ['com.leapsight.test'], {
    onSuccess: function(grants) {
        console.log('Realm grants:', grants);
    },
    onError: function(error) {
        console.error('Failed to retrieve grants:', error);
    }
});
```
```bash [Using wick]
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.realm.grants \
"com.leapsight.test" | jq
```
```json [Result]
[
  {
    "has_more": false,
    "values": [
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel"
        ],
        "resource": {
          "match": "prefix",
          "uri": "com.leapsight.example."
        },
        "roles": [
          "client"
        ]
      },
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "exact",
          "uri": "com.leapsight.test.echo"
        },
        "roles": [
          "client"
        ]
      },
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "prefix",
          "uri": "com.leapsight.example."
        },
        "roles": [
          "clients"
        ]
      },
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "exact",
          "uri": "com.leapsight.test.echo"
        },
        "roles": [
          "clients"
        ]
      }
    ]
  }
]
```
:::

### List grants of the group
#### bondy.group.grants(realm_uri(), group_name()) -> page(grant()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the grants of a group: the permissions granted to the group directly and through its parent groups, on each resource. The grants are ordered by resource URI, then by match policy.

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the grants.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The group name.'
		}
	})"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000. A cursor is valid only for the procedure and the arguments that returned it.

#### Result

##### Positional Results
The call result is a single positional argument: the page. Before 1.3.0, the result was the list of every grant.

The procedure returns an empty page when the group does not exist.

<DataTreeView :data="listResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the given realm uri does not exist.
* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): `cursor` is not a cursor of this procedure for these arguments. `details.reason` is `stale` or `malformed`. The client restarts from the first page.

#### Examples

::: code-group
```javascript [Using Wampy.js]
wampy.call('bondy.group.grants', ['com.leapsight.test', 'client'], {
    onSuccess: function(grants) {
        console.log('Group grants:', grants);
    },
    onError: function(error) {
        console.error('Failed to retrieve group grants:', error);
    }
});
```
```bash [Using wick]
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.grants \
"com.leapsight.test" "client" | jq
```
```json [Result]
[
  {
    "has_more": false,
    "values": [
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel"
        ],
        "resource": {
          "match": "prefix",
          "uri": "com.leapsight.example."
        }
      },
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "exact",
          "uri": "com.leapsight.test.echo"
        }
      }
    ]
  }
]
```
:::

### List grants of the user
#### bondy.user.grants(realm_uri(), username()) -> page(grant()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the grants of a user: the permissions granted to the user directly and through the user's groups, on each resource. The grants are ordered by resource URI, then by match policy.

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the grants.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The username.'
		}
	})"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000. A cursor is valid only for the procedure and the arguments that returned it.

#### Result

##### Positional Results
The call result is a single positional argument: the page. Before 1.3.0, the result was the list of every grant.

The procedure returns an empty page when the user does not exist.

<DataTreeView :data="listResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the given realm uri does not exist.
* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): `cursor` is not a cursor of this procedure for these arguments. `details.reason` is `stale` or `malformed`. The client restarts from the first page.

#### Examples

::: code-group
```javascript [Using Wampy.js]
wampy.call('bondy.user.grants', ['com.leapsight.test', 'john.doe'], {
    onSuccess: function(grants) {
        console.log('User grants:', grants);
    },
    onError: function(error) {
        console.error('Failed to retrieve user grants:', error);
    }
});
```
```bash [Using wick]
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.user.grants \
"com.leapsight.test" "john.doe" | jq
```
```json [Result]
[
  {
    "has_more": false,
    "values": [
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "prefix",
          "uri": "com.leapsight.example."
        }
      },
      {
        "permissions": [
          "wamp.call",
          "wamp.cancel",
          "wamp.subscribe",
          "wamp.unsubscribe"
        ],
        "resource": {
          "match": "exact",
          "uri": "com.leapsight.test.echo"
        }
      }
    ]
  }
]
```
:::

<script>
    const resource = {
        "uri": {
            "type": "string",
            "required": true,
            "description": "A wamp uri."
        },       
        "match": {
            "type": "string",
            "required": true,
            "description": "Allowed values: `exact`, `prefix`, `wildcard`"
        }
    };
    const grantData = {
        "roles": {
            "type": "array",
            "required": true,
            "description": "A list of roles: user and group names, and the reserved groups `all` (every session) and `anonymous` (anonymous sessions), alone or with other roles. The names `bondy.realm.grants` lists, such as `group/ops`, `group/all` and `group/anonymous`, are accepted.",
            "items": {
                "type": "string"
            }
        },
        "permissions" :  {
            "type": "array",
            "required": true,
            "description": "A list of actions.",
            "items": {
                "type": "string"
            }
        },
        "resources" :  {
            "type": "array",
            "required": true,
            "description": "A list of resources.",
            "items": {
                "type": "object",
                "properties": resource
            }
        }
    };

const grant = {...grantData};

export default {
	data() {
        return {
            grant: JSON.stringify(grant),
			inputArgs: JSON.stringify({
				0:{ 
					'type': 'string',
					'required': true,
					'description' : 'The URI of the realm you want to add a grant.'
				},
				1: {
					"type": "object",
                    "required": true,
					"description": "The grant configuration data",
					"properties" : grant
				}
			}),
			listResult: JSON.stringify({
				0: {
					"type": "object",
					"description": "The page.",
					"properties": {
						"values": {
							"type": "array",
							"description": "The grants of this page.",
							"items" : {
								"type": "object",
								"description": "The grant.",
								"properties": grant
							}
						},
						"has_more": {
							"type": "boolean",
							"description": "Whether more grants follow this page."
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