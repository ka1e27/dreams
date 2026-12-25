# Boat_PCB: notes for KiCad sessions

The three V3 boards and the library they share. The repo-wide rules in the root `CLAUDE.md` (§4)
apply here too, and the firmware-facing pin maps are there (§5 carrier, §6 V3.1).

**Contents:** [Boards and baselines](#boards-and-baselines) · [Checks](#checks) ·
[Carrier](#carrier-rev-g) · [V3.1](#v31-starter-carrier-rev-b) · [Pod](#pod-rev-c) ·
[Shared library](#shared-library) · [Ordering boards](#ordering-boards)

## Boards and baselines

| Board | Folder | Rev | Baseline as of | Size | Footprints | ERC | DRC | Unconnected | Parity |
|---|---|---|---|---|---|---|---|---|---|
| Carrier | `Boat_PCB_V3/` | G, board review | 2026-12-24 | 122.1 × 95.5 mm, 4 layers | 149 | 0 | 0 | 0 | 0 |
| V3.1 starter carrier | `Boat_PCB_V3_1/` | B, board review | 2026-12-24 | 98 × 67 mm, 2 layers | 68 | 0 | 0 | 0 | 0 |
| Pod | `Pod_PCB_V3/` | C, board review | 2026-12-24 | 48 × 63 mm, 2 layers | 49 | 0 | 0 | 0 | 0 |

**The three schematics were redrawn on 2026-12-24** as numbered blocks with wires: battery wires red,
5 V orange, 15 V purple, signals green. The big parts use symbols whose pins are grouped by function
(`lib/README.md`), and every part's Description says what it's for. Keep new parts in that style.

**Keep the parts few and common.** The same review cut everything the boards didn't need and made
them share part numbers, so that one short DigiKey order covers them. Before adding a part, look for
one that a board already uses, or that's in the resistor, capacitor, header and JST kits. Check that
DigiKey has it in stock before you choose it: this review had to swap the RS-485 chip, the winch
transistor and the current shunts, because the first picks were out of stock or not sold there.

## Checks

`kicad-cli.exe` is in `C:\Program Files\KiCad\10.0\bin\` (KiCad 10.0.5), with a `python.exe` that
can `import pcbnew`. Run from the repo root; the same commands work on
`Boat_PCB/Pod_PCB_V3/Pod_PCB_V3.*` and `Boat_PCB/Boat_PCB_V3_1/Boat_PCB_V3_1.*`:

```bash
KC="/c/Program Files/KiCad/10.0/bin/kicad-cli.exe"   # not on PATH
"$KC" sch erc --severity-all --format json -o erc.json Boat_PCB/Boat_PCB_V3/Boat_PCB_V3.kicad_sch
"$KC" pcb drc --severity-all --schematic-parity --format json -o drc.json Boat_PCB/Boat_PCB_V3/Boat_PCB_V3.kicad_pcb
```

When a commit touches a board, put the change against that board's numbers in the commit message.

**After any copper change, refill the zones and check every clearance error:** add `--refill-zones
--save-board --all-track-errors` to the DRC command, then run it again without them. Without a refill
the zones on file can be stale, and without `--all-track-errors` DRC reports only the first clearance
error of each track.

**The 42 V rule.** The carrier and V3.1 carry a rule called `42V spacing` in their `.kicad_dru`: 0.6
mm on both outer layers between any net that can reach pack voltage and everything else (IPC-2221B,
bare outer copper, 31–50 V). A net class's clearance didn't catch this: the old layouts passed DRC
with 42 V copper 0.25 mm from 3.3 V signals. Around the two INA228s (0.5 mm pin pitch) the carrier
relaxes it to 0.15 mm, inside their courtyards only. If you add a net that can reach pack voltage,
add its name to the rule.

**Per-pad edits and board-copy tweaks:** *Update footprints from library* resets them. Each board's
section below lists its own; re-apply them after any footprint update.

## Carrier (rev G)

### Changes in rev G (board review, 2026-12-24)

The carrier went from 140 to 149 footprints: the winch's soft start and its guard, the winch home
switch and the cable protection added 18, and 9 came out.

- **U15 is a RECOM R-78HB15-0.5,** underneath at the left edge, on three pins along y 41.2: VIN at x
  4.2, GND at 6.74, VOUT at 9.28. It was a Pololu D36V6F15 with a mirrored footprint
  (`lib/README.md`). +VELEC comes to it from C1 down x 5.4. Its +15V runs left along y 43.4 to the In2
  track for J2 (below), and down x 10.2 to two vias for D16.
- **D16 (B360B, top, (10.95, 56.2)) sits between +15V and the stepper's supply,** `/VMOT`, which is
  C25 (6.4, 65.6) and A1's VMOT, at about 14.5 V. RECOM allows only 100 µF straight on U15's output,
  and C25 is 470 µF.
- **Taken out:** J11 and its divider (U10 measures the same bus), the CAN jumper (R61 is always
  across the bus now), the RS-485 clamp (U13 stands ±70 V on the cable by itself), the pod fuse F1
  (U15 limits a short by itself), the 5 V TVS D5 and C24.
- **One part for each job:** F2, F3 and F4 are the same 0.35 A resettable fuse, R32 and R33 are both
  2 mΩ (Vishay WSLF2512), D7 to D9 are any 3 mm LED, and C25 and C30 are the 470 µF 35 V capacitor
  V3.1 uses too. C30's centre is at (61.9, 5.8), near the Pi's 5 V pins.
- **Q1 is an IXTP96P085T** (85 V, 300 A pulsed, 15 V at most on its gate), so R34 is 15k now: with
  R35 at 47k the gate gets 9.2 V from a full pack and 6.6 V from an empty one.
- **D2 is a 1N4148W across R34,** underneath at (43.2, 18.9), with its cathode on +VWINCH. It was a
  zener. It keeps C38 from pushing Q1's gate above its source (brief §3), so don't leave it out.
- **U13 is an SN65HVD1780DR.** A THVD2410DR fits the same pads, and the pod and V3.1 take either
  too: use one kind at both ends of a tether.
- **The XT60 holes are 4.8 mm** in the same 6.0 mm pads. KiCad's 4.5 mm leaves almost no play around
  the plug's 4.2 to 4.4 mm solder cups.
- **D12 is at (19.2, 31.45) and D13 at (22.0, 60.0), both underneath.** +VLOGIC runs between them on
  B.Cu, 1.0 mm: x 17.65, then x 20.4 from y 40.6, which keeps it 0.6 mm from A2's hand-soldered pins.
  +VBACKUP runs on top along y 43.4 and x 20.6 to two 0.8 mm vias at D13 (one 0.3 mm via used to carry
  it). Two B.Cu pours, `d13_heat_out` and `d13_heat_in`, spread D13's heat when the backup runs.
- **42 V spacing:** +VELEC, +VLOGIC, U10 and its sense traces and D3's ground moved for the 0.6 mm
  rule (above). U10 is at (8.5, 21.0).
- **New connections:** J19 with R68, R69 and C36 (winch home switch, right edge under J4), and a fifth
  pin on J2 for the cable shield.
- **Cable protection:** F2 (33.14, 80.0) and F3 (39.91, 80.0) on top in the status LED's and the
  receiver's 5 V, F4 underneath at (115.4, 26.0) in the GPS's, and R70 (120 Ω, top, (110.1, 31.4), in
  line with Q3 and Q4) in J4's 3.3 V.
- **Winch soft start, all underneath beside Q1:** C38 (51.8, 23.6), R72 (54.6, 23.6), D15 (49.0,
  23.6), C39 (46.2, 23.6) and R71 (48.0, 27.5), and R35 went from 10k to 47k. C39 sits from gate to
  source and keeps Q1 off when a pack is plugged into J14. Q1's gate track runs on In2 to a via at
  (49.0, 20.5), so it cuts none of the 20 A pours. D4's GND pad has four vias to the plane instead
  of one.
- **The guard that holds Q1 off until C38 is ready** (brief §3) is right of that, also underneath:
  R76, Q7 and R73 along y 19.8 and R74, Q6 and R75 along y 23.6, at x 57.4, 60.5 and 63.6.
  - The gate track branches on In2 to a second via at (52.5, 17.3). Keep that via away from Q1's
    drain pin: right beside it, it squeezed the winch's 20 A (6.95 A per mm of copper width instead
    of 6.2).
  - A strip of B.Cu (zone `guard_feed`, y 18.6 to 19.7) brings +VWINCH over from the pour, because a
    track on that net has to be 3 mm wide.
  - The guard's tracks cut off the `/WINCH_SW` copper around R72, so two vias at (56.0, 23.6) and
    (56.0, 24.8) feed it.
  - The silkscreen says NPN at Q6 and PNP at Q7, because the two look the same. The brief (§3) has the
    bench test that shows a swapped or missing part.
- **A1's holes are 1.0 mm in 1.7 mm pads.** They were 0.8 mm, too small for a header pin. ST_2A,
  STEP and STEP_EN moved to about 0.2 mm from the bigger pads.
- **Five nets run on In2**, the power layer, each as one track: `/MUX_RST` (to U7's DVI),
  `/HOME_EXT`, `/WINCH_HOME`, `/CH5_3V3` (R70 to J4) and `/WINCH_GATE`. The pod's +15V feed runs
  there too (below).
- **U7's DVI is on `/MUX_RST`**, so the BH1750 gets the start-up reset it needs.
- **`WINCH_KILL` is `WINCH_EN`** now: high turns the winch on.
- **Net classes:** `+15V`, `/VMOT`, `+VLOGIC` and `+VBACKUP` are in `ELEC_PWR`. The class for the old
  pack tap went out with J11.
- **Silkscreen:** every connector but J18 (only a + on the front) has its pin names on the back, and
  every resistor shows its value (on all three boards), and so do the big capacitors, because a 35 V
  one fits a 63 V place. U3 reads CAN and U13 reads RS485: two different chips of the same size. The
  D36V50F5 says COIL SIDE UP, PIN NAMES DOWN, because it has parts on both faces. The values are
  separate texts, so change the text when you change the part.

### Library and ERC

- **Schematic parity 0:** every footprint carries its `dreams_v3:` library ID.
- **Per-pad edits (12 footprints):** solid zone connections on J13, J14, J16, C2, C26, Q1 pads 2 and
  3, R33 pads 1 and 4, R72 pad 1, D4 pad 1, J12's 5 V pads 2 and 4 and GND pads 25 and 30, and U11
  pads 8-10; no zone connection on R33's sense pads 2 and 3; A1 pad 2's thermal spokes turned to 45°.
- **One board-copy tweak:** A2's pin-name texts are left-justified 1.35 mm right of its pins with
  keep-upright off; at rot 0 on top the library's place puts them on the pads.
- **ERC 0:** unused pins carry no-connect flags. The tied-pin and power-pin conflicts were fixed with
  pin types in the project library.

### Assembling it

- **D16, D12, D13 and F4 go on before the modules** (A2, U15) and the sockets that stand beside them.
- **Never plug power into the Pi's own USB-C on this board** (root `CLAUDE.md` §5.1). The front says
  so next to J2.
- **Hot air or a hot plate for U4, U5, U7 and U8** (BNO085, ADXL375, BH1750, SHT45): their pads are
  under the body. A stencil helps. Everything else can be done with an iron.
- **Check U10 and U11 for a bridge between pins 7 and 8 before connecting a pack.** That bridge puts
  the 10S bus on GND through a 0.25 mm track.
- **Label the J4 and J5 plugs.** Both are 4-pin JST-XH, and swapping them puts the stepper's 15 V on
  the outside SHT45.
- **J18 takes a 4S pack with its own BMS.** Unplug it for storage: D13 leaks a little of the 10S bus
  into it.
- **J19 wants a normally closed switch** that opens when the pod is home, so a broken wire stops the
  winch.
- **Q1 carries about 8 A steady with no heatsink,** and about 13 A with one of about 20 °C/W. Its
  keep-out leaves room for one 16 mm wide and 14 mm deep. The tab is the switched winch output, at
  pack voltage whenever the winch is on: put an insulating pad under the heatsink and let nothing
  touch it.
- **The Pi goes on last.** J1, J4, J10 and J19 end up under it, so plug them in first. Standoffs are
  the socket's height + 2.5 mm, and 28 mm or more: one of the Pi's USB jacks hangs over J10's plug,
  and a plugged-in JST-XH stands about 10 mm tall. One Adafruit 1979 (23 mm, the header V3.1 uses)
  with an Adafruit 4079 (8.5 mm) plugged on top and 34 mm standoffs do it. The 1979 alone is too low
  here.
- **Conformal-coat the finished board**, because the hull is damp. Keep it out of the connectors and
  sockets and off U7 and U8.

### Placement (rev E: Teensy → two Picos)

- The power block, the left half and the top and bottom connector rows kept their rev D places and
  copper.
- Under the Pi, Pico A's socket rows sat at x 82.3 and 100.08, Pico B's at 104.0 and 121.78, pads
  from y 42.74 to 91.0 (8.5 mm further left since the board was narrowed, below).
- Each Pico footprint keeps the Pico W antenna keep-out between its rows at y 40.9–49.9: no copper
  on any layer there.
- Between Pico A's rows on top sit U2, its decap and 8 pull-ups. Between Pico B's rows sit 10
  pull-ups.
- R53 lies flat above J10.
- Q3, Q4, R64 and R65 sit above Pico B, on the R62/R38 column.
- R66 and R67 stand upright between J12 and C15, the only room on the UART's path.
- Pico A's GP12/GP13 pins are walled in by the J12-to-Pico tracks, which is why the Pi link uses
  GP16/GP17.

### Placement (rev F: 10S power)

Nothing moved; four parts were added. Each sits in the only spot that clears every courtyard and
through-hole pad (a placement search, `fpsearch.py` in the rev F pipeline, checked the whole board):

- **U15** (+15V) on the underside at the left edge. It was a Pololu module here; rev G has its present
  place.
- **D12** (B360B) on the underside beside the old trunk, anode north.
- **D13** (B360B) on top at (24.6, 58.05), right of A2's pin labels, cathode north.
- **U6 (the BMP390 breakout) came off** later the same day, with its tracks. Mux CH2 and Pico B
  GP6 are free; its area went to J1 and J4 when the board was condensed (next section).
- **J18** (4S backup, JST-VH) on the underside: its plug goes in from below. Nowhere on top near
  A2 clears A2's underside courtyard, and Q1's heatsink keep-out (x 48.1–63.7, y 10.9–27.6, on
  User.Comments) rules out the free top area by the winch. The condensing moved it, and the
  narrowing brought it to the top side at the left edge (next sections).

### Placement (rev F, condensed: 2026-10-15)

With U6 gone, the bottom edge came up 6 mm (101.5 → 95.5 mm, 6% less area). The width is set by
the Pi and the three XT60s, so it stays.

- **The bottom strip** (J5–J10, the names above them, R45–R48) moved up 6.0 mm (the resistors
  5.4 mm). J10 also moved 3.6 mm left, off Pico A's pad rows, and R53 moved with it.
- **A1** moved up 1.9 mm. Its top pin row (y 73.85) can't come closer to A2 underneath, which
  leaves 0.2 mm between A1's courtyard and the JST row. So "STEPPER" stands vertical between J5
  and J6, and J5's reference is on the back.
- **J1 (GPS) and J4 (SHT45 external) left the bottom-right corner.** The Pi's USB jacks hang
  over that corner, so nothing over 10 mm tall can go there. Both went to U6's old spot, turned
  90°: J1 at x 40.5–47.3 / y 51.3–69.8, J4 at x 47.8–54.6 / y 53.8–67.3. R49/R50 (the GPS series
  resistors) stayed between the Pico rows, so GPS_TX_EXT/RX_EXT run across. The narrowing moved
  both connectors again, to the right edge.
- **Around them:** F3 and C32 sit under A2's edge (F3's pads clear it by 1 mm) and U12 sits over A2
  (SMD only there). F2 sits right above the resistor row, R55 below J4, C16 beside U7, and
  R39/R57/R56 are stacked above R47.
- **J18** (underside) had its pins at (45.49, 75.25) and (49.45, 75.25), under the gap between J1
  and the resistor row, the only underside spot with no top through-hole leads inside its body.
- **MH3/MH4** are in the new bottom corners at y 91.8. SW2 moved above the right Pi standoff
  (y 56.2–65.8) and SW1 into SW2's old spot, which leaves room for MH3. The Picos' USB ends now
  sit at the bottom edge.
- **Copper:** everything that touched a moved part was re-routed. Freerouting did most of it; the
  maze router did CH4_SDA/SCL, IMU_BOOTN, +15V to A1, J18 to D13 and the two reset links.
  Tracks went 4105 → 4439 mm and vias 119 → 141.

### Placement (rev F, narrowed: 2026-10-15)

J1 and J4 sat mid-board while the strip right of Pico B held only the reset buttons, and J18 sat
underneath in the middle. Every cable connector is now on an edge, and the board is 8.5 mm narrower
(130.6 → 122.1 mm, 6.5% less area). Q1's heatsink keep-out (x 48.1–63.7) is what stops it there.

- **The Pi block moved 8.5 mm left** with its own copper: the Pi, J12, both Picos, everything under
  the Pi, the top-edge row above it (J3, J2, MH2) and the right edge (SW1, SW2, MH3). J12's
  courtyard now starts at x 65.8 and the Pi's outline at 65.33. Pico A's socket rows are at x 73.8
  and 91.58, Pico B's at 95.5 and 113.28.
- **J1 (GPS) and J4 (SHT45 external)** went into the strip right of Pico B, turned 90°: J1 at
  x 115.0–121.8 / y 15.0–33.5, J4 at y 34.0–47.5. The strip is under the Pi but above its jack zone.
  Their names are printed between them and Pico B's pins, and their refs inside the bodies.
- **J18 (4S backup)** came to the top side at the left edge, x 0.3–9.9 / y 43.6–52.6, + on the upper
  pin. MH1 moved 0.3 mm down, to y 56.3, to clear it.
- **The top edge between J16 and J3** held the 10S tap J11, its divider and the CAN jumper until rev
  G. The winch_sw pour gave up its corner there (x 56.2–63.8, y < 10.5), and C30 stands there now.
- **The old J1/J4 spot** holds the IMU and light-sensor pull-ups R43, R44, R39, R55 and R54 in one
  column (x 42.8–55.1, y 51.3–67.6). R56 took R55's old spot, and R47 and R57 stand beside R53 above
  J9.
- **The bottom row** closed up toward J10: J7 moved 1.5 mm left, J8 4.2 mm and J9 8.2 mm. Their refs
  went inside the bodies so the names still fit above them.
- **Elsewhere:** R31 is mid-board beside R36. D9 didn't move.
- **Copper:** the Pi block's own tracks moved with it. Everything that crossed into it, or touched a
  moved part, was re-routed: Freerouting did most of it, and the maze router did J18's 1 mm feed,
  the env-sensor and INA228 I²C pairs, LEAK_L and STEP_MS1. Tracks went 4439 → 4213 mm and vias
  141 → 134.
- **A2 (the 5 V module) is on the top side now** (Kyle: close the empty patch over it). Face-down
  underneath, it left a 25 × 25 mm patch on top where nothing with leads could go. It keeps the same
  square (x 14.3–40.0 / y 46.5–72.2), unflipped, components up, pins on the left: VOUT at the top (y
  53.0), then GND, VIN (y 60.6), VRP and EN/PG at the bottom (y 65.7), with the lone M2 hole at the
  EN/PG end as the library's top view has it. D13 (the backup diode) moved underneath it, U12 took
  F3's old spot and D7 sits beside R58. The test points TP2, TP4 and TP3 (GND, 3V3, 5V) moved into
  the open column beside C26 (x 43, y 28–36), so the left edge holds only J18. The In2 +5V tab under
  C32 runs to x 52, for the fuses.
- **A2, A1 and U15 have 3D models now:** simple stand-ins in the shared library (its README), so
  renders show the modules instead of empty outlines.
- **Copper after A2 moved:** D12 to A2's VIN, D13 to VIN and J18 to D13 are maze runs at 1.0 mm;
  Freerouting did the rest. Tracks are now 4209 mm, with 142 vias.

### GPS on 5 V (2026-11-04)

J1 pin 4 (the GPS supply) moved from +3V3 to +5V: the SEQURE M10-25Q is sold as a 5 V module, as
V3.1's J6 already wires it. Its UART and I²C stay 3.3 V logic. Pin 4 used to tie straight into the
In2 +3V3 plane; it now has a 0.5 mm F.Cu run to U3 pin 3 (+5V), 46 mm, no vias: left from J1 at
45°, up beside J1's upper pins, then along y 16.05 under U13's body and over U3's top end.

Since the 2026-12-24 review it ends at F4 instead: x 114.65 down to a via at (115.4, 29.0), then F4 on
the underside, then `/GPS_5V` on B.Cu to J1 pin 4.

### Copper you can't see from the top

- The pod's +15V is a 0.8 mm track on In2 along y 1.6, above the top-edge connectors, straight to J2.
  From U15 it runs up the left edge on B.Cu (x 1.3) and along y 13.5 to a via at (19.9, 13.5) on that
  track.
- The +VELEC trunk (B.Cu, 1.7 mm since rev G) runs from two vias beside R32 down x 15.0 to D12's
  anode, with a branch along y 27 to C1 and on to U15's VIN at 0.8 mm.
- D12's cathode (+VLOGIC) and J18's +VBACKUP run to D13, underneath A2 (the rev G list above has both
  paths). D13's cathode sits right beside A2's VIN pins.
- The In2 +5V zone has a strip under both Picos' USB ends for D10/D11. Since the condensing, its
  notch over A1 ends at y 72 (A1 pin 2 is +3V3), and the old F3 block (x 34–56, y 76–86.5) is
  +3V3 again (R55), with a tab left for C32's +5V pad. Since the narrowing it also covers x 52–64,
  y 12–34.5, under Q1's heatsink area: its old neck to J12's 5V pins now runs under J12's pin
  field, so the Pi's 5 V comes in from the side as well.

### Locked copper: keep it if you re-route

- F4's +5V run to U3 pin 3 and `/GPS_5V` to J1 pin 4; R70's `/CH5_3V3` to J4 pin 2.
- The soft start's and the guard's tracks under Q1, `/WINCH_GATE` on In2, and the `guard_feed` zone.
- Everything rev G laid by hand: A2's 5 V output (the `5v_out` pour and its six vias into the In2
  plane), +VLOGIC, +VBACKUP, +VELEC, +15V and `/VMOT`, U10's sense traces, `/HOME_EXT` and
  `/WINCH_HOME`. The list below is older; where the two differ, rev G wins.
- The rev D power block.
- The pod's In2 track to J2.
- The D10/D11 +5V stubs.
- U2's A0/A1 GND via.
- The PICO_B_RUN lane past the right Pi standoff.
- Rev D's fan-outs at U4, U7, U8, U10, U11 and U13.
- The hand-routed (maze) runs of CH3_SDA/SCL, CH4_SDA/SCL, CH6_SDA/SCL, LEAK_L and STEP_MS1, re-done
  when the board was narrowed. IMU_INT, IMU_BOOTN, INA_ALERT and STEP_EN are router copper.
- The whole Pi link: PI_TX, PI_RX, PICO_A_TX, PICO_A_RX, PI_RST_A/B, Q3/Q4's GND vias and their
  drain runs to PICO_A_RUN and PICO_B_RUN.
- CAN_TX, re-routed round R66/R67.
- Rev F's hand-placed power runs: the +VELEC jog to D12 and the +VLOGIC return, C1 to U15's VIN, C25
  to A1's VMOT, up the left edge to the In2 via, and J18 to D13 (re-done from the left edge when the
  board was narrowed). They thread between through-hole pads with about 0.3 mm to spare, so a router
  won't find them again. The condensing re-routed the reset buttons' links (maze) too.

## V3.1 starter carrier (rev B)

- **Rev B (board review, 2026-12-24),** 75 → 68 footprints:
  - U2 is a RECOM R-78HB15-0.5, underneath at (78.5, 46.0) on three pins. It was a Pololu D36V6F15
    with a mirrored footprint.
  - F1 is a Littelfuse NANO2 fuse in its holder, on top at (14.0, 61.0). F2 (8.2, 31.8) and F3 (8.8,
    25.2), underneath, guard the GPS's and the receiver's 5 V.
  - R27 and R1 divide the pack voltage for Q1's gate instead of a zener. R6 is 4.7k. R24 (120 Ω, top,
    (77.5, 14.5)) is in J9's 3.3 V.
  - J5 has five pins, and the bottom row of plugs was re-spaced for it (y 62.76). U5 is an
    SN65HVD1780DR, and J1's holes are 4.8 mm, as on the carrier.
  - Taken out: the CAN jumper (R5 is always across the bus now), both clamp arrays, the pod's off
    switch, the 5 V LED, the second Qwiic socket and the test-point loops. TP1 to TP5 are bare holes.
- **42 V spacing (same review):** C1 is at (55.4, 43.9), and VBAT_F, VBAT, PFET_G and the drive PWM
  tracks moved to keep 0.6 mm. The board has a `.kicad_dru` for this now.
- **The +5V pour at the Pi socket** stays 0.5 mm from every Pi signal pin and reaches pins 2 and 4
  round the left end only, on both layers. Don't widen it there: the Pi's standoff is on the other
  side.
- **Labels that stop mistakes:** the front says NO USB-C POWER INTO THE PI HERE beside the Pi
  socket, J9 reads WATER, J17's UART pins read GP20 and GP21, U4 reads CAN and U5 RS485, C1 and C3
  have their values inside their outlines, and U1 says COIL SIDE UP, PIN NAMES DOWN.
- **Per-pad edits:** none.
- **One board-copy tweak:** U1 sits underneath, which leaves its pin-name texts upside down, so
  they're turned to 0° with left/right justification swapped and keep-upright off (keep-upright moves
  them onto the pads). Re-apply it after a footprint update.
- **Locked copper (three hand-routed runs): keep them if you re-route.**
  - The +5V copper from U1 to the Pi (two pours since rev B, and the vias that join them).
  - The pack input (XT60 → F1 → Q1).
  - A 0.35 mm GND link from Pico pin 23 round the antenna keep-out to pin 18 (signals otherwise wall
    pin 23 in).

## Pod (rev C)

- **Rev C (board review, 2026-12-24),** 54 → 49 footprints:
  - U1 is a Murata OKI-78SR-5 standing on three pins at the top edge (15.1, 4.2), 16.5 mm tall. It was
    a Pololu D36V6F5 with a mirrored footprint.
  - **D1 has to stay in front of C1.** The 15 V modules at the other end of the tether can only start
    up into 100 µF or less, unless a diode comes first.
  - The XIAO's 3V3 pin feeds everything at 3.3 V: the ADC, the RS-485 transceiver, the pull-ups and
    the probes. There's no other 3.3 V regulator, and `+3V3` must never be tied to one. D3 sits
    between +5V and the XIAO's 5V pin, so USB can't push into U1.
  - J10 is GND, 3V3, SDA, SCL, IO and J11 beside it is GND, 3V3, SDA, SCL. U5's ADDR is on +3V3
    (0x49).
  - R5, R6 and R8 are 22k: the turbidity divider is 22k/22k (half) and the pressure divider 10k/22k (×
    0.6875).
  - The RS-485 pair runs from J1 to U4 on one layer, and the sensor groups' signal pads read `SIG` on
    the back, not `A`, which looked like the tether's A wire.
  - R19 (120 Ω, (15.7, 54.59)) is in the temperature probe's 3.3 V (J7), so a cut probe cable can't
    take down the 3.3 V the RS-485 link runs on.
  - Taken out: the 3.3 V regulator, the input TVS, the RS-485 clamp and the status LED. The XIAO's pin
    D9 is free.
- **A sampler servo on J10's IO pad needs care.** U1 gives 1.5 A, but the tether's supply only gives
  7.5 W, and the pod already uses about 2 W of it. A stalled micro servo can take the rest and reset
  the XIAO.
- **One per-pad edit:** U5's GND pad 3 connects solid to the pour, because the neighbouring traces
  starve its thermal spokes. Re-apply it after a footprint update.

## Shared library

All three boards use the `dreams_v3` library in `lib/` (symbols, footprints, 3D models) through
`${KIPRJMOD}/../lib`. Per-part warnings are in [`lib/README.md`](lib/README.md).

## Ordering boards

PCBWay makes them. **The carrier is a 4-layer board; V3.1 and the pod are 2-layer boards**, all 1.6
mm. The files hold no inner layers for those two, so a 4-layer order for them would only be held or
cost more. For the carrier ask for ENIG, 1 oz copper outside and 0.5 oz inside, with about 0.2 mm
between each outer layer and the plane next to it (JLCPCB calls that stackup JLC04161H-7628). ENIG
matters there: the pads of U4, U5, U7 and U8 are under the parts and need a flat surface. Order
green solder mask: the pod's U5 has only 0.15 mm between its pads, and other colours need more. Each
of the three boards carries PCBWay's order-number marker, the text "WayWayWay" on the back
silkscreen: pick "Specify a location" for the product number at checkout and PCBWay prints it there.
Upload a zip of the gerber and drill export. Each board's `gerbers/` folder is git-ignored and
doesn't follow the board by itself, so export it again after every change, right before an order.
