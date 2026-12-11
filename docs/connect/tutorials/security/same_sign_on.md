---
related:
    - type: concepts
      text: Realms
      link: /connect/concepts/realms
      description: Realms are routing and administrative domains that act as namespaces. All resources in Bondy Connect belong to a Realm.
    - text: Realm
      type: WAMP API Reference
      link: /connect/reference/wamp_api/realm
      description: Creating, retrieving and managing realms and also enabling, disabling and checking per realm security status.
    - text: Realm
      type: HTTP API Reference
      link: /connect/reference/http_api/realm
      description: Creating, retrieving and managing realms and also enabling, disabling and checking per realm security status.
---
# Using Same Sign-on
Learn how to create and use a Same Sign-on realm.

## Introduction

This tutorial builds an SSO realm and links two other realms to it, so a single set of credentials authenticates across all three.

In this example we will have a user called `Linda` and three realms `com.example.realm.1`, `com.example.realm.2` and `com.example.realm.3`.

`Linda` needs to have access to all realms. Without SSO realms `Linda` would have separate credentials per realm.

So the goal of this tutorial is to teach you how to use SSO realms to allow these users to be able to authenticate in all three realms using a single set of credentials.

## Steps

### 1. Create the SSO realm
The first thing we need to do is create the SSO Realm. Let's call it `com.example.sso`.

The following shows how to create it using the [Realm WAMP API](/connect/reference/wamp_api/realm) to do it.

::: code-group
```Javascript 6-7
// Session is attached to Master Realm
// and user has been granted permission
// to call the procedure
wampy.call('bondy.realm.create', [{
   'uri': 'com.example.sso',
   'is_sso_realm': true,
   'allow_connections': false,
   'security_enabled': true,
   'authmethods': []
}], {
   onSuccess: function(result) {
      console.log('SSO realm created successfully');
   },
   onError: function(error) {
      console.error('Failed to create realm:', error);
   }
});
```
:::

Notice that in line 6 we set property `is_sso_realm` to true.

Congratulations, that's all we need to define this realm as an SSO realm!

Also notice that on line 7 we disallow connections. This means no user can open a session attached to this realm (which is the recommended option) as the role of this realm is just to become a shared Identity Provider for other realms.

::: info Note
Notice that disallowing connections doesn't affect our ability to manage the realm, because to do it we need to open a session attached to the [Master Realm](/connect/concepts/realms#master-realm) anyway.
:::

### 2. Create the user realms
Now that we have the SSO realm we can put it to work. We now need to create the three realms.

To do that we just need to use the following declaration, replacing the value for `uri` property with the respective ones defined in the previous section.

::: code-group
```Javascript 6-7
// Session is attached to Master Realm
// and user has been granted permission
// to call the procedure
wampy.call('bondy.realm.create', [{
   'uri': 'com.example.realm.1', // change for realms 2 and 3
   'is_sso_realm': false,
   'sso_realm_uri': 'com.example.sso',
   'allow_connections': true,
   'security_enabled': true,
   'authmethods': ['wampcra', 'cryptosign'],
   'sources': [
      ...
   ],
   'groups': [
      ...
   ],
   'grants': [
      ...
   ]
}], {
   onSuccess: function(result) {
      console.log('User realm created successfully');
   },
   onError: function(error) {
      console.error('Failed to create user realm:', error);
   }
});
```
:::

Line 7 tells the `com.example.realm.1` realm to delegate the management of credentials and authentication to the `com.example.sso` realm.

Notice that this does not prevent you from having local users (with local credentials) in those realms. By default a user added to the realm does NOT use the SSO Realm. We need to tell Bondy Connect we want that when creating the users. We will do this in the next step.

### 3. Add the user
Now that all realms have been created we will add `Linda` as an "SSO user".

