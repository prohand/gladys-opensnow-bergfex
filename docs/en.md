# OpenSnow / Bergfex

Snow conditions of ski resorts in Gladys: snow depth on the mountain and in the valley, fresh snow of the last 24 hours, open lifts and pistes, snow condition and avalanche danger. The reports come from [bergfex](https://www.bergfex.com) (Alps and Central Europe, no account needed) and from the [OpenSnow API](https://opensnow.com/api/) (worldwide, API key reserved to OpenSnow's partners).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **OpenSnow / Bergfex** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

- **bergfex resorts**: the resorts to follow on bergfex, separated by commas. Open the resort page on [bergfex.com](https://www.bergfex.com/schneebericht/) and copy its address (`https://www.bergfex.com/serfaus-fiss-ladis/schneebericht/`) or just the path after the domain (`serfaus-fiss-ladis`). Addresses of the other bergfex sites (`bergfex.fr`, `bergfex.at`…) work too.
- **OpenSnow API key** (optional): the key OpenSnow gives its commercial partners. Without it, the OpenSnow resorts are ignored.
- **OpenSnow resorts**: OpenSnow slugs (`alta`) or numeric ids, separated by commas.
- **Refresh interval**: minutes between two reads of the reports, from 15 to 1440 (30 by default). Resorts publish their report once or twice a day.

Save, then click **Check the resorts**: the integration reads every resort now and says, for each one, whether its report could be read.

> bergfex has no public API: like the Home Assistant integration, this one reads the public resort pages. bergfex protects its site against robots (Cloudflare) and may refuse some requests; the integration then says so ("refused by the source") and never tries to get around the protection.

## Devices

Go to **Discovery**: each resort shows up as a device; add the ones you want. Each device has these features:

| Feature                | Unit | Source   |
| ---------------------- | ---- | -------- |
| Status (open, closed)  | text | both     |
| Snow depth (mountain)  | cm   | both     |
| Snow depth (valley)    | cm   | both     |
| New snow (24 h)        | cm   | both     |
| Open lifts             | -    | both     |
| Snow condition         | text | both     |
| Open pistes            | km   | bergfex  |
| Avalanche danger level | 1-5  | bergfex  |
| Open runs              | -    | OpenSnow |

A value the resort does not publish is left empty (never set to zero). With OpenSnow, the mountain and valley depths are the top and the bottom of the base depth range, or the base depth when there is no range.

## Scenes and dashboards

**Scene triggers** (in the scene editor, under the integration):

- **Fresh snow at a resort**: a report announces new snow. Variables: resort name, new snow, mountain and valley depths.
- **Resort opened or closed**: filter on the new status. Variables: resort name, open lifts.
- **New snow report**: a resort published a new report. Variables: resort name, status, depths, new snow, open lifts.
- **Snow report unavailable**: the report can no longer be read (refused, resort not found, API key refused, source unreachable, no report). Fires once, until the source answers again.

Each trigger can be limited to one resort. The events are computed by the scheduled refreshes: a restart of the integration replays nothing.

**Scene actions**:

- **Read a snow report**: reads a resort now and gives its values to the next actions of the scene (report read, name, status, depths, new snow, open lifts, snow condition).
- **Refresh the snow reports**: reads every resort now (outputs: resorts read, resorts failed).

These actions never fire a trigger themselves; the next scheduled refresh does.

**Dashboard widget** **Snow report**: choose a resort in its settings (the first one otherwise). It shows the mountain and valley depths, the fresh snow and the open lifts, then the status, the snow condition, the open pistes, the avalanche danger and the time of the report, with a **Refresh** button and a link to the resort page.

## Countries

bergfex covers Austria, Germany, Switzerland, Italy, France, Slovenia, Czechia, Poland and Slovakia; OpenSnow mainly North America, with resorts around the world.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-opensnow-bergfex/issues).
