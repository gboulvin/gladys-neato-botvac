# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-14

### Added

- Neato Botvac robot vacuums through the Neato cloud: one device per robot with battery, cleaning (start, resume, pause) and return to dock.
- Scene triggers _Cleaning finished_ and _Robot error_, scene actions _Start cleaning_, _Pause cleaning_ and _Return to dock_, and the _Neato robot_ dashboard widget.
- "Test the connection" button in the configuration, documentation in English, French, German and Spanish.

### Changed

- Removed the demonstration devices, weather driver and example scene/widget entries of the template.

### Fixed

- Manifest: the e-mail setting uses the `string` type, the only text type the store accepts.

[Unreleased]: https://github.com/gboulvin/gladys-neato-botvac/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-neato-botvac/releases/tag/v1.1.0
