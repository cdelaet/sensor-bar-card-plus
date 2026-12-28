![Sensor Bar Card Plus](images/branding/new-logo-500.png)

# Sensor Bar Card Plus

[![GitHub Release](https://img.shields.io/github/v/release/cdelaet/sensor-bar-card-plus)](https://github.com/cdelaet/sensor-bar-card-plus/releases)
[![Validate](https://github.com/cdelaet/sensor-bar-card-plus/actions/workflows/validate.yml/badge.svg)](https://github.com/cdelaet/sensor-bar-card-plus/actions/workflows/validate.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

**Sensor Bar Card Plus (SBCP)** turns Home Assistant sensor readings and Attributes into bars and gauges. Compare a reading with a target, see how much capacity is left or track the highest and lowest values over time.

- **Standalone Card** · Show one reading or a list. Combine contributions in **Stacked Bars**, mark operating limits with **Ranges**, rank readings with **Automatic Sorting** and inspect them in the **interactive Legend**.
- **Native Tile Feature** · Add a compact Bar for one reading to a Home Assistant Tile. The Tile keeps its own controls and layout.

Both use the same installation. Configure either in the **Visual Editor** with live preview or write YAML. Choose a moving fill or Needle, set the Scale and reuse colors and gradients across your dashboard.

[Install](#install) · [Your first Card](#your-first-card) · [Add to a Tile](#card-feature) · [Configuration Reference](docs/configuration.md) · [Examples Guide](docs/examples.md)

**[Try the online playground](https://sbcp-demo.apexone.be/)** without installing Home Assistant. Explore 17 interactive feature destinations, change simulated readings and copy the YAML for 33 distinct Card configurations.

<picture>
  <source media="(max-width: 640px)" srcset="images/at-home/home-narrow.png">
  <source media="(prefers-color-scheme: light)" srcset="images/at-home/home-light.png">
  <img src="images/at-home/home-dark.png" alt="Six Home Assistant Cards showing the energy mix, room temperature, appliance demand, grid exchange, server storage and studio power.">
</picture>

[A Day at Home](docs/a-day-at-home.md) is the downloadable native Home Assistant dashboard shown here, with eight connected views and one shared household simulation package. The [six-day forecast](docs/six-day-forecast.md) is a separate example with its own simulation package.

[Dark](images/at-home/home-dark.png) · [Light](images/at-home/home-light.png) · [Narrow](images/at-home/home-narrow.png) · [Dashboard YAML](examples/dashboards/sensor-bar-card-plus-at-home.yaml) · [Household simulation package](examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml)

## Install

### Home Assistant Marketplace

With Home Assistant 2026.11 or later, use the built-in [Marketplace](https://www.home-assistant.io/integrations/marketplace/) to install and update SBCP.

1. As an administrator, open **Settings → Marketplace**.
2. Search for **Sensor Bar Card Plus** or `sensor-bar-card-plus` and open the Dashboard listing.
3. Select **Install**, review the version and confirm.
4. Refresh your browser.

Marketplace normally registers the core resource automatically at `/local/community/sensor-bar-card-plus/sensor-bar-card-plus.js` with a version query string. If you manage resources in YAML, copy the **complete URL** from the install dialog into your dashboard resources as a module. Existing HACS installations carry over to Marketplace when you upgrade Home Assistant.

You can also install manually, including on earlier Home Assistant versions.

### Manual

1. Download `sensor-bar-card-plus.js`, `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js` from the **same [release](https://github.com/cdelaet/sensor-bar-card-plus/releases)**.
2. Put all three files in the same directory, for example `/config/www/`. If you just created `www`, restart Home Assistant once.
3. Go to **Settings → Dashboards → ⋮ → Resources** and add `/local/sensor-bar-card-plus.js` as a **JavaScript Module**. Adjust the path if you used a subdirectory. For YAML-managed resources (`resource_mode: yaml`), add that URL with `type: module` to [`lovelace.resources`](https://www.home-assistant.io/dashboards/dashboards/) and choose **Reload resources**.
4. Refresh your browser.

Only the core file needs a resource entry. It loads the editor when you open it and the other companion only when needed.

**Updating manually?** Replace both companion files first, then the core file, and refresh your browser. If you have an older two-file installation, add the third file during the update. If a companion fails to load, check that the three files match, remove duplicate resource registrations and refresh. The Card can keep displaying readings while the editor is unavailable.

## Your First Card

<a name="start-with-the-visual-editor"></a>

### Use the Visual Editor

In dashboard edit mode, choose **Add card → Sensor Bar Card Plus**. Select a numeric Entity and set the Scale to match its readings. Use the preview to adjust the colors, labels and markers.

### Use YAML

Paste this into a Manual card and replace `sensor.caravan_power` with a power sensor that reports watts. At 2,542 W the fill reaches the red band on a 0–3,000 W Scale.

~~~yaml
type: custom:sensor-bar-card-plus
title: Caravan Power
entity: sensor.caravan_power
name: Caravan
icon: mdi:caravan
scale:
  min: 0
  max: 3000
~~~

![Caravan Power at 2,542 W with green, orange and red bands](images/bar-basic.png)

To blend the colors and mark a 2,500 W limit, add these settings at the same level as `scale`.

~~~yaml
bar:
  paint:
    fill_style: gradient
target:
  at: 2500
  label: {show: true}
~~~

<a href="docs/images/examples/example-caravan.png"><img src="docs/images/examples/example-caravan.png" width="500" alt="At 2,542 W the Caravan gradient fill extends just beyond the 2,500 W Target."></a>

<a name="card-feature"></a>

## Native Tile Feature

The **Tile Feature** puts one compact Bar inside a native Home Assistant Tile in Bottom or Inline placement. The core resource provides both the standalone Card and this Feature.

Add **Sensor Bar Card Plus** in the Tile’s feature picker, or use this Tile YAML with your own Entity.

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
```

<a href="docs/images/examples/example-tile.png"><img src="docs/images/examples/example-tile.png" width="500" alt="Battery charge Tile at 66% with the Bar below the reading."></a>

Omit the Feature’s `entity` to follow the Tile or set it to another Entity. To show one of its Attributes, add `attribute` inside the Feature. The Tile still handles interactions.

The Feature supports Scale, Bar Paint, Needle, Baseline, Target, Peak, Floor, Reference Markers and formatting. It can use Paint presets shared by standalone Cards on the same dashboard. Use the standalone Card for multiple bars, Stacks, Ranges, sorting, the Legend or your own preset library.

The [Grid Power example](docs/examples.md#baseline-and-marker-context) adds a zero Baseline and marker labels to the basic Tile. See [Native Tile Feature Configuration](docs/configuration.md#native-tile-feature-configuration) for supported fields.

## How a Card Works

An Entity row reads an Entity state or a numeric Attribute. The Scale places that reading between two bounds. Either bound can follow a live source. **Scale Direction** chooses which end shows the highest value. **Bar Direction** selects the edge where a reveal starts. A **Baseline** moves that starting point to a reference value.

Card settings supply defaults. An Entity can override layout, Scale, Bar, Baseline, Target, Peak, Floor, Ranges, Reference Markers and formatting. Local lists such as `markers` and `ranges` replace inherited lists. See [Scope and inheritance](docs/configuration.md#scope-inheritance-and-replacement) for the rules for each type of bar.

[Formatting Unit](docs/configuration.md#unit-override) can follow an Entity state or Attribute. Enter fixed text such as `kWh` in **Unit** and optionally choose a **Unit entity**. A usable source takes priority. If the source fails, the text remains available as a fallback. With no override, the bar uses its automatic unit. Changing the label never converts the reading.

If **Messages** appears at the bottom of the Card or Tile Feature, open it to check an unexpected reading or a missing bar. Warnings flag incomplete results, temporary outages and fallbacks. Errors identify configuration or structural problems that prevent a feature from working. Messages clear as readings recover, and the disclosure disappears when empty.

## Stacks and Components

A Stack puts several values on one Bar. Each colored part is a Component. In the Visual Editor, choose **Bars → + Add stacked bar**. Pick one of two modes.

- **Actual** shows quantities on a Scale. A 600 W load on a 1,000 W Scale fills 60%. Add an **Available** Component to show the spare 400 W. For a bipolar Bar, put zero between the limits. Import and export then extend in opposite directions, even when the net reading is small.
- **Proportional** shows the mix. If solar supplies 12.6 of today’s 22 kWh, it takes 57% of the width. The shares change as other sources contribute.

Use compatible units for all contributions. Components can read states or Attributes, use fixed values or take a percentage of capacity. Choose the [displayed quantity](docs/configuration.md#displayed-quantities) separately from the shape of the Bar. [Try a complete Stack without any helpers](docs/configuration.md#stacks-and-components).

<details>
<summary>Watch the studio split a fixed 600 W between a computer and lights</summary>

![The blue computer and green lights trade space. The grey 400 W reserve stays in place.](images/at-home/studio-split.gif)

[Studio power YAML](examples/recipes/at-home/studio.yaml) · [Replay both animations with sliders](docs/a-day-at-home.md#studio)

</details>

[Compare three Stacks](docs/a-day-at-home.md#energy) · [Stack actions](#stack-actions) · [Legend and segment labels](#universal-legend)

## Rendering and Fill Styles

To square the corners of both track and fill, set `--sbcp-bar-radius: 0px;` through card-mod. See [corner radius](docs/configuration.md#corner-radius) for standalone Card and native Tile placement.

### Reveal Fill

For progress, charge or usage, let the fill grow with the reading. By default it starts on the left. Set `bar.direction: reverse` to fill from the right. A resolved Baseline moves the starting point to a reference value. Scale Direction independently controls where the values appear.

### Needle

A Needle marks the current value. By default the full track stays painted, even at low readings. Choose **Fill extent → To value** in the Card or Tile Feature editor to move the fill edge with the Needle. A resolved Baseline suppresses the Needle. [Needle configuration](docs/configuration.md#needle)

### Fill Styles

The **Fill style** list shows where the setting comes from. **Default (Bands)** uses the built-in style, **Inherit (Gradient)** follows the parent and **Preset (Gradient)** follows a selected preset. Choosing **Gradient** directly sets a local override.

Choose how to color the track.

- `solid` uses one color.
- `gradient` blends colors at percentage stops across the Scale.
- `bands` changes color at segment boundaries given in Scale units or percentages.
- `soft_bands` blends across short transitions between segments.
- `band_gradient` creates a continuous gradient from segment colors.

On an Entity Bar, `solid_fill` uses the color at the current reading across the fill. For a sampled gradient on an Entity or Tile, use three- or six-digit hex colors. On a Stack, `solid_fill` samples each Component at its midpoint.

Segment boundaries can describe percentages of the track or values on the configured scale. The [configuration reference](docs/configuration.md#fill-styles-reference) has the detailed options and defaults.

![Gradient fill example](images/example-gradient-small.gif)

## Layouts

Choose a label position on the standalone Card.

- **Left** keeps a label beside each bar and works well for aligned multi-row cards.
- **Above** puts the label above the track, useful when the left column is tight.
- **Inside** places the label within the track.
- **Off** leaves the bar without a name label.
- **Hero** gives the value more prominence for a glanceable gauge or KPI.

Hero gives the value priority and omits the icon. Other layouts can hide supporting details to make room for the track. Explicit row heights still apply, so check dense layouts on your narrowest screen. Exact sizing and responsive configuration are in [Layout](docs/configuration.md#layout-options-and-responsive-behavior).

## Baseline: Fill from a Reference Point

A **Baseline** sets the fill origin. For example, use zero to separate imports and exports, or 32 °F for a freezing point. Scale Direction determines where the values appear. The colors still mean above and below the reference.

~~~yaml
type: custom:sensor-bar-card-plus
scale:
  min:
    fixed: -3000
  max:
    fixed: 3000
baseline:
  at:
    fixed: 0
  above:
    paint: {fill_style: solid, color: '#22c55e'}
  below:
    paint: {fill_style: solid, color: '#3b82f6'}
entities:
  - entity: sensor.grid_power
    name: Grid exchange
~~~

Baseline does not change the scale or the meaning of its values. Its full field reference is in [Baseline](docs/configuration.md#baseline).

## Card Ranges

Show comfort bands or operating limits on an Entity or Actual Stack. Open **Ranges** on the Card, in an Entity’s **Overrides** or on an Actual Stack. Choose **Add Range** for an outline from 25% to 75% of the Scale. Increase **Range Paint → Opacity** to tint the interval. You can overlap several Ranges.

Each endpoint can follow an Entity or Attribute. Keep a number or percentage as a fallback, or clear it to hide the Range when that source fails. The Legend shows resolved limits even when the Bar clips the interval.

When you add a Range to an Entity in the editor, it can also turn on a tracking Needle if no Needle setting exists. [Range settings and YAML defaults](docs/configuration.md#card-ranges) · [Compare overlapping Ranges](docs/a-day-at-home.md#climate) · [Try live limits in Home Assistant](examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md#evaluate-card-ranges)

## Markers: Targets, Extrema and References

Markers add values worth seeing against a row’s scale. Use Baseline to start the fill from a reference point.

### Target

Set a limit with a number, a percentage or a live source. Use a shared Target or give **Above Target** and **Below Target** separate thresholds, markers and Paint. With directional Paint, the value must pass the limit to activate the color. Labels are optional and the default marker is a diamond. See [Target](docs/configuration.md#target-marker) for examples and the legacy fill behavior.

### Peak and Floor

Peak and Floor show the highest and lowest values in a Home Assistant history window and can recover after a dashboard reload when the requested data is retained. Choose calendar windows such as `today` or `previous_week`, or rolling windows such as `24h` and `7d`. Use a Dropdown Helper to change the window. Peak and Floor can share one helper or use separate ones.

Rolling windows through `24h` use raw history. Longer windows and calendar periods starting more than 24 hours ago need compatible statistics for full coverage. Attributes provide only raw history. Check Recorder retention before relying on a result.

History loads quietly. **Messages** explains incomplete, stale or unavailable readings and invalid history windows. A current reading cannot replace missing history. See [Peak and Floor history windows](docs/configuration.md#peak-and-floor-history-windows) and [Recorder coverage](docs/configuration.md#recorder-statistics-and-coverage).

On an **Actual Stack**, **Reference Extrema** use a separately recorded Entity for Peak and Floor. [Try the net meter with sliders](docs/a-day-at-home.md#recorded-net-power). The [grid exchange example](docs/examples.md#recorded-grid-extrema-on-an-actual-stack) shows three live phases and the highest and lowest readings of a single net meter. Each phase can reach its maximum at a different time, so adding the individual peaks would give a misleading total.

The Visual Editor preserves [legacy history settings](docs/configuration.md#legacy-reset-migration) until you edit that marker’s time window at the same scope. Changing the Dropdown Helper leaves the static window intact.

### Generic Reference Markers

Use `markers` for other references. In this example the forecast sits at 65% of the Scale, or 1,950 W. A second marker follows a threshold sensor and falls back to 2,400 W.

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 0, max: 3000}
markers:
  - at: 65%
    lane: above
    shape: arrow
    color: '#38bdf8'
    label:
      show: true
      text: Forecast
  - at:
      entity: sensor.warning_threshold
      fixed: 2400
    shape: pin
    direction: outward
    color: '#f59e0b'
    label:
      show: true
      text: Trigger
entities:
  - entity: sensor.house_power
    name: House power
```

Place a Marker `above` or `below` the Bar. Choose a Circle, Diamond, Triangle, Chevron, Arrow or Pin. Use `inward` or `outward` for directional shapes. Circle and Diamond look the same in either direction. Marker color and labels can distinguish a forecast, reserve, comfort bound, or other reference.

Each lane holds up to four markers. Peak uses an above slot. Floor and Target use below slots, and distinct enabled Above/Below Targets can reserve two below slots. A marker label can display a different entity with `label.entity`, and `show_marker: false` makes it a label-only information anchor that still uses a slot. In the standalone card, nearby labels can overlap. Hovering a marker on pointer-based devices brings its label to the front. Card Feature labels adapt to available width without hover promotion. For units, unavailable states, inheritance, clamping, and full syntax, see [Generic Reference Markers](docs/configuration.md#generic-reference-markers).

On Actual Stacks, Target, Peak, Floor and Reference Markers share those four slots per lane. Proportional Stacks suppress markers.

## Automatic Entity and Stack Sorting

To keep the largest loads at the top, open **Sorting** in the standalone Card’s Visual Editor, set **Sort Entities by** to **Value** and leave **Direction** at **Default (Descending)**. Compare readings in the same unit. In this example, **Always on** keeps the last Entity slot as the other readings change.

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 0, max: 3000}
sort:
  entities: {by: value}
entities:
  - entity: sensor.always_on
    name: Always on
    position: last
  - sensor.oven
  - sensor.heat_pump
```

Choose `name` for alphabetical order, `value` for the signed reading or `abs_value` for its magnitude. Ties keep their manual order. The preview and dashboard follow the readings while **Bars** keeps your saved order. [Try a tie with sliders](docs/examples.md#live-loads-with-sliders).

Set **Sort Stacks by** to **Utilization** to rank Stacks by the larger of the positive and negative used-capacity percentages. You can sort Entities and Stacks together. Each fills its own slots, so the middle slot in Entity, Stack, Entity always holds a Stack. Choose **Manual** to restore the saved order for either collection.

To rank Components within one Stack, expand it in **Bars** and choose **Sort Components by** under **Components**. With **Value** in descending order, −2 W sits closer to zero than −10 W. With **Absolute value**, −10 W sits closer. [Compare signed and absolute order on the same phases](docs/a-day-at-home.md#two-ways-to-rank-exports).

[Try all three sorts in the Visual Editor](docs/a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) · [Keys, directions and reservations](docs/configuration.md#automatic-sorting)

## Stack Actions

By default, tapping an Entity or Attribute Component opens More Info for its source. Fixed, percentage and Available Components have no default action. The Stack name, icon and empty track use the Stack’s own actions.

Open **Bars → your Stack → your Component → Actions** to change Tap, Double Tap or Hold. A Component can inherit each gesture from its Stack or the Card. Choose **None** to disable just that gesture.

Use **Tab** to reach enabled actions and **Enter** or **Space** to activate one. Separate **Hold** and **Double Tap** buttons appear on focus. You can use them with the Legend off. [Action settings](docs/configuration.md#stack-and-component-actions) · [Solar panel example](examples/recipes/energy/stack-actions.yaml)

## Universal Legend

The Card opens a compact Legend automatically for participating Stacks and Ranges. On a Card with only Markers, set `legend: true` on an entry in `entities` to turn it on. Set `legend: false` on an Entity or Stack to leave that bar out.

Open **Details** to highlight items, hide a Range or Marker, or inspect a Stack’s capacity and utilization. Set `legend.mode: expanded` to start in Details. A Component’s status cycles through **Visible → Hidden → Excluded → Visible**. Hiding a load keeps its space and contribution. Excluding it closes the gap and recalculates the Stack without it.

When browser storage is available, the Legend remembers its presentation and visibility choices. **Exclusions can still affect totals after a reload.** Press **Excluded** to include the Component again. Selections and highlights are temporary. [What the browser remembers](docs/configuration.md#legend-preferences).

Stack segments show values where space permits. Choose the label fields for the Card or an individual Stack. [Legend and label settings](docs/configuration.md#universal-legend) · [Watch the difference between Hidden and Excluded](docs/a-day-at-home.md#storage)

## Practical Examples

The [Recipe Catalogue](examples/recipes/README.md) lists the required simulation packages. You can also replace the sample Entities with your own.

- Show signed power around zero with [grid import/export](examples/recipes/energy/grid-import-export.yaml), [battery flow](examples/recipes/energy/battery-flow.yaml) or [bidirectional power](examples/recipes/baseline/bidirectional-power.yaml).
- Highlight readings above a Target with [solar production](examples/recipes/energy/solar-production.yaml) or [EV charging](examples/recipes/energy/ev-charging.yaml).
- Compare [room temperatures](docs/examples.md#room-temperatures-seven-day-rolling-peakfloor-and-humidity) with seven days of highs and lows and live humidity labels.
- Display [seven values from one air conditioner](docs/examples.md#daikin-one-entity-seven-values) using bars and labels.
- Fit [server health](examples/recipes/telemetry/server-health.yaml), [network latency](examples/recipes/telemetry/network-latency.yaml) or [AV telemetry](examples/recipes/telemetry/dense-av-telemetry.yaml) into a compact space.
- [Needle basics](examples/recipes/gauges/needle-gauge-basics.yaml) and [Needle with soft bands](examples/recipes/gauges/needle-soft-bands.yaml) keep the whole scale in view.

For more examples inside Home Assistant, use the [Playground dashboard](examples/dashboards/sensor-bar-card-plus-playground.yaml) with its [simulation package](examples/packages/sensor_bar_card_plus_playground_package.yaml). This separate test dashboard includes deliberately invalid cases. The [Heritage dashboard](examples/dashboards/sensor-bar-card-plus-heritage.yaml) compares legacy and structured configurations.

## Visual Editor

An empty override field shows its inherited value or automatic behavior as a hint. Typing a valid value updates the live preview, even when it matches the parent. Clearing the override restores inheritance. For a dropdown with **Inherit**, choose it to follow future parent changes. Existing palette rows update as you edit them. A new row is saved when you choose **Add**.

Use **Bars** to add and reorder Entities and Stacks. Expand a bar to change its own settings. The Tile Feature editor follows the parent Tile’s Entity unless you set an override. Both editors let you switch to YAML.

Color controls pair a native picker with an editable CSS value. The picker shows the resolved color, and the editor preserves the authored CSS expression until you edit it. Paint groups show Base color alongside Opacity when space allows.

For a Target, Baseline or Reference Marker, enter `25` for an absolute value or `25%` for a quarter of the distance from the minimum to the maximum. If you also choose a live source, the entered value becomes its fallback.

Open **Above Target** or **Below Target** to edit the threshold or **Show marker**. Configure Baseline under **Bar Appearance** or in an Entity’s overrides. **Add reference marker** opens the new marker and focuses its heading.

### Universal Paint

Adjust colors, gradients, Segments and opacity while you watch the preview. The editor shows the default palette until you make a change.

<a href="images/visual-editor.png"><img src="images/visual-editor.png" width="900" alt="Universal Paint controls and live preview."></a>

### Shared Paint Presets

Enable **Share Paint Presets** on a standalone Card to share its named presets across views of the same dashboard. Save the Card and reopen the editor to select new presets, even on the Card where you created them.

Use unique names across libraries. Conflicting names become unavailable and produce warnings. **Reapply preset** clears local Paint changes after confirmation. [Universal Paint](docs/configuration.md#universal-paint) explains inheritance and fallback colors.

![Shared Paint Presets](images/visual-editor-presets.png)

## Responsive Behavior and Data Details

Entity rows follow changes to Home Assistant friendly names and icons unless you override them. When several rows use the same Entity, give each a distinct `name` so its [Tap action](docs/configuration.md#interaction-and-error-behavior) is easy to identify with a screen reader.

The Card adapts label and icon placement to the available width. Tapping an Entity opens Home Assistant’s more-info dialog by default. Configure tap, hold and double-tap actions on the Card or individual rows. If an entity is missing, its row shows an error while other rows remain available. Dynamic scales and reference values update as their source entities change. An unknown or unavailable primary reading displays `?` with its unit when known. Peak and Floor continue to resolve from the configured Home Assistant history window.

Standalone marker labels can overlap when references are close together. Compact Card Feature labels shorten or hide according to available width. Full resolved marker information remains in the accessible description. A dynamic marker’s source unit is not converted to the displayed unit. These details and other boundary behavior are covered in the [configuration reference](docs/configuration.md).

## Compatibility

Stacks, Ranges and sorting are opt-in. Marker-only Cards start with the Legend off unless you request it. Read the [keyboard and position editing tips](docs/configuration.md#keyboard-navigation-and-position-editing) if a live ranking change or an invalid draft affects navigation.

**Upgrading a single-Entity Card?** An explicit `icon` or `icon: false` beside the root `entity` now takes effect. Older versions ignored this setting. Remove the field to keep automatic icon selection. [Icon rules](docs/configuration.md#icons).

When upgrading from before v1.11.0, note that the default Target shape changed to Diamond. Set `target.shape: triangle` to retain the former triangle. A selected named Paint preset uses standard defaults for omitted properties, including opacity `100`. Add a local property when that destination should differ from the preset. Ordinary Card-to-Entity Paint inheritance remains when no Entity preset is explicitly selected. Legacy flat configuration remains supported. See [Legacy compatibility and migration](docs/configuration.md#legacy-compatibility-and-migration) for aliases and the converter.

## Documentation and Examples

- [Configuration Reference](docs/configuration.md) covers syntax, options, defaults and Tile Feature support.
- [Examples Guide](docs/examples.md) compares layouts, fills and references with copyable YAML.
- [Recipe Catalogue](examples/recipes/README.md) lists complete Cards and setup instructions.
- [Home Assistant Playground YAML](examples/dashboards/sensor-bar-card-plus-playground.yaml) · [Home Energy & Storage setup](examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md)
- [Contributor and development guide](CONTRIBUTING.md)

## About, Support and License

Now you have no excuse not to build that pretty dashboard. Go forth and dash those boards. -Chris (with unapologetic dadhumor)

Sensor Bar Card Plus was inspired by [Sensor Bar Card by TommySharpNZ](https://github.com/TommySharpNZ/sensor-bar-card). SBCP uses its own card type (`custom:sensor-bar-card-plus`) and resource filename (`sensor-bar-card-plus.js`), so both cards can coexist. Manual installations can use `/local/sensor-bar-card-plus.js`. Marketplace installations use the registered path under `/local/community/sensor-bar-card-plus/`.

If SBCP improves your Home Assistant dashboard, you can [support continued development on Ko-fi](https://ko-fi.com/chrisdelaet).

Licensed under the [MIT License](LICENSE).
