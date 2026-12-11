---
outline: [2,3]
---
# Group
Group is a named collection of user or group identifiers. It can have permissions assigned to them directly or via the group membership, but cannot be authenticated.

## Description
You can use user groups to specify permissions for a collection of users, which makes permissions easier to manage for those users. When you grant a permission to a group, all of the users (and groups) in the group are granted that permission (by transitive rule).

::: warning Reserved Names
The following names are reserved and Bondy Connect will not allow them to be used as a value for the group's `name` property: `all`, `anonymous`, `any`, `from`, `on`, `to`.
:::

### Built-in groups
Every realm has the groups `resource_owners` and `api_clients`, which [OAuth2 resource owners and API clients](/connect/reference/wamp_api/oauth2) join. Bondy Connect does not store them. A group stored under either name, in the realm or in its [prototype](/connect/reference/wamp_api/realm), takes precedence, so a built-in group behaves as a group inherited from a prototype:

- `bondy.group.get` returns it, and `bondy.group.list` does not list it. In a child realm whose prototype stores a group of that name, `bondy.group.get` answers not found, as for any group the prototype defines.
- A grant on it applies whether it was made in the realm or in its prototype.
- To give it parents or metadata, add a group of that name with `bondy.group.add`. `bondy.group.update` and `bondy.group.delete` act on that stored group only, and answer `unknown_group` when there is none.
- Deleting the stored group removes its grants, every user's membership in it, and its place in the parents of other groups, as for any group. The built-in group applies again, with no members.
- A grant made in a child realm on a built-in group stops applying once the prototype stores a group of that name, as for any group the prototype defines.

<RbacDiagram />

## Types
### input_data(){.datatype}
The object used to create or update a group.

The object represents an overview of all the group properties; the available properties are detailed for each particular operation.

<DataTreeView :data="inputCreateData" :maxDepth="10" />

### group(){.datatype}
The representation of the group returned by the read or write operations e.g. `get`, `list`, `add` or `update`.

<DataTreeView :data="group" :maxDepth="10" />

## Procedures

