// The published security advisories of bondy-connect, read from the GitHub
// REST API when the site is built. The GitHub advisory is the record; this
// page only lists it.
//
// A failed request fails the build: a security page that silently shows an
// empty or stale list is worse than a deploy that does not happen.
//
// An archived version (DOCS_BASE set, see release-docs.yml) is built once and
// never again, so its list would freeze at tag time. It fetches nothing and
// its page points to the list of the current site instead.

import { ORIGINS } from '@bondy/site-chrome/sitemap'

const API =
  'https://api.github.com/repos/bondy-io/bondy-connect/security-advisories'
const PER_PAGE = 100

export default {
  async load() {
    if ((process.env.DOCS_BASE ?? '/') !== '/') {
      return {
        currentUrl: `${ORIGINS.docs}/connect/reference/security_advisories`,
        advisories: []
      }
    }
    const advisories = await fetchPublished()
    return {
      currentUrl: null,
      advisories: advisories
        .map(toEntry)
        .sort((a, b) => b.published.localeCompare(a.published))
    }
  }
}

async function fetchPublished() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'bondy-docs-build'
  }
  // Without a token GitHub allows 60 requests an hour per address, which a
  // shared CI runner can exhaust. CI passes GITHUB_TOKEN.
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }
  const all = []
  for (let page = 1; ; page++) {
    const url = `${API}?state=published&per_page=${PER_PAGE}&page=${page}`
    const res = await fetch(url, { headers })
    if (!res.ok) {
      throw new Error(
        `security advisories: GET ${url} answered ${res.status}: ` +
          (await res.text())
      )
    }
    const batch = await res.json()
    all.push(...batch)
    if (batch.length < PER_PAGE) return all
  }
}

function toEntry(a) {
  return {
    ghsa: a.ghsa_id,
    cve: a.cve_id,
    url: a.html_url,
    summary: a.summary.trim(),
    severity: a.severity,
    published: a.published_at.slice(0, 10),
    affected: a.vulnerabilities.map((v) => v.vulnerable_version_range),
    patched: a.vulnerabilities.map((v) => v.patched_versions),
    credits: a.credits_detailed.map((c) => ({
      login: c.user.login,
      url: c.user.html_url
    }))
  }
}
