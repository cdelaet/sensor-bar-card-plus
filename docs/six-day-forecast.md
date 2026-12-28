# A Six-Day Forecast from One Sensor

**Simulated weather · Celsius · no network requests to a provider**

[Try the six-day forecast online](https://sbcp-demo.apexone.be/#forecast) without installing Home Assistant. The sliders let you change the forecast in your browser. The separate Home Assistant example below starts with fixed daily lows and highs and uses its own weather package.

The first row puts the current reading inside today's expected low and high. Scan down the right ends of the Ranges to find the warmest afternoon. In this example it is two days from now, at 23 °C. All six rows use the same 0–26 °C Scale.

<a href="../images/at-home/forecast.png"><img src="../images/at-home/forecast.png" width="500" alt="Six simulated days in Home Assistant. Today's white Needle reads 13 °C inside a 7–17 °C Range. The warmest day spans 12–23 °C."></a>

[Template package](../examples/packages/sbcp_studio_forecast.yaml) · [Complete Card YAML](../examples/recipes/at-home/forecast.yaml) · [A Day at Home](a-day-at-home.md)

## Try It on Its Own

You need the [standalone Card](../README.md#install) and a test Home Assistant instance using Celsius. This example runs independently of the household dashboard. Home Assistant handles the weather action and templates. Sensor Bar Card Plus reads an ordinary sensor and its Attributes.

1. Check that `weather.sbcp_studio_weather` and `sensor.sbcp_studio_forecast` are unused. Put [sbcp_studio_forecast.yaml](../examples/packages/sbcp_studio_forecast.yaml) in the packages directory. Use the directory your packages are already loaded from. To enable packages, use the snippet below in `configuration.yaml` and put the file in `/config/packages/`. If `homeassistant:` already exists, add just the indented `packages:` entry inside it.
2. Check the configuration and restart the test instance. If packages are already enabled, you can also reload Template entities. Wait for the first update.
3. In **Developer tools → States**, find the simulated station `weather.sbcp_studio_weather`. Look for a temperature of 13 °C. Find the reader `sensor.sbcp_studio_forecast`. Its state should be `13` or `13.0`, with a recent `refreshed` Attribute and the values below.
4. Choose **Edit dashboard → Add card → Manual**. Paste [forecast.yaml](../examples/recipes/at-home/forecast.yaml) in full. Keep `'off'` quoted. Save, reopen and check that all six rows remain. A full column or panel gives the endpoint labels room.

```yaml
homeassistant:
  packages: !include_dir_named packages
```

| Local day | Attribute prefix | Low | High |
|---|---|---:|---:|
| Today | `d0_` | 7 °C | 17 °C |
| Tomorrow | `d1_` | 9 °C | 20 °C |
| +2 | `d2_` | 12 °C | 23 °C |
| +3 | `d3_` | 10 °C | 18 °C |
| +4 | `d4_` | 6 °C | 14 °C |
| +5 | `d5_` | 4 °C | 12 °C |

The picture shows 26–31 December. Your dates follow the Home Assistant clock. The six temperature pairs repeat.

To remove the example, delete the Card and the package you added, check the configuration and reload Template entities or restart the test instance.

## How the Six Rows Stay Aligned

- **One simulated station** supplies six daily forecasts stamped at local noon. The trigger-based template runs the Home Assistant `weather.get_forecasts` action for `daily` on startup, after a Template reload and every half-hour. It matches timestamps to Home Assistant's local dates so a missing day leaves its place empty.
- **One sensor** carries the current temperature in its state. Each day has three Attributes. For example, tomorrow uses `d1_low`, `d1_high` and `d1_date`. Today's row alone has a Needle. The later rows display their date Attributes.
- **One gradient** is defined under `&temperatures` and reused for all six [Ranges](configuration.md#card-ranges). The ordinary Bar is transparent. Two [Reference Markers](configuration.md#generic-reference-markers) per row read the same endpoints for text labels with their marker lines hidden. If an editor expands the YAML aliases, the colors still match.

## If a Row Has No Range

Check the matching date, low and high on the reader. A missing or duplicate day, a nonnumeric endpoint or a low at or above the high gives no pair. The reader needs Celsius, a numeric current reading and at least one usable pair. When those checks fail it becomes unavailable. Reload the templates after correcting the source or wait for the next refresh.

Every five minutes at second 30, the package also checks the last retrieval time. It discards data with a missing, invalid or future timestamp, data from another local day or data at least 35 minutes old. This measures the age of the **local retrieval**. A provider might return older observations even on a successful request.

## Using Your Own Station

This recipe demonstrates the simulator only. Sensor Bar Card Plus has no direct forecast subscription. Before adapting the package, inspect your station's daily response in **Developer tools → Actions**. Check dates, timezone, forecast length, permissions, Celsius units, `templow`, `temperature` and the current temperature Attribute.

On a test instance, remove the simulated `weather` item under `template` and point `station` in the reader to the compatible Entity. Keep the reader ID consistent in its expiry check and all Card sources. The current temperature will be a snapshot taken at refresh time. Adjust the refresh schedule and expiry together. Review the shared Scale, precision, title and label spacing for your climate. Test missing days, a failed refresh, recovery, restart and midnight rollover before relying on live data.
