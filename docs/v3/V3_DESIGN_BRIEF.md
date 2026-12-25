# V3 design brief — carry-forward for the redesign

Everything the V3 redesign needs to start from, distilled from the 18-section review log that
tracked the first attempt. That log is **not** in the working tree any more. If you need the
blow-by-blow, run `git show v2-final:docs/v3/v3_review_2026-08-05.md`.

> **The fence still applies.** V2, the RP2040 boat archived at tag `v2-final`, disagrees with V3
> on MCU, drive and sensors *by design*. Never reconcile V3 against the V2 pin map, protocol docs
> or firmware. Copying a V2 value into V3 without re-deriving it is the specific error this
> separation exists to catch. See [`README.md`](README.md).

---

## 1. Locked decisions

| | V3 | Why |
|---|---|---|
| Boat MCU | **Two Raspberry Pi Pico 2s** (RP2350), C++. Pico A (U1) runs control, Pico B (U14) the sensors | Replaced the Teensy 4.1 in rev E (2026-10-13), after V3.1 tried one Pico. Two give 52 GPIO and 6 ADC. The Pi talks to Pico A over a UART on its GPIO header and can reset either Pico (Q3, Q4); Pico B reaches the Pi over the UART link that joins the two. USB cables are optional (to flash a Pico, or to run its link over USB instead), so the Pi's USB ports can stay free for cameras and the modem |
| Drive | **VESCs as CAN nodes** (IDs 1, 2) via **TJA1051T/3** | No MCP2515: CAN runs on Pico A's PIO (can2040). The /3 part keeps the logic side at 3.3 V |
| Packs | **Two 10S 10 Ah Li-ion in parallel**: one 10S bus (30–42 V) for the drives, electronics and winch. Optional **4S backup** on J18 | Rev F (2026-10-14). Kyle's pick: one pack type for V3.1 and V3. The drive side is voltage-sense only (see §3). The backup only keeps the 5 V side up (Pi, Picos, sensors, radios) while the 10S bus is off |
| Pod | **Seeed XIAO ESP32-S3** on its **own board** | Moved off the carrier; tether is one **RS-485 pair** + 2× power. The link runs half duplex, at 115,200 baud or slower, through a ±70 V fault-protected SN65HVD1780 (U13). The power pair carries **15 V** from U15 (since rev F), and the pod makes its own 5 V |
| Sensors | SHT45 ×2, BNO085, ADXL375, BH1750, 2× INA228 | All behind a **TCA9548A** mux on Pico B's I²C0. The BMP390 came off in rev F (2026-10-14): its one job, a surface baseline for the pod's pressure depth, went when depth moved to the sonar. Mux CH2 and Pico B GP6 are free |
| Power | **One 10S bus, three fused feeds** — drive (off-board) / electronics (J13) / winch (J14) | Per-pack BMS protection; fusing is off-board. On the board: 43 V TVSs (D3, D4), an -85 V winch P-FET (Q1), 63 V bulk caps, U15 (RECOM R-78HB15-0.5) for +15V, and the D12/D13 diode-OR into the 5 V buck |
| Winch kill | **High-side P-FET, fail-safe OFF** | Gate pulled to source by R34; de-energised = open. Since rev G it turns on slowly, over about 0.1 s, and two transistors keep it off until that slow start is ready (§3) |
| Passives | **THT** | Reworkability, by builder preference |
| Parts | **Few, common, all from DigiKey** | Kyle's call (2026-12-24). The three boards share part numbers, and what the kits hold (resistors, small ceramics, headers, JST-XH) isn't ordered. Use a part a board already has before adding a new one |
| Stackup | 4-layer **JLC04161H-7628**, 1.6 mm, ENIG | **In1 = GND, In2 = PWR** |

**Why In1 is ground:** the L1→L2 prepreg is only 0.21 mm, so F.Cu sits tight against In1. That is
the whole reason for the layer order — it only pays off if In1 stays unbroken (see §4).

⚠ Inner layers are **0.5 oz** in this stackup, outer are 1 oz. An inner trace carries roughly half
what an outer trace of the same width does. This caught the first attempt more than once.

---

## 2. Current budget

Sizing comes from IPC-2221: `A = (I / (k·ΔT^0.44))^(1/0.725)`, `W = A / (1.378 × oz)`,
k = 0.048 external, **0.024 internal**.

