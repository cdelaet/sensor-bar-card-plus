# A Day at Home

The heat pump and the oven are running. The house is importing 550 W, yet one phase is sending power back to the grid. How do the numbers add up?

**[Try it in your browser](https://sbcp-demo.apexone.be/)** without installing Home Assistant. Choose **Afternoon** and move L3 from −1,450 W to zero. With nothing flowing back, the house now draws 2,000 W. Switch between four household scenarios or [explore 17 interactive feature destinations](https://sbcp-demo.apexone.be/#explore). The real SBCP Card uses simulated readings and history. You can copy the YAML for 33 distinct Card configurations.

**Take the whole dashboard into Home Assistant.** On the playground’s home page, choose **Dashboard YAML** (**YAML** on small screens), select **Full dashboard · 8 views** and download both the dashboard and the household package. The six Cards on **Home** share their inputs with the larger examples, so a change you make in the studio follows you back to the overview.

<picture>
  <source media="(max-width: 640px)" srcset="../images/at-home/home-narrow.png">
  <source media="(prefers-color-scheme: light)" srcset="../images/at-home/home-light.png">
  <img src="../images/at-home/home-dark.png" alt="Six Cards in Home Assistant. Solar supplies most of 22 kWh, the living room is 21.5 °C, appliance demand is 3,750 W, net import is 550 W, storage is 68% full and the studio uses 600 W.">
</picture>

[Dark](../images/at-home/home-dark.png) · [Light](../images/at-home/home-light.png) · [Narrow](../images/at-home/home-narrow.png) · [Dashboard YAML](../examples/dashboards/sensor-bar-card-plus-at-home.yaml) · [Household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml)

**Home Assistant views** &nbsp; [Home](#a-day-at-home) · [Energy](#energy) · [Climate](#climate) · [Storage](#storage) · [Studio](#studio) · [Ranking](#ranking) · [Grid](#grid) · [Controls](#match-the-screenshots)

The [six-day forecast](six-day-forecast.md) is a separate example with its own simulated weather package.

## Set Up the Demo

The steps below are for the native Home Assistant dashboard. The download includes the layout and sensor references. Your browser’s slider positions and history stay in the playground. In Home Assistant the package supplies the sliders and simulated sensors, and Recorder builds history as the readings change.

1. Use a test Home Assistant instance with [Sensor Bar Card Plus installed](../README.md#install). Use matching Core, Editor and Seasonal files. Register only the Core module. These examples use the standalone Card.
2. Install the [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml) **once**. If the [Home Energy & Storage dashboard](../examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md) already uses this package, skip to step 4.
3. Put the file in your existing packages directory, usually `/config/packages/`. If packages are already enabled, use the directory they include. To enable them, use the snippet below in `configuration.yaml`. If a `homeassistant:` block already exists, add only the indented `packages:` entry to it. Use one `homeassistant:` block and one `packages:` entry. Check the configuration and restart the test instance. Check **Developer tools → States** for `input_number.sbcp_v112_oven` and `sensor.sbcp_v112_grid_net`.
4. Create an empty dashboard in **Settings → Dashboards**. Open it and choose **Edit dashboard → ⋮ → Raw configuration editor**. Paste the complete [eight-view YAML](../examples/dashboards/sensor-bar-card-plus-at-home.yaml) and save. To keep an existing dashboard, back it up and append only the list items under `views` after checking that the `sbcp-home` paths are free.
5. For the history examples, confirm Recorder includes `sensor.sbcp_v112_grid_net` and `sensor.sbcp_v112_oven`. Give the sensors time to record a change. The other readings work independently of history.

```yaml
homeassistant:
  packages: !include_dir_named packages
```

**Prefer one Card?** Follow a Card YAML link below, then choose **Add card → Manual**. Copy the whole file, including the `type` line. The recipe uses the same package. You can substitute your own sensors if you keep units consistent and supply the named Attributes. Keep `'off'` quoted in YAML.

### Match the Screenshots

In **Controls**, change these three sliders. Leave the other values at their defaults. The package sets its initial values on restart. The screenshots use the default Home Assistant themes and English number formatting.

| Slider | Initial | Pictured |
|---|---:|---:|
| Living room | 18 °C | 21.5 °C |
| Battery out | 2.0 kWh | 4.0 kWh |
| Load split | 50% | 60% |

On a phone, the standard Home Assistant sliders can hide a value or shorten its unit. Check the reading on the Card or open the helper for the exact value. The dashboard uses smaller numbers in the Household load, Home server and Studio power headings to fit narrow columns. The individual recipes use larger type for the close-ups.

On **Home**, Boiler is the water heater. The small Grid balance Card and the larger Grid exchange Card read the same phases. The Budget marker in the studio is 80% of 1,000 W.

To match the recorded Peak and Floor, start with the [net meter exercise](#recorded-net-power) before moving any other phase sliders.

Start each exercise with these settings. The sliders are shared across views. Restore them after each exercise so a previous experiment doesn't affect the next comparison. Legend visibility can also persist after a reload.

## Energy

**How much power is in use?** An Actual Stack measures every Component on one Scale. The heat pump, oven and water heater together use 3,750 W. The larger Household load example adds a 250 W base load. That leaves 1,000 W to spare on its 5,000 W Scale.

<a href="../images/at-home/actual.png"><img src="../images/at-home/actual.png" width="630" alt="An Actual Stack with 1,600 W for the heat pump, 1,350 W for the oven, 800 W for hot water and 250 W for base load. The last fifth of the track is empty."></a>

[Household load YAML](../examples/recipes/at-home/actual.yaml) · [Components and capacity](configuration.md#stacks-and-components)

**Where did the energy come from?** A Proportional Stack divides the width among its Components. The 12.6 kWh from solar takes 57% of the track. Move **Battery out** back to 2.0 kWh and the yellow share grows to 63%, even though solar still supplied 12.6 kWh.

<a href="../images/at-home/proportional.png"><img src="../images/at-home/proportional.png" width="630" alt="A full-width Stack showing 12.6 kWh of solar, 5.4 kWh from the grid and 4 kWh from the battery."></a>

[Energy today YAML](../examples/recipes/at-home/proportional.yaml)

**Are we importing or exporting?** Both, on different phases. In this bipolar Actual Stack, L1 and L2 import 2,000 W between them. L3 exports 1,450 W. The net reading is 550 W of import. Follow the center line to see the traffic in both directions.

<a href="../images/at-home/grid.png"><img src="../images/at-home/grid.png" width="630" alt="A turquoise export segment extends left from zero. The blue and purple import segments extend right."></a>

[Grid exchange YAML](../examples/recipes/at-home/grid.yaml) · [Compare live phases with recorded extrema](#grid)

## Climate

Both rooms use the same test temperature. In **Sunroom**, the white Needle falls inside **both** Comfort (19–23 °C) and Afternoon sun (20.5–26.5 °C). The Needle uses **Full**. The Bar Paint is transparent, leaving the two overlapping Range Paints in view. Open **Details** and select either name to bring that outline forward.

<a href="../images/at-home/overlap.png"><img src="../images/at-home/overlap.png" width="630" alt="The 21.5 °C Needle lies in the overlap between a cool green and a warm yellow Range."></a>

[Overlapping Ranges YAML](../examples/recipes/at-home/overlap.yaml)

In **Living room**, **Fill extent → To value** stops the gradient at the current reading. The upper heating limit stays visible beyond it. The lower limit reads an input directly. The upper limit reads the room sensor's `upper_limit` Attribute.

<a href="../images/at-home/tracking.png"><img src="../images/at-home/tracking.png" width="630" alt="A tracking Needle at 21.5 °C with the heating window extending to 23 °C."></a>

[Tracking Needle YAML](../examples/recipes/at-home/tracking.yaml) · [Range endpoints and fallbacks](configuration.md#card-ranges)

<details>
<summary>Watch the temperature cross the heating limits</summary>

![The two limits move independently as the Needle falls to 18.5 °C and rises to 23.5 °C.](../images/at-home/heating-limits.gif)

On **Climate**, set Lower limit to 17.5 °C, Upper limit to 21 °C and Living room to 18.5 °C. Then set Upper limit to 24.5 °C, Lower limit to 20 °C and Living room to 23.5 °C. Restore 19, 23 and 21.5 °C respectively.

</details>

## Studio

At the desk, the computer and lights share a 1,000 W budget. **Spare** is a computed Available Component. Start with **Overall load** at 600 W and **Load split** at 60%. The computer uses 360 W and the lights use 240 W. That leaves 400 W.

<details>
<summary>Change the total and keep the split</summary>

![The blue and green segments grow and shrink together as spare capacity takes up the rest.](../images/at-home/studio-load.gif)

Click **Overall load** at 860 W, 360 W and 600 W, pausing between changes. At 860 W the computer uses 516 W and the lights use 344 W.

</details>

<details>
<summary>Change the split and keep the total</summary>

![The computer and lights trade space while the spare segment stays the same size.](../images/at-home/studio-split.gif)

Leave **Overall load** at 600 W. Change **Load split** to 30%, 75% and 60%. The two values move from 360/240 W to 180/420 W, then 450/150 W and back. The two Attributes update together. Watch the Legend while the labels inside the Bar make room for the animation.

</details>

[Studio power YAML](../examples/recipes/at-home/studio.yaml)

## Storage

**Which files count towards the total?** Open the Home server Card. The first 1,350 GB of the 2,000 GB drive holds Photos, Backups and Media. The grey segment shows the remaining 650 GB.

<a href="../images/at-home/storage.png"><img src="../images/at-home/storage.png" width="630" alt="Home server with all three categories visible and the Legend open in Details."></a>

In **Details**, hover or focus **Backups**. Select the name to keep the highlight. Press **Tab** to move to its status, then press **Space** once per row in this table.

| Backups status | Used | Free | What changes |
|---|---:|---:|---|
| Hidden | 1,350 GB | 650 GB | The segment leaves a gap. Its 620 GB still counts. |
| Excluded | 730 GB | 1,270 GB | The Card leaves Backups out of the calculation. |
| Visible | 1,350 GB | 650 GB | Backups returns. |

<details>
<summary>Watch one full cycle with the keyboard</summary>

![Backups is selected, hidden, excluded, and restored. Only exclusion changes the total.](../images/at-home/legend.gif)

</details>

With **Backups** selected, press the **Media** status twice. This time only Media's 310 GB drops out. Reload the dashboard. The exclusion should survive in this browser when local storage is available. The highlight is temporary. Press **Excluded** beside Media to bring it back.

<a href="../images/at-home/legend-highlight.png"><img src="../images/at-home/legend-highlight.png" width="630" alt="Backups highlighted in blue with Media excluded. The total is 1,040 GB and 960 GB is free."></a>

Compare **Details** here with **Compact** in Studio and the **Collapsed** Legend under Power now in Ranking. The folded line counts names that do not fit as `+N`. In the Visual Editor, try **Layout → Legend**. **Automatic** lets the contents decide whether to open the Legend. **Off** hides it. Preferences are local to the browser, site, view, Card position and user when available. They never change the YAML.

[Home server YAML](../examples/recipes/at-home/storage.yaml) · [Visibility and persistence](configuration.md#legend-preferences)

## Ranking

Start with the three phases at +1,100, +900 and −1,450 W. In **Power now**, the appliances compete on watts. **Always on** holds the last Entity position. **Appliance subtotal** keeps its own Stack slot. In **Load by capacity**, whole Stacks compete on the percentage of capacity used on their busiest side.

<details>
<summary>Watch the oven overtake the heat pump</summary>

![Oven rises from 1,350 W to 2,200 W and back. The two leading rows swap while the last two stay put.](../images/at-home/power-order.gif)

Leave **Heat pump** at 1,600 W. Raise **Oven** from 1,350 to 2,200 W. **Appliance subtotal** rises from 3,750 to 4,600 W because it includes the 800 W water heater. **Appliances** on the adjacent Card counts only the oven and heat pump, so it reads 3,800 W. Return the oven to 1,350 W. Its Peak can still show the higher reading.

</details>

| Change one slider at a time | Watch the first Stack in Load by capacity |
|---|---|
| Start with the package defaults | Grid exchange leads. Export uses 1,450 of 2,000 W (72.5%). Import uses 2,000 of 4,000 W (50%). |
| Raise Heat pump to 2,200 W | Heating reaches 3,000 of 4,000 W (75%). |
| Lower Heat pump to 1,000 W, then raise Oven to 2,200 W | Kitchen reaches 2,450 of 3,200 W (about 77%). Oven also takes the lead in Power now. |
| Change L3 to +1,500 W | Grid exchange leads again. Import uses 3,500 of 4,000 W (87.5%). |

<a href="../images/at-home/stack-order.png"><img src="../images/at-home/stack-order.png" width="500" alt="Grid exchange moves to the top at 3,500 W. Kitchen uses 2,450 of 3,200 W and Heating is at 45%."></a>

Why does the Grid exchange Legend start at a different percentage? **Details** combines the two sides, giving 3,450 of 6,000 W (57.5% before rounding). Sorting uses the busier side so you can spot a limit even when the net flow looks small.

Return Oven to 1,350 W, Heat pump to 1,600 W and L3 to −1,450 W.

### Try All Three Sorts in the Visual Editor

Open **Kitchen and grid power** for editing. **Bars** keeps the order you authored. The preview shows the live result.

<a href="../images/at-home/editor-sorting.png"><img src="../images/at-home/editor-sorting.png" width="900" alt="The Visual Editor shows Absolute value and Utilization beside the live Kitchen and grid power preview."></a>

1. Below **Bars**, open **Sorting**. **Sort Entities by** uses **Absolute value** with explicit **Descending**. **Sort Stacks by** uses **Utilization** with **Default (Descending)**. Switch the latter to **Name** to see **Default (Ascending)**, then switch back.
2. Expand **Always on** to see **Entity position → Last**. Expand **Grid phases** to see **Stack position → Specific position → 2**. Choose **Unreserved** to let that Stack compete freely. Each collection has its own slots.
3. In **Grid phases → Components**, **Sort Components by** uses **Value** and **Descending**. Expand **L2**. Its **Component position on current side** is 2. Try **First** and watch L2 move next to zero. **Spare** stays at the outer edge.
4. Choose **Manual** for the Components. The position stays saved but stops applying. The other sorts continue. Re-enable **Value** to use the position again. Choose **Cancel** to keep the original example or **Save** and reopen to check your choices.

<details>
<summary>See Component sorting and the phone controls</summary>

<a href="../images/at-home/editor-components.png"><img src="../images/at-home/editor-components.png" width="900" alt="Component sorting uses Value and Descending. L2 reserves position 2. In the preview L1 sits next to zero and L2 follows."></a>

On a phone the two pairs of controls stack vertically.

<a href="../images/at-home/editor-mobile.png"><img src="../images/at-home/editor-mobile.png" width="347" alt="Entity and Stack sorting with both directions visible in a single column."></a>

</details>

For a reservation check, keep L2 in position 2, put L3 at +1,500 W and move L2 to −750 W. It is now the sole exporter. There is no second slot on that side. On the original Kitchen and grid power Card, **Messages** explains the problem and lets L2 sort freely. Restore L2 to +900 W and L3 to −1,450 W to clear the warning. Ties follow manual order. A ranking change never rewrites the list.

[Keyboard and number entry tips](configuration.md#keyboard-navigation-and-position-editing) · [Power now YAML](../examples/recipes/energy/live-loads.yaml) · [Load by capacity YAML](../examples/recipes/energy/stack-utilization.yaml) · [Kitchen and grid power YAML](../examples/recipes/at-home/kitchen-and-grid.yaml) · [Sorting keys and positions](configuration.md#automatic-entity-and-stack-sorting)

## Grid

### Recorded Net Power

**How far did the net meter swing?** In **Grid exchange by phase**, the Scale is reversed. Its Peak and Floor are **Reference Extrema**. They read the history of the separate net meter, `sensor.sbcp_v112_grid_net`. The current segments still come from the three phase sensors.

For the pictured result, begin with a stable 15-minute window. Leave time for Recorder to store each change.

1. Begin at +550 W net. Set L1 to −1,500 W. The net falls to −2,050 W.
2. Leave L1 there and set L3 to +1,500 W. The net rises to +900 W.
3. Reload the dashboard and check **Details**. The Peak should read +900 W and the Floor −2,050 W. Earlier readings in the same window can set a higher Peak or a lower Floor.
4. Restore L3 to −1,450 W, then L1 to +1,100 W. The current value returns as the sensors update. The recorded extremes last until they age out.

<a href="../images/at-home/reference-extrema.png"><img src="../images/at-home/reference-extrema.png" width="500" alt="On a reversed Scale, a 900 W import sits to the left of zero. The meter remembers a low of minus 2,050 W on the right."></a>

### Two Ways to Rank Exports

**Which phase is exporting the most?** In **Grid power by phase**, set L2 to +1,500 W, then −750 W. Both rows now show −1,100 W. Read each side from zero outward.

| Descending order | Nearest zero on the export side | Next | Outermost |
|---|---|---|---|
| Value | L2 (−750 W) | L3 (−1,450 W) | Export spare |
| Absolute value | L3 (−1,450 W) | L2 (−750 W) | Export spare |

<a href="../images/at-home/component-order.png"><img src="../images/at-home/component-order.png" width="500" alt="Green L2 is closest to zero in signed order. Red L3 takes its place in absolute order."></a>

The amber Peak shows the earlier +1,150 W net import when L2 was at +1,500 W. A higher reading from another exercise may still be in the window. Set L2 to zero. Its segment disappears but the Legend keeps its name and 0 W reading. Return L2 to +900 W.

[Signed and absolute YAML](../examples/recipes/energy/component-order.yaml) · [Reference Extrema YAML](../examples/recipes/energy/grid-reference-extrema.yaml) · [History and coverage](configuration.md#recorder-statistics-and-coverage)

## After the Tour

Try the separate [six-day forecast](six-day-forecast.md) for a Range example with simulated weather and local dates.

To remove the demo, restore any shared sliders and Legend settings, remove only the dashboard or views you added and remove the household package only if nothing else uses it. Check the configuration and restart the test instance. Existing Recorder history stays in place.
