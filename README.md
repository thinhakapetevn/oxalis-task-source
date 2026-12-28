# Oxalis Task — source patches

This repository contains the modifications used by **Oxalis Task**, a
self-hosted deployment of [Flowplan](https://github.com/yannicschuller/flowplan).

It is not a full copy of Flowplan. `dense/` is the build context that applies
the UI patches, Vietnamese translation and login font to the upstream Flowplan
image.

## Upstream

- Flowplan 0.17.0 — https://github.com/yannicschuller/flowplan
- Base image: `ghcr.io/yannicschuller/flowplan@sha256:04b291b76efafbf87788698ab76fe451e94278fc373ab29ec114f7f99534ab07`
- License: GNU AGPL-3.0-only (see `LICENSE`)

## Build

```sh
docker build -t oxalis-task:dense31 ./dense
```

The Dockerfile starts from the digest above, applies the patches to the built
app, and adds `InterTabular.woff2` to `public/fonts/`.

## Changes

- `dense/dense.css`: dense tables, status icons, dashboard summary, login font.
- `dense/patch.mjs` and `dense/view-patch.mjs`: build-time patches.
- `dense/i18n-vi.mjs` and `dense/vi.json`: Vietnamese UI.
- `dense/feedback-patch.mjs`, `dense/ox-feedback.mjs`, `dense/ox-feedback-client.js`,
  `dense/feedback.css`: feedback block in the sidebar; reports are stored on the
  server and a masked copy can go to GitHub issues (`GITHUB_FEEDBACK_REPO`,
  `GITHUB_FEEDBACK_TOKEN`).
- `dense/brand-patch.mjs`: page titles, login brand row and tagline, link to
  Flowplan; renames changed browser chunks.
- `dense/hub.mjs`, `dense/status-patch.mjs`, `dense/animals.mjs`: dashboard,
  status and avatar patches.
- `dense/InterTabular.woff2`: Inter v4.1 with tabular figures frozen (OFL;
  license in `dense/LICENSE-Inter.txt`).

## Attribution

Flowplan is copyright © Yannic Schuller and contributors. Oxalis Task keeps
the upstream copyright notice, AGPL license and third-party notices. See
`NOTICE` and `THIRD_PARTY_NOTICES.md`.
