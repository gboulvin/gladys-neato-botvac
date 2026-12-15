# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.3.0] - 2026-12-15

### Changed

- The integration is renamed _Neato Botvac (Vacuula)_, with a new cover showing the robot linked to the local server.

## [1.2.0] - 2026-12-15

### Changed

- The Neato cloud was shut down at the end of 2025: the integration now talks to [Vacuula](https://github.com/vacuula/vacuula), the community server that replaces it on the local network. The configuration asks for the address of the Vacuula server instead of the Neato e-mail and password (to enter again after the update), and the integration is now local only.
- Botvac D8, D9, D10 and D800 robots (generation 4) are supported next to the D3 to D7, through Vacuula. The D3 to D7 keep their serial number, hence their Gladys devices.
- "Return to dock" pauses a cleaning robot first, as the robots require.
- "Test the connection" tells how many robots Vacuula knows and how many are online; a robot disconnected from Vacuula shows as offline.

### Removed

- The Neato cloud account settings (e-mail, password).

## [1.1.0] - 2026-12-14

### Added

- Neato Botvac robot vacuums through the Neato cloud: one device per robot with battery, cleaning (start, resume, pause) and return to dock.
- Scene triggers _Cleaning finished_ and _Robot error_, scene actions _Start cleaning_, _Pause cleaning_ and _Return to dock_, and the _Neato robot_ dashboard widget.
- "Test the connection" button in the configuration, documentation in English, French, German and Spanish.

### Changed

- Removed the demonstration devices, weather driver and example scene/widget entries of the template.

### Fixed

- Manifest: the e-mail setting uses the `string` type, the only text type the store accepts.

[Unreleased]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-neato-botvac/releases/tag/v1.1.0
