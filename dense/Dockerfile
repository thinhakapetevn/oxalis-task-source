# Flowplan 0.17.0 with dense tables, avatars, dashboards and i18n fixes. See README.md.
FROM ghcr.io/yannicschuller/flowplan@sha256:04b291b76efafbf87788698ab76fe451e94278fc373ab29ec114f7f99534ab07
COPY dense.css patch.mjs view-patch.mjs animals.mjs hub.mjs i18n-patch.mjs status-patch.mjs i18n-vi.mjs brand-patch.mjs feedback.css feedback-patch.mjs ox-feedback-client.js /tmp/dense/
COPY vi.json /app/locales/vi.json
COPY InterTabular.woff2 /app/public/fonts/InterTabular.woff2
COPY ox-feedback.mjs /app/ox-feedback.mjs
COPY ox-screenshot.js /app/public/ox/screenshot.js
COPY ox-screenshot.LICENSE.txt /app/public/ox/screenshot.LICENSE.txt
ENV OX_BUILD=dense31
RUN node /tmp/dense/patch.mjs && node /tmp/dense/i18n-vi.mjs && node /tmp/dense/feedback-patch.mjs && node /tmp/dense/brand-patch.mjs && rm -r /tmp/dense