|Name|URI|
|:---|:---|
|[Add a group to a realm](#add-a-group-to-a-realm)|`bondy.group.add`|
|[Update a group in a realm](#update-a-group-in-a-realm)|`bondy.group.update`|
|[Delete a group from a realm](#delete-a-group-from-a-realm)|`bondy.group.delete`|
|[Retrieve a group from a realm](#retrieve-a-group-from-a-realm)|`bondy.group.get`|
|[List all groups from a realm](#list-all-groups-from-a-realm)|`bondy.group.list`|
|[Add a group to a group](#add-a-group-to-a-group)|`bondy.group.add_group`|
|[Add groups to a group](#add-groups-to-a-group)|`bondy.group.add_groups`|
|[Remove a group from a group](#remove-a-group-from-a-group)|`bondy.group.remove_group`|
|[Remove groups from a group](#remove-groups-from-a-group)|`bondy.group.remove_groups`|

## Creating, updating, and deleting

### Add a group to a realm
#### bondy.group.add(realm_uri(), input_data()) -> group() {.wamp-procedure}
Creates a new group and adds it to the provided realm uri.

Publishes an event under topic [bondy.group.added](#bondy-group-added){.uri} after the group has been created.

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
* [bondy.error.already_exists](/connect/reference/wamp_api/errors/already_exists): when the provided name already exists.
* [bondy.error.missing_required_value](/connect/reference/wamp_api/errors/missing_required_value): when a required value is not provided
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value) with `code` `invalid_datatype`: when the data type is invalid. See [invalid_datatype](/connect/reference/wamp_api/errors/invalid_datatype).
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when the data value is invalid
* [bondy.error.invalid_data](/connect/reference/wamp_api/errors/invalid_data): when the data values are invalid
* `wamp.error.no_such_role`: when a group named in `groups` does not exist. `details.groups` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.add \
"com.leapsight.test_creation_1" '{"name":"group_1"}' | jq
```
- Response:
```json
{
  "groups": [],
  "meta": {},
  "name": "group_1",
  "type": "group",
  "version": "1.1"
}
```
:::
::: details Success Call with Groups
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.add \
"com.leapsight.test_creation_1" '{"name":"group_2", "groups":["group_1"]}' | jq
```
- Response:
```json
{
  "groups": [
    "group_1"
  ],
  "meta": {},
  "name": "group_2",
  "type": "group",
  "version": "1.1"
}
```
:::

### Update a group in a realm
#### bondy.group.update(realm_uri(), name(), input_data()) -> group() {.wamp-procedure}
Updates an existing group.

Publishes an event under topic [bondy.group.updated](#bondy-group-updated){.uri} after the group has been updated.

#### Call

##### Positional Args
<DataTreeView :data="updateArgs" :maxDepth="10" />

##### Keyword Args
None.

#### Result

##### Positional Results
<DataTreeView :data="updateResult" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when there is an invalid number of positional arguments.
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value) with `code` `invalid_datatype`: when the data type is invalid. See [invalid_datatype](/connect/reference/wamp_api/errors/invalid_datatype).
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when the data value is invalid, or when the group name is reserved
* [bondy.error.invalid_data](/connect/reference/wamp_api/errors/invalid_data): when the data values are invalid
* `wamp.error.no_such_role`: when a group named in `groups` does not exist. `details.groups` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.update \
"com.leapsight.test_creation_1" "group_1" '{"groups":["group_2"]}' | jq
```
- Response:
```json
{
  "groups": [
    "group_2"
  ],
  "meta": {},
  "name": "group_1",
  "type": "group",
  "version": "1.1"
}
```
:::

### Delete a group from a realm
#### bondy.group.delete(realm_uri(), name()) {.wamp-procedure}
Deletes an existing group from the provided realm uri.

Publishes an event under topic [bondy.group.deleted](#bondy-group-deleted){.uri} after the group has been deleted. The group is also removed from the parents of the realm's other groups, and each group whose parents change gets [bondy.group.updated](#bondy-group-updated){.uri}.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to modify the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The name of the group you want to delete.'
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

* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* [bondy.error.invalid_value](/connect/reference/wamp_api/errors/invalid_value): when the group name is reserved.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.delete \
"com.leapsight.test_creation_1" "group_3"
```
:::

## Querying

### Retrieve a group from a realm
#### bondy.group.get(realm_uri(), name()) -> group() {.wamp-procedure}
Retrieves the requested group name on the provided realm uri.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The group name of the group you want to retrieve.'
		}
	})"
/>

##### Keyword Args
None.

#### Result

##### Positional Results
The call result is a single positional argument containing a group:

<DataTreeView :data="group" :maxDepth="10" />

##### Keyword Results
None.

#### Errors

* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the provided group name is not found.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.get "com.leapsight.test_creation_1" "group_2" | jq
```
- Response
```json
{
  "groups": [
    "group_1"
  ],
  "meta": {},
  "name": "group_2",
  "type": "group",
  "version": "1.1"
}
```
:::

### List all groups from a realm
#### bondy.group.list(realm_uri()) -> page(group()) {.wamp-procedure}
Returns one [page](/connect/reference/wamp_api/pagination) of the groups of the realm. A client reads every group by calling again with the `cursor` of each page, until `has_more` is `false`.

Groups are in the order of the storage shards, not in name order. This order lets the walk read each group once.

::: info
The `anonymous` group is on the first page only, ahead of the stored groups, and counts against `limit`.
:::

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to retrieve the groups.'
		}
	})"
/>

##### Keyword Args
The `limit` and `cursor` keyword arguments that [Pagination](/connect/reference/wamp_api/pagination) describes. `limit` defaults to 100, and its maximum is 1000.

#### Result

##### Positional Results
The call result is a single positional argument: the page. Before 1.3.0, the result was the list of every group.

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
call bondy.group.list \
"com.leapsight.test_creation_1" | jq
```
- Response:
```json
{
  "has_more": false,
  "values": [
    {
      "groups": [],
      "meta": {},
      "name": "anonymous",
      "type": "group",
      "version": "1.1"
    },
    {
      "groups": [],
      "meta": {},
      "name": "group_1",
      "type": "group",
      "version": "1.1"
    }
  ]
}
```
:::

## Managing group membership

### Add a group to a group
#### bondy.group.add_group(realm_uri(), name(), name()) {.wamp-procedure}
Adds an existing group name to another existing group name.

Publishes an event under topic [bondy.group.updated](#bondy-group-updated){.uri} only when the group's parents change; a call that leaves them as they were changes nothing and publishes nothing.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to modify the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The name of the group you want to add a group name.'
		},
		'2':{
			'type': 'string',
			'required': true,
			'description' : 'The group name to add.'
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

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when there is an invalid number of positional arguments.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* `wamp.error.no_such_role`: when a group to add does not exist. `details.groups` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.add_group \
"com.leapsight.test_creation_1" "group_1" "group_2"
```
- Checking the updated group Response
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.get "com.leapsight.test_creation_1" "group_1" | jq
```
:::

### Add groups to a group
#### bondy.group.add_groups(realm_uri(), name(), [name()]) {.wamp-procedure}
Adds a list of existing group names to another existing group name.

Publishes an event under topic [bondy.group.updated](#bondy-group-updated){.uri} only when the group's parents change; a call that leaves them as they were changes nothing and publishes nothing.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to modify the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The name of the group you want to add a group names.'
		},
		'2':{
			'type': 'array',
			'required': true,
			'description' : 'The group names to add.',
			'items': {
				'type': 'string'
			}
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

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when there is an invalid number of positional arguments.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* `wamp.error.no_such_role`: when a group to add does not exist. `details.groups` names it. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.add_groups \
"com.leapsight.test_creation_1" "group_1" '["group_2","group3"]'
```
- Checking the updated group Response
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.get "com.leapsight.test_creation_1" "group_1" | jq
```
:::

### Remove a group from a group
#### bondy.group.remove_group(realm_uri(), name(), name()) {.wamp-procedure}
Removes an existing group name from another existing group name.

Publishes an event under topic [bondy.group.updated](#bondy-group-updated){.uri} only when the group's parents change; a call that leaves them as they were changes nothing and publishes nothing.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to modify the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The name of the group you want to remove a group name.'
		},
		'2':{
			'type': 'string',
			'required': true,
			'description' : 'The group name to remove.'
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

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when there is an invalid number of positional arguments.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the provided group name is not found.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.remove_group \
"com.leapsight.test_creation_1" "group_1" "group_2"
```
- Checking the updated group Response
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.get "com.leapsight.test_creation_1" "group_1" | jq
```
:::

### Remove groups from a group
#### bondy.group.remove_groups(realm_uri(), name(), [name()]) {.wamp-procedure}
Removes a list of existing group names from another existing group name.

Publishes an event under topic [bondy.group.updated](#bondy-group-updated){.uri} only when the group's parents change; a call that leaves them as they were changes nothing and publishes nothing.

#### Call

##### Positional Args
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'required': true,
			'description' : 'The URI of the realm you want to modify the group.'
		},
		'1':{
			'type': 'string',
			'required': true,
			'description' : 'The name of the group you want to remove a group names.'
		},
		'2':{
			'type': 'array',
			'required': true,
			'description' : 'The group names to remove.',
			'items': {
				'type': 'string'
			}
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

* [wamp.error.invalid_argument](/connect/reference/wamp_api/errors/wamp_invalid_argument): when there is an invalid number of positional arguments.
* [bondy.error.not_found](/connect/reference/wamp_api/errors/not_found): when the group does not exist. Before 1.3.0, Bondy Connect returned `bondy.error.internal_error`.

#### Examples

::: details Success Call
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.remove_groups \
"com.leapsight.test_creation_1" "group_1" '["group_2","group3"]'
```
- Checking the updated group Response
- Request
```bash
./wick --url ws://localhost:18080/ws \
--realm com.leapsight.bondy \
call bondy.group.get "com.leapsight.test_creation_1" "group_1" | jq
```
:::

## Topics

#### bondy.group.added{.wamp-topic}
##### Positional Results
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'description' : 'The realm uri.'
		},
		'1':{
			'type': 'string',
			'description' : 'The name of the group you have added.'
		}
	})"
/>

##### Keyword Results
None.

#### bondy.group.updated{.wamp-topic}
##### Positional Results
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'description' : 'The realm uri.'
		},
		'1':{
			'type': 'string',
			'description' : 'The name of the group you have updated.'
		}
	})"
/>

##### Keyword Results
None.

#### bondy.group.deleted{.wamp-topic}
##### Positional Results
<DataTreeView
	:maxDepth="10"
	:data="JSON.stringify({
		'0':{
			'type': 'string',
			'description' : 'The realm uri.'
		},
		'1':{
			'type': 'string',
			'description' : 'The name of the group you have deleted.'
		}
	})"
/>

##### Keyword Results
None.

<script>
const groupData = {
	"name": {
		"type": "string",
		"required": true,
		"mutable": false,
		"description": "The group identifier. This is always in lowercase."
	},
	"groups" :  {
		"type": "array",
		"required": false,
		"mutable": true,
		"description": "A list of group names.",
		"items": {
			"type": "string"
		}
	},
	"meta": {
        "type": "map",
        "required": true,
		"mutable": true,
		"description": "Group metadata.",
        "default": "`{}`"
    }
};

const inputCreateData = {...groupData};
const inputUpdateData = {...groupData};

const group = {...groupData};

export default {
	data() {
        return {
			inputCreateData: JSON.stringify(inputCreateData),
            group: JSON.stringify(group),
			createArgs: JSON.stringify({
				0:{ 
					'type': 'string',
					'required': true,
					'description' : 'The URI of the realm you want to add a group.'
				},
				1: {
					"type": "object",
					"description": "The group configuration data",
					"mutable": true,
					"properties" : inputCreateData
				}
			}),
			createResult: JSON.stringify({
				0: {
					"type": "object",
					"description": "The created group.",
					"mutable": true,
					"properties" : group
				}
			}),
			updateArgs: JSON.stringify({
				0:{ 
					'type': 'string',
					'required': true,
					'description' : 'The URI of the realm you want to update a group.'
				},
				1:{
					'type': 'string',
					'required': true,
					'description' : 'The name of the group you want to update.'
				},
				2: {
					"type": "object",
					"description": "The group configuration data",
					"mutable": true,
					"properties" : inputCreateData
				}
			}),
			updateResult: JSON.stringify({
				0: {
					"type": "object",
					"description": "The updated group.",
					"mutable": true,
					"properties" : group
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
							"description": "The groups of this page.",
							"items" : {
								"type": "object",
								"description": "The group.",
								"properties": group
							}
						},
						"has_more": {
							"type": "boolean",
							"description": "Whether more groups follow this page."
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
