# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.6.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.6.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.6.0] - 2026-12-18

### Changed

- The _Neato robot_ widget shows the state in a colored tile named after the robot, next to the battery, instead of a status row and a heading.

## [1.5.1] - 2026-12-18

### Fixed

- The cleaning maps show at last: run ids are dates (`2026-12-16T19:25:18Z`) and their colons were escaped in the Vacuula addresses, which Vacuula does not decode (HTTP 404).
- "Return to dock" waits for the pause to settle before sending the robot home, as the Vacuula page does, and does nothing on a robot already docked.

### Changed

- The _Neato robot_ widget only offers "Dock" when the robot accepts it: a D3 to D7 standing idle away from its dock refuses it (`command_rejected`), and the command now says why.

## [1.5.0] - 2026-12-18

### Added

- Spot cleaning of the size you choose (1 to 4 m per side, like the Vacuula web page): sizes from 1 × 1 m to 4 × 4 m in the "Clean…" form, a size of your own in the settings of the _Neato robot_ and _Neato quick clean_ widgets, and length and width fields in the _Start cleaning_ scene action.
- The _Neato robot_ widget shows when the robot is charging.

### Changed

- The _Neato robot_ widget shows the area, power and navigation on one row each, instead of one line without labels.
- "Localisé" is now "Ciblé" in French, as in Vacuula.

### Fixed

- A cleaning map Vacuula cannot serve no longer leaves an empty frame in the widgets: only rendered maps are shown, and the reason of a missing one is written to the integration log.

## [1.4.0] - 2026-12-16

### Added

- The _Neato robot_ widget is redesigned: map of the last cleaning, current settings, summary of the last cleaning, alert, and buttons that follow the state (start, "Clean…" form with area, power and navigation, pause or resume, stop, dock, locate).
- _Neato maintenance_ widget (D3 to D7): estimated time left before emptying the dust bin and changing the filter and brush, "maintenance done" form, reminder intervals, robot sounds, model, firmware, battery cycles and manufacturing date.
- _Neato cleanings_ widget (D3 to D7): the last cleanings recorded by Vacuula, with their map and details.
- _Neato quick clean_ widget: four cleaning presets chosen in the widget settings.
- _Maintenance due_ scene trigger, and _Stop cleaning_ and _Locate the robot_ scene actions; _Start cleaning_ gains the navigation and the area (whole house or spot).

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

[Unreleased]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.6.2...HEAD
[1.6.2]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.5.1...v1.6.0
[1.5.1]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-neato-botvac/releases/tag/v1.1.0
