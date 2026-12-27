# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-27

### Fixed

- Memory growth: the date formatters are now reused instead of being created again for every date, which could fill the memory of the container over time.

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-07

### Added

- First version of the OpenSnow / Bergfex integration, created from the Gladys JavaScript template.
- Snow reports of ski resorts from bergfex (public resort pages, no account) and from the OpenSnow API (partner API key): one device per resort with its status, snow depths on the mountain and in the valley, fresh snow, open lifts, snow condition, open pistes and avalanche danger (bergfex) or open runs (OpenSnow).
- Configurable refresh interval (15 to 1440 minutes) and a "Check the resorts" button in the Configuration screen.
- Scene triggers: fresh snow, resort opened or closed, new snow report, snow report unavailable.
- Scene actions: read a snow report, refresh the snow reports.
- "Snow report" dashboard widget.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- The template examples: demo devices, Open-Meteo weather driver, demo scene trigger, scene action and widget.

[Unreleased]: https://github.com/prohand/gladys-opensnow-bergfex/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/prohand/gladys-opensnow-bergfex/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/prohand/gladys-opensnow-bergfex/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-opensnow-bergfex/releases/tag/v1.1.0
