# Corresponding source

Oxalis Task is built from the upstream Flowplan image pinned in
`dense/Dockerfile`:

```
FROM ghcr.io/yannicschuller/flowplan@sha256:04b291b76efafbf87788698ab76fe451e94278fc373ab29ec114f7f99534ab07
```

The corresponding upstream source is Flowplan 0.17.0:

https://github.com/yannicschuller/flowplan/tree/v0.17.0

Tag `v0.17.0` resolves to commit `bfbbe93abce719eee78cd6d8238df28c8b9da440`.

The modifications applied by this repository are the files in `dense/`.
Build with:

```sh
docker build -t oxalis-task:dense19 ./dense
```

The running instance exposes this repository as its source link
(`FLOWPLAN_SOURCE_URL`). The AGPL-3.0 license text is in `LICENSE`.
