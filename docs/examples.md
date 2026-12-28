# Examples Guide

Start with a single sensor, add a Bar to a Tile or use the simulated household to explore Stacks and sorting. The [Configuration Reference](configuration.md) explains the settings. The [recipe catalogue](../examples/recipes/README.md) lists complete files and their dependencies.

[First steps](#using-the-examples-in-home-assistant) · [Tiles](#card-feature) · [Gauges](#readings-and-layout) · [Paint](#color-and-thresholds) · [History](#history-on-a-standalone-card) · [Stacks](#stacks-and-automatic-sorting) · [Complete Cards](#complete-practical-cards)

<details>
<summary>Contents by example</summary>

- [Using the Examples in Home Assistant](#using-the-examples-in-home-assistant)
  - [A Day at Home](#a-day-at-home)
- [Readings and Layout](#readings-and-layout)
  - [Use an Entity Attribute as a Value](#use-an-entity-attribute-as-a-value)
  - [Live Energy Unit](#live-energy-unit)
  - [Label Layouts](#label-layouts)
  - [Compact Needle](#compact-needle)
  - [Tracking Needle](#tracking-needle)
  - [Square or Rounded Corners](#square-or-rounded-corners)
- [Native Tile Feature](#native-tile-feature)
  - [Minimal: Inherit the Tile Entity](#minimal-inherit-the-tile-entity)
  - [Scale and Segments in Inline Placement](#scale-and-segments-in-inline-placement)
  - [Baseline and Marker Context](#baseline-and-marker-context)
  - [Explicit Entity Override: Power Beside a Switch](#explicit-entity-override-power-beside-a-switch)
- [Color and Thresholds](#color-and-thresholds)
  - [Fill Styles](#fill-styles)
  - [Scale and Segment Coordinates](#scale-and-segment-coordinates)
  - [Scale and Bar Direction](#scale-and-bar-direction)
  - [Baseline Origins and Side Colors](#baseline-origins-and-side-colors)
  - [Directional Baseline Paint and Opacity](#directional-baseline-paint-and-opacity)
  - [Above and Below Target Paint](#above-and-below-target-paint)
  - [Universal Paint and Presets](#universal-paint-and-presets)
- [Ranges and Reference Markers](#ranges-and-reference-markers)
  - [Comfort Band](#comfort-band)
  - [Target, Peak and Floor](#target-peak-and-floor)
  - [Generic References](#generic-references)
  - [Thermostat Setpoint and Weather Text](#thermostat-setpoint-and-weather-text)
  - [Marker-Only Legend](#marker-only-legend)
- [History on a Standalone Card](#history-on-a-standalone-card)
  - [Compact Peak and Floor History Example](#compact-peak-and-floor-history-example)
  - [Choose a Different History Window](#choose-a-different-history-window)
  - [Carbon Dioxide from an Attribute](#carbon-dioxide-from-an-attribute)
  - [Change Peak and Floor Windows with Dropdown Helpers](#change-peak-and-floor-windows-with-dropdown-helpers)
  - [Recorder Messages and History Completeness](#recorder-messages-and-history-completeness)
- [Stacks and Automatic Sorting](#stacks-and-automatic-sorting)
  - [Compare Actual and Proportional](#compare-actual-and-proportional)
  - [Live Loads with Sliders](#live-loads-with-sliders)
  - [Rank Stacks by Utilization](#rank-stacks-by-utilization)
  - [Sort Components on Each Side of Zero](#sort-components-on-each-side-of-zero)
  - [Recorded Grid Extrema on an Actual Stack](#recorded-grid-extrema-on-an-actual-stack)
  - [Stack Actions for Solar Arrays](#stack-actions-for-solar-arrays)
- [Complete Practical Cards](#complete-practical-cards)
  - [Battery Percentage at a Glance](#battery-percentage-at-a-glance)
  - [House Power with a Limit](#house-power-with-a-limit)
  - [Power Relative to a Live Reference](#power-relative-to-a-live-reference)
  - [Room Temperatures: Seven-Day Rolling Peak/Floor and Humidity](#room-temperatures-seven-day-rolling-peakfloor-and-humidity)
  - [Daikin: One Entity, Seven Values](#daikin-one-entity-seven-values)

</details>

## Using the Examples in Home Assistant

[Install Sensor Bar Card Plus](../README.md#install) and [build your first Card](../README.md#your-first-card) if you are new to it. Complete Cards and Tiles include the full layout. Load the indicated package or replace example Entity IDs with your own readings and helpers. Check units, bounds and Attribute names. Setting the display unit leaves the underlying value unchanged.

| Label above the YAML | Where it goes |
|---|---|
| **Complete Card** or **Native Tile** | Paste the whole block into **Add card → Manual**. Each Tile includes its Feature. |
| **Card fragment** or **Stack fragment** | Merge into an existing Card or one item in `stacks`. Replace matching keys so each occurs only once. |
| **Controls** | Add a separate native Entities card beside the linked SBCP recipe. |
| **Dashboard** | Use a separate dashboard’s raw configuration editor. Save before checking shared presets. |

[Try the Card online](https://sbcp-demo.apexone.be/#explore) with simulated readings and history. **View YAML** lists the packages for each example. The dropdowns in [Attributes & units](https://sbcp-demo.apexone.be/#dynamic/attributes) and [Peak & Floor](https://sbcp-demo.apexone.be/#windows) use the extra dropdown package linked there. Slider positions and simulated history stay in the browser.

For the comparison Cards, the [Home Assistant Playground package](../examples/packages/sensor_bar_card_plus_playground_package.yaml) supplies the sensors and controls for the [native Playground](../examples/dashboards/sensor-bar-card-plus-playground.yaml) and [Visual Examples](../examples/dashboards/sensor-bar-card-plus-screenshots.yaml) dashboards. Start with `sensor.sbcp_examples_primary` at 7,200 W on a 0–10,000 W Scale. In the [practical Cards](#complete-practical-cards), you can substitute that sensor for `sensor.house_power`, `input_number.sbcp_examples_baseline` for `input_number.power_reference` and `input_number.sbcp_examples_battery` for `sensor.battery_percent`.

The comparison snippets use [`bar.paint`](configuration.md#universal-paint). The downloadable comparison dashboard also illustrates supported shorter spellings.

### A Day at Home

Download the [complete eight-view dashboard](../examples/dashboards/sensor-bar-card-plus-at-home.yaml) and its [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml) from the playground’s **Dashboard YAML** menu or follow the [Home Assistant setup guide](a-day-at-home.md#set-up-the-demo). Install the household package once for all eight views. These examples use the standalone Card.

| Question | Copy a Card | Try it |
|---|---|---|
| Which appliances are running? | [Actual](../examples/recipes/at-home/actual.yaml) · [Proportional](../examples/recipes/at-home/proportional.yaml) · [Bipolar](../examples/recipes/at-home/grid.yaml) | [Compare load, mix and net power](a-day-at-home.md#energy) |
| Is the room inside both comfort bands? | [Full Needle](../examples/recipes/at-home/overlap.yaml) · [Tracking Needle](../examples/recipes/at-home/tracking.yaml) | [Change two live endpoints](a-day-at-home.md#climate) |
| How much power is left at the desk? | [Studio](../examples/recipes/at-home/studio.yaml) | [Watch the total and the split change](a-day-at-home.md#studio) |
| What if you moved the backups? | [Home server](../examples/recipes/at-home/storage.yaml) | [Hide, exclude, reload and restore](a-day-at-home.md#storage) |
| What needs attention first? | [Kitchen and grid power](../examples/recipes/at-home/kitchen-and-grid.yaml) | [Edit all three sorting contexts together](a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) |
| How far did the grid swing? | [Signed and absolute power](../examples/recipes/energy/component-order.yaml) · [Reference Extrema](../examples/recipes/energy/grid-reference-extrema.yaml) | [Compare phase order and net history](a-day-at-home.md#grid) |

[Try the six-day forecast online](https://sbcp-demo.apexone.be/#forecast) or follow the separate [Home Assistant recipe](six-day-forecast.md). One template sensor supplies all six Ranges and today's Needle. Use the [simulated weather package](../examples/packages/sbcp_studio_forecast.yaml) and [forecast Card](../examples/recipes/at-home/forecast.yaml) together.

## Readings and Layout

### Use an Entity Attribute as a Value

Use a thermostat with a numeric `temperature` Attribute. Its state might be `heat`. Its `temperature` Attribute supplies the numeric setpoint. Here it reads 22.5 °C. Specify the unit yourself when the Attribute has no unit of its own.

<a href="images/examples/example-attribute.png"><img src="images/examples/example-attribute.png" width="500" alt="Living room thermostat setpoint of 22.5 °C on a 0–40 °C Scale."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
scale:
  min: { fixed: 0 }
  max: { fixed: 40 }
formatting:
  unit: "°C"
  decimal: 1
entities:
  - entity: climate.living_room
    attribute: temperature
    name: Living room
```

To use the setpoint as the **upper bound** of a different temperature gauge, replace that Card’s `scale` with the following block. The setpoint now controls the endpoint. The maximum falls back to 40 when the Attribute cannot be read.

**Card fragment**

```yaml
scale:
  min: { fixed: 0 }
  max:
    entity: { id: climate.living_room, attribute: temperature }
    fixed: 40
```

For a primary reading, `attribute` sits beside `entity`. Within a [live source](configuration.md#scale-and-dynamic-value-sources), put `id` and `attribute` together under `entity`.

### Live Energy Unit

Read the unit text from a meter while displaying today's energy reading. If the meter stops supplying usable text, the label returns to kWh. This assumes the values already use the displayed unit. For a live source without a fixed fallback, omit `fixed` to return to the primary sensor's unit instead.

<a href="images/examples/example-units.png"><img src="images/examples/example-units.png" width="500" alt="Energy today reads 24.8 with kWh supplied by the meter Attribute."></a>

The sample has `sensor.energy_today` at 24.8 and `sensor.meter` reporting `energy_unit: kWh`.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.energy_today
name: Energy today
scale: {min: 0, max: 40}
formatting:
  unit:
    entity: {id: sensor.meter, attribute: energy_unit}
    fixed: kWh
```

The [daily energy window recipe](../examples/recipes/energy/daily-window.yaml) combines the same label with two live limits.

### Label Layouts

| Layout | Use it when… | Tradeoff |
|---|---|---|
| Left | Several named metrics should line up beside their rails. | The label takes space. The reading may move above. |
| Above | Text should stay clear of the fill and references. | The name and reading header adds height. |
| Inside | Compact rows matter more than an unobstructed rail. | Name and reading pills cover some rail detail. |
| Off | A surrounding title already identifies the metric. | The icon and reading supply the only context. |
| Hero | One prominent reading should be easy to scan. | Larger typography needs room and shrinks to fit. |

Choose a label position on the standalone Card. **Hero does not display an entity icon.** This is intentional at every width. The other layouts can show an entity icon and may hide it responsively when space is constrained. Use `icon: false` on a row to remove it explicitly.

Load the Home Assistant Playground package for this comparison. Each row repeats its power sensor so only the layout changes. Leave rail height implicit to let the Card choose a height.

![The same power reading in Left, Above, Inside, Off and Hero layouts](images/examples/label-layouts.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Five Label Layouts
layout:
  label: { position: left, width: 150 }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  paint:
    fill_style: gradient
    gradient_stops:
      - { pos: 0, color: "#00F5D4" }
      - { pos: 70, color: "#FFF200" }
      - { pos: 100, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: House load · Left
  - entity: sensor.sbcp_examples_primary
    name: House load · Above
    layout: { label: { position: above } }
  - entity: sensor.sbcp_examples_primary
    name: House load · Inside
    layout: { label: { position: inside } }
  - entity: sensor.sbcp_examples_primary
    layout: { label: { position: 'off' } }
  - entity: sensor.sbcp_examples_primary
    name: House load · Hero
    layout:
      label: { position: hero }
      hero: { size: small }
```

See [Layout Options and Responsive Behavior](configuration.md#layout-options-and-responsive-behavior) for fitting and sizing details.

### Compact Needle

Use the Playground power sensor or substitute your own. Both gauges use an explicit **24 px rail**. The header makes the complete row taller than 24 px. Needle keeps the full colored rail painted and marks the reading instead of revealing a growing fill.

![Gradient and Bands Needle gauges with 24 px rails](images/examples/compact-needle.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Compact Needle · 24 px Rail
layout:
  height: 24
  label: { position: above }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  needle: { show: true, color: "#F8FAFC" }
  paint:
    gradient_stops:
      - { pos: 0, color: "#00F5D4" }
      - { pos: 70, color: "#FFF200" }
      - { pos: 100, color: "#FF007F" }
    segments:
      - { from: 0%, to: 40%, color: "#00F5D4" }
      - { from: 40%, to: 80%, color: "#FFF200" }
      - { from: 80%, to: 100%, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Gradient
    bar: { paint: { fill_style: gradient } }
  - entity: sensor.sbcp_examples_primary
    name: Bands
    bar: { paint: { fill_style: bands } }
```

Needle works with every fill style and `solid_fill`. An active, resolved Baseline suppresses it. See [Needle](configuration.md#needle).

### Tracking Needle

Use the same Bar settings on an Entity or a Tile Feature. The gold Needle follows the grey fill without any Ranges.

<a href="images/examples/example-needle.png"><img src="images/examples/example-needle.png" width="500" alt="Gold Needle and grey fill end together at 21.5 °C."></a>

With limits of 14 and 30 °C, the 21.5 °C reading is just short of halfway.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.living_room_temperature
name: Living room
scale: {min: 14, max: 30}
bar:
  needle: {show: true, fill_extent: value, color: '#ffce36'}
  paint: {fill_style: solid, color: '#65717e'}
```

### Square or Rounded Corners

With [card-mod](https://github.com/thomasloven/lovelace-card-mod) installed, set one CSS length on the standalone Card. Zero squares both the track and the exposed fill corners.

<a href="images/examples/example-square.png"><img src="images/examples/example-square.png" width="500" alt="Standalone battery Card with square track and fill at 66%."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.battery_charge
card_mod:
  style: |
    ha-card {
      --sbcp-bar-radius: 0px;
    }
```

For a native Tile, put `card_mod` on the parent Tile alongside `features`. This example gives the Feature 3 px corners.

<a href="images/examples/example-round.png"><img src="images/examples/example-round.png" width="500" alt="Battery Tile with rounded 3 px corners at 66%."></a>

**Native Tile**

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
card_mod:
  style: |
    ha-card {
      --sbcp-bar-radius: 3px;
    }
```

Remove the CSS property to restore the usual Card or Tile appearance. Malformed CSS can disable clipping. See the [supported values and defaults](configuration.md#corner-radius).

<a name="card-feature"></a>

## Native Tile Feature

The core resource provides the Native Tile Feature, `custom:sensor-bar-card-plus-feature`, for a Home Assistant Tile’s `features` list. The four Tiles below use sample IDs. Substitute your own battery, switch and power sensors as appropriate. Configure it in the Visual Editor or use the complete Tile examples below. The Tile controls the title, placement and interactions. [Tile Feature fields](configuration.md#native-tile-feature-configuration).

### Minimal: Inherit the Tile Entity

With no Feature `entity` the Bar follows the Tile. A battery at 66% fills about two thirds of the default 0–100 Scale.

<a href="images/examples/example-tile.png"><img src="images/examples/example-tile.png" width="500" alt="Battery charge Tile at 66% with the Bar below the reading."></a>

**Native Tile**

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
```

### Scale and Segments in Inline Placement

Keep the same reading and choose **Inline**. The white Needle crosses the yellow band at 66%. The **Full** setting keeps all three colors visible.

<a href="images/examples/example-inline.png"><img src="images/examples/example-inline.png" width="500" alt="White Needle inside the amber band next to the battery reading."></a>

**Native Tile**

```yaml
type: tile
entity: sensor.battery_charge
features_position: inline
features:
  - type: custom:sensor-bar-card-plus-feature
    scale:
      min: { fixed: 0 }
      max: { fixed: 100 }
    bar:
      needle: true
      paint:
        fill_style: soft_bands
        segments:
          - { from: 0%, to: 20%, color: "#ef4444" }
          - { from: 20%, to: 80%, color: "#eab308" }
          - { from: 80%, to: 100%, color: "#22c55e" }
```

Set `features_position` on the parent Tile. The default is `bottom`. With `inline`, Home Assistant places the first feature beside the Tile’s name. Inline requires a horizontal Tile. Both placements support SBCP marker labels. See the [Tile documentation](https://www.home-assistant.io/dashboards/tile/) for placement rules.

### Baseline and Marker Context

Choose a signed import/export sensor with Recorder history. Baseline starts the fill at zero. Target marks an import limit, Peak and Floor show the maximum and minimum from their configured Recorder history windows, and a Reference Marker identifies an export threshold. Compact labels use the same text/value/unit configuration as the standalone Card and adapt to available width.

<a href="images/examples/example-grid-tile.png"><img src="images/examples/example-grid-tile.png" width="500" alt="Grid power Tile at 850 W. Export marks −1,500 W above the Bar and Limit marks 2,500 W below."></a>

The meter has recorded −1,850 W and 2,180 W today. The green fill runs from zero to the present import of 850 W.

**Native Tile**

```yaml
type: tile
entity: sensor.grid_power
features:
  - type: custom:sensor-bar-card-plus-feature
    scale:
      min: { fixed: -3000 }
      max: { fixed: 3000 }
    baseline:
      at: { fixed: 0 }
      # Legacy side-color shorthand remains supported.
      above: { color: "#22c55e" }
      below: { color: "#3b82f6" }
    target:
      at: { fixed: 2500 }
      label: { show: true, text: Limit, precision: 0 }
    peak: { enabled: true, window: today }
    floor: { enabled: true, window: today }
    markers:
      - at: -1500
        lane: above
        shape: diamond
        color: "#3b82f6"
        label: { show: true, text: Export, precision: 0 }
    formatting: { unit: W, decimal: 0 }
```

Peak/Floor use Home Assistant Recorder history and can recover their values after a dashboard reload when the selected history is available. Baseline takes precedence over a configured Needle while it resolves. See [Baseline](configuration.md#baseline), [Peak and Floor history windows](configuration.md#peak-and-floor-history-windows), [Reference Markers](configuration.md#generic-reference-markers) and [compact labels](configuration.md#compact-card-feature-marker-labels) for details.

### Explicit Entity Override: Power Beside a Switch

Keep the heat pump switch on the Tile. Give the Feature its power sensor. Here the Tile reads **On** and the Bar reaches 55% because the heat pump draws 1,650 W on a 0–3,000 W Scale.

<a href="images/examples/example-power-tile.png"><img src="images/examples/example-power-tile.png" width="500" alt="Heat pump switch on with power just past the midpoint of the Bar."></a>

**Native Tile**

```yaml
type: tile
entity: switch.heat_pump
features:
  - type: custom:sensor-bar-card-plus-feature
    entity: sensor.heat_pump_power
    scale:
      min: { fixed: 0 }
      max: { fixed: 3000 }
    bar:
      paint:
        fill_style: gradient
        gradient_stops:
          - { pos: 0, color: "#22c55e" }
          - { pos: 100, color: "#ef4444" }
```

Remove the override to follow the Tile again. The Feature then shows the switch’s text state and hides the Bar. The Tile retains its own interactions.

## Color and Thresholds

### Fill Styles

Use the Playground power sensor for this comparison. With **Full** selected, the Needle gauge paints the full rail and indicates the current value. This keeps every color region visible, even at a low reading, making the fill styles easier to compare.

The shared palette is cyan **#00F5D4**, yellow **#FFF200**, and magenta **#FF007F**. Gradient stops sit at **0%, 70%, and 100%**. Segment ranges are **0–40%, 40–80%, and 80–100%**.

![Fill styles comparison with animated Needle](images/examples/fill-styles.gif)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Fill Styles
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  needle: { show: true, color: "#F8FAFC" }
  paint:
    color: "#00F5D4"
    gradient_stops:
      - { pos: 0, color: "#00F5D4" }
      - { pos: 70, color: "#FFF200" }
      - { pos: 100, color: "#FF007F" }
    segments:
      - { from: 0%, to: 40%, color: "#00F5D4" }
      - { from: 40%, to: 80%, color: "#FFF200" }
      - { from: 80%, to: 100%, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Solid
    bar: { paint: { fill_style: solid } }
  - entity: sensor.sbcp_examples_primary
    name: Gradient
    bar: { paint: { fill_style: gradient } }
  - entity: sensor.sbcp_examples_primary
    name: Bands
    bar: { paint: { fill_style: bands } }
  - entity: sensor.sbcp_examples_primary
    name: Soft Bands
    bar: { paint: { fill_style: soft_bands } }
  - entity: sensor.sbcp_examples_primary
    name: Band Gradient
    bar: { paint: { fill_style: band_gradient } }
  - entity: sensor.sbcp_examples_primary
    name: Band Gradient + Solid Fill
    bar: { paint: { fill_style: band_gradient, solid_fill: true } }
```

- **Solid** stays cyan regardless of the reading.
- **Gradient** blends between its percentage stops.
- **Bands** keeps hard boundaries between adjacent Segment colors and interpolates across gaps. The first and last colors extend to the rail edges.
- **Soft Bands** blends briefly around a Segment boundary where neighboring ranges have room. The transition width does not follow the authored gap.
- **Band Gradient** turns the Segment color sequence into a continuous gradient.
- **Band Gradient + Solid Fill** samples that gradient at the current value and paints the entire Needle rail with the sampled color. The color changes as the value moves. Use `solid_fill` alongside the selected `fill_style`.

At 7,200 W the Needle sits at 72%. Add `fill_extent: value` to the Needle object to reveal Paint from the selected Bar edge to the Needle. Remove `bar.needle` to use that fill alone. See [Fill Styles Reference](configuration.md#fill-styles-reference) for exact color placement and modifiers.

### Scale and Segment Coordinates

Use the same Playground power sensor. This Card uses a fixed **0–10,000 W** Scale. A plain boundary such as `2000` means 2,000 W. A percentage measures distance from the minimum to the maximum, so `75%` means 7,500 W here.

This comparison uses value thresholds at 2,000 and 6,000 W, then replaces the second threshold with 75%.

![Value-based Segment thresholds at 2000 and 6000 W compared with a mixed 2000 W and 75% threshold](images/examples/segment-coordinates.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Value and Mixed Segment Coordinates
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  paint:
    fill_style: bands
    segments:
      - { from: 0%, to: 2000, color: "#00F5D4" }
      - { from: 2000, to: 6000, color: "#FFF200" }
      - { from: 6000, to: 100%, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Values · 2000 / 6000 W
  - entity: sensor.sbcp_examples_primary
    name: Mixed · 2000 W / 75%
    bar:
      paint:
        segments:
          - { from: 0%, to: 2000, color: "#00F5D4" }
          - { from: 2000, to: 75%, color: "#FFF200" }
          - { from: 75%, to: 100%, color: "#FF007F" }
```

Changing the maximum to 8,000 W moves the 2,000 and 6,000 W thresholds to 25%/75% of the Scale. The mixed row's 75% threshold stays at that semantic fraction and now means 6,000 W. For a Gradient stop, bare `pos: 70` always means 70% of the Scale. Reversing Scale Direction projects these Paint coordinates to their opposite physical positions. Keep the definitions in the same semantic order.

For live Scale controls, replace the Card’s `scale` block with the dashboard's paired sources and complete fixed fallback.

**Card fragment**

```yaml
scale:
  min:
    entity: input_number.sbcp_examples_scale_min
    fixed: 0
  max:
    entity: input_number.sbcp_examples_scale_max
    fixed: 10000
```

The bounds follow the helpers live. If either source is unavailable, this complete fallback supplies 0–10,000 W. See [Scale and live sources](configuration.md#scale-and-dynamic-value-sources) and [Segment boundaries](configuration.md#segment-boundaries) for source and range rules.

### Scale and Bar Direction

Scale Direction controls where the values appear. Bar Direction independently chooses whether reveal fill runs from the left or right. For example, this row uses a reversed 0–100 Scale and fills from the physical right edge.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
  direction: reverse
bar:
  direction: reverse
entities:
  - entity: sensor.battery_level
```

At 72% charge the fill runs from the right edge to a point 28% from the left. The fourth row in the comparison below uses the same directions with 7.2 kW on a 0–10 kW Scale.

![Four combinations of Scale and Bar Direction at 7.2 kW](images/examples/direction-combinations.png)

For a visual comparison of all four Scale/Bar combinations, plus reversed Scale markers, Needle and bipolar Baseline, open the **Direction Showcase v1.9** view in the [Screenshot dashboard](../examples/dashboards/sensor-bar-card-plus-screenshots.yaml).

### Baseline Origins and Side Colors

By default, reveal fill starts at the physical edge selected by Bar Direction. With Baseline, fill spans **Baseline to the current value**, extending in either direction. Scale Direction projects Baseline and the value onto the rail. A persistent line marks Baseline even when the reading equals it.

Use the Playground power sensor and Baseline helper. Compare a fixed 0 W origin, the visible midpoint, and a live origin with blue below and green above. On this Scale, 50% is 5,000 W. If the minimum becomes −2000 W, the midpoint becomes 4,000 W while the fixed origin remains 0 W.

![Fixed, percentage and live Baseline origins, including blue and green side colors](images/examples/baseline.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Baseline Origins and Side Colors
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  paint:
    fill_style: gradient
    gradient_stops:
      - { pos: 0, color: "#00F5D4" }
      - { pos: 70, color: "#FFF200" }
      - { pos: 100, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Value · 0 W
    baseline: { at: { fixed: 0 } }
  - entity: sensor.sbcp_examples_primary
    name: Position · 50%
    baseline: { at: 50% }
  - entity: sensor.sbcp_examples_primary
    name: Live Baseline · side colors
    baseline:
      at: { entity: input_number.sbcp_examples_baseline, fixed: 2000 }
      below:
        paint: { fill_style: solid, color: "#60A5FA" }
      above:
        paint: { fill_style: solid, color: "#34D399" }
```

Start the live Baseline at 2,000 W. Move the reading below, equal to, and above that reference to see the direction change. These Cards use reveal fill. Adding Needle would not show it while Baseline resolves. See [Baseline](configuration.md#baseline) for further combinations.

### Directional Baseline Paint and Opacity

This example uses separate Above and Below Paint and makes the Below layer translucent. Opacity affects only that Baseline layer. Labels and markers remain fully opaque.

<a href="images/examples/example-baseline.png"><img src="images/examples/example-baseline.png" width="500" alt="Grid export fills left from zero to −1,650 W. The translucent Below layer lets the underlying bands show."></a>

At −1,650 W you can still see the bands under the 55% blue layer. Try a positive reading to see the opaque green side.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
name: Grid exchange
scale:
  min: { fixed: -3000 }
  max: { fixed: 3000 }
baseline:
  at: { fixed: 0 }
  above:
    paint:
      fill_style: solid
      color: '#22c55e'
  below:
    paint:
      fill_style: solid
      color: '#3b82f6'
      opacity: 55
```

### Above and Below Target Paint

The comparison shows both directions with reveal fill on top and a full-track Needle below. The single-meter example uses independent limits.

<a href="images/examples/target-directional-paint.png"><img src="images/examples/target-directional-paint.png" width="900" alt="Directional Target Paint: Above and Below Target in Fill and Needle modes"></a>

- **Left** shows Above Target Paint. **Right** shows Below Target Paint.
- **Fill** colors the revealed portion beyond the violated threshold.
- **Full Needle** keeps the entire rail painted and applies the directional color between the threshold and the reading.

A shared Target threshold can be used for both directions, or each direction can define its own threshold and marker. Paint activates only on strict violation. At equality neither layer is active. In Fill mode, only the occupied/revealed region intersecting the violating side is painted. In Needle mode, only the interval from threshold to current reading is painted.

<a href="images/examples/example-target.png"><img src="images/examples/example-target.png" width="500" alt="Above and Below diamonds. At 2,750 W only the final 250 W cross the upper threshold."></a>

At 2,750 W only the last 250 W cross the 2,500 W upper limit. Try −2,400 W to cross the lower limit by 400 W.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
name: Grid exchange
scale:
  min: { fixed: -3000 }
  max: { fixed: 3000 }
bar:
  needle: false
target:
  when_above:
    at: { fixed: 2500 }
    marker: { color: '#f97316' }
    paint: { fill_style: solid, color: '#ef4444', opacity: 85 }
  when_below:
    at: { fixed: -2000 }
    marker: { color: '#3b82f6' }
    paint: { fill_style: solid, color: '#3b82f6' }
```

When both thresholds are configured, the lower value must not exceed the upper value. If ordering is invalid, SBCP keeps normally visible markers and suppresses both Target Paint layers, with the issue shown in Messages. Legacy `target.when_exceeded.fill_color` retains its Fill-mode behavior for existing Cards. It does not use the canonical Fill activation gate. See [Target behavior](configuration.md#directional-paint-behavior).

### Universal Paint and Presets

Select a preset in the Visual Editor to reuse its colors. These close-ups show the same Grid sensor using the presets `hero-boombox`, `hero-milkacow` and `hero-mutedmint` at different moments. The reading varies as the sensor updates. The settings on the left supply the Paint in the preview.

<a href="images/examples/paint-boombox.png"><img src="images/examples/paint-boombox.png" width="900" alt="hero-boombox preset in the Visual Editor with the Grid preview."></a>

<a href="images/examples/paint-milkacow.png"><img src="images/examples/paint-milkacow.png" width="900" alt="hero-milkacow preset in the Visual Editor with the Grid preview."></a>

<a href="images/examples/paint-mutedmint.png"><img src="images/examples/paint-mutedmint.png" width="900" alt="hero-mutedmint preset in the Visual Editor with the Grid preview."></a>

A standalone Card can define Paint for the whole dashboard, including its other views. This small dashboard deliberately gives two definitions the same name. Try it on a separate dashboard with the [Playground package](../examples/packages/sensor_bar_card_plus_playground_package.yaml) or replace all three sensor IDs with your own wattmeter.

**Dashboard**

```yaml
views:
  - title: Paint libraries
    path: paint-libraries
    cards:
      # Intentional duplicate for demonstration: Thermal is defined by both Cards.
      - type: custom:sensor-bar-card-plus
        title: Card A · shared library
        entity: sensor.sbcp_examples_primary
        scale: {min: 0, max: 10000}
        preset_library:
          paint:
            Thermal: { fill_style: solid, color: '#ef4444' }
            Energy:
              fill_style: gradient
              gradient_stops:
                - { pos: 0, color: '#22c55e' }
                - { pos: 70, color: '#facc15' }
                - { pos: 100, color: '#ef4444' }
              opacity: 90
      - type: custom:sensor-bar-card-plus
        title: Card B · shared library
        entity: sensor.sbcp_examples_primary
        scale: {min: 0, max: 10000}
        preset_library:
          paint:
            Thermal: { fill_style: solid, color: '#f97316' }
            Sunset: { fill_style: solid, color: '#a855f7' }
      - type: custom:sensor-bar-card-plus
        title: Consumer · unique preset
        entity: sensor.sbcp_examples_primary
        scale:
          min: { fixed: 0 }
          max: { fixed: 10000 }
        bar:
          paint: { preset: Energy }
        baseline:
          at: { fixed: 0 }
          above:
            paint: { preset: Energy }
```

Open **Messages** on Card A. Card B defines `Thermal` too, so both Cards warn and the name is unavailable. Even identical definitions conflict. To see a consumer warning, temporarily set its `bar.paint.preset` to `Thermal`. The consumer uses fallback Paint while the name is conflicted. Switch back to `Energy` for the next step.

<a href="images/examples/example-conflict.png"><img src="images/examples/example-conflict.png" width="500" alt="The shared library warning identifies two definitions of Thermal."></a>

The third Card uses `Energy`. Its green-to-red gradient is available, as is `Sunset`. At 7,200 W the fill ends just beyond the yellow stop.

<a href="images/examples/example-unique.png"><img src="images/examples/example-unique.png" width="500" alt="The consumer resolves Energy and fills 72% of its Scale."></a>

Rename or delete one `Thermal` definition and save. Existing references now resolve to the remaining definition. Deleting the last one would leave those references missing.

Use **Share Paint Presets** to add or remove a library. A library may be empty. Any Card library, even an empty one, takes precedence over the dashboard’s legacy `sbcp_fragments.paint_presets`. Libraries never cross dashboards.

On the consumer, set `bar.paint` to `{preset: Energy, opacity: 60}`. This changes only the opacity. The preset supplies the other five properties, taking defaults for any it omits. Confirm **Reapply preset** to remove local changes. See [Paint presets and shared libraries](configuration.md#paint-presets-and-shared-libraries).

## Ranges and Reference Markers

### Comfort Band

The living room follows a helper and the thermostat's upper setpoint. If the helper fails, 25% of the 14–30 Scale gives a lower limit of 18. If the thermostat fails, the upper limit falls back to 24. The bedroom replaces the shared band with a fixed outline. Change the IDs to match your installation.

<a href="images/examples/example-comfort.png"><img src="images/examples/example-comfort.png" width="500" alt="Living room at 21.5 °C inside 19–23 °C. Bedroom at 18.5 °C inside the outlined 16–20 °C band."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 14, max: 30}
layout: {label: {position: above}}
bar:
  needle: {show: true, fill_extent: value}
  paint: {fill_style: solid, color: '#65717e'}
ranges:
  - name: Heating limits
    start: {entity: input_number.heating_low, percent: 25}
    end: {entity: {id: climate.living_room, attribute: target_temp_high}, fixed: 24}
    paint: {color: '#14b8a6', opacity: 40}
entities:
  - entity: sensor.living_room_temperature
    name: Living room
  - entity: sensor.bedroom_temperature
    name: Bedroom
    ranges:
      - name: Night comfort
        start: 16
        end: 20
        paint: {color: '#b28cff', opacity: 0}
```

To reproduce the layout, add the two temperature Entities, set **Label position** to **Above** and the Scale to 14–30. Choose **Solid** with `#65717e`, enable the Needle and set **Fill extent** to **To value**. Open **Ranges** on the Card and choose **Add Range**. The outline starts at 0% Range opacity. Name it **Heating limits**. Select the lower helper as **Start entity** and the thermostat as **End entity**, then choose `target_temp_high` for **End attribute**. Keep **Start value or %** at 25% and change **End value or %** from 75% to 24. In the Range’s **Paint**, enter `#14b8a6` and 40% opacity.

Open the bedroom’s **Overrides → Ranges → Override**. Edit the copied Range, rename it **Night comfort**, clear both Entity pickers with **×**, enter 16 and 20, and change its Paint to `#b28cff` at 0% opacity. The living room still follows the Card.

The Legend shows the live heating limits and a hollow Night comfort swatch. Compare the same limits on a filled bar and a Needle in the [Home Energy & Storage dashboard](../examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md#evaluate-card-ranges).

### Target, Peak and Floor

Add these settings to a power Card with a 0–10,000 W Scale or to one of its Entity rows. The live Target falls back to 6,500 W. Its default Diamond sits below the rail. Peak and Floor use triangles above and below. For the first row, replace the [House power Card’s](#house-power-with-a-limit) `target` block with these three blocks. Use a 6,500 W Target and a current reading of 7,200 W. The screenshot includes earlier readings near 2,000 and 8,500 W. The second row illustrates [generic references](#generic-references). For both rows together, open **Built-in and Generic References** in the [Visual Examples dashboard](../examples/dashboards/sensor-bar-card-plus-screenshots.yaml).

![Target, Peak and Floor with blue exceeded paint, plus Pin, Chevron and label-only references](images/examples/references.png)

**Card fragment**

```yaml
target:
  at: { entity: input_number.sbcp_examples_target, fixed: 6500 }
  color: "#FDE68A"
  label:
    show: true
    text: Limit
    show_value: false
    show_unit: false
  when_above:
    paint: {fill_style: solid, color: "#00B2FF"}
peak:
  enabled: true
  color: "#F8FAFC"
floor:
  enabled: true
  color: "#60A5FA"
```

With the normal reveal direction, the filled portion above Target turns blue. Try 3,000 W, 9,000 W and then 7,200 W with the Playground controls. Peak and Floor can include earlier readings in the same window and survive a reload when Recorder has the data. Check **Messages** for partial or stale history.

Use just `target`, `peak`, or `floor` when only one reference is needed. See [Target](configuration.md#target-marker), [Peak](configuration.md#peak-marker), [Floor](configuration.md#floor-marker), and [history windows](configuration.md#peak-and-floor-history-windows).

### Generic References

Here the [Playground](#using-the-examples-in-home-assistant) supplies a live 3,500 W reference and a 7,200 W reading. The Pin follows the helper. The outward Chevron stays at 75%. **Now** is anchored at the end and displays the primary reading independently. Change both occurrences of `sensor.sbcp_examples_primary` when adapting this Card.

<a href="images/examples/example-references.png"><img src="images/examples/example-references.png" width="500" alt="Pin at 3,500 W, Chevron at 75% and Now at the right endpoint reading 7,200."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.sbcp_examples_primary
name: House load
scale: {min: 0, max: 10000}
markers:
  - at: { entity: input_number.sbcp_examples_reference, fixed: 3500 }
    lane: above
    shape: pin
    direction: inward
    color: "#60A5FA"
    label: { show: true, text: Reference, show_value: false, show_unit: false }
  - at: 75%
    lane: below
    shape: chevron
    direction: outward
    color: "#FDE68A"
    label: { show: true, text: '75%', show_value: false, show_unit: false }
  - at: 100%
    lane: above
    show_marker: false
    color: "#34D399"
    label:
      show: true
      text: Now
      entity: sensor.sbcp_examples_primary
      show_unit: false
      precision: 0
```

Nearby labels can overlap. A label-only reference still takes one of the four positions in its lane. See [Reference Marker capacity](configuration.md#generic-reference-markers).

### Thermostat Setpoint and Weather Text

Use a room temperature sensor, a thermostat and a weather source with a text Attribute. The room here reads 21.5 °C. A thermostat set to 22.5 °C places a Target below the Bar and a circle above. An independent weather Attribute supplies **Sunny**. If the setpoint disappears, only the Target has a fixed fallback.

<a href="images/examples/example-setpoint.png"><img src="images/examples/example-setpoint.png" width="500" alt="Sunny appears above the 22.5 °C setpoint. The current temperature is one degree lower."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.living_room_temperature
name: Living room
scale:
  min: { fixed: 0 }
  max: { fixed: 40 }
target:
  at:
    entity: { id: climate.living_room, attribute: temperature }
    fixed: 20
markers:
  - at: { entity: { id: climate.living_room, attribute: temperature } }
    lane: above
    label:
      show: true
      entity: { id: sensor.weather_summary, attribute: condition }
```

Within a source such as `target.at`, put the ID and Attribute together under `entity`. For a state, `entity: sensor.temperature` is enough. An Entity row and an Actual Stack’s Peak or Floor use a different form with `attribute` beside `entity`.

### Marker-Only Legend

Turn on the Legend for a battery gauge without adding a Stack or Range. The charge goal and reserve are fixed on the 0–100 Scale. Peak and Floor use today's Recorder history.

<a href="images/examples/example-legend.png"><img src="images/examples/example-legend.png" width="500" alt="Battery at 66%. Details lists the 80% goal, today’s 93% Peak and 32% Floor and the 20% reserve."></a>

To match this view, start with today’s readings of 32%, 93% and 66%, then open **Details**.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entities:
  - entity: sensor.battery_charge
    name: Battery charge
    legend: true
    target: {at: 80, color: '#149c91', label: {text: Charge goal}}
    markers:
      - at: 20
        shape: pin
        color: '#e18a32'
        lane: above
        label: {text: Reserve}
    peak: {enabled: true, window: today}
    floor: {enabled: true, window: today}
```

Choose **Details** to see the history windows, as pictured. The button then reads **Compact**. Select **Reserve** to highlight the pin. Press **Visible** to hide it, fold the Legend and reload. Reopen the Legend in Details. Reserve stays hidden and the selection clears. Press **Hidden** to show the pin again. To start in Details, set `legend: {mode: expanded}` at Card level. You can then omit the Entity's `legend: true`. [Playground recipe](../examples/recipes/markers/battery-charge-guides.yaml) · [All Legend settings](configuration.md#stack-legend-and-in-segment-labels)

## History on a Standalone Card

### Compact Peak and Floor History Example

Use a meter that Home Assistant Recorder tracks. In the last 15 minutes our grid meter went from −1,850 W to 2,180 W and settled at 850 W. The two triangles keep both extremes in view. Your readings and their timing determine where the triangles land.

<a href="images/examples/example-history.png"><img src="images/examples/example-history.png" width="500" alt="Floor at −1,850 W, Peak at 2,180 W and live import of 850 W."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
name: Grid exchange
scale: {min: -3000, max: 3000}
baseline: {at: 0}
peak: { enabled: true, window: 15m, label: {show: true} }
floor: { enabled: true, window: 15m, label: {show: true} }
```

### Choose a Different History Window

To compare **today’s high** with the **low over a rolling week**, keep the same Card and replace its two marker blocks. The rolling week needs compatible long-term statistics. Each variant uses the [same two triangles](#compact-peak-and-floor-history-example). The history within each window determines their positions. The fragments below omit the value labels.

**Card fragment**

```yaml
peak: { enabled: true, window: today }
floor: { enabled: true, window: 7d }
```

Replace the two marker blocks above to compare yesterday’s local calendar day with a rolling 24 hours. Yesterday can require hourly statistics even when that day lasted 24 hours.

**Card fragment**

```yaml
peak:
  enabled: true
  window: yesterday
floor:
  enabled: true
  window: 24h
```

For a rolling week and the previous local calendar month, use these blocks. Both need compatible long-term statistics for the completed hours.

**Card fragment**

```yaml
peak:
  enabled: true
  window: 7d
floor:
  enabled: true
  window: previous_month
```

### Carbon Dioxide from an Attribute

Here `sensor.air_quality` exposes a numeric `co2` Attribute in parts per million. Recorder saw 570, 1,280 and 820 ppm in that order. Peak looks back 12 hours and Floor 24 hours. The example uses recent raw history.

<a href="images/examples/example-co2.png"><img src="images/examples/example-co2.png" width="500" alt="CO₂ at 820 ppm with a Floor of 570 ppm to the left and a Peak of 1,280 ppm to the right."></a>

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 0, max: 2000}
formatting: {unit: ppm}
entities:
  - entity: sensor.air_quality
    name: Living room CO₂
    attribute: co2
    peak: { enabled: true, window: 12h }
    floor: { enabled: true, window: 24h }
```

Attributes have no long-term statistics. If a window needs them, the Attribute can give only a partial result from usable raw samples, or no result. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage).

### Change Peak and Floor Windows with Dropdown Helpers

Create two `input_select` Dropdown Helpers in Home Assistant. Include `15m`, `today`, `yesterday`, `24h` and `7d` as options in each. Set both to `15m` to use the [first example’s time span](#compact-peak-and-floor-history-example). This version keeps the markers unlabelled. The chosen option selects the window. The configured `window` remains its fallback if the helper is unavailable or has an unsupported value.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
scale: {min: -3000, max: 3000}
baseline: {at: 0}
peak:
  enabled: true
  window: today
  window_entity: input_select.peak_history_window
floor:
  enabled: true
  window: yesterday
  window_entity: input_select.floor_history_window
```

Peak and Floor can use separate helpers as shown or share one `input_select` when both should follow the same selection. The [Peak controls](configuration.md#peak-marker) show where to select a helper. The Visual Editor lists existing Dropdown Helpers separately for each marker. See [Peak and Floor history windows](configuration.md#peak-and-floor-history-windows) for the complete supported window list and fallback behavior.

### Recorder Messages and History Completeness

Recorder problems appear in the shared **Messages** area with the affected marker/window, severity, explanation, and recovery or fallback where applicable. Messages update when the issue changes and clear after recovery. `partial` means SBCP detected a coverage problem. `available` means no gap is known. A raw response cannot prove complete coverage. Unknown retention gaps may not be detectable. A missing result is never replaced with the current sensor reading. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage).

## Stacks and Automatic Sorting

Start with the [household package and setup](a-day-at-home.md#set-up-the-demo). Each exercise links to its complete Card. Return the controls to their starting values between exercises. To reproduce an exact set of historical markers, try [the net meter](#recorded-grid-extrema-on-an-actual-stack) first with a quiet 15-minute window. Moving helpers back leaves the earlier Recorder samples in place.

### Compare Actual and Proportional

[Actual](../examples/recipes/at-home/actual.yaml) shows how much capacity is in use. Heat pump, Oven, Water heater and Base load draw 1,600, 1,350, 800 and 250 W. Together they use 4,000 W of a 5,000 W capacity. This recipe leaves the last 1,000 W empty.

<a href="../images/at-home/actual.png"><img src="../images/at-home/actual.png" width="630" alt="Appliance loads on a shared Scale with unused capacity."></a>

[Proportional](../examples/recipes/at-home/proportional.yaml) shows how sources share the total. Set **Battery out** to 4 kWh. With Solar at 12.6 and Grid at 5.4 kWh, the total is 22 kWh. Move the slider to see all three shares change. [Compare the two modes](a-day-at-home.md#energy).

<a href="../images/at-home/proportional.png"><img src="../images/at-home/proportional.png" width="630" alt="Solar, grid and battery contributions as shares of today’s energy."></a>

### Live Loads with Sliders

The [live loads recipe](../examples/recipes/energy/live-loads.yaml) compares four sensors in watts. Follow the [household setup](a-day-at-home.md#set-up-the-demo) to load the [simulated sensors](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml), then paste the recipe into a manual Card. Add this standard Entities card beside it to change the readings.

**Controls**

```yaml
type: entities
title: Simulated loads
entities:
  - input_number.sbcp_v112_heat_pump
  - input_number.sbcp_v112_oven
  - input_number.sbcp_v112_water_heater
  - input_number.sbcp_v112_always_on
```

<a href="../images/at-home/power-before.png"><img src="../images/at-home/power-before.png" width="500" alt="Heat pump leads at 1,600 W. The appliance subtotal is 3,750 W."></a>

<a href="../images/at-home/power-after.png"><img src="../images/at-home/power-after.png" width="500" alt="Raise Oven to 2,200 W. It leads and the subtotal rises to 4,600 W."></a>

To reproduce the pictures, raise Oven alone to 2,200 W, then return it to 1,350 W. [Watch the change](a-day-at-home.md#ranking) or try a tie and a fixed position below.

1. Set Heat pump to 1,600 W, Oven to 1,350 W, Water heater to 800 W and Always on to 250 W. The first three Bars appear in that order. The Appliance subtotal Stack reads 3,750 W in row four.
2. Raise Oven to 1,600 W. Oven wins the tie because it precedes Heat pump in the manual list.
3. Raise Water heater to 2,400 W. It moves to the top. Set Always on to 600 W and Heat pump to zero. Always on stays in the last Entity slot because it has `position: last`. The subtotal stays in row four and excludes Always on.

Restore the four starting readings before trying a different recipe. Choose **Sorting → Sort Entities by → Manual** to see the manual order again. Choose **Value** to reactivate the saved reservation. See [Automatic Entity and Stack sorting](configuration.md#automatic-entity-and-stack-sorting) for name and magnitude sorting.

### Rank Stacks by Utilization

Paste the [Stack utilization recipe](../examples/recipes/energy/stack-utilization.yaml) into a manual Card after loading the [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml). All three Stacks use watts. The most heavily loaded direction determines the order, even when a row displays a different quantity. For this single Card, add the controls below. If you are using the full dashboard, follow [Ranking](a-day-at-home.md#ranking) for a sequence that also keeps the adjacent Appliances Stack within its Scale.

**Controls**

```yaml
type: entities
title: Simulated loads
entities:
  - input_number.sbcp_v112_heat_pump
  - input_number.sbcp_v112_oven
  - input_number.sbcp_v112_grid_l3
```

**Match the picture.** Set Heat pump to 1,000 W, Oven to 2,200 W and L3 to +1,500 W. Grid exchange leads at 3,500 / 4,000 W (87.5%). Kitchen uses 2,450 / 3,200 W (about 77%) and Heating uses 45%. Each Stack can show a different quantity while sorting by the same measure.

<a href="../images/at-home/stack-order.png"><img src="../images/at-home/stack-order.png" width="500" alt="Grid exchange, Kitchen and Heating ranked by utilization. The Legend breaks out loads and spare capacity."></a>

**Try a different order.** Reset all three helpers, then follow these steps on the standalone recipe.

1. At the package defaults, Grid exchange leads at 72.5% because Phase L3 uses 1,450 of the 2,000 W negative capacity. Phases L1 and L2 together use 2,000 of the 4,000 W positive capacity. The signed reading is 550 W. Heating follows at 60% and Kitchen at 50%.
2. Raise Heat pump to 2,800 W. Heating moves first at 90%. Raise Oven to 2,500 W. Kitchen moves above Grid exchange at about 86%.
3. Set Heat pump to zero. Kitchen leads and Heating falls to 20%. Raise Phase L3 to +1,500 W. Grid exchange takes the lead at 87.5%. Its Peak follows the separately recorded net grid meter.

Return Oven to 1,350 W, Heat pump to 1,600 W and Phase L3 to −1,450 W. Choose **Sorting → Sort Stacks by → Manual** or remove `sort.stacks` to restore Kitchen, Heating, Grid exchange. See [automatic sorting](configuration.md#automatic-entity-and-stack-sorting) for exact keys and slot reservations.

### Sort Components on Each Side of Zero

Load the [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml), paste the [Component order recipe](../examples/recipes/energy/component-order.yaml) into a manual Card and add this Entities card beside it.

**Controls**

```yaml
type: entities
title: Phase controls
entities:
  - input_number.sbcp_v112_grid_l1
  - input_number.sbcp_v112_grid_l2
  - input_number.sbcp_v112_grid_l3
```

<a href="../images/at-home/component-order.png"><img src="../images/at-home/component-order.png" width="500" alt="At step 3 the net reading is −1,100 W on both rows. Signed order starts with L2, absolute order with L3."></a>

The picture shows step 3. If this sequence is the only one in the window, the earlier L2 reading in step 2 explains the 1,150 W Peak.

1. At the defaults, L1 (+1,100 W) sits closer to zero than L2 (+900 W) in both bars. L3 exports 1,450 W. Both totals read +550 W.
2. Raise L2 to +1,500 W. Its green segment moves next to zero in both bars.
3. Move L2 to −750 W. Follow the negative side from zero to the left. Signed power puts L2 first because −750 is greater than −1,450. Absolute power puts L3 first because 1,450 is larger than 750. Both totals read −1,100 W.
4. Set L2 to zero. Its interval disappears and its Legend entry remains. The grey Available intervals show spare export and import capacity at the outer ends. Peak on the first bar follows the recorded net grid meter.

Return L2 to +900 W before comparing history. See [Component sorting](configuration.md#component-sorting) for reservations and direction choices.

### Recorded Grid Extrema on an Actual Stack

The [grid exchange recipe](../examples/recipes/energy/grid-reference-extrema.yaml) uses the [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml). Add these two blocks inside an Actual Stack to mark the recorded net meter’s high and low over the last 15 minutes.

**Stack fragment**

```yaml
peak:
  enabled: true
  entity: sensor.sbcp_v112_grid_net
  window: 15m
  label: {show: true}
floor:
  enabled: true
  entity: sensor.sbcp_v112_grid_net
  window: 15m
  label: {show: true}
```

<a href="../images/at-home/reference-extrema.png"><img src="../images/at-home/reference-extrema.png" width="500" alt="On the reversed Scale, a Peak of 900 W is left of zero and a Floor of −2,050 W is right of zero."></a>

Open **Details** on the recipe’s Legend. Positive values extend to the left because this Stack reverses its Scale.

With the initial phases at 1,100 W, 900 W and −1,450 W, net power is 550 W. Move L1 to −1,500 W, then L3 to 1,500 W. Net power drops to −2,050 W and rises to 900 W. If the window contains only these readings, Floor stays at −2,050 W and Peak reaches 900 W. Reload after Recorder has saved the readings to check the same history.

See [the two recorded markers](a-day-at-home.md#recorded-net-power). Restore L3 first, then L1.

To use a recorded Attribute, put `attribute: load_a` alongside `entity: sensor.sbcp_v112_animation_load` on one marker. The other marker keeps its original source. See [history windows and unit compatibility](configuration.md#peak-and-floor-history-windows).

### Stack Actions for Solar Arrays

The [solar panel recipe](../examples/recipes/energy/stack-actions.yaml) uses the East and West sensors from the [Home Assistant Playground package](../examples/packages/sensor_bar_card_plus_playground_package.yaml). Tap either painted segment for its reading. Hold either segment or the Stack name to open the forecast. Double-tap West to inspect the separate production meter. Holding Available does nothing.

<a href="images/examples/example-solar.png"><img src="images/examples/example-solar.png" width="500" alt="East contributes 3,100 W and West contributes 2,550 W, leaving 2,850 W of capacity."></a>

The sample shows East at 3,100 W and West at 2,550 W. The two arrays produce 5,650 W of the 8,500 W capacity. To try inheritance in the Visual Editor, expand **Available → Actions** and change **Hold action** from **None** to **Default**. Holding Available now opens the same forecast. Tap still does nothing there. You can also tab between East and West and press Enter to inspect either sensor with the Legend off. [How actions resolve](configuration.md#stack-and-component-actions)

## Complete Practical Cards

### Battery Percentage at a Glance

Use Hero for a prominent battery reading with a cyan reveal fill. Choose a sensor that reports a percentage. The Playground battery helper is one option. The example shows 83% charge.

![Hero battery percentage reading with a cyan reveal fill](images/examples/home-battery.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Home Battery
layout:
  label: { position: hero }
  hero: { size: small }
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
formatting: { decimal: 0 }
bar: { paint: { fill_style: solid, color: "#00F5D4" } }
entities:
  - entity: sensor.battery_percent
    name: Charge
```

### House Power with a Limit

Use your own wattmeter or the Playground substitution above. This example demonstrates the legacy `target.when_exceeded.fill_color` behavior. At 7,200 W, the 700 W past the 6,500 W Target turns blue. See [Above and Below Target Paint](#above-and-below-target-paint) for new configurations.

![House power with a Target limit and blue fill above the limit](images/examples/house-power.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: House Power
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  paint:
    fill_style: gradient
    gradient_stops:
      - { pos: 0, color: "#00F5D4" }
      - { pos: 70, color: "#FFF200" }
      - { pos: 100, color: "#FF007F" }
target:
  at: { fixed: 6500 }
  color: "#FDE68A"
  label: { show: true, text: Limit, show_value: false, show_unit: false }
  when_exceeded: { fill_color: "#00B2FF" }
entities:
  - entity: sensor.house_power
    name: House load
```

### Power Relative to a Live Reference

Use a wattmeter and a numeric helper, or the two Playground substitutions above. Baseline shows how far the reading lies above or below the reference. The helper is at 2,000 W and the meter at 7,200 W. This comparison retains the screenshot dashboard’s legacy side colors. For a new Card, see the grouped version in [Directional Baseline Paint and Opacity](#directional-baseline-paint-and-opacity). A Pin labels that origin. An independent **Now** label shows the reading at the rail endpoint. Use a reference source in the same unit as the power sensor.

![Power relative to a live Baseline, with a Reference Pin and an independent Now label](images/examples/power-reference.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Power Against Reference
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar: { paint: { fill_style: solid, color: "#00F5D4" } }
baseline:
  at: { entity: input_number.power_reference, fixed: 2000 }
  below: { color: "#60A5FA" }
  above: { color: "#34D399" }
markers:
  - at: { entity: input_number.power_reference, fixed: 2000 }
    lane: above
    shape: pin
    direction: inward
    color: "#60A5FA"
    label: { show: true, text: Reference, show_value: false, show_unit: false }
  - at: 100%
    lane: above
    show_marker: false
    color: "#34D399"
    label: { show: true, text: Now, entity: sensor.house_power, show_unit: false, precision: 0 }
entities:
  - entity: sensor.house_power
    name: House load
```

### Room Temperatures: Seven-Day Rolling Peak/Floor and Humidity

This six-room Card uses card-level Peak/Floor settings, so every temperature row inherits the same rolling seven-day Recorder window and shared 15–25 °C Scale. Office, Storage and Hallway each add a label-only Reference Marker at the 100% end of the Scale. The labels show the three humidity readings of 71%, 74% and 78%. The sensor Entity IDs are examples. Replace them with entities from your Home Assistant instance.

![Room Temps, 7-day Peak/Floor and Humidity](images/examples/extrema-room-temp.png)

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: Room Temp + 7 Day Rolling Min/Max + Humidity
entities:
  - entity: sensor.keuken_temperature
    name: Kitchen
  - entity: sensor.bureau_temperature
    name: Office
    markers:
      - at: 100%
        label:
          entity: sensor.bureau_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.berging_temperature
    name: Storage
    markers:
      - at: 100%
        label:
          entity: sensor.berging_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.nachthal_boven_temperature
    name: Hallway
    markers:
      - at: 100%
        label:
          entity: sensor.nachthal_boven_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.zolder_onder_cv_temperature
    name: Attic
  - entity: sensor.garage_onder_pomp_temperature
    name: Garage

scale:
  min: { fixed: 15 }
  max: { fixed: 25 }

layout:
  height: 28
  label:
    position: inside

peak:
  enabled: true
  window: 7d
  label: { show: true, text: Max }
  color: '#8b7cff'

floor:
  enabled: true
  window: 7d
  label: { show: true, text: Min }
  color: '#55c7f3'

bar:
  needle:
    show: true
    color: '#ff2f92'
  paint:
    fill_style: band_gradient
    segments:
      - { from: 5, to: 10, color: '#3949AB' }
      - { from: 10, to: 15, color: '#1E88E5' }
      - { from: 15, to: 18, color: '#29B6F6' }
      - { from: 18, to: 20, color: '#26C6DA' }
      - { from: 20, to: 22, color: '#26A69A' }
      - { from: 22, to: 24, color: '#66BB6A' }
      - { from: 24, to: 26, color: '#D4E157' }
      - { from: 26, to: 28, color: '#FFCA28' }
      - { from: 28, to: 30, color: '#FFA726' }
      - { from: 30, to: 33, color: '#FB8C00' }
      - { from: 33, to: 36, color: '#E53935' }
      - { from: 36, to: 40, color: '#8E24AA' }
```

The historical extrema come directly from Home Assistant Recorder. No helper package is required. Recorder retention and compatible statistics must cover the requested window. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage) for requirements and limitations. The fixed Scale keeps all six rooms comparable. Optional dynamic minimum or maximum sources can be configured separately if the desired range varies.

The example uses `at: 100%` for label-only humidity markers. The label reads the humidity entity while the marker glyph stays hidden. Native Peak and Floor do not create independent Home Assistant entities.

**Temperature color scale**

The `band_gradient` uses a temperature palette inspired by weather-map colors, progressing from cool blues through greens and yellows to warm oranges, reds and purples. It is not an exact reproduction of an official Met Office palette.

The temperature Segments cover 5–40 °C. Only 15–25 °C is visible, so you can change the bounds without redefining the colors. Each temperature retains its corresponding color as the displayed minimum and maximum change.

### Daikin: One Entity, Seven Values

![One Daikin climate entity supplying seven displayed values](images/examples/seven-attributes.png)

This Card displays six Attributes and the state of `climate.daikin_living_room_temperature`. Four rows read `min_temp`, `max_temp`, `temperature` and `current_temperature`. Here they show 10, 30, 19 and 23 °C.

The final row adds three label-only Reference Markers. The operating mode comes from the Entity state at the center. `fan_mode` sits at 0% and `swing_horizontal_mode` at 100%. Each uses `show_marker: false` to hide the shape and keep the label.

The Scale is fixed at 4–36 °C. The temperature-based `band_gradient` segments cover 5–40 °C and keep their temperature colors if the Scale bounds later become dynamic. This example needs only the climate entity and its supported Attributes. It does not require template sensors or additional helper entities.

**Complete Card**

```yaml
type: custom:sensor-bar-card-plus
title: DAIKIN · ONE ENTITY, SEVEN ATTRIBUTES
entities:
  - entity: climate.daikin_living_room_temperature
    name: Min Temp
    icon: false
    markers: []
    attribute: min_temp
  - entity: climate.daikin_living_room_temperature
    name: Max Temp
    icon: false
    markers: []
    attribute: max_temp
  - entity: climate.daikin_living_room_temperature
    name: Set Temp
    icon: false
    markers: []
    attribute: temperature
  - entity: climate.daikin_living_room_temperature
    name: Current Temp
    icon: false
    markers:
      - at: 50%
        label:
          show: true
          entity: climate.daikin_living_room_temperature
          text: 'Mode:'
        show_marker: false
        color: '#c2c2c2'
      - at: 0%
        show_marker: false
        label:
          show: true
          entity:
            id: climate.daikin_living_room_temperature
            attribute: fan_mode
          text: 'Fan:'
      - at: 100%
        label:
          show: true
          entity:
            id: climate.daikin_living_room_temperature
            attribute: swing_horizontal_mode
          text: 'Move:'
        show_marker: false
    attribute: current_temperature
scale:
  min:
    fixed: 4
  max:
    fixed: 36
layout:
  height: 28
  label:
    position: inside
formatting:
  unit: °C
bar:
  needle:
    show: true
    color: '#ff2f92'
  paint:
    fill_style: band_gradient
    segments:
      - from: 5
        to: 10
        color: '#3949AB'
      - from: 10
        to: 15
        color: '#1E88E5'
      - from: 15
        to: 18
        color: '#29B6F6'
      - from: 18
        to: 20
        color: '#26C6DA'
      - from: 20
        to: 22
        color: '#26A69A'
      - from: 22
        to: 24
        color: '#66BB6A'
      - from: 24
        to: 26
        color: '#D4E157'
      - from: 26
        to: 28
        color: '#FFCA28'
      - from: 28
        to: 30
        color: '#FFA726'
      - from: 30
        to: 33
        color: '#FB8C00'
      - from: 33
        to: 36
        color: '#E53935'
      - from: 36
        to: 40
        color: '#8E24AA'
```

[Back to the examples](#examples-guide) · [Recipe catalogue](../examples/recipes/README.md) · [Configuration Reference](configuration.md)