| Rail | Current | Source of the number |
|---|---|---|
| Winch | **20 A** | 20 A blade fuse, 14 AWG adapter (V2's `docs/battery_architecture.md`, at `v2-final`). That's what the copper is sized for. Q1 itself carries about 8 A steady without a heatsink and about 13 A with a small one |
| Electronics feed (J13, 10S) | 5 A fuse; real load ≈ **1 A** | Pololu D36V50F5 buck (through D12) + U15 (A4988 stepper and pod) |
| `+15V` rail | **0.5 A** | U15's rating, from 20 to 72 V in. The pod takes ≈ 0.13 A, so set the A4988's current limit to **0.30 A per motor phase** or less |
| 4S backup (J18) | ≈ **2.3 A** worst case | The D36V50F5 at full load from 12 V, through D13 (B360B, 3 A), a 1 mm track and two vias. D13 makes up to about 1.3 W then, so it sits on two copper pours. Use a 4S pack with its own BMS and unplug it for storage: D13 leaks a little of the 10S bus into it |
| `+5V` rail | **5.5 A** | The D36V50F5's ceiling |
| `+3V3` rail | **0.3 A** | Pico A's 3V3 pin (the RT6150 on the Pico, shared with the RP2350 itself) |
| Pod branch | ≈ **0.13 A** at 15 V | It has no fuse of its own since rev G: U15 limits a short by itself and starts again when the short is gone. The feed runs on In2: 0.8 mm along the top edge, ≈ 0.6 A at a 10 °C rise on 0.5 oz |
| Status LED, RC receiver and GPS branches (F2, F3, F4; on V3.1 the receiver is F3 and the GPS F2) | **0.35 A hold**, 0.75 A trip each | One part for all of them: Littelfuse [1206L035/16YR](https://www.farnell.com/datasheets/2282557.pdf) PTC, 16 V. A pinched or soaked cable can't hold down the 5 V the Pi and the Picos run on. A dead short still draws several amps until the fuse trips, so it can restart the Pi once. The RC link is the manual override and must never nuisance-trip: 0.35 A is several times what a receiver takes, as long as it powers no servos |
| Drive | 100 A main / 80 A per ESC | **Off-board**, ANL fuses |

Those PTC figures are **hold**, not trip. Size the copper to hold current.

**The 20 A winch path cannot be a track.** At 20 A on 1 oz outer copper:

| | ΔT |
|---|---|
| 2.5 mm track | ~276 °C |
| 4 mm track | 127 °C |
| 8 mm pour, one outer layer | 41 °C |
| **8 mm pour, both outer layers, via-stitched** | **13 °C** |

Budget 20+ stitching vias at 1.0/0.6 (~1 A each). Keep the winch **return** off the 0.5 oz inner
plane too — take it J14 GND → J16 GND on the outer pours.

---

## 3. Part choices worth preserving

- **INA228, not INA226.** A correctness fix, not an upgrade: INA226 is rated to 36 V common-mode
  and the drive domain exceeds that. Two are fitted, on electronics and winch. The drive one went
  out with the drive shunt chain (next point).
- **Nothing on the board measures the drives.** The VESCs report their own current and voltage over
  CAN, and U10 reads the same 10S bus. The old drive shunt chain came out on the first attempt, and
  the last voltage tap (J11 and its divider) in rev G.
- **Shunts:** electronics (R32) and winch (R33) are both **2 mΩ**, the same part: a Vishay
  [WSLF2512](https://www.vishay.com/doc?30193). The footprint has two big pads for the current and
  two small ones that the INA228 reads, and each wide end of the part covers one of each. After
  soldering, check that the small pads took solder too.
- **SHT45, not SHT41.** V2 fed an SHT41 5 V against a 3.6 V absolute max. Do not repeat that.
- **Pack voltage** comes from the two INA228s: VBUS is tied to the load side of each shunt, so the
  chip reports voltage and current at 20 bits. On the one 10S bus (rev F) both read the bus voltage,
  and U10's VBUS below about 20 V means the board is on the 4S backup. It isn't always 0 V then: a few
  volts can leak back through D12. The ADC dividers that duplicated those readings are gone. V3.1 has
  no INA228, so it keeps one (100k/7.5k). Size any new divider for the worst case at 1 %: V2's 56k/10k
  gave 3.46 V at 5 % worst case on a 21 V pack, over a 3.3 V ADC rail.
- **Series resistors on every net that leaves the board.** 330 Ω on WS2812 data, 1 k on each hull
  leak probe, 1 k on SBUS. Series, *not* a divider — a divider sized for a 5 V receiver drops a 3.3
  V receiver below V<sub>IH</sub>. V3.1's GPS compass is the exception: the board has nothing in its
  I²C wires, so splice 120 Ω into each while making the cable, and check the plug's wire order before
  it goes in. The carrier's compass is behind the mux, whose pins stand 5 V.
- **120 Ω in the 3.3 V wire of a sensor on an outside cable** (R70 on the carrier's J4, R24 on
  V3.1's J9, R19 on the pod's temperature probe). A cut or soaked cable then takes about 27 mA
  instead of pulling down the board's 3.3 V and everything on it. It suits sensors that draw a
  milliamp or two at most: a TMP119, a DS18B20, or an SHT45 whose heater stays off.
- **The winch switch turns on slowly** (carrier rev G). A motor controller has hundreds to thousands
  of µF across its input, and without a slow start Q1 fills them in a fraction of a millisecond: 142
  A into 470 µF and 188 A into 1000 µF in a circuit simulation. C38 feeds the rise of the output
  back to the gate through D15, so the output takes about 0.1 s to come up, 1000 µF fills at about 1
  A and 2200 µF at under 3 A. D15 keeps C38 out of the switch-off, which takes about 0.5 ms, and R72
  stops a spike on the output from reaching the gate.
  - **Q1 is a Littelfuse IXTP96P085T**
    ([datasheet](https://sy-dep-epc-lpc.web.cern.ch/components/datasheets/epc-lpc%20%28converters%29/IXT96P085T-P%20Signal%20MOSFET-Littelfuse.PDF)):
    85 V, 300 A for a short pulse, and no more than 15 V on its gate. DigiKey had none of the
    SUP90P06-09L it replaces in December 2026.
  - **R34 (15k) and R35 (47k) set how hard Q1 turns on:** 9.2 V on its gate from a full pack, 6.6 V
    from an empty one. Don't make R35 smaller: with 22k the gate would see about 16 V.
  - **Keep the load off until the output is up.** While it rises, Q1 carries the current with up to
    42 V across it, and its datasheet allows only a few amps there for that long. Filling 2200 µF
    uses about a fifth of what a hot Q1 may take. Starting into a 5 A load uses about 60 %, and into
    10 A it goes over.
  - **Q6, Q7 and R73 to R76 hold Q1 off until C38 is ready.** C38 has to be charged before it can
    slow a start, and R71 takes about 0.1 s to do that. Without the guard, plugging a pack into J14
    with `WINCH_EN` already high, a plug that bounces as it goes in, or switching back on after a
    short pause put 77 to 184 A through Q1 in simulation, up to three times what its datasheet
    allows for that long. Q6 turns on while the gate sits more than about 2 V above C38's node, and
    Q7 then ties the gate to the source. In the same simulations all of those now stay under 5 A.
  - **Make sure the plug on J14 can't work loose.** If it loses contact for a few milliseconds while
    the winch runs, Q1 is still fully on and takes up to about 195 A for 10 to 20 µs, guard or no
    guard. That's inside its 300 A rating and warms it by about 10 °C, but it wears the plug.
  - **C39, from gate to source, keeps Q1 off while a pack is plugged into J14** with the winch off.
    The jump from 0 to 42 V reaches the gate through Q1's own capacitance before Q6 and Q7 can act,
    and up to 74 A flows for about 0.1 ms without C39. With it, nothing does.
  - **D2, a 1N4148W across R34, keeps the gate from going above the source.** If a controller whose
    capacitors are still charged is plugged into J16 while the winch is off, C38 would push the gate
    18 to 34 V above the source, and it's rated for 15 V. D2 holds it to about 1 V.
  - **Test the guard after assembly.** A missing part, or Q6 (NPN) and Q7 (PNP) swapped, leaves a
    winch that starts and stops as usual but isn't protected. With the winch on and nothing on J16,
    hold a 10k resistor from GND to C38's pad beside its "1uF" label. J16's voltage has to fall to
    about a quarter within 3 s and come back when you let go. If it doesn't move, the guard isn't
    working. With the winch on, R34 should have about 9.2 V across it at 42 V, or 6.6 V at 30 V.
  - **A dip of more than about 12 V in the pack's voltage trips the guard too:** the winch loses power
    and comes back slowly. A healthy pack doesn't dip that far.
  - **What it can't do:** a winch controller plugged into a live J16 still pulls 380 to 450 A
    through Q1, more than it's rated for. A short on the output is cut off within about 0.1 ms, but
    the switch tries again about 0.1 s later and that burns Q1 out. The pack's fuse has to clear it.
- **Specify passives properly in Value:** `100nF 50V X7R`, `22pF 50V C0G`, `1 %`. A generic disc
  could be Y5V and lose 80 % of its capacitance over temperature and DC bias.

**Library.** `Boat_PCB/lib/` already holds a built `dreams_v3` symbol library, 68
footprints and the 3D models. Reuse it. Most parts come from stock KiCad libraries; the ones that
needed downloading were **TCA9548A, BNO085 and INA228**.

---

## 4. Mistakes not to repeat

Each of these was found the hard way on the first attempt.

**Pour the 20 A path, don't track it.** The first routing pass ignored the requirement above and
ran `SH_WINCH_P` as a single 2.5 mm track. See §2 for the numbers.

**Thermal relief throttles high-current pads.** KiCad's default is 0.5 mm spokes on every zone. Four
of those is ~2 mm of copper — fine for a signal pad, catastrophic for 20 A. Set high-current pads to
**solid** individually; leave thermal relief on the rest or the board becomes unsolderable by hand.

**Q1's pin order dictates the floorplan.** A TO-220 P-FET is **G-D-S**, so with the pack entering
from the left, `+VWINCH` has to cross the drain's path to reach the source on the right. Place Q1
rotated (S-D-G) so the source faces the incoming pour, or put the output connector beyond the
source. Getting this wrong makes the drain pour unroutable on the outer layers, and the bottom side
is unavailable because it carries the winch ground return.

**Keep signals off the In1 ground plane.** The first attempt routed 8 nets (235 mm, one of them
110 mm) through it, slotting the return path for everything on F.Cu above. Once the outer layers are
dense these cannot be moved — it has to be right the first time.

**Decoupling only works within ~3 mm.** Caps were added specifically to fix "no decoupling on any
IC" and then placed 6–20 mm from the pins they serve, which gives most of the benefit back.

**ADC filter caps belong at the MCU pin.** They were placed with the divider resistors at the board
edge, 44–53 mm from the Teensy's ADC pins. Everything coupled onto that run is unfiltered and the
sampler has no local charge reservoir.

**Bulk caps at the Pi must clear the Pi.** C30/C31 belong at `J12`'s 5 V pins, but on the first
attempt the Pi sat only 8–11 mm above the board on its socket, and a D10 radial electrolytic is
~12–16 mm tall. Check the height at design time, not at layout time. Rev G's Pi stands on 34 mm
standoffs, which clears them.

**Netclass track widths are NOT DRC constraints.** They are only defaults for newly drawn tracks.
Under-width power routing is invisible unless you write an explicit `track_width` rule in the
`.kicad_dru`. Judge a power net by tracing the widest path from source to load, not by eyeballing.

**Give Kelvin and divider taps their own nets.** A shunt's sense taps are electrically the same node
as the power path, so a width rule scoped by netclass fires on taps that are *meant* to be thin —
~21 of 29 errors were false on the first attempt. Name them (`WINCH_SH_SENSE_P/N`, `WINCH_DIV_TAP`)
so the rule stays strict and stays actionable.

**Route CAN as an actual pair.** CANH and CANL ended up on different layers for most of their run,
one leg crossing the power plane, with a 35 mm length mismatch.

**Other traps carried over from V2:** no I²C pull-ups on any bus; a BNO085 with floating strap pins;
a pod schottky fitted backwards; the XIAO's 3V3 regulator output tied to the carrier's +3V3. All
were found and fixed once — check them again.

**USB-C backfeed into the buck is a build rule: power the Pi from the board, or from its own USB-C,
never both.** The Pololu buck is not reverse-current tolerant, and the Pi's header 5 V pins become
outputs whenever USB-C is attached. A series schottky isn't viable (≈0.45 V and >1 W at Pi currents,
and the Pi 5 wants ≥4.75 V). An ideal diode was drawn in for the 2026-12-24 review and came out again:
it was three more parts to order and hand-solder in the Pi's 5 V, and a piece of tape over the Pi's
USB-C socket does the job. Both boards carry the warning.

**A 15 V module's output has a capacitor limit.** RECOM allows 100 µF straight on the R-78HB15's
output, and thousands behind a diode. The pod's D1 and the carrier's D16 are those diodes, so they
aren't optional: without them the module may never start.

**A cheap input capacitor lets the plug-in spike through.** Plugging in a full 42 V pack rings the
pack's wires against the ceramics. In simulation a general-purpose 100 µF 63 V capacitor lets that
pass 50 V in the cold, which is what the 5 V buck survives. A low-ESR one (Nichicon UPW1J101MPD) keeps
it under about 46 V.

**A plug-in module's footprint has to be checked for handedness.** The Pololu D36V6Fx footprint was
mirrored on all three boards until the 2026-12-24 review, which has since replaced that module:
every pad had the right name and every rule check passed, but the module fitted the natural way
would have had the pack on its GND pin. ERC and DRC can't see this. Compare each module footprint
with the maker's drawing, seen from the same side, before ordering. "Parts up" isn't clear enough on
a module with parts on both faces, like the D36V50F5: the boards say which face carries the coil and
which one the pin names.

**A square pin needs a hole as wide as its diagonal.** A standard 0.64 mm header pin is 0.905 mm
from corner to corner. KiCad's own A4988 footprint has 0.8 mm holes, so neither the module's pins
nor a socket would have gone in; two reviews missed it. The carrier's A1 has 1.0 mm holes in 1.7 mm
pads now, and the XT60s went from 4.5 to 4.8 mm, because their solder cups are 4.2 to 4.4 mm wide
and a plated hole can come out 0.1 mm small. Check the drill size of every module and plug
footprint, not only its pin order.

**42 V needs 0.6 mm, and a net class won't enforce it.** IPC-2221B asks for 0.6 mm between bare outer
copper at 31–50 V. The old layouts had 42 V copper 0.25 mm from Pico signals and from a hand-soldered
5 V pin, and DRC passed because the class rule was looser and skipped pads. Both carriers now have a
0.6 mm rule in their `.kicad_dru` for every net that can reach pack voltage. Coat the finished boards
as well: they live in a damp hull.

---

## 5. The pod (test phase)

Schematic and rev C layout: `Boat_PCB/Pod_PCB_V3/`. It uses the shared `Boat_PCB/lib/`. The pod
rides the winch tether and profiles the water column to about 20 m. This round is for testing in
freshwater, so it uses cheap hobby sensors rather than lab-grade ones.

**Board (rev C, 2026-12-24).** 48 × 63 mm, 2 layers, GND poured on both sides. It's built for hand
assembly. The resistors lie flat on the 10.16 mm footprint the carrier uses and the caps are 5 mm
discs. The XIAO stands on its 2.54 mm pin headers: soldered flat, a USB-C plug would hit the board's
edge, and the bare pads under the XIAO would lie on the board. The 5 V module stands upright, 16.5
mm tall. With the board and the pins under it that's 21 mm, plus room for the wires to bend: the
tube has to leave that much.

- **No connectors.** Every off-board wire solders straight into a 1.0 mm pad on a 2.54 mm pitch
  (22–28 AWG). Cut the DFRobot Gravity cables and solder them in.
- **Square pad = GND on every group.** The front is too dense to label every pad, so the pin legend
  is on the back silkscreen, which is also the side you solder the wires on.
- **Where things are.** Tether pads J1 on the top edge. The XIAO's USB-C faces the left edge. The
  right edge, top to bottom: I2C + IO, PRESS, DO, TDS, pH (J10, J6, J4, J3, J2), with a second I2C
  group (J11) beside J10. The bottom edge: TURB, TEMP, LEAK, BOTTOM (J5, J7, J8, J9). The AIN
  assignment below is unchanged.
- **Rev C** replaced the 5 V module (§4: its footprint was mirrored) with a Murata OKI-78SR-5, took
  out the 3.3 V regulator, two clamps and the status LED, swapped the AUX group for two I2C groups
  (one with the spare GPIO) so a TMP119 and a depth sensor can both be wired in, moved the ADS1115 to
  0x49 so a TMP119 (0x48) can share the bus, put 120 Ω (R19) in the temperature probe's 3.3 V, and
  made the turbidity divider 22k/22k: clear water used to sit at the very top of the XIAO's ADC range.
- **Rev B only moved rev A's parts.** The right-edge groups sit on one 8.47 mm pitch, the bottom
  groups on equal gaps, and the twelve upright resistors and caps stand in one row on a 3.4 mm
  pitch. The back legend is on a grid, with a label at every pad.
- **No test points.** Probe GND and 5V on any sensor pad group, 3V3 on an I2C group (TEMP's comes
  through R19), and the tether voltage on J1.

**Bench bring-up.** USB alone runs the XIAO and everything on 3.3 V: the ADC, the RS-485 link and the
temperature probe. D3 keeps it out of the 5 V rail, so the five Gravity sensors need 8 to 36 V on J1
as well. A 12 V supply is fine. Never connect the pack: 42 V destroys U1.

**Order of assembly.** The surface-mount parts first (U4, U5, D1 and D3), then the flat resistors and
the capacitors, then U1. D1's band goes to the end nearer U1, D3's to the end nearer the XIAO, and
C1's long lead to the +. U1 stands on its three pins; check pin 1 against its mark on the board first.
Leave the XIAO off until step 2 of the first power-up below.

**For temperature and depth alone,** the other sensors' parts can stay off: U5, C6, C8 to C11, R7,
R8 and R16 to R18 (pH, TDS, oxygen and pressure), C7, R5 and R6 (turbidity), R12 and R13 (bottom
contact). U5's pins are 0.5 mm apart, so either fit it before the board is coated or keep its corner
uncoated.

**First power-up, before the XIAO or any sensor wire goes on:**

1. Put 15 V from a bench supply on J1, limited to about 0.1 A: plus on pad 2, minus on pad 1, the
   square one. There should be 5 V on pad 2 of J2, and nothing yet on pad 2 of J10.
2. Switch off and fit the XIAO. Raise the limit to about 0.3 A: pad 2 of J10 should now read 3.3 V.
3. Solder the sensors on one at a time, with the power off, and check both voltages after each.
4. Meter the tether one wire at a time before it goes on (`V3_1_STARTER_CARRIER.md`, first power-up).
5. Before the tube is sealed, run it from 15 V alone and let it send without a pause: pad 2 of J10
   has to stay above 3.15 V, the least the RS-485 chip works from. If it doesn't, slow the link
   down.

**Tether and power.**
- **Power:** the carrier's J2 (V3.1's J5) sends 15 V. At 15 V the pod draws about 0.13 A.
- **Pod input:** a Schottky (D1) for a reversed cable, a 100 µF capacitor, then a Murata OKI-78SR-5
  (7 to 36 V in, 1.5 A) makes 5 V. The XIAO's own 3.3 V regulator feeds the ADC, the transceiver and
  the pull-ups.
- **Link:** half-duplex RS-485 through an SN65HVD1780 at each end, 120 Ω at each end. The chip
  stands ±70 V on the cable by [its datasheet](https://www.ti.com/lit/ds/symlink/sn65hvd1780.pdf),
  so there's no clamp. It's a slow one: 115,200 baud or less.
- **A THVD2410DR fits the same pins and is the better chip:** it's faster and [rated for static on
  the cable itself](https://www.ti.com/product/THVD2410). DigiKey had none in December 2026. If it's
  in stock when you order, use it at both ends. With the SN65HVD1780, plug and unplug the tether
  only while the boat is off.

**Sensors.** Prices are as listed on 2026-09-25.

| Measure | Part | Price | Read by |
|---|---|---|---|
| pH | DFRobot SEN0161-V2 | $39.50 | ADS1115 AIN0 |
| Conductivity | DFRobot SEN0244 TDS, 0–1000 ppm, through a DFR0504 isolator ($19.90) | $11.80 | ADS1115 AIN1 |
| Dissolved O₂ | DFRobot SEN0237-A: connector fitted, sensor bought later | $169 | ADS1115 AIN2 |
| Depth (rough) | DFRobot SEN0257, 0–1.6 MPa in its tables but 0–1 MPa in its sample code, divided 4.5 → 3.1 V | $15.90 | ADS1115 AIN3 |
| Turbidity | DFRobot SEN0189, relative only, divided 4.5 → 2.25 V | $9.90 | XIAO ADC (D0) |
| Temperature | DS18B20 waterproof probe | $6.90 | 1-Wire (D1) |

**Traps.**
- The conductivity sensor's AC excitation corrupts the pH reading unless it's isolated. DFRobot says
  so explicitly.
- The SEN0189's top isn't waterproof, and DFRobot labels the SEN0257 "non-immersible". Both mount
  through the end cap with only the tip or port wet.
- None of the pH, TDS and temperature probes publish a depth rating. Test shallow first.
- **The SEN0257 only gives rough depth.** Its accuracy is 0.5–1 % of full scale: 0.5 m of water at
  best, 1.6 m at worst. DFRobot's tables and sample code also disagree about its range, so calibrate
  it at a known depth, and zero it at the surface before every cast.
- **For real depth, wire a digital sensor to the I2C pads** (J10 or J11; no board change). Both of
  these stay within about 4 cm down to 10 m by their makers' figures, and share the bus with the
  ADS1115 (0x49) and a TMP119 (0x48). One is ST's LPS28DFW on an
  [Adafruit 6067](https://www.adafruit.com/product/6067) ($12.50, to about 30 m, 0x5C), potted in the
  end cap with only its metal port wet. The other is a Blue Robotics Bar02 ($75, to 10 m, 0x76), which
  has to dry out for two hours a day.
- **An I2C sensor that hangs outside on a cable needs its own 120 Ω** in the 3.3 V wire at J10 or
  J11, as R19 does for the temperature probe. Without it, a cut cable takes down the pod's 3.3 V,
  and the RS-485 link with it.
- **The pod's 5 V is only good to a few percent,** and the TDS, pressure and turbidity readings move
  with it. Calibrate them on the pod's own supply, not on a bench 5 V.
- The SEN0189 is rated from 5 °C, and river water in March is colder. Log the DS18B20 beside every
  turbidity value.
- **The Adafruit 6067's metal port may be joined to its GND.** Then the pod's ground touches the
  river, which can shift a pH or oxygen probe on the same board. Measure from the port to GND when
  it arrives. If they're joined, cover the metal with epoxy and leave only the hole open.
- **UART0 is the tether.** The ESP32-S3 prints its boot and log messages there by default, so set the
  console to USB-Serial-JTAG, or log lines end up in the middle of RS-485 frames.
- **Only the boat's main switch restarts the pod,** so its firmware has to recover by itself. Turn
  on the watchdog. Let ESP-IDF's UART driver switch DE (its RS-485 half-duplex mode), so a hung
  program can't hold the line. It raises DE only just before the first bit, so start every frame with
  a throw-away 0xFF byte. At start, send nine clock pulses on the I2C bus to free a stuck sensor.
- **Read the leak probe (D2) as an analog input.** Read as a digital one, it only trips below about
  33 kΩ, and clean fresh water can stay above that.
- **Once the tube is sealed there's no USB.** Put updates over RS-485 into the first firmware. Leave
  Wi-Fi off: it doesn't work underwater, and its current peaks would shake the 3.3 V the ADC runs
  on. Coat the finished board with conformal coating or soft silicone, not hard epoxy: U1 is an open
  module and C1 needs its vent. Keep the coating off the XIAO's USB socket and the depth sensor's
  port, and pack desiccant in the tube.
- The galvanic DO probe needs water flow, so it reads low when parked at depth. It also needs fresh
  electrolyte monthly.
- Lab-grade upgrades, if the test data justify them: Atlas EZO pH/EC/DO/RTD on isolated carriers,
  the Renke RS-ZD-N01 turbidity sensor ($116, RS-485, 0–50 NTU range, 20 m), and a Blue Robotics
  Bar30 if the pod ever goes deeper than 30 m ($90).

---

## 6. Where the rest lives

| | |
|---|---|
| [`README.md`](README.md) | The V2/V3 fence — read before touching anything |
| [`V3_PCB_SESSION_CONTEXT.md`](V3_PCB_SESSION_CONTEXT.md) | Original design intent and the open questions |
| [`DREAMS_V3_parts_footprints.md`](DREAMS_V3_parts_footprints.md) | BOM with sourcing links |
| `v2-final:docs/battery_architecture.md` | V2's pack topology, fusing and M18 thresholds. These are V2 numbers, so re-derive them |
| `v2-final:docs/v3/v3_review_2026-08-05.md` | The full 18-section log this brief distils |
| tag `v2-final` | Everything V2: the Pi stack, the firmware, the pin map, the old board |
