![Sensor Bar Card Plus](images/branding/new-logo-500.png)

# Sensor Bar Card Plus

[![GitHub Release](https://img.shields.io/github/v/release/cdelaet/sensor-bar-card-plus)](https://github.com/cdelaet/sensor-bar-card-plus/releases)
[![Validate](https://github.com/cdelaet/sensor-bar-card-plus/actions/workflows/validate.yml/badge.svg)](https://github.com/cdelaet/sensor-bar-card-plus/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License: MIT-yellow.svg)](https://github.com/cdelaet/sensor-bar-card-plus/blob/main/LICENSE)

How much of your power budget is left? Is the living room still comfortable? Which phase is feeding the grid? **Sensor Bar Card Plus** (SBCP) puts readings, limits and history together on your Home Assistant dashboard.

**[Try Sensor Bar Card Plus online, without installing Home Assistant.](https://sbcp-demo.apexone.be/)**

Start with **Evening**, one of four simulated household scenarios. Turn down the oven and watch its orange segment shrink. The playground runs the real SBCP Card in your browser. Move the sliders to change simulated readings and see how they compare with historical data.

[Explore 17 interactive feature destinations](https://sbcp-demo.apexone.be/#explore) and copy the YAML for **33 distinct Card configurations**. Try [Automatic Sorting](https://sbcp-demo.apexone.be/#sorting) to see which appliance takes the lead, or [Peak & Floor](https://sbcp-demo.apexone.be/#windows) to see how long a high reading stays in view.

<picture>
  <source media="(max-width: 640px)" srcset="images/at-home/home-narrow.png">
  <source media="(prefers-color-scheme: light)" srcset="images/at-home/home-light.png">
  <img src="images/at-home/home-dark.png" alt="Six Home Assistant Cards showing the energy mix, room temperature, appliance demand, grid exchange, server storage and studio power.">
</picture>

**[A Day at Home](docs/a-day-at-home.md)** · [Dark](images/at-home/home-dark.png) · [Light](images/at-home/home-light.png) · [Narrow](images/at-home/home-narrow.png) · [Dashboard YAML](examples/dashboards/sensor-bar-card-plus-at-home.yaml) · [Household package](examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml)

**Want the whole dashboard in Home Assistant?** Open **Dashboard YAML** in the playground and download **Full dashboard · 8 views** and the required household simulation package. [Set up A Day at Home](docs/a-day-at-home.md#set-up-the-demo) to explore Home, [Energy](docs/a-day-at-home.md#energy), [Climate](docs/a-day-at-home.md#climate), [Storage](docs/a-day-at-home.md#storage), [Studio](docs/a-day-at-home.md#studio), [Ranking](docs/a-day-at-home.md#ranking), [Grid](docs/a-day-at-home.md#grid) and [Controls](docs/a-day-at-home.md#match-the-screenshots).

For a single Card, choose **View YAML** in a feature example to find the required simulation packages. The separate [six-day forecast](docs/six-day-forecast.md) comes with its own simulated weather package.

Use the standalone **Card** for multiple Entities, Stacks, Ranges, an interactive Legend and automatic sorting. Use the **Tile Feature** for a compact Bar inside a native Home Assistant Tile. Both support YAML and a Visual Editor with live preview. Choose an animated fill or a Needle gauge, set a dynamic Scale and add a Baseline, Target, Peak, Floor or Reference Marker. Share Paint presets across the dashboard.

Now you have no excuse not to build that pretty dashboard. Go forth and dash those boards. -Chris (with unapologetic dadhumor)

## Install

### Home Assistant Marketplace

Starting with Home Assistant 2026.11, the built-in [Marketplace](https://www.home-assistant.io/integrations/marketplace/) is the recommended way to install and update Sensor Bar Card Plus:

1. Open **Settings > Marketplace**.
2. Search for **Sensor Bar Card Plus** or `sensor-bar-card-plus`, then open its Dashboard listing.
3. Select **Install**, review the version, and confirm.
4. Reload your browser to load the card.

Marketplace installs the core bundle and its two companion modules together: the Visual Editor companion and a lazy-loaded companion used by optional features. Only the core is registered as a dashboard resource. It normally registers that resource automatically at `/local/community/sensor-bar-card-plus/sensor-bar-card-plus.js` with its own version query string. If dashboard resources are managed through YAML, use the complete resource URL shown in the Marketplace install dialog and add it to that YAML configuration. Existing HACS installations remain installed when upgrading Home Assistant to 2026.11 and move to Marketplace updates.

Manual installation remains available, including for Home Assistant versions before 2026.11. This does not change SBCP's supported Home Assistant versions.

### Manual

1. Download all three files from the same [release](https://github.com/cdelaet/sensor-bar-card-plus/releases): `sensor-bar-card-plus.js`, `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js`.
2. Copy all three files to the same directory, for example `/config/www/`.
3. Under **Settings > Dashboards > Resources**, add only `/local/sensor-bar-card-plus.js` as a JavaScript Module resource. If resources are managed through YAML, add that same URL to the dashboard resource configuration.
4. Refresh your browser.

The Visual Editor companion loads when an editor is opened. The third companion module is requested only when an optional feature that uses it is active, so ordinary use does not download it. On upgrade, replace both companion files first, then the core file, and refresh Home Assistant. The filenames stay fixed; no manual stale-hash cleanup is required. If you are upgrading from an older two-file installation, add the third companion file from the same release before or with the new core. If an update leaves a companion unavailable, refresh Home Assistant; if the problem persists, download all three matching files again.

## Your first card

### Start with the Visual Editor

In Home Assistant, add **Sensor Bar Card Plus** from the card picker, choose your entity, and configure the Scale and appearance in the Visual Editor with its live preview. You can switch to YAML at any time. The example below is the same kind of standalone card written out explicitly.

This example shows a power sensor on a 0–3000 W scale, with a gradient fill and a 2500 W target:

~~~yaml
type: custom:sensor-bar-card-plus
title: Caravan Power
layout:
  label:
    position: left
scale:
  min:
    fixed: 0
  max:
    fixed: 3000
formatting:
  unit: W
target:
  at:
    fixed: 2500
  label:
    show: true
bar:
  fill_style: gradient
entities:
  - entity: sensor.caravan_power
    name: Caravan
    icon: mdi:caravan
~~~

The filled track moves with the sensor reading, while the target marks the configured threshold. Change the entity and scale to fit your sensor. You can create the card from the Home Assistant card picker and edit the same configuration in the Visual Editor.

![Basic example](images/bar-basic.png)

## Card Feature

The native Home Assistant Card Feature puts a compact SBCP Bar inside a Tile card, in either Bottom or Inline placement. The same installed `sensor-bar-card-plus.js` resource provides both presentations; **no second JavaScript resource is needed**.

![Grid power Tile with an SBCP Bar and compact marker labels](docs/images/examples/feature-grid.png)

Add **Sensor Bar Card Plus** in the Tile's feature picker and configure it with the Visual Editor, or use Tile YAML:

```yaml
type: tile
entity: sensor.house_power
features:
  - type: custom:sensor-bar-card-plus-feature
    scale:
      min: { fixed: 0 }
      max: { fixed: 3000 }
```

The Feature inherits the Tile's entity when its own `entity` is omitted. An optional `entity: sensor.other_power` inside the Feature overrides that source; the inherited Tile entity is never written into Feature YAML. Use singular `entity`, not `entities`.

The Feature reuses SBCP's Scale, Bar and Universal Paint (including directional Target Paint), Segments, Gradient Stops, Needle, Baseline, markers and formatting configuration where applicable. It can consume Paint presets shared by standalone Cards on the same dashboard, but cannot define a `preset_library`. It shows the Bar and compact marker labels; title, multi-row Layouts, Hero and primary-value presentation belong to the standalone card or parent Tile. See [Card Feature Configuration](docs/configuration.md#card-feature-configuration) for applicability and [Card Feature examples](docs/examples.md#card-feature) for complete Tile configurations.

## How a card works

A standalone Card can mix Entity rows and Stacks. An Entity row starts with a sensor state or a scalar Attribute. SBCP compares that value with the row’s effective minimum and maximum to place it on a Scale. Those bounds, Baseline, Target, and generic marker values can also use live Home Assistant entity sources. The track represents the Scale; the fill or Needle shows the current value. Peak and Floor show extrema based on a calendar or rolling history window. Scale Direction controls where values appear (highest value right or left); Bar Direction chooses whether a reveal fills left-to-right or right-to-left. A Baseline sets its own reveal origin, where the card fills below or above the Baseline. Labels and layout determine how the value and its context fit around the track.

Card settings provide defaults for supported row settings. Entity rows can override layout, scale, bar, Baseline, Target, Peak, Floor, generic markers, and formatting; card-only settings such as `title` and `entities` are not row overrides. Lists such as markers replace the inherited list. See [Configuration: scope and inheritance](docs/configuration.md#scope-inheritance-and-replacement) for the detailed rules.

[Formatting Unit](docs/configuration.md#unit-override) can follow an Entity state or Attribute. Enter fixed text such as `kWh` in **Unit** and optionally choose a **Unit entity**. A usable source takes priority. If the source fails, the text remains available as a fallback. With no override, the bar uses its automatic unit. Changing the label never converts the reading.

Open **Messages** at the bottom of the Card or Tile Feature to check an unexpected reading or a missing bar. Warnings flag incomplete results, temporary outages and fallbacks. Errors identify configuration or structural problems that prevent a feature from working. Messages clear as readings recover, and the disclosure disappears when empty.

## Stacks and Components

A Stack puts several values on one Bar. Each colored part is a Component. In the Visual Editor, choose **Bars → + Add stacked bar**.

- **Actual** shows how much you use against a Scale. A 600 W load on a 1,000 W Scale fills 60%. Add an **Available** Component to show the spare 400 W.
- **Bipolar** uses an Actual Stack with zero between the limits. Import and export extend in opposite directions. A small net value can hide a lot of activity on the individual phases.
- **Proportional** shows the mix. When solar supplies 12.6 of today's 22 kWh, it takes 57% of the width. The shares change as other sources contribute.

<details>
<summary>Watch the studio split a fixed 600 W between a computer and lights</summary>

![The blue computer and green lights trade space. The grey 400 W reserve stays in place.](images/at-home/studio-split.gif)

[Studio power YAML](examples/recipes/at-home/studio.yaml) · [Replay both animations with sliders](docs/a-day-at-home.md#studio)

</details>

[Compare three Stacks](docs/a-day-at-home.md#energy) · [Configure Components, capacity and displayed quantities](docs/configuration.md#stacks-and-components)

## Rendering and fill styles

To square the corners of both track and fill, set `--sbcp-bar-radius: 0px;` through card-mod. See [corner radius](docs/configuration.md#corner-radius) for standalone Card and native Tile placement.

### Reveal fill

Reveal fill runs from its fill origin to the current value. By default, the bar fills from the left; set `bar.direction: reverse` to fill from the right. A resolved Baseline supplies the fill origin instead. Scale Direction independently controls where Scale values appear. Reveal fill works well for progress, usage, charge, and other quantities where the amount filled is meaningful.

### Needle

A Needle marks the current value. By default the full track stays painted, even at low readings. Choose **Fill extent → To value** in the Card or Tile Feature editor to move the fill edge with the Needle. A resolved Baseline suppresses the Needle. [Needle configuration](docs/configuration.md#needle)

### Fill styles

The **Fill style** list shows where the setting comes from. **Default (Bands)** uses the built-in style, **Inherit (Gradient)** follows the parent and **Preset (Gradient)** follows a selected preset. Choosing **Gradient** directly sets a local override.

The fill style controls how the track is colored:

- `solid` uses one color.
- `gradient` blends configured colors across the scale (always 0-100%).
- `bands` changes color at segment boundaries (absolute, dynamic, or %).
- `soft_bands` blends across short transitions between segments.
- `band_gradient` creates a continuous gradient from segment colors.

`solid_fill` samples the active color at the current value and uses it uniformly across the revealed fill, which is useful if you want the fill color to change based on the current value.

Segment boundaries can describe percentages of the track or values on the configured scale. The [configuration reference](docs/configuration.md#fill-styles-reference) has the detailed options and defaults.

![Gradient fill example](images/example-gradient-small.gif)

## Layouts

The standalone card offers these label positions:

- **Left** keeps a label beside each bar and works well for aligned multi-row cards.
- **Above** puts the label above the track, useful when the left column is tight.
- **Inside** places the label within the track.
- **Off** leaves the bar without a name label.
- **Hero** gives the value more prominence for a glanceable gauge or KPI.

The card can adapt supporting labels and icons as width changes. Hero gives the value priority; standard layouts preserve useful room for the track and may hide supporting details in tight spaces. Explicit row height remains respected, and very dense or narrow layouts can still have edge cases. Exact sizing and responsive configuration are in [Layout](docs/configuration.md#layout-options-and-responsive-behavior).

## Baseline: fill from a reference point

**Baseline controls where the fill begins. It is not a marker type.**

A Baseline can be placed anywhere on the Scale. It supplies a semantic fill origin rather than using the physical edge selected by Bar Direction, making it useful for measurements with a meaningful reference point, such as zero for import/export power or 32 °F for freezing/thawing temperatures. Scale Direction controls where Baseline and other values appear; above/below colors retain their semantic meaning.

~~~yaml
scale:
  min:
    fixed: -3000
  max:
    fixed: 3000
baseline:
  at:
    fixed: 0
  above:
    color: '#22c55e'
  below:
    color: '#3b82f6'
entities:
  - entity: sensor.grid_power
    name: Grid exchange
~~~

Baseline does not change the scale or the meaning of its values. Its full field reference is in [Baseline](docs/configuration.md#baseline).

## Card Ranges

Show a comfort band or operating window on an Entity bar or actual Stack with [Ranges](docs/configuration.md#card-ranges). In the Visual Editor, open **Ranges** on the Card, in an Entity’s **Overrides**, or on an actual Stack. Choose **Add Range** to start with 25% and 75% of the Scale. Choose an Entity or Attribute for either limit to follow it live. The number or percentage stays as a fallback. Clear that field if the Range should disappear when its source fails. New Ranges start as outlines. Raise **Range Paint → Opacity** to tint the interval while keeping the underlying Bar or Stack visible. Adding a Range to an Entity also enables a tracking Needle if no Needle setting exists. This also applies at Card level when a single Entity inherits the Card list. By default the Legend shows the live limits even when the Scale clips the band. [Compare overlapping Ranges and both Needle modes](docs/a-day-at-home.md#climate) or [test endpoint fallbacks](examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md#evaluate-card-ranges).

## Markers: targets, extrema and references

Markers add values worth seeing against a row’s scale. They do not set the fill origin; use Baseline when the fill should begin from a reference point.

### Target

Target supports fixed, percentage, or entity-driven shared and independent Above and Below thresholds, with separate directional markers and Paint. The Visual Editor has Shared, Above, and Below Target sections. Its default marker is Diamond; set `target.shape: triangle` for the former triangle. Canonical Paint activates on a threshold violation; equality does not activate it. Existing legacy upper-Target fill configuration keeps its established Fill-mode behavior. Target labels are optional. See [Target](docs/configuration.md#target-marker) for the exact rules.

### Peak and Floor

Peak and Floor show the highest and lowest values in a Home Assistant history window and can recover after a dashboard reload when the requested data is retained. Choose calendar windows such as `today` or `previous_week`, or rolling windows such as `24h` and `7d`. A Dropdown Helper can change either window dynamically; each marker can use its own helper or share one. Windows longer than 24 hours require compatible long-term statistics; entity attributes are limited to raw Recorder history. History loads quietly. **Messages** explains incomplete, stale or unavailable readings and invalid history windows. A returned Recorder response does not prove full historical coverage, and Peak/Floor are not substituted with the current reading. See [Peak and Floor history windows](docs/configuration.md#peak-and-floor-history-windows) and [Recorder coverage](docs/configuration.md#recorder-statistics-and-coverage).

On an **Actual Stack**, **Reference Extrema** use a separately recorded Entity for Peak and Floor. [Try the net meter with sliders](docs/a-day-at-home.md#recorded-net-power). The [grid exchange example](docs/examples.md#recorded-grid-extrema-on-an-actual-stack) shows three live phases and the highest and lowest readings of a single net meter. Each phase can reach its maximum at a different time, so adding the individual peaks would give a misleading total.

The Visual Editor preserves [legacy history settings](docs/configuration.md#legacy-reset-migration) until you edit that marker’s time window at the same scope. Changing the Dropdown Helper leaves the static window intact.

### Generic Reference Markers

Use `markers` for configured references that are not Target thresholds or observed extrema. A marker can use a fixed value, a percentage of the effective scale, an entity value, or an entity with a fixed fallback. For example, the following row shows a forecast reference and an entity-driven trigger:

```yaml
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
  - entity: sensor.grid_power
    name: Grid
```

Markers can occupy the `above` or `below` lane. Their shapes are Circle, Diamond, Triangle, Chevron, Arrow, and Pin. Direction (`inward` or `outward`) affects directional shapes; Circle and Diamond do not change with direction. Marker color and labels can distinguish a forecast, reserve, comfort bound, or other reference.

Each lane holds up to four markers. Peak uses an above slot; Floor and Target use below slots, and distinct enabled Above/Below Targets can reserve two below slots. A marker label can display a different entity with `label.entity`, and `show_marker: false` makes it a label-only information anchor that still uses a slot. In the standalone card, nearby labels can overlap; hovering a marker on pointer-based devices brings its label to the front. Card Feature labels adapt to available width without hover promotion. For units, unavailable states, inheritance, clamping, and full syntax, see [Generic Reference Markers](docs/configuration.md#generic-reference-markers).

On Actual Stacks, Target, Peak, Floor and Reference Markers share those four slots per lane. Proportional Stacks suppress markers.

## Automatic Entity and Stack sorting

To keep the largest loads at the top, open **Sorting** in the standalone Card’s Visual Editor and set **Sort Entities by** to **Value**. Leave **Direction** at **Default (Descending)**. Expand Always on in **Bars** and set **Entity position** to **Last**. Oven and Heat pump now trade places as their readings change. Use sensors with the same unit. The equivalent YAML is below.

```yaml
type: custom:sensor-bar-card-plus
sort:
  entities: {by: value}
entities:
  - entity: sensor.always_on
    position: last
  - sensor.oven
  - sensor.heat_pump
```

Choose `name` for alphabetical order, `value` for the signed reading or `abs_value` for its magnitude. [Watch the oven overtake the heat pump](docs/a-day-at-home.md#ranking) or [try a tie with sliders](docs/examples.md#live-loads-with-sliders).

To put the Stack with the highest utilization at the top, set **Sort Stacks by** to **Utilization**. You can enable both collections together. Each one fills its own slots, so a Stack between two Entities stays a Stack slot. **Manual** restores the order shown in **Bars** for that collection.

To rank Components within one Stack, expand it in **Bars** and choose **Sort Components by** under **Components**. With **Value** in descending order, −2 W sits closer to zero than −10 W. With **Absolute value**, −10 W sits closer. [Compare signed and absolute order on the same phases](docs/a-day-at-home.md#two-ways-to-rank-exports).

[Try all three sorts in the Visual Editor](docs/a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) · [Keys, directions and reservations](docs/configuration.md#automatic-entity-and-stack-sorting)

## Stack actions

Tap a painted Component to open its source Entity, even when it shows an Attribute. In the Visual Editor, open **Bars → your Stack → your Component → Actions** to change Tap, Double Tap or Hold. A Component can inherit a gesture from its Stack or the Card. Choose **None** to disable just that gesture. Fixed and Available Components start without an action.

On the standalone Card, use **Tab** to reach each enabled action. **Enter** or **Space** on a row or painted Component performs Tap. Separate **Hold** and **Double Tap** buttons appear when focused and show which row or Component they control. Activate either with a single **Enter** or **Space**.

The Stack name, icon and empty track use the Stack’s own actions. With or without a Legend, use Tab to reach a Component with a Tap action and Enter or Space to activate it. [Action settings](docs/configuration.md#stack-and-component-actions) · [Solar panel example](examples/recipes/energy/stack-actions.yaml)

## Universal Legend

A standalone Card with Stacks or Ranges opens one Legend for its Components, Ranges and Markers. On a Card with only Markers, set `legend: true` on an Entity to turn it on. Set `legend: false` on any Entity or Stack to leave that bar out of the Legend while keeping it on the dashboard.

Open **Details** to inspect Stack capacity, available capacity and utilization, or to highlight an entry on its bar. **Hidden** keeps a Component's space and contribution. **Excluded** recalculates the Stack without it. Choose **Excluded** again to bring the Component back.

Your browser remembers each Card’s open or folded Legend, its last **Compact** or **Details** view and the status of each entry. Exclusions still affect totals after you return or reload. Selection and highlighting are temporary. Dashboard YAML stays unchanged. See [what the browser remembers](docs/configuration.md#legend-preferences).

Stack segments show values where space permits. Choose the label fields for the Card or an individual Stack. [Legend and label settings](docs/configuration.md#stack-legend-and-in-segment-labels) · [Watch the difference between Hidden and Excluded](docs/a-day-at-home.md#storage)

## Practical examples

The [recipe catalogue](examples/recipes/README.md) contains copyable dashboard patterns with descriptions of when they fit. A few starting points:

- **Grid import/export** and **battery flow** use Baseline to show movement on either side of zero: [grid import/export](examples/recipes/energy/grid-import-export.yaml), [battery flow](examples/recipes/energy/battery-flow.yaml), and [bidirectional power](examples/recipes/baseline/bidirectional-power.yaml).
- **Solar production** and **EV charging** show positive power and household demand: [solar production](examples/recipes/energy/solar-production.yaml) and [EV charging](examples/recipes/energy/ev-charging.yaml).
- **Room Temperatures** demonstrates native seven-day Recorder-backed Peak/Floor with inherited settings and humidity labels: [Room Temperatures example](docs/examples.md#room-temperatures-seven-day-rolling-peakfloor-and-humidity).
- **Multiple Attributes** demonstrates an airconditioning sensor card which shows 7 different attributes as multiple bars and markers: [Multiple Attributes example](docs/examples.md#daikin-one-entity-seven-values).
- **Server health**, **network latency**, and **dense telemetry** demonstrate compact operational dashboards: [server health](examples/recipes/telemetry/server-health.yaml), [network latency](examples/recipes/telemetry/network-latency.yaml), and [dense AV telemetry](examples/recipes/telemetry/dense-av-telemetry.yaml).
- [Needle basics](examples/recipes/gauges/needle-gauge-basics.yaml) and [Needle with soft bands](examples/recipes/gauges/needle-soft-bands.yaml) keep the whole scale in view.

For larger examples in Home Assistant, download the [Playground dashboard](examples/dashboards/sensor-bar-card-plus-playground.yaml) and its [simulation package](examples/packages/sensor_bar_card_plus_playground_package.yaml). The [Heritage dashboard](examples/dashboards/sensor-bar-card-plus-heritage.yaml) compares legacy and structured configurations.

## Visual Editor

An empty override field shows its inherited value or automatic behavior as a hint. Typing a valid value updates the live preview, even when it matches the parent. Clearing the override restores inheritance. For a dropdown with **Inherit**, choose it to follow future parent changes. Existing palette rows update as you edit them. A new row is saved when you choose **Add**.

Both presentations have a Home Assistant Visual Editor and live preview. The editor includes Universal Paint controls, dashboard Paint preset selection, and directional Target controls. On a standalone Card, **Share Paint Presets** adds that Card's `preset_library` to the current dashboard's shared Paint presets. Multiple Cards can share libraries; unique names merge automatically, while each duplicated name becomes unavailable and produces a warning on every Card defining it. A Card or Feature that references a conflicting name receives a separate resolution warning and uses its established fallback Paint. **Reapply preset** clears local Paint changes after confirmation. Sharing applies across views of the same dashboard, not across dashboards, and consumers use the saved dashboard configuration. The reorganized editor includes Scale and Bar Direction controls. The standalone editor also configures entity rows, supported attribute values, Layout, tap, hold and double-tap actions, Scale, Bar and markers. The Card Feature editor offers applicable shared sections: Entities, Scale, Markers, Bar Appearance, Segments, Gradient Stops and Formatting, with parent-entity inheritance or an explicit override. When palettes are unset, the editor displays shared default Segments and Gradient Stops for inspection; they remain display-only until edited. Home Assistant Tile cards continue to own interactions for Card Features.

Save the Card and reopen its editor to select newly created **Paint presets**, even on the Card where you defined them.

Color controls pair a native picker with an editable CSS value. The picker shows the resolved color, and the editor preserves the authored CSS expression until you edit it. Paint groups show Base color alongside Opacity when space allows.

Target, Baseline and Generic Reference Marker positions use a direct **Value** field in both editors: enter `25` for an absolute value or `25%` for a percentage of the Scale. Optional Entity and Attribute controls can provide the primary value while the Value remains its fixed or percentage fallback. Standalone entity rows inherit the card source until edited. The `%` suffix refers to the Scale percentage, not the entity's unit of measurement.

Target, Peak, Floor, Generic Reference Markers, and individual generic markers have collapsible editor groups. Open **Above Target** or **Below Target** to edit the threshold or **Show marker** directly. **Appearance**, **Labels** and any available **Paint** settings have separate groups. **Add reference marker** opens the new marker and focuses its heading.

Configure Baseline under **Bar Appearance** or in an entity’s overrides. The source fields come before the two Baseline Paint groups. The editor keeps its local disclosure state out of saved YAML. You can continue editing the same structured configuration manually at any time.

### Universal Paint

Configure colors, gradients, segments, opacity, and more
using the Visual Editor, with a live preview.

![Universal Paint editor](images/visual-editor.png)

### Shared Paint Presets

Create named Paint presets and share them across Cards
on the same Home Assistant dashboard.

![Shared Paint Presets](images/visual-editor-presets.png)

## Responsive behavior and data details

Entity rows follow changes to Home Assistant friendly names and icons unless you override them. When several rows use the same Entity, give each a distinct `name` so its [Tap action](docs/configuration.md#interaction-and-error-behavior) is easy to identify with a screen reader.

The standalone card adapts label and icon placement to available width, while keeping the bar and value useful where possible. Tapping an entity row opens Home Assistant’s standard more-info dialog by default; tap, hold and double-tap actions can be configured for the card or individual rows. If an entity is missing, its row shows an error while other rows remain available. Dynamic scales and reference values update as their source entities change. An unknown or unavailable primary reading displays `?` with its unit when known. Peak and Floor continue to resolve from the configured Home Assistant history window.

Standalone marker labels can overlap when references are close together. Compact Card Feature labels shorten or hide according to available width; full resolved marker information remains in the accessible description. A dynamic marker’s source unit is not converted to the displayed unit. These details and other boundary behavior are covered in the [configuration reference](docs/configuration.md).

## Compatibility

Stacks, Ranges and sorting are opt-in. The standalone Card keeps manual ordering when a sort is omitted. Marker-only Cards start with the Legend off unless you request it. Read the [keyboard and position editing tips](docs/configuration.md#keyboard-navigation-and-position-editing) if a live ranking change or an invalid draft affects navigation.

When upgrading from before v1.11.0, note that the default Target shape changed to Diamond. Set `target.shape: triangle` to retain the former triangle. A selected named Paint preset uses standard defaults for omitted properties, including opacity `100`. Add a local property when that destination should differ from the preset. Ordinary Card-to-Entity Paint inheritance remains when no Entity preset is explicitly selected. Legacy flat configuration remains supported. See [Legacy compatibility and migration](docs/configuration.md#legacy-compatibility-and-migration) for aliases and the converter.

## Documentation and examples

- [Online playground](https://sbcp-demo.apexone.be/) · [All features](https://sbcp-demo.apexone.be/#explore) · [Try the forecast](https://sbcp-demo.apexone.be/#forecast)
- [A Day at Home](docs/a-day-at-home.md) with eight connected Home Assistant views and a separate [six-day forecast guide](docs/six-day-forecast.md).
- [Configuration Reference](docs/configuration.md) — shared syntax, options, defaults, and Card Feature applicability.
- [Examples Guide](docs/examples.md) — compare layouts, fills, and references with focused, copyable YAML.
- [Recipe Catalogue](examples/recipes/README.md) — practical, copyable configurations for common use cases.
- [Home Assistant Playground YAML](examples/dashboards/sensor-bar-card-plus-playground.yaml) · [Home Energy & Storage setup](examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md)
- [Contributor and development guide](CONTRIBUTING.md)

## About, support and license

Sensor Bar Card Plus was inspired by [Sensor Bar Card by TommySharpNZ](https://github.com/TommySharpNZ/sensor-bar-card). SBCP uses its own card type (`custom:sensor-bar-card-plus`) and resource filename (`sensor-bar-card-plus.js`), so both cards can coexist. Manual installations use `/local/sensor-bar-card-plus.js`; Marketplace installations use the registered path under `/local/community/sensor-bar-card-plus/`.

If SBCP improves your Home Assistant dashboard, you can [support continued development on Ko-fi](https://ko-fi.com/chrisdelaet).

Licensed under the [MIT License](LICENSE).
