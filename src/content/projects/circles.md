---
name: "Circles"
tagline: "Leading the takeover of the Gnosis App wallet and Circles' backends, onto a platform we run ourselves"
description: "Head of Engineering at Circles: the Gnosis App wallet and Circles' backends moved with their history into Bun monorepos on a GKE platform built with Pulumi, locked down by default, with Kratos as the team's agent platform."
status: production
role: "Head of Engineering"
period: "Sep 2026 - present"
order: 0
featured: true
icon: "layers"
tech:
  - "Pulumi"
  - "GKE"
  - "Bun"
  - "Hono"
  - "Postgres"
  - "Svelte"
  - "Cloudflare Workers"
  - "pi"
metrics:
  - label: "Prod API requests, 14 days"
    value: "885k"
  - label: "Age of the inherited code"
    value: "3+ years"
  - label: "Score history migrated"
    value: "25 GB"
  - label: "Wallet API calls without a 5xx"
    value: "99.94%"
  - label: "Commits in 12 weeks"
    value: "1,742"
links:
  - label: "getcircles.one"
    url: "https://getcircles.one"
articleGroups:
  - "circles"
draft: false
---

## What Circles is

Circles is an alternative money system for communities, built on Gnosis Chain. I lead the engineering team that took over two codebases at once: the Gnosis App wallet from Gnosis, and the backends the upstream Circles team ran. Most of that code is older than the team. The wallet's history starts in July 2023.

## Taking over the code

Each codebase moved into a Bun monorepo with its full git history, so `git log --follow` and `git blame` still reach the first upstream commit. The wallet, its two backends and its ops tools came in on 21 October and switched to Bun the same day. The Gnosis code then moved, unchanged, into an `inherited/` folder that we run but don't build on: new code reaches it only through a small adapters folder, and a dependency check in CI refuses any other import.

Since then we've been retiring it. The old ops tools are gone, and the legacy wallet API now runs inside the new wallet API's process, on autoscaled pods.

## The platform

infra-core, started on 24 September, is Pulumi in TypeScript for everything the apps share: one GCP project, one GKE cluster for every app and environment, a Cloud SQL Postgres instance per environment, Cloudflare DNS, and the components each app builds its workloads from. Secrets live in Secret Manager, declared with secretspec and synced into the cluster by External Secrets Operator, so a rotated value reaches the pods without a deploy. The wallet's frontend moved from Netlify to a Cloudflare Worker. CI runs on GitHub Actions runners on a Hetzner server, with BuildKit started on demand, and a merge to main deploys production.

The whole cluster, preprod included, runs on two e2-standard-4 nodes. Over the 14 days to 18 December, the production gateway served about 885,000 API requests, peaking around 20 a second, and the wallet API answered 99.94% of its 423,500 requests without a server error. Those figures come from the cluster's Prometheus, which keeps about 15 days.

## Locking it down

The security baseline lives in the shared components, so a new service starts with it. Every workload sits behind the gateway, with default-deny ingress and Pod Security `restricted`. Each service has its own Workload Identity instead of a key file, CI deploys through GitHub's OIDC instead of stored credentials, and production resources are protected against deletion. Keys that sign on-chain never go in git, config or an image, and a service holding one never runs as two copies at once.

## Moving Circles' backends over

The upstream team's services (referrals, invites, reputation scores, score groups, the bots that trust members into groups, and an admin app) moved into a second monorepo the same way, and ran beside the originals until the switch. The first data batch on 27 November copied rep-score's history, 6.5 million rows and about 25 GB, at about 340,000 rows a minute. By then our job had been rescoring 28,229 avatars every hour for three days, with the same top scores as the upstream copy.

On 1 December every service switched over between 11:33 and 12:14 UTC. The smoke tests passed: a new wallet was trusted and approved, and an invite link was created and stored.

## Agents for the team

Agents running on [L'Atelier](/projects/atelier/) review the services repo's pull requests at every push, and a pull request isn't ready to merge until their findings are fixed or answered. Kratos, the team's agent platform, answers questions in Slack, reads production, writes to it only once two people approve with passkeys, files tickets, and proposes changes to its own agents through retro pull requests that a person reviews. I wrote up how it works in [Kratos: Replacing LibreChat With Our Own Agent Runtime](/articles/circles/kratos-agent-runtime/).

## My role

I lead the tech team and stay in the code: 1,742 commits across the Circles repos in the 12 weeks from 24 September to 17 December, spread over the platform, both migrations, the wallet and Kratos. I'm also the operator for production: the cluster, the production database, and the go-live switches.
