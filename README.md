# Neato Botvac (Vacuula)

Neato Botvac robot vacuums: start, pause, return to dock, battery, through [Vacuula](https://github.com/vacuula/vacuula), the local server that replaces the Neato cloud (shut down at the end of 2025).

_Intégration Neato Botvac (Vacuula) pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/gboulvin/gladys-neato-botvac/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Neato Botvac (Vacuula)** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-neato-botvac · Open in a codespace: https://codespaces.new/gboulvin/gladys-neato-botvac

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-neato-botvac:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
