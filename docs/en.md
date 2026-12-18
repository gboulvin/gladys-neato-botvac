# Neato Botvac (Vacuula)

Control your Neato Botvac robot vacuums from Gladys: start, pause, return to dock and battery level.

## Before you start: Vacuula

Neato (bought by Vorwerk) shut its cloud down at the end of 2025: the Neato app and the former integrations no longer work. This integration now goes through [Vacuula](https://github.com/vacuula/vacuula), a free, community-maintained server that replaces the Neato cloud **at home, on your local network**. You need:

1. **The Vacuula server**, running all the time: with Docker Compose, as a Home Assistant add-on, or in LXC (see its README). It uses ports 8050 (web page and API), 335 (D3 to D7 robots) and 3443 (D8 to D10 robots).
2. **Your robots connected to Vacuula**, once and for all, with the [Vacuula installer](https://github.com/vacuula/installer) (Windows, Linux, macOS; the robot is plugged in over USB). Nothing to take apart.
3. To check that your robots show up in the Vacuula web page (`http://<address>:8050`).

Robots supported by Vacuula: Botvac D3, D4, D5, D6, D7 (generation 3) and D8, D9, D10, D800 (generation 4). The original Botvac Connected is not supported by Vacuula yet.

## Install

In Gladys, open **Integrations**, then the external integrations store, look for **Neato Botvac (Vacuula)** and click **Install**. Wait for the container to start.

## Configuration

Open the **Configuration** tab, enter the **Vacuula server address** with its port, for example `http://192.168.1.20:8050`, and save. Use the IP address of the machine: the `vacuula.local` name does not resolve from the integration container. The robots known to Vacuula are found automatically; the **Test the connection** button tells how many there are and how many are online. The refresh interval (60 s minimum) sets how often the robots are read.

Everything stays on your local network: no account, no password. The Vacuula API has no authentication: do not expose it to the Internet.

If you already used this integration with the Neato cloud, your D3 to D7 robots should get their existing Gladys devices back (same serial number).

## Usage

Each robot shows up as a device with three features: **Battery** (percentage), **Cleaning** (on: start or resume a whole-house cleaning, off: pause it) and **Return to dock** (pauses a cleaning robot first). Add them to your dashboards from the device page.

Maps, zones, schedules and the cleaning history are managed in the Vacuula web page.

## Scenes and dashboards

**Triggers**: _Cleaning finished_ and _Robot error_ (stuck, dust bin full...), with a robot filter and the variables `robot` and `error`; _Maintenance due_ (D3 to D7), when the estimate of the dust bin, filter or brush reaches its interval, with a robot and part filter and the variables `robot` and `part`. It is sent once, until the maintenance is reported done.

**Actions**: _Start cleaning_ (eco or normal power, normal, extra care or deep navigation, whole house or a spot of 1 to 4 m per side, length and width of your choice; resumes a paused cleaning), _Pause cleaning_, _Stop cleaning_, _Return to dock_ and _Locate the robot_ (it plays a sound).

**Widgets**: four to choose from, each for the robot chosen in its settings.

- _Neato robot_: a colored state tile named after the robot (green docked or charging, blue cleaning, orange paused, red in error or offline) next to the battery, map of the last cleaning ("Map" setting: last cleaning or no map), current settings (area, power, navigation, one row each), "Charging" while the robot charges, summary of the last cleaning (duration · area · battery), alert, and four buttons following the state: _Start_, _Clean…_ (area, power, navigation form; the area offers the whole house and spots from 1 × 1 m to 4 × 4 m, plus the size set in the widget; your choices become those of _Start_), _Dock_, _Locate_ when idle; _Pause_ or _Resume_, _Stop_, _Dock_, _Locate_ while cleaning.
- _Neato maintenance_ (D3 to D7): gauges of the dust bin, filter and brush, as **estimated** time left: the robot only gives its reminder intervals, so the integration counts the minutes of cleaning since the bin was last emptied and the time since the filter and brush were last changed. The count starts at installation: report each maintenance with _Maintenance done…_. The widget also shows the model, firmware, battery cycles and manufacturing date, and lets you mute the robot and change the intervals (_Intervals…_).
- _Neato cleanings_ (D3 to D7): the last 8 cleanings recorded by Vacuula, with their map, status and details (battery, pauses, error...).
- _Neato quick clean_: four buttons whose cleaning you choose in the settings (house normal, eco, careful or deep, spot of the size set in the widget), for a wall tablet.

The Botvac D8 to D10 get a partial support: commands, state, battery and the _Robot_ and _Quick clean_ widgets, without map, history or maintenance.

## Troubleshooting

- **"Could not reach the Vacuula server"**: check the address and the port, that the server is running, and that the Gladys machine can reach it (`curl http://<address>:8050/api/robots`).
- **No "Dock" button**: a Botvac D3 to D7 only returns to its dock during a cleaning or when paused, not when it stopped elsewhere (a robot limit, the Vacuula page does the same). The button only shows when the robot accepts it.
- **The dust bin does not move**: it counts the minutes of cleaning done since installation (or since the last "Maintenance done…"). Older cleanings do not count; the gauge goes down with the next cleaning.
- **No map**: the widget only shows the maps Vacuula can serve. When one is missing, the integration log says why ("Map of run ... unavailable").
- **Robot "Offline"**: it is switched off, out of Wi-Fi or disconnected from Vacuula. Check it in the Vacuula web page; restarting the robot often does it.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-neato-botvac/issues). Problems of the Vacuula server itself go to [its repository](https://github.com/vacuula/vacuula/issues).
