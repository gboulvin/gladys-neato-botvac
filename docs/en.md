# Neato Botvac

Control your Neato robot vacuums from Gladys: start, pause, return to the dock and battery level.

## Installation

In Gladys, open **Integrations**, then the external integrations store, search for **Neato Botvac** and click **Install**. Wait for the container to start.

## Configuration

Open the **Configuration** tab and enter the e-mail and the password of your Neato account (the one of the Neato app), then save. The robots of the account are found automatically; use **Test the connection** to check. The refresh interval (60 s minimum) sets how often the robots are read.

The integration works through the Neato **cloud** (no local connection): the robots must be online in the Neato app. The password is only sent to Neato and is never written in the logs.

## Usage

Each robot appears as a device with three features: **Battery** (percent), **Cleaning** (on starts or resumes a cleaning, off pauses it) and **Return to dock**. Add them to your dashboards from the device page.

The cleaning map of the Neato app is not available in Gladys yet.

## Scenes and dashboards

**Triggers**: _Cleaning finished_ and _Robot error_ (stuck, dust bin full...), with a robot filter and the variables `robot` and `error`.

**Actions**: _Start cleaning_ (eco or turbo mode, resumes a paused cleaning), _Pause cleaning_ and _Return to dock_.

**Widget** _Neato robot_: battery, state and the start, pause and dock buttons of the robot chosen in the widget settings.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-neato-botvac/issues).
