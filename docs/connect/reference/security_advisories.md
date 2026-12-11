---
outline: [2,3]
related:
    - text: Peer plane security
      type: Reference
      link: /connect/reference/configuration/cluster#peer-plane-security
      description: The settings that make the cluster peer listener admit only authenticated peers.
    - text: What's New in 1.3
      type: Reference
      link: /connect/whats_new
      description: The changes in each release, and the action each one needs.
---

# Security Advisories

The vulnerabilities fixed in Bondy Connect, newest first. Each entry links to its GitHub security advisory. The advisory is the authoritative record: it holds the severity score, the affected versions and any later correction.

## Advisories

| Advisory | CVE | Affected | Fixed in | Summary |
| --- | --- | --- | --- | --- |
| [GHSA-4qv2-fp5r-6q6p][ghsa-4qv2] | Requested | 1.2.1 and earlier | 1.3.0 | A clustered node accepts peers that have not authenticated, and such a peer can run commands on the node. |

### GHSA-4qv2-fp5r-6q6p: unauthenticated cluster peers

The cluster peer listener accepted a connection from anyone who could reach the peer port. Such a connection could run commands on the node and join the cluster.

From 1.3.0, a node with `cluster.enabled = on` refuses to start unless its peer listener admits only authenticated peers. To upgrade, configure peer authentication or mutual TLS on every node, then stop the whole cluster and start it with the new configuration. See [What's New in 1.3](/connect/whats_new#_1-3-0) and [Peer plane security](/connect/reference/configuration/cluster#peer-plane-security).

The fix follows from the Partisan advisory [GHSA-38p4-3gp9-mfx9][ghsa-38p4].

Reported by Ozgun Kultekin (Wakefield, [wakefield.co](https://wakefield.co)).

## Reporting a vulnerability

Do not open a public issue. Report the vulnerability privately on the [bondy-connect security page](https://github.com/bondy-io/bondy-connect/security).

[ghsa-4qv2]: https://github.com/bondy-io/bondy-connect/security/advisories/GHSA-4qv2-fp5r-6q6p
[ghsa-38p4]: https://github.com/lasp-lang/partisan/security/advisories/GHSA-38p4-3gp9-mfx9
