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

<script setup>
import { data } from './security_advisories.data.js'
</script>

# Security Advisories

The vulnerabilities fixed in Bondy Connect, newest first. Each entry links to its GitHub security advisory. The advisory is the authoritative record: it holds the details, the workarounds and any later correction.

## Advisories

<p v-if="data.currentUrl">
  This version of the documentation does not keep the list. See the
  <a :href="data.currentUrl">security advisories</a> of the current version.
</p>

<p v-else-if="data.advisories.length === 0">
  Bondy Connect has published no security advisories.
</p>

<table v-else>
  <thead>
    <tr>
      <th>Advisory</th>
      <th>Severity</th>
      <th>Affected</th>
      <th>Fixed in</th>
      <th>Summary</th>
    </tr>
  </thead>
  <tbody>
    <tr v-for="a in data.advisories" :key="a.ghsa">
      <td>
        <a :href="a.url">{{ a.ghsa }}</a><br>
        <span v-if="a.cve">{{ a.cve }}</span>
        <span v-else>No CVE ID yet</span><br>
        Published {{ a.published }}
      </td>
      <td>{{ a.severity }}</td>
      <td><code v-for="r in a.affected" :key="r">{{ r }}</code></td>
      <td><code v-for="p in a.patched" :key="p">{{ p }}</code></td>
      <td>
        {{ a.summary }}
        <template v-if="a.credits.length">
          <br>Reported by
          <template v-for="(c, i) in a.credits" :key="c.login">
            <template v-if="i > 0">, </template><a :href="c.url">{{ c.login }}</a>
          </template>
        </template>
      </td>
    </tr>
  </tbody>
</table>

## Reporting a vulnerability

Do not open a public issue. Report the vulnerability privately on the [bondy-connect security page](https://github.com/bondy-io/bondy-connect/security).
