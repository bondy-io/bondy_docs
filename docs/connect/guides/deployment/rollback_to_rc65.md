---
outline: [2,3]
related:
    - text: "What's New in 1.3"
      type: "Overview"
      link: "/connect/whats_new"
      description: "What changed between 1.0.0 and this release."
    - text: "Migrating from a Release Candidate"
      type: "Guide"
      link: "/connect/guides/deployment/migrating_from_a_release_candidate"
      description: "The forward path from a 1.0.0 release candidate."
---

# Rolling Back to 1.0.0-rc.65

A cluster that runs 1.2 or 1.3 cannot start on 1.0.0-rc.65 again: from its
first start, a 1.2 node writes stored data in a format that rc.65 cannot read.
This guide moves the data that the cluster holds now into a new rc.65 cluster.
It converts an export taken on 1.2 or 1.3 into a backup that rc.65 restores.

**Prerequisites:** the Admin API of the 1.2 or 1.3 cluster; a checkout of the
Bondy Connect source at the release the cluster runs, for
`scripts/export_to_legacy.escript`; the `lib` directory of that release; and
an rc.65 release you can deploy.

## What comes back, and what does not

Restored: realms and their keys, users and their passwords, aliases, groups and
group membership, user and group grants, sources, API Gateway specifications,
bridge relays, retained messages, and unexpired OAuth2 refresh tokens. An
access token or ticket that a restored realm signed before the export verifies
on rc.65, because the realm keeps its keys. The master realm,
`com.leapsight.bondy`, is the exception: rc.65 keeps its own master realm and
its own keys, so a token or ticket that the master realm signed does not
verify.

A client presents the refresh token it already holds, and rc.65 refreshes it.
This includes a token issued in a realm that uses an SSO realm: the client
refreshes it through that realm, as it did before. rc.65 handles a restored
refresh token differently from one it issued itself:

- The restored token stays valid after it is used, until it expires. Revoking
  it, or revoking all of the user's tokens (as a password change does), does
  not end it. Removing the user, or revoking every token of the realm, does.
- A user keeps one session through refresh. When a user holds several restored
  tokens, for example one per device, each refresh of a restored token
  replaces the token that the previous one produced. Every client but the last
  one to refresh logs in again at its next refresh. The converter reports how
  many clients this can affect.

Not restored:

- Refresh tokens that reach the cluster only through a pointer from a
  pre-1.2 token string. rc.65 does not accept those strings; their clients log
  in again.
- Expired refresh tokens, and the stored copies of access tokens. An access
  token still verifies by its signature until it expires.
- The ticket store. rc.65 accepts a ticket it has no copy of when
  `security.ticket.allow_not_found` is `on`, its default, provided the
  ticket's signature verifies. The realm keys come back, so every unexpired
  ticket the cluster issued verifies on rc.65 by its signature alone: a ticket
  revoked before the export is accepted again, and rc.65 ignores a ticket's
  `authroles` restriction. Set `security.ticket.allow_not_found = off` on the
  rc.65 cluster to refuse them. Their holders then authenticate again.
- Interfaces, MCP gateway documents and MCP upstream pins. rc.65 has no such
  data.
- A realm's `rate_limit`. rc.65 has no realm budgets.
- The master realm, `com.leapsight.bondy`. rc.65 creates its own at the first
  start and keeps it.

A realm, user or group that the rc.65 node already holds when you restore keeps
the rc.65 version. That is the master realm, and every realm and user in the
rc.65 configuration. The converter gives every restored value the earliest
timestamp there is, so the rc.65 version wins in whatever order you run the
steps.

## Steps

1. **Export the 1.2 or 1.3 cluster.** Call `bondy.export.create` with the
   directory to write to, then `bondy.export.status` until it reports the file.
   Stop writes to the cluster first: the export holds nothing written after it
   starts.

2. **Check the export.** Run the converter with the `escript` of the release
   that wrote the file, so that it can load that release's code:

   ```sh
   <release>/erts-*/bin/escript scripts/export_to_legacy.escript check \
       --release <release>/lib bondy_export.<timestamp>.bondy
   ```

   The report counts what the converter would write, what it drops, and what
   it skips. A dropped entry is data from the list above. A skipped entry is
   data rc.65 could hold that the converter does not convert, for a reason the
   report names: for example a realm whose keys are encrypted at rest
   (`realm_keys_encrypted`), or a table the converter does not know. The exit
   status is 1 when anything is skipped.

   An entry of a table the converter knows, in a form it does not know,
   stops the converter with an Erlang exception and exit status 127. Report
   such a failure as a defect; `--allow-skips` does not get past it. Exit
   status 2 means a usage error, an input file that is not a 1.2 or 1.3
   export, or a write that failed.

   If a realm is skipped as `realm_keys_encrypted`, the export holds that
   realm's private keys encrypted with the node's keyring, which the converter
   cannot open. Recreate that realm on rc.65 from configuration, or pass
   `--allow-skips` in the next step to convert everything else.

3. **Convert the export.**

   ```sh
   <release>/erts-*/bin/escript scripts/export_to_legacy.escript convert \
       --release <release>/lib bondy_export.<timestamp>.bondy rollback.bak
   ```

   The converter writes `rollback.bak.partial` and renames it to
   `rollback.bak` when the conversion is complete. A failed run removes the
   partial file, so `rollback.bak` exists only after exit status 0 or 1. The
   converter refuses to overwrite either file. A `rollback.bak.partial` left
   behind belongs to a run that was killed; delete it and convert again.

   The file holds the realms' private keys, the users' password hashes and
   the refresh tokens. The converter makes it readable by its owner only;
   keep it that way when you copy it to the rc.65 node.

4. **Deploy a new rc.65 cluster** with the configuration you used before the
   upgrade, and decide `security.ticket.allow_not_found` (see above). Start it
   with empty data directories.

5. **Restore on one rc.65 node.** Copy `rollback.bak` to the node and call
   `bondy.backup.restore` with `{"filename": "<path on the node>"}`. The node
   logs `Backup restore finished` with `read_count` and `merged_count`; on a
   new cluster the two are equal.

6. **Mint the keys of keyless realms.** If the report of step 3 ends with
   `action required: these realms have no keys`, run this on the rc.65 node
   for each realm it lists:

   ```sh
   bin/bondy eval 'bondy_realm:public_keys(<<"com.example.realm">>).'
   ```

   Such a realm never signed anything on 1.2 or 1.3, which create keys on
   first use. rc.65 creates them only in this call, and refuses token and
   ticket requests for the realm until then.

## Result

The rc.65 cluster holds the realms, users, groups, grants and sources of the
1.2 or 1.3 cluster at the moment of the export. To check, log in to a
restored realm with a user's password, or call `bondy.user.list` and
`bondy.source.list` on it.

To correct a conversion, restore on a new rc.65 cluster again. A second
converted file restored on the same node writes nothing for a key it already
restored: every converted record carries the same version.
