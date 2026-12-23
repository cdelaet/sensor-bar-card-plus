# Stacked Bars Interactive Showcase

Assignment 228 introduced the showcase. Assignment 230 adds the Stack animation section.

## Install on development Home Assistant

1. Copy the [showcase package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) into the development instance's existing packages directory, typically `/config/packages/`. If packages are new to that instance, add `packages: !include_dir_named packages` under its existing `homeassistant:` key in `configuration.yaml`. Check the configuration and restart the development instance to load the helpers and sensors. The package can run alongside the existing Playground. [Home Assistant packages](https://www.home-assistant.io/docs/configuration/packages/)
2. Use the existing development SBCP resource if it already serves the matching candidate. If the development instance needs the candidate, copy the three matching files from [dist](../../dist/) into its dedicated development resource directory, with both companions alongside the core. Register only `sensor-bar-card-plus.js` as a JavaScript module and reload the development page. Home Assistant loads dashboard resources across dashboards, so use an instance that can load the development core by itself. [SBCP development resource instructions](../../CONTRIBUTING.md#source-and-generated-bundles)
3. In **Settings → Dashboards → Add dashboard → New dashboard from scratch**, create **Home Energy & Storage**. Open the new dashboard, choose **Edit dashboard → ⋮ → Raw configuration editor**, paste the entire [showcase dashboard YAML](sensor-bar-card-plus-v1.12-showcase.yaml), then save. A dashboard created this way supports saving Visual Editor changes. [Home Assistant dashboards](https://www.home-assistant.io/dashboards/dashboards/#creating-a-new-dashboard)

## Add Stack animation to an existing showcase

1. Replace the installed showcase package with the [updated package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml). If you have local package edits, merge the two `sbcp_v112_animation_*` entries under `input_number` and the **Showcase Animation Load** entry under `template`. Check the Home Assistant configuration and restart to load the new helpers. Use the three matching development bundles as described above.
2. Open **Edit dashboard → ⋮ → Raw configuration editor** on your existing dashboard. From the [showcase YAML](sensor-bar-card-plus-v1.12-showcase.yaml), copy the final `- type: grid` block, from the **Stack animation** heading through both slider entities. Append that grid under the existing **Overview** view's `sections:`, at the same indentation as the other grids, then save. This adds only the new section to your saved layout.
3. Start at **600 W** and **50%**. Set **Overall load** to **800 W**, then **400 W**, to grow and shrink both Components together. At **600 W**, move **Load distribution** to **75%** to get **450 W** in blue and **150 W** in green, with the combined reading still at **600 W**. At **0%** or **100%**, one Component disappears. At **0 W**, only Available remains. An isolated change that keeps the same arrangement can animate smoothly. Crossing zero or retargeting a moving Stack applies the new composition immediately.

## Explore the dashboard

The sliders sit below their charts. The initial readings give you a quick installation check.

| Try this | What you should see |
| --- | --- |
| Raise **Heat pump** from 1,600 W to 2,000 W | Both the heat pump bar and the appliance stack update. Appliance demand goes from 4,000 W to 4,400 W. The 5,500 W demand guide stays put. |
| Move **Phase L2** from 900 W to −600 W | Its segment moves to the right of zero on the reversed Stack. Net grid exchange changes from 550 W import to 950 W export. |
| Raise **Rooftop solar** from 12.6 to 18.6 kWh | Solar's share grows from 63% to about 72%. The Stack stays full width and its total changes from 20.0 to 26.0 kWh. |
| Set **NAS capacity** to 1,500 GB | Used space stays at 1,350 GB, Available shrinks from 650 to 150 GB, and the 80% expansion guide now sits below the used amount. |

While editing the dashboard, open **Household electricity → Edit → Bars**. Expand **Appliance demand** to change a component's source or Paint, then reorder the Entity and Stack rows with the bar handles. In **Home server → Edit → Bars → NAS storage**, explore **Capacity**, **Displayed quantity**, **Components** and **Layout**. For a fixed-capacity experiment, change both the positive Capacity and the Scale maximum to the same fixed number. To continue controlling both together from the dashboard, restore their **Showcase NAS Capacity** entity source.

The helper values return to their listed defaults when Home Assistant restarts. To restore the original card configurations, paste the supplied YAML back into this showcase dashboard.
