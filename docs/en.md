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

**Triggers**: _Cleaning finished_ and _Robot error_ (stuck, dust bin full...), with a robot filter and the `robot` and `error` variables.

**Actions**: _Start cleaning_ (eco or turbo mode, resumes a paused cleaning), _Pause cleaning_ and _Return to dock_.

**Widget** _Neato robot_: battery, state (including "Offline" when the robot is not connected to Vacuula) and start, pause and dock buttons of the robot chosen in the widget settings.

## Troubleshooting

- **"Could not reach the Vacuula server"**: check the address and the port, that the server is running, and that the Gladys machine can reach it (`curl http://<address>:8050/api/robots`).
- **Robot "Offline"**: it is switched off, out of Wi-Fi or disconnected from Vacuula. Check it in the Vacuula web page; restarting the robot often does it.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-neato-botvac/issues). Problems of the Vacuula server itself go to [its repository](https://github.com/vacuula/vacuula/issues).