We have two options:
* **Direct option**: Add the user in the SSO realm first, and then in the other 3 realms.
    1. Create the user in the SSO realm using the `bondy.user.add` procedure **while logged in on the Bondy Connect Admin realm.** The call requires passing 2 arguments: the SSO realm URI and a User Data object which should include the user credentials.
    2. Then call `bondy.user.add` for the `com.example.realm.1` realm (without including the credentials).
* **Indirect option** : Add the user to each realm (only available If the user does not yet exist in the SSO realm):
    1. Create the user in the `com.example.realm.1` realm, passing the parameter `sso_realm_uri` with the URI of the SSO realm supported by the realm , as it will be demonstrated below. Bondy Connect will automatically create the user in the SSO realm.

In the following example we will use **Indirect Option** to create the user `Linda` in the three realms **which will result in the user being also created in the SSO realm** and linked to it.

::: code-group
```Javascript 11
// Session is attached to Master Realm
// and user has been granted permission
// to call the procedure
wampy.call('bondy.user.add', [
   'com.example.realm.1',
   {
      'username': 'linda@gmail.com',
      'password': '123456',
      'groups': ['admin'],
      'meta' : {'country': 'us'},
      'sso_realm_uri': 'com.example.sso'
   }
], {
   onSuccess: function(result) {
      console.log('User added successfully');
   },
   onError: function(error) {
      console.error('Failed to add user:', error);
   }
});
```
:::

The `admin` group has to exist in `com.example.realm.1`. Bondy Connect refuses a user whose groups do not exist in the realm.

::: warning
If the user already exists in `com.example.realm.1`, the call fails with an `already_exists` error. If the user already exists in the SSO realm, Bondy Connect links the new local user to it and ignores the credentials in the call.
:::

::: info Note
Notice that the user data object includes the property `sso_realm_uri` set to the SSO Realm Uri. This property has to match the realm's property of the same name.
:::

The above call creates two linked records.

The first record is **created in the SSO realm**. It holds the credentials and has no groups and no metadata of its own. Bondy Connect stores a key derived from the password, never the password itself:

```json
{
  "username": "linda@gmail.com",
  "password": "...",
  "groups": [],
  "meta" : {}
}
```

The second record is created **in the `com.example.realm.1` realm** and looks like this:

```json
{
  "username": "linda@gmail.com",
  "sso_realm_uri": "com.example.sso",
  "groups": ["admin"],
  "meta" : {"country": "us"}
}
```

Notice that the credentials (password in this case) are not in the second record and instead we have a link to the SSO realm which contains the credentials (see the `sso_realm_uri` property).

We need to repeat the step again to add `Linda` to realms 2 and 3. Notice that we could remove the `password` property now as it will be ignored since `Linda` already exists in the SSO Realm.

The following diagram shows the end result:

<SameSignOnExampleDiagram />

Now `Linda` can authenticate to all three realms using a single set of credentials. Moreover, performing a password change on any of the three realms will actually change it in the SSO realm, having immediate effect across all associated realms.

## FAQs
### Is this the same as Single Sign-on?

No. Same Sign-on still requires the user to authenticate again when opening a session on a realm. See [Bondy Single Sign-on](/connect/concepts/single_sign_on).

### Where does the authorization happen?

Authorization is still performed by the realm the user is connecting to. That means the permissions will be those granted by the local RBAC configuration for the realm. Bondy Same Sign-on only handles authentication.

### Do I need to change the clients code to use Same Sign-on?

There is no need to change the client code to use Same Sign-on. The user can login using its credentials to any of the realms it belongs to.

### Which realm should I use for changing an SSO user credentials?

Changing credentials (`password` or `authorized_keys`) can be done by calling the Bondy Connect APIs while logged-in on **any of the realms the user is associated with**, Bondy Connect will forward the operation to the linked SSO realm.

### Can I create local (non SSO) users on my realm?

Yes. Users can still be created just on your realm (aka a "local" user). To do this, create the user without specifying a value for the property `sso_realm_uri`, or set it to `null`.

