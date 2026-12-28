<a name="sensor-bar-card-plus-recipes"></a>

# Sensor Bar Card Plus Recipe Catalogue

Choose a recipe, open **Add card → Manual** and paste the YAML. Each recipe is a complete Standalone Card. [Install SBCP](../../README.md#install) once for all of them.

<a name="notes"></a>

**Using your own sensors?** Replace the Entity IDs, including those in labels, limits and actions. Check Attribute names, units, Scale and capacity. Keep measurements in a Stack in the same unit. A unit override changes the label without converting the reading.

**Using the samples?** Choose the package for your section below. The [online playground](https://sbcp-demo.apexone.be/) runs a separate set of interactive examples in your browser.

<a name="recipe-categories"></a>

[A Day at Home](#a-day-at-home) · [Energy](#energy) · [Telemetry](#telemetry) · [Needle gauges](#needle-gauges) · [Baseline](#baseline-rendering) · [Forecast](#six-day-forecast) · [Playground Sensors](#playground-sensors) · [Universal Paint](#universal-paint-and-presets)

## A Day at Home

[Set up the simulated household](../../docs/a-day-at-home.md#set-up-the-demo) once with the [household package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml). Try one Card or use the [eight-view dashboard](../dashboards/sensor-bar-card-plus-at-home.yaml) for connected sliders. Check Recorder coverage before using Peak and Floor on your own net meter.

| View | Complete Card YAML | What to try |
|---|---|---|
| Energy | [Household load](at-home/actual.yaml) · [Energy today](at-home/proportional.yaml) · [Grid exchange](at-home/grid.yaml) | Compare a fixed Scale, a changing mix and import versus export. |
| Climate | [Sunroom](at-home/overlap.yaml) · [Living room](at-home/tracking.yaml) | Compare overlapping Ranges with a heating window driven by live limits. |
| Studio | [Desk power](at-home/studio.yaml) | Move two loads together or redistribute a fixed total. |
| Storage | [Home server](at-home/storage.yaml) | Hide a category, exclude it, reload and restore it from Details. |
| Ranking | [Power now](energy/live-loads.yaml) · [Load by capacity](energy/stack-utilization.yaml) · [Kitchen and grid power](at-home/kitchen-and-grid.yaml) | Rank appliances by watts and Stacks by utilization. [Edit all three sorts](../../docs/a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) on the last Card. |
| Grid | [Phase order](energy/component-order.yaml) · [Recorded net meter](energy/grid-reference-extrema.yaml) | Change a phase’s sign and follow the net meter’s Peak and Floor. |

## Six-day Forecast

Pair the [forecast Card](at-home/forecast.yaml) with the separate [weather package](../packages/sbcp_studio_forecast.yaml). Follow the [forecast guide](../../docs/six-day-forecast.md) to use simulated readings or adapt the template for a compatible provider. This example works independently of the household package.

## Playground Sensors

The next four sections use the [Home Assistant Playground package](../packages/sensor_bar_card_plus_playground_package.yaml). If you already use it for the [Playground dashboard](../dashboards/sensor-bar-card-plus-playground.yaml), you have the sensors. Otherwise install it as a [Home Assistant package](https://www.home-assistant.io/docs/configuration/packages/), check the configuration and restart your test instance. Look for `sensor.sbcp_showcase_battery_power` under **Developer tools → States**.

The optional [Recipes dashboard](../dashboards/sensor-bar-card-plus-recipes.yaml) loads 11 of these Cards using `!include`. Register it as a [YAML dashboard](https://www.home-assistant.io/dashboards/dashboards/) and keep the `dashboards/` and `recipes/` folders side by side, including the recipe subdirectories. To use the dashboard editor, open the individual linked Cards instead.

## Energy

| Recipe | What it shows |
|---|---|
| [Battery flow](energy/battery-flow.yaml) | Use zero as a Baseline for battery and grid power. |
| [Battery information anchors](energy/battery-information-anchors.yaml) | Show charge and session energy as labels at opposite ends of a power Bar. |
| [Battery charge guides](markers/battery-charge-guides.yaml) | Turn on the Legend for a charge goal, reserve and today’s Peak and Floor. |
| [Grid import and export](energy/grid-import-export.yaml) | Compare net exchange with the three phases. |
| [Solar production](energy/solar-production.yaml) | Compare roof output and forecast with individual Targets. |
| [Solar panel actions](energy/stack-actions.yaml) | Tap either array for its reading, hold for the forecast or double-tap West for the production meter. |
| [EV charging](energy/ev-charging.yaml) | Track power, current, voltage and energy on different Scales. |

**Bring your own Entities** for [Daily energy window](energy/daily-window.yaml). Supply a daily energy reading, a meter with an `energy_unit` Attribute and two limit helpers. The limits fall back to 25% of the Scale and 30 units.

## Telemetry

| Recipe | What it shows |
|---|---|
| [Server health](telemetry/server-health.yaml) | Compare resource use and disk temperature. |
| [Network latency](telemetry/network-latency.yaml) | Monitor latency, jitter, loss, throughput and signal quality. |
| [Dense AV telemetry](telemetry/dense-av-telemetry.yaml) | Read several signed offsets in a small space. |

<a name="needle-mode"></a>

## Needle Gauges

[Needle basics](gauges/needle-gauge-basics.yaml) and [Needle with soft bands](gauges/needle-soft-bands.yaml) keep the full Scale painted. For a moving fill edge, choose **Fill extent → To value** in the [Needle settings](../../docs/configuration.md#needle).

<a name="baseline-rendering-1"></a>

## Baseline Rendering

[Bidirectional power](baseline/bidirectional-power.yaml) and [AV calibration](baseline/av-calibration.yaml) start the fill at a reference point. A resolved Baseline takes precedence over a Needle.

<a name="choosing-the-right-rendering-mode"></a>

## Universal Paint and Presets

<a name="reveal-fill"></a>

Compare [reveal fills and Needles](../../docs/examples.md#fill-styles), then try [sharing a named palette](../../docs/examples.md#universal-paint-and-presets) across Cards and Tile Features on a dashboard.

Have fun and build something ridiculously pretty.
