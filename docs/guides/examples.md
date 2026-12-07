# Example gallery

[Documentation index](../README.md)

These cards were captured in Home Assistant with demo entities. Use the
[example YAML](examples/multi-entity-tile-examples.yaml) as a manual dashboard
card to add the entire grid, or copy a single entry under `cards` to use it on
its own. Replace the entity IDs and match the visibility conditions to the raw
states in **Developer tools → States**. Available controls depend on what each
integration exposes.

![Six Multi-Entity Tile cards in Home Assistant for a robot vacuum, washer-dryer, 3D printer, electric car, solar and battery setup, and indoor air](../assets/multi-entity-tile-examples.png)

## Individual screenshots

- [Robot vacuum](../assets/cards/robot-vacuum.png) shows battery level and
  cleaned area alongside suction, pause and return-to-dock controls.
- [Washer-dryer](../assets/cards/washer-dryer.png) shows the cycle phase,
  progress and time remaining. Pause appears during a cycle. Program
  selection, extra rinse and Start appear when the machine is idle.
- [3D printer](../assets/cards/3d-printer.png) shows print progress and time
  remaining, with Pause or Resume based on the job status and a separate
  chamber light control.
- [Electric car](../assets/cards/electric-car.png) shows battery level,
  estimated range and plug status. The charging switch and charge limit appear
  only when the car is plugged in.
- [Solar and battery](../assets/cards/solar-and-battery.png) shows solar
  generation, household consumption and battery charge. The controls select an
  inverter mode and enable EV charging from solar surplus.
- [Indoor air](../assets/cards/indoor-air.png) shows PM2.5, CO₂ and humidity
  from separate sensors. The fan speed control appears when the purifier is on.

See the [configuration guide](configuration.md) for card options.
