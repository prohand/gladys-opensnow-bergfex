# OpenSnow / Bergfex

Snow conditions of ski resorts in [Gladys Assistant](https://gladysassistant.com): snow depth on the mountain and in the valley, fresh snow, open lifts and pistes, snow condition and avalanche danger, from [bergfex](https://www.bergfex.com) and the [OpenSnow API](https://opensnow.com/api/). One device per resort, scene triggers (fresh snow, resort opened or closed, new report, report unavailable), scene actions and a dashboard widget.

_Enneigement des stations de ski dans Gladys, via bergfex et OpenSnow._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-opensnow-bergfex/issues).

## Install

From Gladys: **Integrations** → external integrations store → **OpenSnow / Bergfex** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-opensnow-bergfex · Open in a codespace: https://codespaces.new/prohand/gladys-opensnow-bergfex

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-opensnow-bergfex:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
